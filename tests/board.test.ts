import { describe, expect, it } from 'vitest';
import { engine } from '../src/engine/index';
import { ALL_DEPLOY } from './fixtures/data';
import { D, U, addFx, clone, cmd, fresh, has, legal, rejects, run, sandbox } from './fixtures/helpers';

const range = (s: ReturnType<typeof sandbox>, id: string) => engine.query.moveRange(D, s, id);
const canReach = (s: ReturnType<typeof sandbox>, id: string, x: number, y: number) => range(s, id).find((r) => r.pos.x === x && r.pos.y === y);

describe('MOVE', () => {
  it('MOVE-1 the board is width by height and distance is Manhattan', () => {
    const s = sandbox({ 'u-hero': [0, 0], e1: [1, 1] });
    expect(engine.query.weapons(D, s, 'u-hero')[0]!.targets).toEqual([]); // diagonal neighbour is distance 2
    expect(range(s, 'u-hero').every((r) => r.pos.x >= 0 && r.pos.y >= 0 && r.pos.x < 12 && r.pos.y < 9)).toBe(true);
    const s2 = sandbox({ 'u-hero': [0, 0], e1: [0, 1] });
    expect(engine.query.weapons(D, s2, 'u-hero')[0]!.targets).toEqual(['e1']);
    rejects(s, { t: 'move', unit: 'u-hero', to: { x: -1, y: 0 } });
    expect(engine.query.areaTiles(D, sandbox({ 'u-bastion': [0, 0] }), 'u-bastion', 'w-lance', 3).length).toBe(0);
  });

  it('MOVE-2 environment: space, air, water, ground', () => {
    const s = sandbox({ 'u-hero': [6, 3], 'u-skyhawk': [4, 4] });
    expect(engine.query.stats(D, s, 'u-hero').env).toBe('water');
    expect(engine.query.stats(D, s, 'u-skyhawk').env).toBe('air');
    U(s, 'u-hero').pos = { x: 4, y: 5 };
    expect(engine.query.stats(D, s, 'u-hero').env).toBe('ground');
    const sp = sandbox({ 'u-hero': [4, 5], 'u-skyhawk': [4, 4] }, { stage: 's2' });
    expect(engine.query.stats(D, sp, 'u-hero').env).toBe('space');
    expect(engine.query.stats(D, sp, 'u-skyhawk').env).toBe('space');
  });

  it('MOVE-3 a unit moves once per phase, up to its move stat; hustle adds 3; parts add their move', () => {
    const s = sandbox({ 'u-hero': [1, 5] });
    expect(engine.query.stats(D, s, 'u-hero').move).toBe(5);
    expect(Math.max(...range(s, 'u-hero').map((r) => r.cost))).toBeLessThanOrEqual(5);
    const m = run(s, { t: 'move', unit: 'u-hero', to: { x: 1, y: 6 } }).state;
    expect(U(m, 'u-hero')).toMatchObject({ moved: true, movedFrom: { x: 1, y: 5 } });
    expect(legal(m).some((a) => a.t === 'move')).toBe(false);
    rejects(m, { t: 'move', unit: 'u-hero', to: { x: 1, y: 7 } });
    const h = run(s, cmd('u-hero', 'pl-hero', 'hustle')).state;
    expect(engine.query.stats(D, h, 'u-hero').move).toBe(8);
    expect(canReach(h, 'u-hero', 8, 5)).toBeTruthy();
    expect(canReach(s, 'u-hero', 8, 5)).toBeFalsy();
    U(s, 'u-hero').parts = ['part-boots'];
    expect(engine.query.stats(D, s, 'u-hero').move).toBe(6);
    // A done unit cannot move.
    const w = run(sandbox({ 'u-hero': [1, 5] }), { t: 'wait', unit: 'u-hero' }).state;
    rejects(w, { t: 'move', unit: 'u-hero', to: { x: 1, y: 6 } });
  });

  it('MOVE-4 terrain costs for ground units, 1 for flyers, impassable tiles for everyone', () => {
    const s = sandbox({ 'u-hero': [4, 2], 'u-skyhawk': [4, 1] });
    expect(canReach(s, 'u-hero', 5, 2)?.cost).toBe(3); // mountain
    expect(canReach(s, 'u-hero', 6, 2)).toBeFalsy(); // 3 + 3 > 5
    expect(canReach(s, 'u-skyhawk', 6, 2)?.cost).toBe(3); // flyers pay 1 per tile (via 4,1 -> 5,1 -> 6,1 -> 6,2)
    expect(canReach(s, 'u-skyhawk', 5, 2)?.cost).toBe(2);
    const w = sandbox({ 'u-hero': [10, 2], 'u-skyhawk': [10, 3] });
    expect(canReach(w, 'u-hero', 11, 2)).toBeFalsy(); // wall
    expect(canReach(w, 'u-skyhawk', 11, 3)).toBeFalsy(); // wall blocks air
    const space = sandbox({ 'u-hero': [4, 5] }, { stage: 's2' });
    expect(canReach(space, 'u-hero', 4, 0)?.cost).toBe(5); // debris and space both cost 1
    expect(canReach(sandbox({ 'u-hero': [5, 4] }), 'u-hero', 6, 4)?.cost).toBe(3); // water
  });

  it('MOVE-5 allies can be passed but not stood on; enemies block; docked and gone units occupy nothing', () => {
    const s = sandbox({ 'u-hero': [1, 4], 'u-medic': [2, 4], e1: [1, 3], e2: [0, 4] });
    expect(canReach(s, 'u-hero', 2, 4)).toBeFalsy();
    expect(canReach(s, 'u-hero', 3, 4)).toBeTruthy(); // through the ally
    expect(canReach(s, 'u-hero', 1, 3)).toBeFalsy();
    expect(engine.query.path(D, s, 'u-hero', { x: 3, y: 4 }).some((p) => p.x === 1 && p.y === 3)).toBe(false);
    U(s, 'e1').gone = 'destroyed';
    expect(canReach(s, 'u-hero', 1, 3)).toBeTruthy();
    const t = sandbox({ 'u-hero': [1, 5], 'u-carrier': [2, 6], 'u-skyhawk': null });
    expect(U(t, 'u-skyhawk').dockedIn).toBe('u-carrier');
    expect(canReach(t, 'u-hero', 2, 6)).toBeFalsy(); // the carrier itself
    expect(engine.query.path(D, t, 'u-hero', { x: 3, y: 6 }).length).toBeGreaterThan(0);
  });

  it('MOVE-6 undoMove restores the position only, and is not legal after acting', () => {
    const s = sandbox({ 'u-hero': [4, 5], e1: [6, 5] });
    const m = run(s, { t: 'move', unit: 'u-hero', to: { x: 5, y: 5 } }).state;
    expect(has(m, { t: 'undoMove', unit: 'u-hero' })).toBe(true);
    const u = run(m, { t: 'undoMove', unit: 'u-hero' }).state;
    expect(u.units).toEqual(s.units);
    const c = run(m, cmd('u-hero', 'pl-hero', 'lock')).state;
    expect(has(c, { t: 'undoMove', unit: 'u-hero' })).toBe(false);
    rejects(c, { t: 'undoMove', unit: 'u-hero' });
    const w = run(m, { t: 'wait', unit: 'u-hero' }).state;
    expect(has(w, { t: 'undoMove', unit: 'u-hero' })).toBe(false);
    rejects(s, { t: 'undoMove', unit: 'u-hero' }); // never moved
    // someone standing on the old tile blocks the undo
    const blocked = clone(m);
    U(blocked, 'e1').pos = { x: 4, y: 5 };
    expect(has(blocked, { t: 'undoMove', unit: 'u-hero' })).toBe(false);
  });

  it('MOVE-7 after moving only postMove weapons, abilities, commands and wait remain; wait marks done', () => {
    const s = sandbox({ 'u-hero': [3, 5], e1: [6, 5] });
    const m = run(s, { t: 'move', unit: 'u-hero', to: { x: 5, y: 5 } }).state;
    const st = engine.query.weapons(D, m, 'u-hero');
    expect(st.find((x) => x.weapon === 'w-sabre')!.usable).toBe(true);
    expect(st.find((x) => x.weapon === 'w-rifle')!.reason).toBe('cannot fire after moving');
    expect(has(m, { t: 'attack', unit: 'u-hero', weapon: 'w-sabre', target: 'e1', support: null })).toBe(true);
    expect(has(m, { t: 'attack', unit: 'u-hero', weapon: 'w-rifle', target: 'e1', support: null })).toBe(false);
    const w = run(m, { t: 'wait', unit: 'u-hero' }).state;
    expect(U(w, 'u-hero').done).toBe(true);
    expect(legal(w).filter((a) => a.t !== 'endPhase').every((a) => a.t === 'command')).toBe(true);
  });
});

describe('TURN', () => {
  it('TURN-1 a turn is the player phase then the enemy phase and turn 1 starts with the player', () => {
    const { state, events } = fresh();
    expect(state).toMatchObject({ turn: 1, phase: 'player', toAct: 'player' });
    expect(events[0]).toEqual({ t: 'phase', side: 'player', turn: 1 });
  });

  it('TURN-4 endPhase passes play to the other side and the turn rises after the enemy phase', () => {
    let s = sandbox({ 'u-hero': [1, 5], e1: [9, 5] });
    s = run(s, { t: 'endPhase' }).state;
    expect(s).toMatchObject({ phase: 'enemy', toAct: 'enemy', turn: 1 });
    const r = run(s, { t: 'endPhase' });
    expect(r.state).toMatchObject({ phase: 'player', toAct: 'player', turn: 2 });
    expect(r.events[0]).toEqual({ t: 'phase', side: 'player', turn: 2 });
    rejects(sandbox({ 'u-hero': [1, 5], e1: [9, 5] }), { t: 'wait', unit: 'e1' }); // not your phase
  });

  it('TURN-2 terrain regen, ability regen, dock regen and the per-phase reset', () => {
    let s = sandbox({ 'u-hero': [0, 4], 'u-carrier': [2, 6], 'u-medic': [3, 6], 'u-skyhawk': null, e1: [9, 5] });
    const hero = U(s, 'u-hero'); hero.hp = 1000; hero.en = 10;
    U(s, 'u-carrier').en = 100;
    U(s, 'u-medic').hp = 1000;
    const sky = U(s, 'u-skyhawk'); sky.hp = 1000; sky.en = 10; sky.ammo['w-missiles'] = 0;
    s = run(s, { t: 'move', unit: 'u-medic', to: { x: 3, y: 5 } }).state;
    s = run(s, { t: 'wait', unit: 'u-hero' }).state;
    s = run(s, { t: 'endPhase' }).state;
    const r = run(s, { t: 'endPhase' });
    s = r.state;
    expect(U(s, 'u-hero')).toMatchObject({ hp: 2040, en: 10 + 24, done: false, moved: false, movedFrom: null });
    expect(U(s, 'u-carrier').en).toBe(120); // regenEn 10% of 200
    expect(U(s, 'u-medic').hp).toBe(1000 + 180); // regenHp 5% of 3600
    expect(U(s, 'u-skyhawk')).toMatchObject({ hp: 1950, en: 35, dockedIn: 'u-carrier' });
    expect(U(s, 'u-skyhawk').ammo['w-missiles']).toBe(6);
    expect(r.events.filter((e) => e.t === 'healed').map((e) => e.t === 'healed' && e.cause).sort()).toEqual(['dock', 'regen', 'regen', 'terrain'].sort());
  });

  it('TURN-2 stage events with atPhaseStart wait for that side, and the support counters reset', () => {
    let { state: s } = fresh();
    s = run(s, { t: 'endPhase' }).state; // enemy phase, turn 1
    expect(s.units.some((u) => u.id === 'g-guest')).toBe(false);
    s = run(s, { t: 'endPhase' }).state; // player phase, turn 2
    expect(s.units.some((u) => u.id === 'g-guest')).toBe(false);
    U(s, 'u-skyhawk').supportAttacksLeft = 0;
    const r = run(s, { t: 'endPhase' }); // enemy phase, turn 2
    expect(r.events.some((e) => e.t === 'spawned' && e.units.includes('g-guest'))).toBe(true);
    s = run(r.state, { t: 'endPhase' }).state;
    expect(U(s, 'u-skyhawk').supportAttacksLeft).toBe(1);
  });

  it('TURN-3 phaseEnd effects end with the owner phase; read ends with the applier phase; brace lasts through the enemy phase', () => {
    let s = sandbox({ 'u-hero': [1, 5], 'u-medic': [2, 5], e1: [9, 5] });
    addFx(U(s, 'u-hero'), 'lock');
    addFx(U(s, 'u-hero'), 'hustle');
    addFx(U(s, 'e1'), 'read', 'phaseEnd', 'player');
    s = run(s, cmd('u-hero', 'pl-hero', 'brace')).state;
    expect(U(s, 'u-hero').effects.filter((e) => e.kind === 'brace')).toHaveLength(2);
    s = run(s, { t: 'endPhase' }).state;
    expect(U(s, 'u-hero').effects.map((e) => e.kind).sort()).toEqual(['brace']);
    expect(U(s, 'e1').effects).toEqual([]);
    s = run(s, { t: 'endPhase' }).state; // enemy phase ends, still braced for the player's phase
    expect(U(s, 'u-hero').effects.map((e) => e.kind)).toEqual(['brace']);
    s = run(s, { t: 'endPhase' }).state;
    expect(U(s, 'u-hero').effects).toEqual([]);
  });

  it('TURN-5 events fire once, in order, after every action and chain; win is checked before lose', () => {
    let { state: s } = fresh();
    s = run(s, { t: 'endPhase' }).state;
    const r = run(s, { t: 'endPhase' });
    expect(r.state.fired).toContain('ev-turn2');
    const again = run(r.state, { t: 'endPhase' });
    expect(again.events.filter((e) => e.t === 'story')).toEqual([]);
    expect(again.state.fired.filter((x) => x === 'ev-turn2')).toHaveLength(1);
    // chain: reinforcements set a flag, which fires the next event in the same settle
    let t = r.state;
    for (let i = 0; i < 2; i++) t = run(t, { t: 'endPhase' }).state;
    const third = run(t, { t: 'endPhase' });
    expect(third.state.turn).toBe(3);
    expect(third.state.fired.indexOf('ev-reinf')).toBeLessThan(third.state.fired.indexOf('ev-chain'));
    const w = sandbox({ 'u-hero': [1, 5], e1: [9, 5] });
    w.win = { kind: 'all', conds: [] };
    w.lose = { kind: 'all', conds: [] };
    const o = run(w, { t: 'wait', unit: 'u-hero' });
    expect(o.state.over).toBe('win');
    expect(o.events.at(-1)).toEqual({ t: 'over', result: 'win' });
    expect(legal(o.state)).toEqual([]);
    rejects(o.state, { t: 'endPhase' });
  });
});

describe('STAT', () => {
  it('STAT-1 machine stats are definition plus upgrades plus parts; weapon power adds the upgrade step', () => {
    const s = sandbox({ 'u-hero': [1, 5] });
    const u = U(s, 'u-hero');
    expect(engine.query.stats(D, s, 'u-hero')).toMatchObject({ maxHp: 5200, maxEn: 120, armor: 1100, mobility: 40, targeting: 45, move: 5 });
    u.upgrades = { hp: 2, en: 1, armor: 1, mobility: 1, targeting: 2, weapons: 2 };
    u.parts = ['part-armor', 'part-scope'];
    expect(engine.query.stats(D, s, 'u-hero')).toMatchObject({ maxHp: 5200 + 600 + 300, maxEn: 130, armor: 1100 + 40 + 100, mobility: 43, targeting: 45 + 6 + 10 });
    expect(engine.query.weapons(D, s, 'u-hero').find((w) => w.weapon === 'w-sabre')!.power).toBe(2600 + 200);
  });

  it('STAT-2 pilot stats grow per level plus bought bonus; max Resolve grows; enemies use the placement level', () => {
    const s = sandbox({ 'u-hero': [1, 5], e2: [9, 5] });
    expect(engine.query.stats(D, s, 'u-hero')).toMatchObject({ level: 1, maxResolve: 100, pilot: { melee: 100, ranged: 90, defense: 90, skill: 80, evade: 80, hit: 90 } });
    U(s, 'u-hero').level = 4;
    s.campaign.pilots['pl-hero']!.bonus.melee = 5;
    expect(engine.query.stats(D, s, 'u-hero')).toMatchObject({ level: 4, maxResolve: 115, pilot: { melee: 100 + 6 + 5, skill: 83 } });
    expect(engine.query.stats(D, s, 'e2')).toMatchObject({ level: 2, pilot: { melee: 82, hit: 71 } });
  });

  it('STAT-3 a unit starts a stage at full HP, EN, ammo and Resolve', () => {
    const { state } = fresh();
    for (const u of state.units) {
      const d = engine.query.stats(D, state, u.id);
      expect(u.hp).toBe(d.maxHp);
      expect(u.en).toBe(d.maxEn);
      for (const w of D.machines[u.machine]!.weapons) if (w.ammo !== null) expect(u.ammo[w.id]).toBe(w.ammo);
      expect(Object.keys(u.resolve).sort()).toEqual([u.pilot, ...u.subPilots].sort());
      for (const p of [u.pilot, ...u.subPilots]) expect(u.resolve[p]).toBeGreaterThan(0);
    }
    expect(U(state, 'u-carrier').resolve).toEqual({ 'pl-cap': 100, 'pl-sub1': 100, 'pl-sub2': 100 });
    expect(state.units.map((u) => u.id)).toContain('u-skyhawk');
    void ALL_DEPLOY;
  });
});
