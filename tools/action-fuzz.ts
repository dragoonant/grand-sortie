// npm run action-fuzz -- --games 200
// randomPolicy on both sides, on the fixture and (if importable) the real data. Asserts: no throw, no illegal state,
// every game terminates (turn cap), the input state is never mutated (ENG-1), and illegal actions are rejected untouched.
import { randomPolicy } from '../src/ai/index';
import { engine } from '../src/engine/index';
import { deepEqual } from '../src/engine/core';
import type { Action, GameData, Id } from '../src/engine/types';
import { arg, loadData, mulberry, playGame } from './harness';

const games = arg('games', 200);
const sets: { name: string; data: GameData; deploy: Id[] }[] = [];
const fx = await loadData(true);
if (fx) sets.push({ name: 'fixture', ...fx });
const real = await loadData(false);
if (real) sets.push({ name: 'real', ...real });

function mutations(a: Action, other: Id, rand: () => number): Action[] {
  const out: Action[] = [];
  const any = a as unknown as Record<string, unknown>;
  out.push({ ...any, bogus: 1 } as unknown as Action);
  out.push({ ...any, t: 'nope' } as unknown as Action);
  if ('unit' in a) { out.push({ ...any, unit: 'nobody' } as unknown as Action); out.push({ ...any, unit: other } as unknown as Action); }
  if (a.t === 'move') out.push({ ...a, to: { x: a.to.x + 50 + Math.floor(rand() * 5), y: a.to.y } });
  if (a.t === 'attack') { out.push({ ...a, target: a.unit }); out.push({ ...a, weapon: 'nope' }); out.push({ ...a, support: a.unit }); }
  if (a.t === 'respond') { out.push({ ...a, kind: 'nope' } as unknown as Action); out.push({ ...a, cover: 'nobody' }); }
  if (a.t === 'launch') out.push({ ...a, to: { x: -1, y: -1 } });
  if (a.t === 'command') out.push({ ...a, pilot: 'nobody' });
  out.push({ t: 'respond', kind: 'guard' }, { t: 'endPhase', extra: true } as unknown as Action, null as unknown as Action, 'wait' as unknown as Action);
  return out;
}

let failures = 0;
let finished = 0;
let capped = 0;
let rejectsChecked = 0;
let steps = 0;
const report = (m: string) => { failures++; if (failures <= 10) console.log('FAIL', m); };
for (let g = 0; g < games; g++) {
  const set = sets[g % sets.length]!;
  const stage = set.data.stages[Math.floor(g / sets.length) % set.data.stages.length]!;
  const rand = mulberry(7000 + g);
  const campaign = engine.newCampaign(set.data, 100 + g);
  let snapshot = '';
  const pol = (d: GameData, s: Parameters<typeof randomPolicy>[1]) => {
    snapshot = JSON.stringify(s);
    return randomPolicy(d, s, rand);
  };
  try {
    const r = playGame(set.data, campaign, stage.id, set.deploy, { player: pol, enemy: pol }, {
      maxTurns: 25, maxSteps: 20000, roundTripEvery: 25,
      onStep: (before, action) => {
        steps++;
        if (JSON.stringify(before) !== snapshot) return 'step mutated its input state';
        if (rand() < 0.3) {
          const legal = engine.legalActions(set.data, before);
          const others = before.units.filter((u) => 'unit' in action && u.id !== (action as { unit: Id }).unit);
          for (const m of mutations(action, others[0]?.id ?? 'x', rand)) {
            if (legal.some((l) => deepEqual(l, m))) continue;
            const res = engine.step(set.data, before, m);
            rejectsChecked++;
            if (res.ok) return `illegal action accepted: ${JSON.stringify(m)}`;
            if (res.state !== before || JSON.stringify(before) !== snapshot) return `rejection changed the state: ${JSON.stringify(m)}`;
          }
        }
        return null;
      },
    });
    if (r.failure) report(`${set.name}/${stage.id} game ${g} (seed ${100 + g}) action ${r.failure.index}: ${r.failure.message}`);
    if (r.over) finished++;
    else if (r.capped) capped++;
  } catch (e) {
    report(`${set.name}/${stage.id} game ${g} threw: ${(e as Error).stack}`);
  }
}
console.log(`action-fuzz: ${games} games over ${sets.map((s) => s.name).join('+')}, ${steps} steps, ${finished} finished, ${capped} stopped by the turn cap (forced lose), ${rejectsChecked} illegal actions rejected`);
if (failures) { console.log(`${failures} failure(s)`); process.exit(1); }
console.log('clean');
