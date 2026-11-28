import { describe, expect, it } from 'vitest';
import { engine } from '../src/engine/index';
import { nextFloat, seedRng } from '../src/engine/rng';
import { enemyPolicy, randomPolicy } from '../src/ai/index';
import { deepEqual } from '../src/engine/core';
import type { Action, GameState } from '../src/engine/types';
import { ALL_DEPLOY } from './fixtures/data';
import { D, ROLLS, U, addFx, attack, clone, exchange, fresh, legal, respond, run, sandbox } from './fixtures/helpers';

function playN(n: number, seed = 3): { start: GameState; actions: Action[]; states: GameState[] } {
  const camp = engine.newCampaign(D, seed);
  let { state } = engine.startStage(D, camp, 's1', ALL_DEPLOY);
  const start = state;
  const actions: Action[] = [];
  const states: GameState[] = [state];
  for (let i = 0; i < n && !state.over; i++) {
    const a = enemyPolicy(D, state);
    const r = engine.step(D, state, a);
    if (!r.ok) throw new Error(r.reason);
    actions.push(a);
    state = r.state;
    states.push(state);
  }
  return { start, actions, states };
}

describe('ENG contract', () => {
  it('ENG-1 step never throws on garbage and returns the same state with a reason', () => {
    const { state } = fresh();
    for (const bad of [null, undefined, 5, 'wait', {}, { t: 'nope' }, { t: 'move' }, { t: 'move', unit: 'u-hero', to: null }, { t: 'attack', unit: 'zzz' }, { t: 'respond' }] as unknown as Action[]) {
      const r = engine.step(D, state, bad);
      expect(r.ok).toBe(false);
      expect(r.state).toBe(state);
      if (!r.ok) expect(r.reason.length).toBeGreaterThan(0);
    }
  });

  it('ENG-1 step does not mutate its input and the result is a new object', () => {
    const { state } = fresh();
    const snap = JSON.stringify(state);
    const r = engine.step(D, state, { t: 'endPhase' });
    expect(JSON.stringify(state)).toBe(snap);
    expect(r.ok && r.state !== state).toBe(true);
  });

  it('ENG-2 legalActions is never empty and endPhase is always legal when nothing is pending', () => {
    const { states } = playN(120);
    for (const s of states) {
      if (s.over) continue;
      const l = legal(s);
      expect(l.length).toBeGreaterThan(0);
      if (!s.pending) expect(l.some((a) => a.t === 'endPhase')).toBe(true);
    }
  });

  it('ENG-2 while an exchange is pending only respond is legal and guard is among them', () => {
    const s = sandbox({ 'u-hero': [4, 5], e1: [5, 5] });
    const pend = run(s, attack('u-hero', 'w-sabre', 'e1')).state;
    expect(pend.pending).not.toBeNull();
    expect(pend.toAct).toBe('enemy');
    const l = legal(pend);
    expect(l.every((a) => a.t === 'respond')).toBe(true);
    expect(l.some((a) => a.t === 'respond' && a.kind === 'guard')).toBe(true);
    expect(l.some((a) => a.t === 'respond' && a.kind === 'counter' && a.weapon === 'w-e-claw')).toBe(true);
  });

  it('ENG-3 step accepts every legal action across sampled states', () => {
    const { states } = playN(60);
    const pend = run(sandbox({ 'u-hero': [4, 5], e1: [5, 5], 'u-medic': [4, 4] }), attack('u-hero', 'w-sabre', 'e1')).state;
    for (const s of [...states.filter((_, i) => i % 6 === 0), pend]) {
      if (s.over) continue;
      for (const a of legal(s)) expect(engine.step(D, s, a).ok, JSON.stringify(a)).toBe(true);
    }
  });

  it('ENG-3 step rejects everything legalActions does not return', () => {
    const { states } = playN(60);
    for (const s of states.filter((_, i) => i % 10 === 0)) {
      if (s.over) continue;
      const l = legal(s);
      for (const a of l.slice(0, 40)) {
        const variants: unknown[] = [{ ...a, extra: 1 }, { ...a, unit: 'nobody' }, { ...a, t: 'nope' }];
        if (a.t === 'move') variants.push({ ...a, to: { x: a.to.x + 40, y: a.to.y } });
        if (a.t === 'attack') variants.push({ ...a, target: a.unit });
        for (const v of variants as Action[]) {
          if (l.some((x) => deepEqual(x, v))) continue;
          const r = engine.step(D, s, v);
          expect(r.ok, JSON.stringify(v)).toBe(false);
          expect(r.state).toBe(s);
        }
      }
      // An action for the wrong side's unit is rejected.
      const foe = s.units.find((u) => u.side !== s.phase && u.gone === 'no')!;
      expect(engine.step(D, s, { t: 'wait', unit: foe.id }).ok).toBe(false);
    }
  });

  it('ENG-4 state is plain JSON: a round trip deep-equals it at every step', () => {
    const { states } = playN(80);
    for (const s of states) expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });

  it('ENG-4 the same seed and action list replay to the same state and events', () => {
    const { start, actions, states } = playN(100, 11);
    let s = clone(start);
    const evA: unknown[] = [];
    for (const a of actions) { const r = engine.step(D, s, a); if (!r.ok) throw new Error(r.reason); s = r.state; evA.push(r.events); }
    expect(s).toEqual(states[states.length - 1]);
    let s2 = clone(start);
    const evB: unknown[] = [];
    for (const a of actions) { const r = engine.step(D, s2, a); if (!r.ok) throw new Error(r.reason); s2 = r.state; evB.push(r.events); }
    expect(evB).toEqual(evA);
    // A different campaign seed gives a different rng stream.
    expect(engine.startStage(D, engine.newCampaign(D, 12), 's1', ALL_DEPLOY).state.rng).not.toEqual(start.rng);
  });

  it('ENG-4 sfc32 is deterministic and stays in [0,1)', () => {
    const a = seedRng(5), b = seedRng(5);
    for (let i = 0; i < 1000; i++) { const x = nextFloat(a); expect(x).toBe(nextFloat(b)); expect(x >= 0 && x < 1).toBe(true); }
    const r: [number, number, number, number] = [...ROLLS.hit];
    expect(nextFloat(r)).toBeCloseTo(0.063005, 5);
    expect(nextFloat(r)).toBeCloseTo(0.529291, 5);
  });

  it('ENG-5 the forecast and the resolved beat share their numbers; hit 100 always hits and 0 always misses', () => {
    const base = sandbox({ 'u-hero': [4, 5], e1: [5, 5] });
    const f = engine.query.forecast(D, base, 'u-hero', 'w-sabre', 'e1', { response: 'guard' });
    for (const rolls of [ROLLS.hit, ROLLS.crit]) {
      const s = clone(base);
      s.rng = [...rolls];
      const { result } = exchange(s, attack('u-hero', 'w-sabre', 'e1'), respond('guard'));
      const b = result.beats[0]!;
      expect(b.hitChance).toBe(f.attack.hit);
      if (b.crit) expect(Math.abs(b.damage - f.attack.damage * 1.5)).toBeLessThanOrEqual(1); else expect(b.damage).toBe(f.attack.damage);
    }
    for (let seed = 1; seed <= 30; seed++) {
      const lock = clone(base); lock.rng = seedRng(seed); addFx(U(lock, 'u-hero'), 'lock');
      expect(engine.query.forecast(D, lock, 'u-hero', 'w-sabre', 'e1').attack.hit).toBe(100);
      expect(exchange(lock, attack('u-hero', 'w-sabre', 'e1'), respond('guard')).result.beats[0]!.outcome).toBe('guarded');
      const slip = clone(base); slip.rng = seedRng(seed); addFx(U(slip, 'e1'), 'slip', 'nextIncoming');
      expect(engine.query.forecast(D, slip, 'u-hero', 'w-sabre', 'e1').attack.hit).toBe(0);
      expect(exchange(slip, attack('u-hero', 'w-sabre', 'e1'), respond('guard')).result.beats[0]!.outcome).toBe('miss');
    }
  });

  it('ENG-6 view returns the state', () => {
    const { state } = fresh();
    expect(engine.view(state, 'enemy')).toEqual(state);
    expect(engine.view(state, 'player')).toEqual(state);
  });

  it('ENG-7 after 400 accepted actions in a phase only endPhase is legal and it works', () => {
    const s = clone(sandbox({ 'u-hero': [4, 5], e1: [9, 5] }));
    s.flags._pa = 400;
    expect(legal(s)).toEqual([{ t: 'endPhase' }]);
    expect(engine.step(D, s, { t: 'wait', unit: 'u-hero' }).ok).toBe(false);
    const r = run(s, { t: 'endPhase' });
    expect(r.state.phase).toBe('enemy');
    expect(r.state.flags._pa).toBe(0);
  });

  it('ENG-7 the counter counts every accepted action in the phase', () => {
    let s = sandbox({ 'u-hero': [4, 5], e1: [9, 5] });
    s = run(s, { t: 'move', unit: 'u-hero', to: { x: 4, y: 4 } }).state;
    s = run(s, { t: 'undoMove', unit: 'u-hero' }).state;
    expect(s.flags._pa).toBe(2);
  });

  it('ENG-4 randomPolicy games are reproducible for a fixed rand source', () => {
    const play = () => {
      let { state } = fresh();
      let n = 0;
      const rnd = () => { n = (n * 1103515245 + 12345) >>> 0; return n / 4294967296; };
      for (let i = 0; i < 150 && !state.over; i++) { const r = engine.step(D, state, randomPolicy(D, state, rnd)); if (!r.ok) throw new Error('bad'); state = r.state; }
      return state;
    };
    expect(play()).toEqual(play());
  });
});

describe('golden turn with a forced RNG', () => {
  // Hero (Vanguard, Hero L1, Fervor 100) hits Grunt e1 (Grunt Pilot L1, Fervor 100) with the Sabre; e1 guards.
  // aim = 90/2+45+50 = 140; dodge = 60/2+30 = 60; hit = 140-60+15 = 95; crit = (80-60)/2+10 = 20.
  // attack = 2600*(100+100)/200 = 2600; defense = 800*(80+100)/200 = 720; base 1880.
  // multipliers: guard 0.6, infight 1.1 -> 1880*0.66 = 1240.8 -> 1241; critical x1.5 -> 1861.
  const mk = (rng: GameState['rng']) => sandbox({ 'u-hero': [4, 5], e1: [5, 5], e2: [10, 5], 'u-medic': [1, 1] }, { rng });

  it('HIT-1 HIT-2 HIT-3 DMG-1 DMG-2 DMG-3 golden: a landed guarded blow', () => {
    const { result, state } = exchange(mk(ROLLS.hit), attack('u-hero', 'w-sabre', 'e1'), respond('guard'));
    const b = result.beats[0]!;
    expect(result.beats).toHaveLength(1);
    expect(b).toMatchObject({ kind: 'attack', actor: 'u-hero', target: 'e1', hitChance: 95, damage: 1241, outcome: 'guarded', crit: false, hpBefore: 3600, hpAfter: 2359, maxHp: 3600, destroyed: false, xp: 10, credits: 0, response: 'guard' });
    expect(b.fervor).toEqual([{ unit: 'u-hero', before: 100, after: 105 }, { unit: 'e1', before: 100, after: 102 }]);
    expect(U(state, 'u-hero')).toMatchObject({ fervor: 105, xpThisStage: 10, done: true, en: 120 });
    expect(U(state, 'e1').hp).toBe(2359);
    expect(state.pending).toBeNull();
    expect(state.toAct).toBe('player');
  });

  it('DMG-4 golden: a critical blow', () => {
    const b = exchange(mk(ROLLS.crit), attack('u-hero', 'w-sabre', 'e1'), respond('guard')).result.beats[0]!;
    expect(b).toMatchObject({ hitChance: 95, damage: 1861, crit: true, outcome: 'guarded', hpAfter: 3600 - 1861 });
  });

  it('HIT-5 golden: a miss costs Fervor and feeds the evader', () => {
    const b = exchange(mk(ROLLS.miss), attack('u-hero', 'w-sabre', 'e1'), respond('guard')).result.beats[0]!;
    expect(b).toMatchObject({ outcome: 'miss', damage: 0, hpAfter: 3600, xp: 0, crit: false });
    expect(b.fervor).toEqual([{ unit: 'u-hero', before: 100, after: 97 }, { unit: 'e1', before: 100, after: 103 }]);
  });

  it('FRV-3 XP-1 XP-3 golden: a kill under lock pays xp, credits and Fervor to the right units', () => {
    const s = mk(ROLLS.hit);
    U(s, 'e1').hp = 1;
    addFx(U(s, 'u-hero'), 'lock');
    const { result, state } = exchange(s, attack('u-hero', 'w-sabre', 'e1'), respond('guard'));
    const b = result.beats[0]!;
    expect(b).toMatchObject({ hitChance: 100, destroyed: true, hpAfter: 0, xp: 40, credits: 300, damage: 1241 });
    expect(b.fervor).toContainEqual({ unit: 'u-hero', before: 100, after: 115 });
    expect(b.fervor).toContainEqual({ unit: 'u-medic', before: 100, after: 101 });
    expect(b.fervor).toContainEqual({ unit: 'e2', before: 100, after: 98 });
    expect(U(state, 'e1').gone).toBe('destroyed');
    expect(U(state, 'u-hero')).toMatchObject({ killsThisStage: 1, xpThisStage: 40 });
    expect(state.creditsEarned).toBe(300);
  });

  it('ENG-5 golden forecast numbers', () => {
    const s = mk(ROLLS.hit);
    const f = engine.query.forecast(D, s, 'u-hero', 'w-sabre', 'e1');
    expect(f.attack).toMatchObject({ hit: 95, damage: 2068, crit: 20, lethal: false, barrier: false });
    expect(f.response).toBe('none');
    expect(engine.query.forecast(D, s, 'u-hero', 'w-sabre', 'e1', { response: 'evade' }).attack.hit).toBe(57);
    expect(engine.query.forecast(D, s, 'u-hero', 'w-sabre', 'e1', { response: 'guard' }).attack.damage).toBe(1241);
    expect(f.counter).toMatchObject({ weapon: 'w-e-claw', hit: 50, damage: 485 });
    expect(f.support).toBeNull();
  });
});
