// Test helpers: build states on the fixture, edit them as plain JSON, step with assertions.
import { expect } from 'vitest';
import { engine } from '../../src/engine/index';
import type { Action, GameEvent, GameState, Id, Unit } from '../../src/engine/types';
import { ALL_DEPLOY, FIXTURE } from './data';

export const D = FIXTURE;
export const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

export function fresh(stage = 's1', deploy: Id[] = ALL_DEPLOY, seed = 1): { state: GameState; events: GameEvent[] } {
  return engine.startStage(D, engine.newCampaign(D, seed), stage, deploy);
}

export const U = (s: GameState, id: Id): Unit => {
  const u = s.units.find((x) => x.id === id);
  if (!u) throw new Error(`no unit ${id}`);
  return u;
};

export const ROLLS = {
  /** First two rolls: 0.0630 then 0.5293 (a hit below 95, no crit at 20). */
  hit: [1074515795, 1449623916, 1296543226, 2041432051] as [number, number, number, number],
  /** 0.5593 then 0.1144 (a hit under 95 and a crit at 20). */
  crit: [1279470033, 640130233, 1838653020, 482443710] as [number, number, number, number],
  /** 0.9838 (misses anything under 98). */
  miss: [1651666197, 4039524071, 3106721910, 2829149848] as [number, number, number, number],
};

/** A copy of a fresh stage reduced to the listed units at the listed tiles; no stage event or condition can interfere. */
export function sandbox(keep: Record<Id, [number, number] | null>, o: { stage?: string; phase?: 'player' | 'enemy'; rng?: GameState['rng']; level?: Record<Id, number> } = {}): GameState {
  const { state } = fresh(o.stage ?? 's1');
  const s = clone(state);
  s.units = s.units.filter((u) => u.id in keep);
  for (const u of s.units) {
    const p = keep[u.id];
    if (p) { u.pos = { x: p[0], y: p[1] }; u.dockedIn = null; }
    if (o.level?.[u.id]) u.level = o.level[u.id]!;
  }
  s.win = { kind: 'flag', flag: 'never' };
  s.lose = { kind: 'flag', flag: 'never' };
  s.fired = D.stages.flatMap((st) => st.events.map((e) => e.id));
  s.phase = o.phase ?? 'player';
  s.toAct = s.phase;
  if (o.rng) s.rng = [...o.rng];
  return s;
}

export function run(s: GameState, a: Action): { state: GameState; events: GameEvent[] } {
  const before = JSON.stringify(s);
  const r = engine.step(D, s, a);
  expect(JSON.stringify(s), 'step must not mutate its input').toBe(before);
  if (!r.ok) throw new Error(`rejected ${JSON.stringify(a)}: ${r.reason}`);
  return { state: r.state, events: r.events };
}
export const rejects = (s: GameState, a: Action): string => {
  const r = engine.step(D, s, a);
  expect(r.ok).toBe(false);
  expect(r.state).toBe(s);
  return r.ok ? '' : r.reason;
};

/** Declares an attack and answers it; returns the resolved exchange. */
export function exchange(s: GameState, atk: Extract<Action, { t: 'attack' }>, resp: Extract<Action, { t: 'respond' }>) {
  const a = run(s, atk);
  expect(a.state.pending).not.toBeNull();
  const b = run(a.state, resp);
  const ev = b.events.find((e) => e.t === 'exchange');
  if (!ev || ev.t !== 'exchange') throw new Error('no exchange event');
  return { state: b.state, events: b.events, result: ev.result, pendingState: a.state };
}

export const attack = (unit: Id, weapon: Id, target: Id, support: Id | null = null): Extract<Action, { t: 'attack' }> => ({ t: 'attack', unit, weapon, target, support });
export const respond = (kind: 'counter' | 'guard' | 'evade', weapon?: Id, cover?: Id): Extract<Action, { t: 'respond' }> => {
  const a: Extract<Action, { t: 'respond' }> = { t: 'respond', kind };
  if (weapon) a.weapon = weapon;
  if (cover) a.cover = cover;
  return a;
};
export const legal = (s: GameState): Action[] => engine.legalActions(D, s);
export const has = (s: GameState, a: Action): boolean => {
  const k = JSON.stringify(a);
  return legal(s).some((x) => JSON.stringify(x) === k);
};
export const cmd = (unit: Id, pilot: Id, command: Extract<Action, { t: 'command' }>['command'], target?: Id): Action => {
  const a: Extract<Action, { t: 'command' }> = { t: 'command', unit, pilot, command };
  if (target) a.target = target;
  return a;
};
export const addFx = (u: Unit, kind: Unit['effects'][number]['kind'], until: Unit['effects'][number]['until'] = 'phaseEnd', by: 'player' | 'enemy' = u.side): void => {
  u.effects.push({ kind, until, by });
};
