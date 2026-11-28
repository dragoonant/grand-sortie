import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { autoPlayer, enemyPolicy, randomPolicy } from '../src/ai/index';
import { engine } from '../src/engine/index';
import type { Action, GameState } from '../src/engine/types';
import { ALL_DEPLOY } from './fixtures/data';
import { D, ROLLS, U, addFx, attack, clone, fresh, legal, run, sandbox } from './fixtures/helpers';

const E = (s: GameState) => enemyPolicy(D, s);
const enemyWorld = (keep: Record<string, [number, number] | null>, o = {}) => sandbox(keep, { phase: 'enemy', ...o });
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

describe('AI', () => {
  it('AI-1 the policies only use view, legalActions and query through the engine entry point, and src/engine and src/ai stay free of DOM, PixiJS and React', () => {
    const ai = readFileSync('src/ai/index.ts', 'utf8');
    const imports = [...ai.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
    expect(imports.every((i) => i === '../engine/index' || i === '../engine/types')).toBe(true);
    const files = [...readdirSync('src/engine').map((f) => `src/engine/${f}`), 'src/ai/index.ts'];
    for (const f of files) {
      const src = readFileSync(f, 'utf8');
      expect(src, f).not.toMatch(/from '(react|pixi\.js|pixi-filters|howler|zustand)/);
      expect(src, f).not.toMatch(/\b(document|window)\./);
    }
    const { state } = fresh();
    const snap = JSON.stringify(state);
    E(state);
    autoPlayer(D, state);
    expect(JSON.stringify(state)).toBe(snap);
  });

  it('AI-2 units act lowest HP percent first', () => {
    const s = enemyWorld({ 'u-hero': [4, 5], 'u-medic': [4, 8], e1: [5, 5], e2: [5, 8] });
    U(s, 'e1').hp = 3600; U(s, 'e2').hp = 1800;
    expect((E(s) as { unit: string }).unit).toBe('e2');
    U(s, 'e1').hp = 900;
    expect((E(s) as { unit: string }).unit).toBe('e1');
  });

  it('AI-2 prefers a lethal target over a bigger non-lethal one', () => {
    const s = enemyWorld({ 'u-hero': [4, 5], 'u-medic': [6, 5], e1: [5, 5] });
    addFx(U(s, 'e1'), 'lock');
    U(s, 'u-medic').hp = 100;
    const a = E(s) as Extract<Action, { t: 'attack' }>;
    expect(a).toMatchObject({ t: 'attack', unit: 'e1', target: 'u-medic' });
    U(s, 'u-medic').hp = 3600;
    expect((E(s) as { target?: string }).target).not.toBeUndefined();
  });

  it('AI-2 with no positive attack, advance moves toward the nearest player unit', () => {
    const s = enemyWorld({ 'u-hero': [0, 5], e1: [9, 5], 'u-medic': [0, 8] });
    const a = E(s) as Extract<Action, { t: 'move' }>;
    expect(a.t).toBe('move');
    expect(a.unit).toBe('e1');
    expect(dist(a.to, { x: 0, y: 5 })).toBeLessThan(dist({ x: 9, y: 5 }, { x: 0, y: 5 }));
    // after moving, with nothing to hit, the unit waits
    const m = run(s, a).state;
    expect(E(m)).toEqual({ t: 'wait', unit: 'e1' });
  });

  it('AI-2 hold and guardian stay unless a player unit is within move + 4; target-carrier heads for the carrier', () => {
    const far = enemyWorld({ 'u-hero': [0, 5], e3: [10, 5] });
    expect(E(far)).toEqual({ t: 'wait', unit: 'e3' });
    const near = enemyWorld({ 'u-hero': [4, 5], e3: [10, 5] }); // distance 6 <= 4 + 4
    expect(E(near)).toMatchObject({ t: 'move', unit: 'e3' });
    const guard = enemyWorld({ 'u-hero': [0, 5], e5: [10, 7] });
    expect(E(guard)).toEqual({ t: 'wait', unit: 'e5' });
    const s = sandbox({ 'u-hero': [5, 3], 'u-carrier': [1, 7], b1: [9, 3] }, { stage: 's2', phase: 'enemy' });
    // the carrier at (1,7) is far; the boss steers toward it even though the hero is nearer
    const a = E(s) as Extract<Action, { t: 'move' }>;
    expect(a.t).toBe('move');
    expect(dist(a.to, { x: 1, y: 7 })).toBeLessThan(dist({ x: 9, y: 3 }, { x: 1, y: 7 }));
  });

  it('AI-3 names a support attacker whenever one is available', () => {
    const s = enemyWorld({ 'u-medic': [4, 5], e1: [5, 5], e4: [5, 4] });
    addFx(U(s, 'e1'), 'lock');
    expect(E(s)).toMatchObject({ t: 'attack', unit: 'e1', target: 'u-medic', support: 'e4' });
  });

  it('AI-3 lock before an attack under 60% hit, then surge when it makes the attack lethal, then the attack', () => {
    let s = enemyWorld({ 'u-medic': [4, 5], e1: [5, 5] });
    U(s, 'u-medic').hp = 1000;
    const first = E(s);
    expect(first).toMatchObject({ t: 'command', unit: 'e1', command: 'lock' });
    s = run(s, first).state;
    const second = E(s);
    expect(second).toMatchObject({ t: 'command', command: 'surge' });
    s = run(s, second).state;
    expect(E(s)).toMatchObject({ t: 'attack', unit: 'e1', target: 'u-medic' });
  });

  it('AI-3 brace below 35% HP and secondWind below 30%', () => {
    const s = enemyWorld({ 'u-hero': [9, 1], e1: [5, 5] });
    U(s, 'e1').hp = 1100; // 30.6%
    expect(E(s)).toMatchObject({ t: 'command', command: 'brace' });
    U(s, 'e1').hp = 800; // 22%
    expect(E(s)).toMatchObject({ t: 'command', command: 'secondWind' });
    U(s, 'e1').hp = 2000;
    expect(E(s).t).not.toBe('command');
  });

  it('AI-4 counters when the blow is not lethal, picking the counter weapon with the best expected damage', () => {
    const s = sandbox({ 'u-skyhawk': [4, 5], e1: [6, 5] }, { phase: 'enemy', rng: ROLLS.hit });
    const p = run(s, attack('e1', 'w-e-rifle', 'u-skyhawk')).state;
    const a = E(p) as Extract<Action, { t: 'respond' }>;
    expect(a).toMatchObject({ t: 'respond', kind: 'counter' });
    const exp = (w: string) => { const f = engine.query.forecast(D, p, 'u-skyhawk', w, 'e1').attack; return f.damage * f.hit / 100; };
    expect(a.weapon).toBe(exp('w-missiles') >= exp('w-minigun') ? 'w-missiles' : 'w-minigun');
  });

  it('AI-4 a lethal blow is evaded when that drops the hit chance under 60, else guarded; a lethal counter is taken', () => {
    const s = sandbox({ 'u-hero': [4, 5], e1: [5, 5] }, { phase: 'enemy' });
    U(s, 'u-hero').hp = 1;
    U(s, 'e1').hp = 3600;
    expect(E(run(s, attack('e1', 'w-e-claw', 'u-hero')).state)).toEqual({ t: 'respond', kind: 'evade' });
    const l = clone(s);
    addFx(U(l, 'e1'), 'lock');
    expect(E(run(l, attack('e1', 'w-e-claw', 'u-hero')).state)).toEqual({ t: 'respond', kind: 'guard' });
    U(s, 'e1').hp = 1;
    expect(E(run(s, attack('e1', 'w-e-claw', 'u-hero')).state)).toMatchObject({ t: 'respond', kind: 'counter', weapon: 'w-sabre' });
  });

  it('AI-4 asks for cover when the blow would be lethal and a coverer survives it', () => {
    const s = sandbox({ 'u-hero': [4, 5], 'u-medic': [4, 6], e1: [5, 5] }, { phase: 'enemy' });
    U(s, 'u-hero').hp = 1;
    const a = E(run(s, attack('e1', 'w-e-claw', 'u-hero')).state);
    expect(a).toMatchObject({ t: 'respond', cover: 'u-medic' });
    U(s, 'u-medic').hp = 1; // it would not survive
    expect((E(run(s, attack('e1', 'w-e-claw', 'u-hero')).state) as { cover?: string }).cover).toBeUndefined();
  });

  it('AI-5 the AI always ends its phase and never returns an illegal action', () => {
    let s = fresh().state;
    s = run(s, { t: 'endPhase' }).state;
    let n = 0;
    let last: Action | null = null;
    while (s.phase === 'enemy' && n++ < 300) {
      const a = E(s);
      expect(legal(s).some((x) => JSON.stringify(x) === JSON.stringify(a)), JSON.stringify(a)).toBe(true);
      s = run(s, a).state;
      last = a;
      while (s.pending) s = run(s, E(s)).state; // answered by the other side's policy
    }
    expect(s.phase).toBe('player');
    expect(last).toEqual({ t: 'endPhase' });
  });

  it('AI-5 randomPolicy picks uniformly among the legal actions', () => {
    const { state } = fresh();
    const l = legal(state);
    const picks = new Set<string>();
    let n = 7;
    const rnd = () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
    for (let i = 0; i < 400; i++) {
      const a = randomPolicy(D, state, rnd);
      expect(l.some((x) => JSON.stringify(x) === JSON.stringify(a))).toBe(true);
      picks.add(JSON.stringify(a));
    }
    expect(picks.size).toBeGreaterThan(l.length * 0.6);
    expect(randomPolicy(D, state, () => 0)).toEqual(l[0]);
    expect(randomPolicy(D, state, () => 0.999999)).toEqual(l[l.length - 1]);
  });

  it('AI-6 autoPlayer plays the player side and a whole stage runs to an end with legal actions only', () => {
    const { state } = fresh();
    expect(legal(state).some((x) => JSON.stringify(x) === JSON.stringify(autoPlayer(D, state)))).toBe(true);
    for (const stage of ['s1', 's2']) {
      let s = engine.startStage(D, engine.newCampaign(D, 9), stage, ALL_DEPLOY).state;
      let n = 0;
      while (!s.over && n++ < 4000 && s.turn <= 30) {
        const a = s.toAct === 'player' ? autoPlayer(D, s) : enemyPolicy(D, s);
        const r = engine.step(D, s, a);
        if (!r.ok) throw new Error(`${stage}: ${r.reason}`);
        s = r.state;
      }
      expect(n).toBeLessThan(4000);
      expect(s.over !== null || s.turn > 30).toBe(true);
    }
  });
});
