// Shared by sim, action-fuzz and bench-ai: play whole stages headless and check invariants after every step.
import type { Action, CampaignState, GameData, GameState, Id, Side } from '../src/engine/types';
import { engine, legalActionsForUnit } from '../src/engine/index';
import { mkCtx } from '../src/engine/core';
import { derive, maxResolveOf, fervorCap, pilotsAboard } from '../src/engine/stats';

export type Policy = (data: GameData, state: GameState) => Action;

export interface GameResult {
  over: 'win' | 'lose' | null;
  turns: number;
  steps: number;
  lost: number;
  state: GameState;
  failure?: { index: number; message: string };
  capped?: boolean;
}

export function checkInvariants(data: GameData, s: GameState, done: Map<Id, true> | null = null): string | null {
  const c = mkCtx(data, s);
  const seen = new Map<string, Id>();
  for (const u of s.units) {
    const d = derive(c, u);
    if (!(u.hp >= 0 && u.hp <= d.maxHp)) return `${u.id} hp ${u.hp}/${d.maxHp}`;
    if (!(u.en >= 0 && u.en <= d.maxEn)) return `${u.id} en ${u.en}/${d.maxEn}`;
    if (u.gone === 'destroyed' && u.hp !== 0) return `${u.id} destroyed with hp ${u.hp}`;
    if (u.gone === 'no' && u.hp <= 0) return `${u.id} alive with hp ${u.hp}`;
    for (const w of data.machines[u.machine]!.weapons) {
      if (w.ammo === null) continue;
      const a = u.ammo[w.id];
      if (a === undefined || a < 0 || a > w.ammo) return `${u.id} ammo ${w.id} ${a}`;
    }
    if (u.fervor < data.tuning.fervorMin || u.fervor > fervorCap(c, u)) return `${u.id} fervor ${u.fervor}`;
    for (const p of pilotsAboard(u)) {
      const r = u.resolve[p];
      if (r === undefined || r < 0 || r > maxResolveOf(c, u, p)) return `${u.id} resolve ${p} ${r}`;
    }
    if (u.gone === 'no' && u.dockedIn === null) {
      if (u.pos.x < 0 || u.pos.y < 0 || u.pos.x >= c.stage.width || u.pos.y >= c.stage.height) return `${u.id} off the map`;
      const k = `${u.pos.x},${u.pos.y}`;
      if (seen.has(k)) return `${u.id} and ${seen.get(k)} share ${k}`;
      seen.set(k, u.id);
    }
    if (u.dockedIn !== null) {
      const k = s.units.find((x) => x.id === u.dockedIn);
      if (!k || k.gone !== 'no') return `${u.id} docked in missing carrier`;
    }
  }
  if (!s.over) {
    if (s.pending === null && s.toAct !== s.phase) return 'toAct differs from phase without a pending exchange';
    if (engine.legalActions(data, s).length === 0) return 'legalActions is empty';
    // Done units must not offer anything but commands and launches.
    for (const u of s.units) {
      if (!u.done || u.gone !== 'no' || s.pending || u.side !== s.phase) continue;
      const bad = legalActionsForUnit(data, s, u.id).find((a) => !['command', 'launch'].includes(a.t));
      if (bad) return `done unit ${u.id} may ${bad.t}`;
    }
  }
  void done;
  return null;
}

export interface PlayOpts {
  maxSteps?: number;
  maxTurns?: number;
  invariants?: boolean;
  roundTripEvery?: number;
  onStep?: (before: GameState, action: Action, after: GameState, index: number) => string | null;
}

export function playGame(data: GameData, campaign: CampaignState, stageId: Id, deployed: Id[], policies: Record<Side, Policy>, o: PlayOpts = {}): GameResult {
  const maxSteps = o.maxSteps ?? 6000;
  const maxTurns = o.maxTurns ?? 40;
  let { state } = engine.startStage(data, campaign, stageId, deployed);
  let steps = 0;
  let failure: GameResult['failure'];
  let capped = false;
  const fail = (m: string) => { failure = { index: steps, message: m }; };
  if (o.invariants !== false) { const m = checkInvariants(data, state); if (m) fail(`start: ${m}`); }
  while (!state.over && !failure) {
    if (steps >= maxSteps) { capped = true; fail('stall: step cap'); break; }
    if (state.turn > maxTurns) { capped = true; break; }
    const a = policies[state.toAct](data, state);
    const r = engine.step(data, state, a);
    if (!r.ok) { fail(`policy returned an illegal action ${JSON.stringify(a)}: ${r.reason}`); break; }
    const before = state;
    state = r.state;
    steps++;
    if (o.invariants !== false) {
      const m = checkInvariants(data, state);
      if (m) fail(m);
      if (o.roundTripEvery && steps % o.roundTripEvery === 0 && JSON.stringify(JSON.parse(JSON.stringify(state))) !== JSON.stringify(state)) fail('JSON round trip changed the state');
    }
    if (o.onStep) { const m = o.onStep(before, a, state, steps); if (m) fail(m); }
  }
  const lost = state.units.filter((u) => u.side === 'player' && u.gone === 'destroyed').length;
  return { over: state.over, turns: state.turn, steps, lost, state, failure, capped };
}

/** Small deterministic PRNG for harness choices (not the engine's). */
export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function arg(name: string, def: number): number {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : def;
}
export const flag = (name: string): boolean => process.argv.includes(`--${name}`);

export async function loadData(useFixture: boolean): Promise<{ data: GameData; deploy: Id[] } | null> {
  if (useFixture) {
    const m = await import('../tests/fixtures/data');
    return { data: m.FIXTURE, deploy: m.ALL_DEPLOY };
  }
  try {
    const m = await import('../src/data/index');
    return { data: m.DATA, deploy: m.DATA.startRoster.map((r) => r.unit) };
  } catch (e) {
    console.error('could not import src/data/index:', (e as Error).message);
    return null;
  }
}
