import { describe, expect, it } from 'vitest';
import { engine } from '../src/engine/index';
import type { Action, CommandId, GameState } from '../src/engine/types';
import { D, ROLLS, U, addFx, attack, clone, cmd, exchange, has, legal, rejects, respond, run, sandbox } from './fixtures/helpers';

const cmds = (s: GameState, id: string) => engine.query.commands(D, s, id);
const cmdRow = (s: GameState, id: string, c: CommandId) => cmds(s, id).find((x) => x.command === c)!;

describe('SUP', () => {
  const base = () => sandbox({ 'u-hero': [4, 5], e1: [5, 5], 'u-skyhawk': [4, 4], 'u-medic': [3, 5] }, { rng: ROLLS.hit });

  it('SUP-1 an adjacent ally with a support attack and a weapon that reaches may support; the best weapon is used', () => {
    const s = base();
    expect(engine.query.supporters(D, s, 'u-hero', 'w-sabre', 'e1')).toEqual(['u-skyhawk']);
    expect(has(s, attack('u-hero', 'w-sabre', 'e1', 'u-skyhawk'))).toBe(true);
    U(s, 'u-skyhawk').done = true; // being done does not stop it
    const f = engine.query.forecast(D, s, 'u-hero', 'w-sabre', 'e1', { support: 'u-skyhawk' });
    expect(f.support).not.toBeNull();
    const exp = (w: string) => { const a = engine.query.forecast(D, s, 'u-skyhawk', w, 'e1').attack; return a.damage * a.hit / 100; };
    expect(f.support!.weapon).toBe(exp('w-missiles') >= exp('w-minigun') ? 'w-missiles' : 'w-minigun');
    const r = exchange(s, attack('u-hero', 'w-sabre', 'e1', 'u-skyhawk'), respond('guard'));
    const b = r.result.beats[1]!;
    expect(b).toMatchObject({ kind: 'support', actor: 'u-skyhawk', target: 'e1', weapon: f.support!.weapon });
    expect(b.xp).toBeGreaterThanOrEqual(10);
    expect(U(r.state, 'u-skyhawk').supportAttacksLeft).toBe(0);
    if (b.weapon === 'w-missiles') expect(U(r.state, 'u-skyhawk').ammo['w-missiles']).toBe(5);
  });

  it('SUP-1 not adjacent, out of reach, spent, area and combination weapons cannot be supported', () => {
    const s = base();
    U(s, 'u-skyhawk').pos = { x: 4, y: 3 };
    expect(engine.query.supporters(D, s, 'u-hero', 'w-sabre', 'e1')).toEqual([]);
    U(s, 'u-skyhawk').pos = { x: 4, y: 4 };
    U(s, 'u-skyhawk').supportAttacksLeft = 0;
    expect(engine.query.supporters(D, s, 'u-hero', 'w-sabre', 'e1')).toEqual([]);
    U(s, 'u-skyhawk').supportAttacksLeft = 1;
    expect(engine.query.supporters(D, s, 'u-hero', 'w-twin', 'e1')).toEqual([]);
    expect(legal(s).some((a) => a.t === 'attack' && a.weapon === 'w-twin' && a.support !== null)).toBe(false);
    U(s, 'u-skyhawk').en = 0;
    U(s, 'u-skyhawk').ammo['w-missiles'] = 0;
    expect(engine.query.supporters(D, s, 'u-hero', 'w-sabre', 'e1')).toEqual([]);
    rejects(s, attack('u-hero', 'w-sabre', 'e1', 'u-skyhawk'));
  });

  it('SUP-2 cover: the coverer takes the blow as if guarding, the target may still counter, support strikes the original target', () => {
    const s = sandbox({ 'u-hero': [4, 5], 'u-medic': [4, 6], e1: [5, 5], e4: [5, 4] }, { phase: 'enemy', rng: ROLLS.hit });
    expect(engine.query.coverers(D, run(s, attack('e1', 'w-e-claw', 'u-hero', 'e4')).state, 'u-hero')).toEqual(['u-medic']);
    addFx(U(s, 'e1'), 'lock');
    const r = exchange(s, attack('e1', 'w-e-claw', 'u-hero', 'e4'), respond('counter', 'w-sabre', 'u-medic'));
    expect(r.result.beats.map((b) => `${b.kind}:${b.actor}>${b.target}`)).toEqual(['counter:u-hero>e1', 'attack:e1>u-medic', 'support:e4>u-hero']); // hero's counter skill and higher skill stat: the counter comes first
    expect(r.result.beats[1]).toMatchObject({ coverFor: 'u-hero', outcome: 'guarded', response: 'guard', damage: 387 });
    expect(r.result.beats[2]!.coverFor).toBeNull();
    expect(U(r.state, 'u-medic').supportDefendsLeft).toBe(0);
    // a spent or non-adjacent coverer is not offered
    const t = clone(s);
    U(t, 'u-medic').supportDefendsLeft = 0;
    expect(legal(run(t, attack('e1', 'w-e-claw', 'u-hero')).state).some((a) => a.t === 'respond' && a.cover)).toBe(false);
    rejects(run(t, attack('e1', 'w-e-claw', 'u-hero')).state, respond('guard', undefined, 'u-medic'));
  });

  it('SUP-3 skill ranks give that many uses per phase, none without the skill', () => {
    const { state } = engine.startStage(D, engine.newCampaign(D, 1), 's1', ['u-hero', 'u-skyhawk', 'u-carrier']);
    expect(U(state, 'u-hero').supportAttacksLeft).toBe(0);
    expect(U(state, 'u-skyhawk').supportAttacksLeft).toBe(1);
    let c = engine.newCampaign(D, 1);
    c.pilots['pl-ace']!.tp = 100;
    c = engine.intermission.buySkill(D, c, 'pl-ace', 'supportAttack').campaign;
    expect(U(engine.startStage(D, c, 's1', ['u-hero', 'u-skyhawk', 'u-carrier']).state, 'u-skyhawk').supportAttacksLeft).toBe(2);
    expect(U(engine.startStage(D, engine.newCampaign(D, 1), 's1', ['u-hero', 'u-medic', 'u-carrier']).state, 'u-medic').supportDefendsLeft).toBe(1);
  });
});

describe('COMBO', () => {
  const base = () => sandbox({ 'u-hero': [4, 5], 'u-skyhawk': [4, 4], e1: [5, 5], 'u-medic': [3, 5] }, { rng: ROLLS.hit });
  const twin = (s: GameState) => engine.query.weapons(D, s, 'u-hero').find((w) => w.weapon === 'w-twin')!;

  it('COMBO-1 usable only with every partner adjacent, on the map, with Fervor and EN', () => {
    const s = base();
    expect(twin(s)).toMatchObject({ usable: true, targets: ['e1'] });
    U(s, 'u-skyhawk').pos = { x: 4, y: 3 };
    expect(twin(s).usable).toBe(false);
    U(s, 'u-skyhawk').pos = { x: 4, y: 4 };
    U(s, 'u-skyhawk').fervor = 90;
    expect(twin(s).usable).toBe(false);
    U(s, 'u-skyhawk').fervor = 100;
    U(s, 'u-skyhawk').en = 20;
    expect(twin(s).usable).toBe(false);
    U(s, 'u-skyhawk').en = 100;
    U(s, 'u-skyhawk').dockedIn = 'u-carrier';
    expect(twin(s).usable).toBe(false);
    U(s, 'u-skyhawk').dockedIn = null;
    U(s, 'u-skyhawk').gone = 'destroyed';
    expect(twin(s).usable).toBe(false);
  });

  it('COMBO-2 the beat lists the partners, both pay EN, partners gain hit Fervor, and it is never a counter', () => {
    const s = base();
    const r = exchange(s, attack('u-hero', 'w-twin', 'e1'), respond('guard'));
    const b = r.result.beats[0]!;
    expect(b.partners).toEqual(['u-skyhawk']);
    expect(U(r.state, 'u-hero').en).toBe(90);
    expect(U(r.state, 'u-skyhawk').en).toBe(70);
    expect(b.fervor).toContainEqual({ unit: 'u-skyhawk', before: 100, after: 105 });
    expect(U(r.state, 'u-hero').ammo['w-twin']).toBe(2);
    const defend = sandbox({ 'u-hero': [4, 5], 'u-skyhawk': [4, 4], e1: [5, 5] }, { phase: 'enemy' });
    const p = run(defend, attack('e1', 'w-e-claw', 'u-hero')).state;
    expect(legal(p).some((a) => a.t === 'respond' && a.weapon === 'w-twin')).toBe(false);
  });
});

describe('AREA', () => {
  it('AREA-1 a line strikes the strip next to the unit, width wide, and needs an enemy in it', () => {
    const s = sandbox({ 'u-bastion': [4, 5], e1: [6, 5], e2: [8, 5], e4: [7, 4], 'u-medic': [5, 5] });
    expect(engine.query.areaTiles(D, s, 'u-bastion', 'w-lance', 1)).toEqual([{ x: 5, y: 5 }, { x: 6, y: 5 }, { x: 7, y: 5 }, { x: 8, y: 5 }]);
    expect(has(s, { t: 'areaAttack', unit: 'u-bastion', weapon: 'w-lance', dir: 1 })).toBe(true);
    for (const dir of [0, 2, 3] as const) expect(has(s, { t: 'areaAttack', unit: 'u-bastion', weapon: 'w-lance', dir })).toBe(false);
    const V = clone(D);
    V.machines['p-bastion']!.weapons[0]!.area!.width = 3;
    expect(engine.query.areaTiles(V, s, 'u-bastion', 'w-lance', 1)).toHaveLength(12);
    expect(engine.query.areaTiles(V, s, 'u-bastion', 'w-lance', 1)).toContainEqual({ x: 7, y: 4 });
  });

  it('AREA-1 a burst covers every tile within size of a tile inside the weapon range band', () => {
    const s = sandbox({ 'u-carrier': [3, 5], e1: [6, 5], 'u-medic': [6, 6], e2: [10, 8] });
    expect(engine.query.areaTiles(D, s, 'u-carrier', 'w-barrage', undefined, { x: 6, y: 5 })).toHaveLength(5);
    expect(has(s, { t: 'areaAttack', unit: 'u-carrier', weapon: 'w-barrage', at: { x: 6, y: 5 } })).toBe(true);
    expect(has(s, { t: 'areaAttack', unit: 'u-carrier', weapon: 'w-barrage', at: { x: 3, y: 5 } })).toBe(false); // inside the minimum range
    expect(has(s, { t: 'areaAttack', unit: 'u-carrier', weapon: 'w-barrage', at: { x: 6, y: 8 } })).toBe(false); // no enemy there
  });

  it('AREA-2 every enemy in the area takes one beat with no response, no counter; allies only with friendlyFire; the exchange is one area event', () => {
    const s = sandbox({ 'u-bastion': [4, 5], e1: [6, 5], e2: [8, 5], e4: [7, 4], 'u-medic': [5, 5] }, { rng: ROLLS.hit });
    const r = run(s, { t: 'areaAttack', unit: 'u-bastion', weapon: 'w-lance', dir: 1 });
    const ex = r.events.find((e) => e.t === 'exchange');
    expect(ex && ex.t === 'exchange' && ex.result.area).toBe(true);
    expect(ex && ex.t === 'exchange' && ex.result.beats.map((b) => [b.kind, b.actor, b.target, b.response])).toEqual([['attack', 'u-bastion', 'e1', 'none'], ['attack', 'u-bastion', 'e2', 'none']]);
    expect(r.state.pending).toBeNull();
    expect(U(r.state, 'u-bastion')).toMatchObject({ en: 120, done: true });
    expect(U(r.state, 'u-bastion').ammo['w-lance']).toBe(3);
    expect(U(r.state, 'u-medic').hp).toBe(3600);
    const f = sandbox({ 'u-carrier': [3, 5], e1: [6, 5], 'u-medic': [6, 6] }, { rng: ROLLS.hit });
    const b = run(f, { t: 'areaAttack', unit: 'u-carrier', weapon: 'w-barrage', at: { x: 6, y: 5 } }).events.find((e) => e.t === 'exchange');
    expect(b && b.t === 'exchange' && b.result.beats.map((x) => x.target)).toEqual(['e1', 'u-medic']);
    expect(b && b.t === 'exchange' && b.result.beats.every((x) => x.xp === 0 || x.target === 'e1')).toBe(true);
    rejects(s, { t: 'areaAttack', unit: 'u-bastion', weapon: 'w-lance', dir: 3 });
  });
});

describe('CMD', () => {
  it('CMD-1 a pilot spends Resolve on a command it knows, even when the unit is done, without ending its turn', () => {
    let s = sandbox({ 'u-hero': [4, 5], e1: [9, 5] });
    U(s, 'u-hero').done = true;
    s = run(s, cmd('u-hero', 'pl-hero', 'lock')).state;
    expect(U(s, 'u-hero').resolve['pl-hero']).toBe(85);
    expect(U(s, 'u-hero').done).toBe(true);
    const t = sandbox({ 'u-hero': [4, 5], e1: [9, 5] });
    expect(cmds(t, 'u-hero').map((c) => c.command)).not.toContain('tempo'); // learned at level 3
    rejects(t, cmd('u-hero', 'pl-hero', 'tempo'));
    rejects(t, cmd('u-hero', 'pl-nobody', 'lock'));
    t.phase = 'enemy'; t.toAct = 'enemy';
    rejects(t, cmd('u-hero', 'pl-hero', 'lock')); // not its phase
    const p = run(sandbox({ 'u-hero': [4, 5], e1: [5, 5] }), attack('u-hero', 'w-sabre', 'e1')).state;
    expect(legal(p).some((a) => a.t === 'command')).toBe(false); // an exchange is pending
    const lv = sandbox({ 'u-hero': [4, 5], e1: [9, 5] }, { level: { 'u-hero': 3 } });
    expect(cmds(lv, 'u-hero').map((c) => c.command)).toContain('tempo');
  });

  it('CMD-1 resolveSaver and the ace resolveCost bonus reduce the cost, rounded up', () => {
    const s = sandbox({ 'u-bastion': [4, 5], 'u-hero': [1, 1], e1: [9, 5] });
    expect(cmdRow(s, 'u-hero', 'lock').cost).toBe(15);
    expect(cmdRow(s, 'u-bastion', 'lock').cost).toBe(12);
    s.campaign.pilots['pl-tank']!.kills = 3;
    expect(cmdRow(s, 'u-bastion', 'lock').cost).toBe(10);
    expect(run(s, cmd('u-bastion', 'pl-tank', 'lock')).state.units.find((u) => u.id === 'u-bastion')!.resolve['pl-tank']).toBe(90);
  });

  it('CMD-2 effects of every command', () => {
    const s = sandbox({ 'u-hero': [4, 5], 'u-medic': [1, 1], e1: [9, 5] }, { level: { 'u-hero': 3 } });
    U(s, 'u-hero').hp = 1000;
    U(s, 'u-medic').hp = 1000;
    const after = (c: CommandId, target?: string) => run(s, cmd('u-hero', 'pl-hero', c, target)).state;
    const fx = (st: GameState, id: string) => U(st, id).effects.map((e) => `${e.kind}:${e.until}`);
    expect(fx(after('lock'), 'u-hero')).toEqual(['lock:phaseEnd']);
    expect(fx(after('slip'), 'u-hero')).toEqual(['slip:nextIncoming']);
    expect(fx(after('brace'), 'u-hero')).toEqual(['brace:phaseEnd', 'brace:phaseEnd']);
    expect(fx(after('surge'), 'u-hero')).toEqual(['surge:nextAttack']);
    expect(fx(after('hustle'), 'u-hero')).toEqual(['hustle:phaseEnd']);
    expect(fx(after('windfall'), 'u-hero')).toEqual(['windfall:nextAttack']);
    expect(fx(after('tempo'), 'u-hero')).toEqual(['tempo:phaseEnd']);
    expect(U(after('secondWind'), 'u-hero').hp).toBe(1000 + 2080);
    expect(U(after('rally', 'u-medic'), 'u-medic').fervor).toBe(110);
    expect(U(after('mend', 'u-medic'), 'u-medic').hp).toBe(1000 + 1800);
    const r = after('read', 'e1');
    expect(U(r, 'e1').effects).toEqual([{ kind: 'read', until: 'phaseEnd', by: 'player' }]);
    const costs: Record<string, number> = { lock: 15, slip: 15, brace: 20, surge: 35, secondWind: 30, hustle: 10, rally: 30, mend: 35, read: 20, windfall: 20, tempo: 50 };
    for (const [c, n] of Object.entries(costs)) expect(cmdRow(s, 'u-hero', c as CommandId).cost).toBe(n);
    expect(after('tempo').units.find((u) => u.id === 'u-hero')!.resolve['pl-hero']).toBe(100 - 50);
  });

  it('CMD-2 slip makes the next incoming attack miss, surge doubles the next attack and is spent', () => {
    const s = sandbox({ 'u-hero': [4, 5], e1: [5, 5] }, { rng: ROLLS.hit });
    const g = run(s, cmd('u-hero', 'pl-hero', 'surge')).state;
    const r = exchange(g, attack('u-hero', 'w-sabre', 'e1'), respond('guard'));
    expect(r.result.beats[0]!.damage).toBe(2482); // 1880 x 1.1 x 0.6 x 2
    expect(U(r.state, 'u-hero').effects).toEqual([]);
    const e = sandbox({ 'u-hero': [4, 5], e1: [5, 5] }, { phase: 'enemy', rng: ROLLS.hit });
    const sl = run(sandbox({ 'u-hero': [4, 5], e1: [5, 5] }, { rng: ROLLS.hit }), cmd('u-hero', 'pl-hero', 'slip')).state;
    sl.phase = 'enemy'; sl.toAct = 'enemy';
    expect(exchange(sl, attack('e1', 'w-e-claw', 'u-hero'), respond('guard')).result.beats[0]!.outcome).toBe('miss');
    void e;
  });

  it('CMD-3 a command is not usable when it would do nothing', () => {
    const s = sandbox({ 'u-hero': [4, 5], 'u-medic': [1, 1], e1: [9, 5] });
    expect(cmdRow(s, 'u-hero', 'secondWind')).toMatchObject({ usable: false, reason: 'HP is full' });
    expect(cmdRow(s, 'u-hero', 'mend')).toMatchObject({ usable: false });
    U(s, 'u-medic').fervor = 150;
    expect(cmdRow(s, 'u-hero', 'rally')).toMatchObject({ usable: false });
    rejects(s, cmd('u-hero', 'pl-hero', 'rally', 'u-medic'));
    const t = run(s, cmd('u-hero', 'pl-hero', 'lock')).state;
    expect(cmdRow(t, 'u-hero', 'lock')).toMatchObject({ usable: false, reason: 'already active' });
    rejects(t, cmd('u-hero', 'pl-hero', 'lock'));
    const r = run(t, cmd('u-hero', 'pl-hero', 'read', 'e1')).state;
    expect(cmdRow(r, 'u-hero', 'read').usable).toBe(false);
    U(s, 'u-hero').moved = true;
    expect(cmdRow(s, 'u-hero', 'hustle')).toMatchObject({ usable: false });
    U(s, 'u-hero').resolve['pl-hero'] = 10;
    expect(cmdRow(s, 'u-hero', 'lock')).toMatchObject({ usable: false, reason: 'not enough Resolve' });
  });

  it('CMD-4 rally, mend and read reach any unit on the map', () => {
    const s = sandbox({ 'u-hero': [0, 0], 'u-medic': [11, 8], e1: [10, 0] });
    U(s, 'u-medic').hp = 100;
    expect(cmdRow(s, 'u-hero', 'rally').targets).toEqual(['u-medic']);
    expect(cmdRow(s, 'u-hero', 'mend').targets).toEqual(['u-medic']);
    expect(cmdRow(s, 'u-hero', 'read').targets).toEqual(['e1']);
    expect(has(s, cmd('u-hero', 'pl-hero', 'read', 'e1'))).toBe(true);
  });
});

describe('ABL', () => {
  it('ABL-1 repair restores a share of max HP to an adjacent damaged ally, ends the repairer turn and pays 10 xp', () => {
    const s = sandbox({ 'u-medic': [4, 5], 'u-hero': [5, 5], 'u-supply': [8, 8], e1: [10, 0] });
    expect(has(s, { t: 'repair', unit: 'u-medic', target: 'u-hero' })).toBe(false); // full HP
    U(s, 'u-hero').hp = 1000;
    const r = run(s, { t: 'repair', unit: 'u-medic', target: 'u-hero' });
    expect(U(r.state, 'u-hero').hp).toBe(2560);
    expect(U(r.state, 'u-medic')).toMatchObject({ done: true, xpThisStage: 10 });
    expect(r.events[0]).toEqual({ t: 'healed', unit: 'u-hero', by: 'u-medic', hp: 1560, en: 0, cause: 'repair' });
    expect(has(r.state, { t: 'repair', unit: 'u-medic', target: 'u-hero' })).toBe(false);
    U(s, 'u-supply').hp = 10;
    expect(has(s, { t: 'repair', unit: 'u-medic', target: 'u-supply' })).toBe(false); // not adjacent
    U(s, 'u-hero').hp = 5200;
    U(s, 'u-hero').hp = 5199;
    U(s, 'u-hero').hp = 5199;
    expect(has(s, { t: 'repair', unit: 'u-medic', target: 'u-hero' })).toBe(true);
    const m = run(s, { t: 'move', unit: 'u-medic', to: { x: 4, y: 6 } }).state;
    expect(has(m, { t: 'repair', unit: 'u-medic', target: 'u-hero' })).toBe(false);
  });

  it('ABL-2 resupply restores EN and ammo to an adjacent ally, lowers its Fervor by 5, only if unmoved, and ends the turn', () => {
    const s = sandbox({ 'u-supply': [4, 5], 'u-hero': [5, 5], e1: [10, 0] });
    expect(has(s, { t: 'resupply', unit: 'u-supply', target: 'u-hero' })).toBe(false); // nothing to restore
    U(s, 'u-hero').en = 10;
    U(s, 'u-hero').ammo['w-twin'] = 0;
    const r = run(s, { t: 'resupply', unit: 'u-supply', target: 'u-hero' });
    expect(U(r.state, 'u-hero')).toMatchObject({ en: 120, fervor: 95 });
    expect(U(r.state, 'u-hero').ammo['w-twin']).toBe(3);
    expect(U(r.state, 'u-supply').done).toBe(true);
    const m = run(s, { t: 'move', unit: 'u-supply', to: { x: 4, y: 6 } }).state;
    expect(has(m, { t: 'resupply', unit: 'u-supply', target: 'u-hero' })).toBe(false);
    expect(has(sandbox({ 'u-supply': [4, 5], 'u-hero': [5, 5] }), { t: 'repair', unit: 'u-supply', target: 'u-hero' })).toBe(false);
  });
});

describe('CAR', () => {
  const carrierWorld = (extra: Record<string, [number, number] | null> = {}) => sandbox({ 'u-carrier': [2, 6], 'u-skyhawk': null, e1: [9, 4], ...extra });

  it('CAR-1 an adjacent ally that is not done may dock while there is room; the dock leaves the map and is done; a carrier cannot dock', () => {
    const s = sandbox({ 'u-carrier': [2, 6], 'u-hero': [1, 6], 'u-medic': [3, 6], 'u-supply': [2, 7], e1: [9, 4] });
    expect(has(s, { t: 'dock', unit: 'u-hero', carrier: 'u-carrier' })).toBe(true);
    expect(legal(s).some((a) => a.t === 'dock' && a.unit === 'u-carrier')).toBe(false);
    const d1 = run(s, { t: 'dock', unit: 'u-hero', carrier: 'u-carrier' });
    expect(U(d1.state, 'u-hero')).toMatchObject({ dockedIn: 'u-carrier', done: true });
    expect(d1.events[0]).toEqual({ t: 'docked', unit: 'u-hero', carrier: 'u-carrier' });
    const d2 = run(d1.state, { t: 'dock', unit: 'u-medic', carrier: 'u-carrier' }).state;
    expect(has(d2, { t: 'dock', unit: 'u-supply', carrier: 'u-carrier' })).toBe(false); // capacity 2
    const done = clone(s);
    U(done, 'u-hero').done = true;
    expect(has(done, { t: 'dock', unit: 'u-hero', carrier: 'u-carrier' })).toBe(false);
    const far = clone(s);
    U(far, 'u-hero').pos = { x: 0, y: 6 };
    expect(has(far, { t: 'dock', unit: 'u-hero', carrier: 'u-carrier' })).toBe(false);
  });

  it('CAR-2 launch onto an empty adjacent tile; the unit has moved and may still fire a postMove weapon; docked this phase cannot launch', () => {
    const s = carrierWorld({ e2: [5, 6] });
    expect(U(s, 'u-skyhawk').dockedIn).toBe('u-carrier');
    const l = legal(s).filter((a) => a.t === 'launch');
    expect(l.map((a) => a.t === 'launch' && `${a.to.x},${a.to.y}`).sort()).toEqual(['1,6', '2,5', '2,7', '3,6']);
    const r = run(s, { t: 'launch', carrier: 'u-carrier', unit: 'u-skyhawk', to: { x: 3, y: 6 } });
    expect(U(r.state, 'u-skyhawk')).toMatchObject({ dockedIn: null, moved: true, done: false, pos: { x: 3, y: 6 } });
    expect(r.events[0]).toEqual({ t: 'launched', unit: 'u-skyhawk', carrier: 'u-carrier', to: { x: 3, y: 6 } });
    expect(has(r.state, attack('u-skyhawk', 'w-missiles', 'e2'))).toBe(true);
    rejects(s, { t: 'launch', carrier: 'u-carrier', unit: 'u-skyhawk', to: { x: 5, y: 6 } });
    // an occupied tile is not offered
    const occ = carrierWorld({ 'u-hero': [3, 6] });
    expect(has(occ, { t: 'launch', carrier: 'u-carrier', unit: 'u-skyhawk', to: { x: 3, y: 6 } })).toBe(false);
    // dock then launch in the same phase is refused; it works next phase
    const d = sandbox({ 'u-carrier': [2, 6], 'u-hero': [1, 6], e1: [9, 4] });
    const docked = run(d, { t: 'dock', unit: 'u-hero', carrier: 'u-carrier' }).state;
    expect(has(docked, { t: 'launch', carrier: 'u-carrier', unit: 'u-hero', to: { x: 1, y: 6 } })).toBe(false);
    const later = run(run(docked, { t: 'endPhase' }).state, { t: 'endPhase' }).state;
    expect(has(later, { t: 'launch', carrier: 'u-carrier', unit: 'u-hero', to: { x: 1, y: 6 } })).toBe(true);
  });

  it('CAR-3 launching and docking do not use the carrier action or move', () => {
    const s = carrierWorld();
    const r = run(run(s, { t: 'launch', carrier: 'u-carrier', unit: 'u-skyhawk', to: { x: 3, y: 6 } }).state, { t: 'dock', unit: 'u-skyhawk', carrier: 'u-carrier' }).state;
    expect(U(r, 'u-carrier')).toMatchObject({ done: false, moved: false });
    expect(has(r, { t: 'move', unit: 'u-carrier', to: { x: 2, y: 5 } })).toBe(true);
    const l = run(s, { t: 'launch', carrier: 'u-carrier', unit: 'u-skyhawk', to: { x: 3, y: 6 } }).state;
    expect(has(l, { t: 'wait', unit: 'u-carrier' })).toBe(true);
    // several launches in one phase
    const two = sandbox({ 'u-carrier': [2, 6], 'u-skyhawk': null, 'u-hero': [1, 6], e1: [9, 4] });
    const d = run(two, { t: 'dock', unit: 'u-hero', carrier: 'u-carrier' }).state;
    const next = run(run(d, { t: 'endPhase' }).state, { t: 'endPhase' }).state;
    const a = run(next, { t: 'launch', carrier: 'u-carrier', unit: 'u-hero', to: { x: 1, y: 6 } }).state;
    const b = run(a, { t: 'launch', carrier: 'u-carrier', unit: 'u-skyhawk', to: { x: 3, y: 6 } }).state;
    expect([U(b, 'u-hero').dockedIn, U(b, 'u-skyhawk').dockedIn]).toEqual([null, null]);
  });

  it('CAR-4 docked units cannot be targeted, and die with a destroyed carrier', () => {
    const s = sandbox({ 'u-carrier': [2, 6], 'u-skyhawk': null, e1: [3, 6] }, { phase: 'enemy', rng: ROLLS.hit });
    expect(engine.query.weapons(D, s, 'e1').find((w) => w.weapon === 'w-e-claw')!.targets).toEqual(['u-carrier']);
    U(s, 'u-carrier').hp = 1;
    addFx(U(s, 'e1'), 'lock');
    const r = exchange(s, attack('e1', 'w-e-claw', 'u-carrier'), respond('guard'));
    expect(U(r.state, 'u-carrier').gone).toBe('destroyed');
    expect(U(r.state, 'u-skyhawk')).toMatchObject({ gone: 'destroyed', hp: 0, dockedIn: null });
  });

  it('CAR-5 units placed with docked:true start inside the first allied carrier', () => {
    const { state } = engine.startStage(D, engine.newCampaign(D, 1), 's1', ['u-hero', 'u-carrier', 'u-skyhawk']);
    expect(U(state, 'u-skyhawk').dockedIn).toBe('u-carrier');
    expect(state.units.filter((u) => u.dockedIn === null && u.pos.x === 2 && u.pos.y === 6)).toHaveLength(1);
  });

  it('CAR-6 every pilot aboard the carrier has their own Resolve and commands', () => {
    const s = sandbox({ 'u-carrier': [2, 6], 'u-medic': [1, 1], e1: [9, 4] });
    const rows = cmds(s, 'u-carrier');
    expect([...new Set(rows.map((r) => r.pilot))].sort()).toEqual(['pl-cap', 'pl-sub1', 'pl-sub2']);
    const r = run(s, cmd('u-carrier', 'pl-sub1', 'rally', 'u-medic')).state;
    expect(U(r, 'u-carrier').resolve).toEqual({ 'pl-cap': 100, 'pl-sub1': 70, 'pl-sub2': 100 });
    expect(cmdRow(s, 'u-carrier', 'mend').pilot).toBe('pl-cap');
    rejects(s, cmd('u-carrier', 'pl-sub1', 'tempo'));
    const none = sandbox({ 'u-carrier': [2, 6], 'u-medic': [1, 1] });
    none.units.find((u) => u.id === 'u-carrier')!.resolve['pl-sub2'] = 0;
    expect(cmds(none, 'u-carrier').filter((c) => c.pilot === 'pl-sub2').every((c) => !c.usable)).toBe(true);
  });
});

export type { Action };
