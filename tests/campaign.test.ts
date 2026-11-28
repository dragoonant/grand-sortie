import { describe, expect, it } from 'vitest';
import { engine } from '../src/engine/index';
import type { CampaignState, Cond, GameState } from '../src/engine/types';
import { ALL_DEPLOY } from './fixtures/data';
import { D, ROLLS, U, addFx, attack, clone, exchange, fresh, has, respond, run, sandbox } from './fixtures/helpers';

const winAfterWait = (cond: Cond, mutate: (s: GameState) => void = () => {}): GameState['over'] => {
  const s = sandbox({ 'u-hero': [4, 5], 'u-medic': [1, 1], e1: [9, 5], e2: [10, 5] });
  mutate(s);
  s.win = cond;
  return run(s, { t: 'wait', unit: 'u-hero' }).state.over;
};

describe('TURN-5 conditions', () => {
  it('TURN-5 allEnemiesDown counts destroyed and retreated units', () => {
    expect(winAfterWait({ kind: 'allEnemiesDown' })).toBeNull();
    expect(winAfterWait({ kind: 'allEnemiesDown' }, (s) => { U(s, 'e1').gone = 'destroyed'; U(s, 'e2').gone = 'retreated'; })).toBe('win');
  });
  it('TURN-5 unitDown means destroyed, unitGone means destroyed or retreated', () => {
    const down: Cond = { kind: 'unitDown', unit: 'e1' };
    const gone: Cond = { kind: 'unitGone', unit: 'e1' };
    expect(winAfterWait(down, (s) => { U(s, 'e1').gone = 'retreated'; })).toBeNull();
    expect(winAfterWait(gone, (s) => { U(s, 'e1').gone = 'retreated'; })).toBe('win');
    expect(winAfterWait(down, (s) => { U(s, 'e1').gone = 'destroyed'; })).toBe('win');
  });
  it('RULING a condition naming a unit not placed yet is false; anyPlayerDown ignores unplaced ids', () => {
    for (const c of [{ kind: 'unitDown', unit: 'nobody' }, { kind: 'unitGone', unit: 'nobody' }, { kind: 'hpBelowPct', unit: 'nobody', pct: 100 }, { kind: 'unitAt', unit: 'nobody', x: 0, y: 0, r: 99 }, { kind: 'anyPlayerDown', units: ['nobody'] }] as Cond[]) {
      expect(winAfterWait(c)).toBeNull();
    }
    expect(winAfterWait({ kind: 'not', cond: { kind: 'unitDown', unit: 'nobody' } })).toBe('win');
  });
  it('TURN-5 anyPlayerDown with ids or any player when empty; turnReached; flag; all, any, not', () => {
    expect(winAfterWait({ kind: 'anyPlayerDown', units: ['u-hero'] }, (s) => { U(s, 'u-medic').gone = 'destroyed'; })).toBeNull();
    expect(winAfterWait({ kind: 'anyPlayerDown', units: ['u-medic'] }, (s) => { U(s, 'u-medic').gone = 'destroyed'; })).toBe('win');
    expect(winAfterWait({ kind: 'anyPlayerDown', units: [] }, (s) => { U(s, 'u-medic').gone = 'destroyed'; })).toBe('win');
    expect(winAfterWait({ kind: 'turnReached', turn: 1 })).toBe('win');
    expect(winAfterWait({ kind: 'turnReached', turn: 2 })).toBeNull();
    expect(winAfterWait({ kind: 'flag', flag: 'x' })).toBeNull();
    expect(winAfterWait({ kind: 'flag', flag: 'x' }, (s) => { s.flags.x = 1; })).toBe('win');
    expect(winAfterWait({ kind: 'all', conds: [{ kind: 'turnReached', turn: 1 }, { kind: 'flag', flag: 'x' }] })).toBeNull();
    expect(winAfterWait({ kind: 'any', conds: [{ kind: 'turnReached', turn: 1 }, { kind: 'flag', flag: 'x' }] })).toBe('win');
  });
  it('TURN-5 unitAt for a unit id or any player, within r; hpBelowPct is strict', () => {
    expect(winAfterWait({ kind: 'unitAt', unit: 'u-hero', x: 5, y: 5, r: 1 })).toBe('win');
    expect(winAfterWait({ kind: 'unitAt', unit: 'u-hero', x: 8, y: 5, r: 1 })).toBeNull();
    expect(winAfterWait({ kind: 'unitAt', unit: 'anyPlayer', x: 1, y: 2, r: 1 })).toBe('win');
    expect(winAfterWait({ kind: 'hpBelowPct', unit: 'e1', pct: 50 }, (s) => { U(s, 'e1').hp = 1799; })).toBe('win');
    expect(winAfterWait({ kind: 'hpBelowPct', unit: 'e1', pct: 50 }, (s) => { U(s, 'e1').hp = 1800; })).toBeNull();
  });
  it('TURN-5 losing every player unit loses the stage', () => {
    const s = sandbox({ 'u-hero': [4, 5], e1: [9, 5] });
    s.lose = { kind: 'flag', flag: 'never' };
    U(s, 'u-hero').gone = 'destroyed';
    expect(run(s, { t: 'endPhase' }).state.over).toBe('lose');
  });
});

describe('stage events', () => {
  it('TURN-5 every effect kind fires in the fixture stage: story, spawn, setFlag, objective, fervor, grantPart, grantCredits, removeUnit, joinRoster', () => {
    let { state: s, events } = fresh();
    expect(events.some((e) => e.t === 'story' && e.scene === 'fx-intro')).toBe(true);
    let r = run(s, { t: 'endPhase' }); r = run(r.state, { t: 'endPhase' }); // turn 2, player phase
    expect(r.events.filter((e) => e.t === 'story')).toEqual([{ t: 'story', scene: 'fx-turn2' }]);
    expect(U(r.state, 'u-hero').fervor).toBe(105);
    expect(U(r.state, 'e1').fervor).toBe(100);
    r = run(r.state, { t: 'endPhase' }); // enemy phase turn 2
    expect(r.events).toContainEqual({ t: 'spawned', units: ['g-guest'] });
    expect(r.events).toContainEqual({ t: 'joined', unit: 'g-guest' });
    expect(r.events).toContainEqual({ t: 'granted', credits: 0, part: 'part-scope' });
    expect(r.events).toContainEqual({ t: 'granted', credits: 500, part: null });
    expect(r.state).toMatchObject({ creditsEarned: 500, partsEarned: ['part-scope'], joined: ['g-guest'] });
    expect(U(r.state, 'g-guest')).toMatchObject({ side: 'player', level: 1 }); // average roster level, no record
    r = run(r.state, { t: 'endPhase' }); // turn 3 player phase
    expect(r.events).toContainEqual({ t: 'spawned', units: ['e6', 'e7'] });
    expect(r.events).toContainEqual({ t: 'objective', text: 'Reinforcements have arrived. Destroy them all.' });
    expect(r.state.objectiveText).toBe('Reinforcements have arrived. Destroy them all.');
    expect(r.state.flags.reinf).toBe(1);
    expect(r.state.creditsEarned).toBe(600);
    s = clone(r.state);
    U(s, 'e5').hp = 1000;
    const leave = run(s, { t: 'wait', unit: 'u-hero' });
    expect(leave.events).toContainEqual({ t: 'removed', unit: 'e5' });
    expect(U(leave.state, 'e5').gone).toBe('retreated');
    expect(leave.events.some((e) => e.t === 'story' && e.scene === 'fx-leave')).toBe(true);
  });

  it('TURN-5 a spawn onto an occupied tile uses the nearest free tile the unit can stand on', () => {
    const { state } = fresh();
    const s = clone(state);
    s.turn = 2; s.phase = 'player'; s.toAct = 'player';
    const hero = U(s, 'u-hero');
    hero.pos = { x: 10, y: 0 };
    s.turn = 3;
    const r = run(s, { t: 'endPhase' });
    const e6 = U(r.state, 'e6');
    expect(e6.pos).not.toEqual({ x: 10, y: 0 });
    expect(Math.abs(e6.pos.x - 10) + Math.abs(e6.pos.y)).toBe(1);
    const keys = r.state.units.filter((u) => u.gone === 'no' && u.dockedIn === null).map((u) => `${u.pos.x},${u.pos.y}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('TURN-5 an objective effect replaces win and lose', () => {
    const s = sandbox({ 'u-hero': [4, 5], e1: [9, 5] });
    s.fired = [];
    const V = clone(D);
    V.stages[0]!.events = [{ id: 'x', when: { kind: 'turnReached', turn: 1 }, effects: [{ kind: 'objective', win: { kind: 'unitDown', unit: 'e1' }, lose: { kind: 'flag', flag: 'z' } }] }];
    const r = engine.step(V, s, { t: 'wait', unit: 'u-hero' });
    expect(r.ok && r.state.win).toEqual({ kind: 'unitDown', unit: 'e1' });
    expect(r.ok && r.state.lose).toEqual({ kind: 'flag', flag: 'z' });
  });

  it('XP-4 the ace condition must hold at the win and never have failed', () => {
    const mk = () => { const s = fresh().state; s.fired = D.stages[0]!.events.map((e) => e.id); s.win = { kind: 'unitDown', unit: 'e1' }; U(s, 'e1').hp = 1; addFx(U(s, 'u-hero'), 'lock'); U(s, 'u-hero').pos = { x: 8, y: 4 }; U(s, 'e1').pos = { x: 9, y: 4 }; s.rng = [...ROLLS.hit]; return s; };
    const good = mk();
    const w = exchange(good, attack('u-hero', 'w-sabre', 'e1'), respond('guard')).state;
    expect(w.over).toBe('win');
    expect(w.aceFailed).toBe(false);
    expect(engine.finishStage(D, w).aceObjectives).toBe(1);
    const bad = mk();
    const lost = run(bad, { t: 'wait', unit: 'u-medic' }).state; // the ace condition holds so far
    U(lost, 'u-medic').gone = 'destroyed';
    const after = run(lost, { t: 'wait', unit: 'u-supply' }).state;
    expect(after.aceFailed).toBe(true);
    const w2 = exchange(after, attack('u-hero', 'w-sabre', 'e1'), respond('guard')).state;
    expect(w2.over).toBe('win');
    expect(engine.finishStage(D, w2).aceObjectives).toBe(0);
  });
});

describe('startStage', () => {
  it('STAT-3 roster units are placed on the deploy tiles in order, own placements win, required units always deploy, max caps the rest', () => {
    const { state } = engine.startStage(D, engine.newCampaign(D, 1), 's1', ['u-supply', 'u-medic', 'u-bastion', 'u-skyhawk']);
    const player = state.units.filter((u) => u.side === 'player').map((u) => u.id);
    expect(player).toEqual(expect.arrayContaining(['u-hero', 'u-carrier', 'u-supply', 'u-medic', 'u-bastion', 'u-skyhawk']));
    expect(U(state, 'u-hero').pos).toEqual({ x: 1, y: 5 }); // first deploy tile
    expect(U(state, 'u-carrier').pos).toEqual({ x: 2, y: 6 }); // its own placement
    expect(U(state, 'u-supply').pos).toEqual({ x: 1, y: 6 });
    const camp = engine.newCampaign(D, 1);
    D.stages[0]!.deploy.max = 3;
    try {
      const small = engine.startStage(D, camp, 's1', ALL_DEPLOY).state;
      expect(small.units.filter((u) => u.side === 'player').map((u) => u.id).sort()).toEqual(['u-carrier', 'u-hero', 'u-skyhawk'].sort());
    } finally { D.stages[0]!.deploy.max = 6; }
  });

  it('ENG-4 start state is JSON and the same campaign seed gives the same start', () => {
    const a = engine.startStage(D, engine.newCampaign(D, 5), 's2', ALL_DEPLOY);
    const b = engine.startStage(D, engine.newCampaign(D, 5), 's2', ALL_DEPLOY);
    expect(a).toEqual(b);
    expect(JSON.parse(JSON.stringify(a.state))).toEqual(a.state);
    expect(a.events[0]).toEqual({ t: 'phase', side: 'player', turn: 1 });
  });
});

describe('XP-4 finishStage', () => {
  const won = () => { const s = clone(fresh().state); s.over = 'win'; return s; };

  it('XP-4 credits, parts, training points, xp, levels, kills, stage index, flags and cleared', () => {
    const s = won();
    s.creditsEarned = 700;
    s.partsEarned = ['part-scope'];
    s.flags.found = 1;
    s.flags._pa = 9;
    s.campaign.pilots['pl-hero']!.xp = 50;
    U(s, 'u-hero').xpThisStage = 160;
    U(s, 'u-hero').killsThisStage = 2;
    const c = engine.finishStage(D, s);
    expect(c.credits).toBe(3000 + 700 + 1000);
    expect(c.inventory).toEqual(['part-boots', 'part-scope']);
    expect(c.pilots['pl-hero']).toMatchObject({ level: 3, xp: 10, kills: 2, tp: 30 + 10 });
    expect(c.pilots['pl-ace']!.tp).toBe(30);
    expect(c.pilots['pl-sub1']!.tp).toBe(30);
    expect(c.pilots['pl-cap']!.tp).toBe(30);
    expect(c.stageIndex).toBe(1);
    expect(c.cleared).toEqual(['s1']);
    expect(c.flags).toEqual({ found: 1 });
    expect(c.aceObjectives).toBe(1);
    expect(s.campaign.credits).toBe(3000); // the stage's campaign copy is untouched
    expect(engine.finishStage(D, { ...s, over: null }).credits).toBe(3000);
  });

  it('XP-4 a joined ally becomes a roster unit with a pilot record at its level', () => {
    let { state: s } = fresh();
    for (let i = 0; i < 3; i++) s = run(s, { t: 'endPhase' }).state;
    s = clone(s);
    U(s, 'g-guest').level = 2;
    s.over = 'win';
    const c = engine.finishStage(D, s);
    expect(c.roster.find((r) => r.unit === 'g-guest')).toMatchObject({ machine: 'p-vanguard', pilot: 'pl-guest' });
    expect(c.pilots['pl-guest']).toMatchObject({ level: 2, xp: 0 });
    const next = engine.startStage(D, c, 's2', ['g-guest', ...ALL_DEPLOY]).state;
    expect(next.units.some((u) => u.id === 'g-guest')).toBe(true);
  });

  it('XP-4 pilot levels carry into the next stage', () => {
    const s = won();
    U(s, 'u-hero').xpThisStage = 250;
    const c = engine.finishStage(D, s);
    expect(c.pilots['pl-hero']).toMatchObject({ level: 3, xp: 50 });
    expect(U(engine.startStage(D, c, 's2', ['u-hero', 'u-carrier']).state, 'u-hero').level).toBe(3);
  });
});

describe('INT', () => {
  const camp = (): CampaignState => engine.newCampaign(D, 1);

  it('INT-1 machine upgrades cost by level up to maxUpgrade; weapons use their own table; nothing mutates', () => {
    const c = camp();
    const snap = JSON.stringify(c);
    expect(engine.intermission.upgradeCost(D, c, 'u-hero', 'armor')).toBe(500);
    expect(engine.intermission.upgradeCost(D, c, 'u-hero', 'weapons')).toBe(800);
    const r = engine.intermission.upgrade(D, c, 'u-hero', 'armor');
    expect(r.ok).toBe(true);
    expect(r.campaign.credits).toBe(2500);
    expect(r.campaign.roster.find((u) => u.unit === 'u-hero')!.upgrades.armor).toBe(1);
    expect(JSON.stringify(c)).toBe(snap);
    let x = r.campaign;
    for (let i = 0; i < 2; i++) x = engine.intermission.upgrade(D, x, 'u-hero', 'armor').campaign;
    expect(engine.intermission.upgradeCost(D, x, 'u-hero', 'armor')).toBeNull();
    expect(engine.intermission.upgrade(D, x, 'u-hero', 'armor')).toMatchObject({ ok: false, reason: 'cannot upgrade further' });
    const poor = { ...c, credits: 100 };
    expect(engine.intermission.upgrade(D, poor, 'u-hero', 'hp')).toMatchObject({ ok: false, reason: 'not enough credits' });
    expect(engine.intermission.upgradeCost(D, c, 'nobody', 'hp')).toBeNull();
  });

  it('INT-2 parts move between the inventory and free slots', () => {
    let c = camp();
    c.inventory = ['part-armor', 'part-scope', 'part-boots'];
    c = engine.intermission.equip(D, c, 'u-hero', 'part-armor').campaign;
    c = engine.intermission.equip(D, c, 'u-hero', 'part-scope').campaign;
    expect(c.roster.find((u) => u.unit === 'u-hero')!.parts).toEqual(['part-armor', 'part-scope']);
    expect(c.inventory).toEqual(['part-boots']);
    expect(engine.intermission.equip(D, c, 'u-hero', 'part-boots')).toMatchObject({ ok: false, reason: 'no free slot' });
    expect(engine.intermission.equip(D, c, 'u-medic', 'part-armor')).toMatchObject({ ok: false });
    const u = engine.intermission.unequip(D, c, 'u-hero', 'part-armor');
    expect(u.campaign.inventory).toContain('part-armor');
    expect(u.campaign.roster.find((x) => x.unit === 'u-hero')!.parts).toEqual(['part-scope']);
    expect(engine.intermission.unequip(D, c, 'u-hero', 'part-boots').ok).toBe(false);
  });

  it('INT-3 skills cost training points; support skills go to rank 2, others once; unbuyable and known skills refuse', () => {
    let c = camp();
    c.pilots['pl-hero']!.tp = 300;
    expect(engine.intermission.buySkill(D, c, 'pl-hero', 'limitBreak')).toMatchObject({ ok: false, reason: 'this skill cannot be bought' });
    expect(engine.intermission.buySkill(D, c, 'pl-hero', 'infight')).toMatchObject({ ok: false, reason: 'already at the maximum' });
    c = engine.intermission.buySkill(D, c, 'pl-hero', 'supportAttack').campaign;
    c = engine.intermission.buySkill(D, c, 'pl-hero', 'supportAttack').campaign;
    expect(c.pilots['pl-hero']).toMatchObject({ tp: 240, bought: [{ id: 'supportAttack', rank: 2 }] });
    expect(engine.intermission.buySkill(D, c, 'pl-hero', 'supportAttack').ok).toBe(false);
    c = engine.intermission.buySkill(D, c, 'pl-hero', 'gunfight').campaign;
    expect(engine.intermission.buySkill(D, c, 'pl-hero', 'gunfight').ok).toBe(false);
    c.pilots['pl-hero']!.tp = 5;
    expect(engine.intermission.buySkill(D, c, 'pl-hero', 'prevail')).toMatchObject({ ok: false, reason: 'not enough training points' });
    // an owned skill rank adds to the bought one (pilot with supportAttack 1 can buy one more)
    let d = camp();
    d.pilots['pl-ace']!.tp = 200;
    d = engine.intermission.buySkill(D, d, 'pl-ace', 'supportAttack').campaign;
    expect(engine.intermission.buySkill(D, d, 'pl-ace', 'supportAttack').ok).toBe(false);
  });

  it('INT-4 10 training points buy +1 to a stat, at most +20', () => {
    let c = camp();
    c.pilots['pl-hero']!.tp = 1000;
    for (let i = 0; i < 20; i++) c = engine.intermission.trainStat(D, c, 'pl-hero', 'melee').campaign;
    expect(c.pilots['pl-hero']).toMatchObject({ tp: 800, bonus: { melee: 20 } });
    expect(engine.intermission.trainStat(D, c, 'pl-hero', 'melee')).toMatchObject({ ok: false, reason: 'stat is at +20' });
    c.pilots['pl-hero']!.tp = 9;
    expect(engine.intermission.trainStat(D, c, 'pl-hero', 'skill')).toMatchObject({ ok: false, reason: 'not enough training points' });
  });

  it('STAT-1 sheet shows the stats a unit takes into a stage, and a bought stat shows in play', () => {
    let c = camp();
    c.inventory = ['part-armor'];
    c = engine.intermission.equip(D, c, 'u-hero', 'part-armor').campaign;
    c = engine.intermission.upgrade(D, c, 'u-hero', 'hp').campaign;
    c.pilots['pl-hero']!.tp = 20;
    c = engine.intermission.trainStat(D, c, 'pl-hero', 'melee').campaign;
    const sheet = engine.intermission.sheet(D, c, 'u-hero');
    const { state } = engine.startStage(D, c, 's1', ALL_DEPLOY);
    expect(sheet).toEqual(engine.query.stats(D, state, 'u-hero'));
    expect(sheet.maxHp).toBe(5200 + 300 + 300);
    expect(sheet.pilot.melee).toBe(101);
  });

  it('ENG-4 newCampaign builds the roster, pilot records and credits from the data', () => {
    const c = camp();
    expect(c).toMatchObject({ version: 1, seed: 1, stageIndex: 0, credits: 3000, inventory: [], flags: {}, aceObjectives: 0, cleared: [] });
    expect(c.roster.map((r) => r.unit)).toEqual(ALL_DEPLOY.slice().sort((a, b) => D.startRoster.findIndex((r) => r.unit === a) - D.startRoster.findIndex((r) => r.unit === b)));
    expect(Object.keys(c.pilots).sort()).toEqual(['pl-ace', 'pl-cap', 'pl-doc', 'pl-hero', 'pl-sub1', 'pl-sub2', 'pl-sup', 'pl-tank']);
    expect(c.pilots['pl-hero']).toEqual({ level: 1, xp: 0, kills: 0, tp: 0, bought: [], bonus: { melee: 0, ranged: 0, defense: 0, skill: 0, evade: 0, hit: 0 } });
    expect(JSON.parse(JSON.stringify(c))).toEqual(c);
  });
});

describe('query', () => {
  it('ENG-5 threat lists tiles a side could attack next phase and respects postMove', () => {
    const s = sandbox({ 'u-hero': [0, 0], e1: [9, 4] });
    const t = engine.query.threat(D, s, 'enemy');
    const has2 = (x: number, y: number) => t.some((p) => p.x === x && p.y === y);
    expect(has2(9, 7)).toBe(true); // rifle from where it stands
    expect(has2(9, 3)).toBe(true);
    expect(has2(0, 0)).toBe(false);
    expect(t.every((p) => p.x >= 0 && p.y >= 0 && p.x < 12 && p.y < 9)).toBe(true);
    expect(new Set(t.map((p) => `${p.x},${p.y}`)).size).toBe(t.length);
    expect(has(s, { t: 'endPhase' })).toBe(true);
    // the player's own threat grows by a move when the unit may relocate (sabre is postMove, range 1)
    const pt = engine.query.threat(D, s, 'player');
    expect(pt.some((p) => p.x === 5 && p.y === 1)).toBe(true); // move 5 + reach 1
    expect(pt.some((p) => p.x === 8 && p.y === 0)).toBe(false);
  });
});
