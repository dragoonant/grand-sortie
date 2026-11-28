import { describe, expect, it } from 'vitest';
import { engine } from '../src/engine/index';
import type { Action, GameData, GameState } from '../src/engine/types';
import { D, ROLLS, U, addFx, attack, clone, cmd, exchange, has, legal, rejects, respond, run, sandbox } from './fixtures/helpers';

const variant = (mut: (d: GameData) => void): GameData => { const v = clone(D); mut(v); return v; };
function exch(V: GameData, s: GameState, atk: Extract<Action, { t: 'attack' }>, resp: Extract<Action, { t: 'respond' }>) {
  const a = engine.step(V, s, atk);
  if (!a.ok) throw new Error(a.reason);
  const b = engine.step(V, a.state, resp);
  if (!b.ok) throw new Error(b.reason);
  const ev = b.events.find((e) => e.t === 'exchange');
  if (!ev || ev.t !== 'exchange') throw new Error('no exchange');
  return { state: b.state, result: ev.result, events: b.events };
}
const fc = (s: GameState, a: string, w: string, t: string, o = {}) => engine.query.forecast(D, s, a, w, t, o);
const duel = (extra: Record<string, [number, number] | null> = {}, o = {}) => sandbox({ 'u-hero': [4, 5], e1: [5, 5], ...extra }, o);

describe('ATK', () => {
  it('ATK-1 a weapon needs EN, ammo, Fervor, a target in its range band and postMove after moving', () => {
    const s = sandbox({ 'u-hero': [4, 5], e1: [6, 5], 'u-skyhawk': [4, 4], 'u-medic': [3, 5] });
    const st = (id: string, w: string) => engine.query.weapons(D, s, id).find((x) => x.weapon === w)!;
    expect(st('u-hero', 'w-rifle')).toMatchObject({ usable: true, targets: ['e1'] });
    expect(st('u-hero', 'w-sabre')).toMatchObject({ usable: false, reason: 'no target in range' });
    U(s, 'u-hero').en = 5;
    expect(st('u-hero', 'w-rifle').reason).toBe('not enough EN');
    U(s, 'u-skyhawk').ammo['w-missiles'] = 0;
    expect(st('u-skyhawk', 'w-missiles')).toMatchObject({ usable: false, reason: 'out of ammo', ammoLeft: 0 });
    U(s, 'u-hero').fervor = 90;
    U(s, 'u-hero').en = 120;
    expect(st('u-hero', 'w-twin').reason).toBe('Fervor too low');
    // the band: rifle is [2,4]; a target at distance 1 or 5 is out
    const near = sandbox({ 'u-hero': [4, 5], e1: [5, 5] });
    expect(engine.query.weapons(D, near, 'u-hero').find((x) => x.weapon === 'w-rifle')!.usable).toBe(false);
    const far = sandbox({ 'u-hero': [1, 5], e1: [6, 5] });
    expect(engine.query.weapons(D, far, 'u-hero').find((x) => x.weapon === 'w-rifle')!.usable).toBe(false);
    // part range mods extend the top of the band for ranged weapons with top >= 2, not for melee
    U(far, 'u-hero').parts = ['part-scope'];
    expect(engine.query.weapons(D, far, 'u-hero').find((x) => x.weapon === 'w-rifle')!.usable).toBe(true);
    expect(engine.query.weapons(D, far, 'u-hero').find((x) => x.weapon === 'w-sabre')!.usable).toBe(false);
  });

  it('ATK-1 a unit attacks once per phase', () => {
    let s = duel({ e2: [9, 5] });
    s = exchange(s, attack('u-hero', 'w-sabre', 'e1'), respond('guard')).state;
    expect(U(s, 'u-hero').done).toBe(true);
    expect(legal(s).some((a) => (a.t === 'attack' || a.t === 'areaAttack') && a.unit === 'u-hero')).toBe(false);
    rejects(s, attack('u-hero', 'w-sabre', 'e1'));
  });

  it('ATK-2 a weapon whose adapt rank against the target environment is D cannot target it', () => {
    const V = variant((d) => { d.machines['p-vanguard']!.weapons[0]!.adapt.air = 'D'; });
    const s = sandbox({ 'u-hero': [4, 5], e4: [5, 5] });
    expect(engine.query.weapons(V, s, 'u-hero')[0]).toMatchObject({ usable: false });
    expect(engine.query.weapons(D, s, 'u-hero')[0]).toMatchObject({ usable: true, targets: ['e4'] });
    expect(engine.legalActions(V, s).some((a) => a.t === 'attack' && a.weapon === 'w-sabre')).toBe(false);
  });

  it('ATK-3 declaring passes toAct to the defender, who may counter only with a weapon that reaches the attacker', () => {
    const s = duel();
    const p = run(s, attack('u-hero', 'w-sabre', 'e1')).state;
    expect(p).toMatchObject({ pending: { attacker: 'u-hero', weapon: 'w-sabre', target: 'e1', support: null }, toAct: 'enemy', phase: 'player' });
    const kinds = legal(p).map((a) => (a.t === 'respond' ? `${a.kind}:${a.weapon ?? ''}` : '?'));
    expect(kinds).toEqual(['guard:', 'evade:', 'counter:w-e-claw']); // the rifle is [2,3]
    const far = run(sandbox({ 'u-hero': [3, 5], e1: [5, 5] }), attack('u-hero', 'w-rifle', 'e1')).state;
    expect(legal(far).map((a) => (a.t === 'respond' ? `${a.kind}:${a.weapon ?? ''}` : '?'))).toEqual(['guard:', 'evade:', 'counter:w-e-rifle']);
    expect(has(p, { t: 'endPhase' })).toBe(false);
  });

  it('ATK-4 order of an exchange: attack, support, counter', () => {
    const s = sandbox({ 'u-hero': [4, 5], e1: [5, 5], 'u-skyhawk': [4, 4], 'u-medic': [3, 5] });
    U(s, 'u-skyhawk').supportAttacksLeft = 1;
    const { result } = exchange(s, attack('u-hero', 'w-sabre', 'e1', 'u-skyhawk'), respond('counter', 'w-e-claw'));
    expect(result.beats.map((b) => `${b.kind}:${b.actor}>${b.target}`)).toEqual(['attack:u-hero>e1', 'support:u-skyhawk>e1', 'counter:e1>u-hero']);
  });

  it('ATK-4 a pilot with the counter skill and the higher skill stat counters before the attack beat', () => {
    const s = sandbox({ 'u-hero': [4, 5], e1: [5, 5] }, { phase: 'enemy' });
    const { result } = exchange(s, attack('e1', 'w-e-claw', 'u-hero'), respond('counter', 'w-sabre'));
    expect(result.beats.map((b) => b.kind)).toEqual(['counter', 'attack']);
    // without the skill advantage the counter stays last
    const t = sandbox({ 'u-hero': [4, 5], e1: [5, 5] }, { phase: 'enemy' });
    U(t, 'u-hero').level = 1;
    t.campaign.pilots['pl-hero']!.bonus.skill = -30;
    const r2 = exchange(t, attack('e1', 'w-e-claw', 'u-hero'), respond('counter', 'w-sabre')).result;
    expect(r2.beats.map((b) => b.kind)).toEqual(['attack', 'counter']);
    // a counter that destroys the attacker first cancels the attack beat
    const u = sandbox({ 'u-hero': [4, 5], e1: [5, 5] }, { phase: 'enemy' });
    U(u, 'e1').hp = 1;
    addFx(U(u, 'u-hero'), 'lock');
    expect(exchange(u, attack('e1', 'w-e-claw', 'u-hero'), respond('counter', 'w-sabre')).result.beats.map((b) => b.kind)).toEqual(['counter']);
  });

  it('ATK-5 the attacker is done after the exchange, unless tempo and a kill', () => {
    const s = duel({ e2: [9, 5] });
    expect(exchange(s, attack('u-hero', 'w-sabre', 'e1'), respond('guard')).state.units.find((u) => u.id === 'u-hero')!.done).toBe(true);
    const t = duel({ e2: [9, 5] }, { rng: ROLLS.hit });
    addFx(U(t, 'u-hero'), 'tempo');
    const noKill = exchange(t, attack('u-hero', 'w-sabre', 'e1'), respond('guard')).state;
    expect(U(noKill, 'u-hero')).toMatchObject({ done: true });
    U(t, 'e1').hp = 1;
    addFx(U(t, 'u-hero'), 'lock');
    const k = exchange(t, attack('u-hero', 'w-sabre', 'e1'), respond('guard')).state;
    expect(U(k, 'u-hero')).toMatchObject({ done: false, moved: false });
    expect(U(k, 'u-hero').effects.some((e) => e.kind === 'tempo')).toBe(false);
    expect(has(k, { t: 'move', unit: 'u-hero', to: { x: 4, y: 6 } })).toBe(true);
  });

  it('ATK-6 costs are paid hit or miss, and a counter pays its own', () => {
    const s = sandbox({ 'u-hero': [3, 5], e1: [5, 5], 'u-skyhawk': [3, 4], 'u-medic': [1, 1] }, { rng: ROLLS.miss });
    const r = exchange(s, attack('u-hero', 'w-rifle', 'e1'), respond('counter', 'w-e-rifle'));
    expect(r.result.beats[0]!.outcome).toBe('miss');
    expect(U(r.state, 'u-hero').en).toBe(110);
    const m = sandbox({ 'u-skyhawk': [3, 4], e1: [6, 4] }, { rng: ROLLS.miss });
    const r2 = exchange(m, attack('u-skyhawk', 'w-missiles', 'e1'), respond('guard'));
    expect(U(r2.state, 'u-skyhawk').ammo['w-missiles']).toBe(5);
    // counter with EN cost: hero defends at range 2 and pays 10 for the rifle
    const c = sandbox({ 'u-hero': [4, 5], e1: [6, 5] }, { phase: 'enemy', rng: ROLLS.miss });
    const r3 = exchange(c, attack('e1', 'w-e-rifle', 'u-hero'), respond('counter', 'w-rifle'));
    expect(U(r3.state, 'u-hero').en).toBe(110);
  });

  it('ATK-7 0 HP destroys; a unit at or below retreatAtPct leaves the map and gives no kill', () => {
    const s = duel({ e2: [9, 5] }, { rng: ROLLS.hit });
    U(s, 'e1').hp = 1;
    const k = exchange(s, attack('u-hero', 'w-sabre', 'e1'), respond('guard'));
    expect(k.result.beats[0]).toMatchObject({ destroyed: true, retreated: false });
    expect(U(k.state, 'e1').gone).toBe('destroyed');
    const r = duel({ e2: [9, 5] }, { rng: ROLLS.hit });
    U(r, 'e1').retreatAtPct = 90;
    U(r, 'e1').hp = 1800; // 50% of 3600; 1241 damage leaves it at 559
    const res = exchange(r, attack('u-hero', 'w-sabre', 'e1'), respond('guard'));
    expect(res.result.beats[0]).toMatchObject({ destroyed: false, retreated: true, xp: 10, credits: 0 });
    expect(U(res.state, 'e1')).toMatchObject({ gone: 'retreated' });
    expect(U(res.state, 'u-hero').killsThisStage).toBe(0);
    expect(res.state.creditsEarned).toBe(0);
    expect(res.result.beats[0]!.fervor.some((f) => f.unit === 'e2')).toBe(false);
  });

  it('ATK-8 a destroyed player unit returns repaired for the next stage', () => {
    const s = duel();
    U(s, 'u-hero').gone = 'destroyed';
    U(s, 'u-hero').hp = 0;
    s.over = 'win';
    const camp = engine.finishStage(D, s);
    expect(camp.roster.some((r) => r.unit === 'u-hero')).toBe(true);
    const next = engine.startStage(D, camp, 's2', ['u-hero', 'u-carrier']).state;
    expect(U(next, 'u-hero')).toMatchObject({ hp: 5200, gone: 'no' });
  });
});

describe('HIT', () => {
  it('HIT-1 HIT-2 HIT-3 terrain cover subtracts for ground units, not for flyers', () => {
    const s = sandbox({ 'u-hero': [2, 3], e1: [3, 3], e4: [3, 4] }); // (3,3) forest cover 15, (3,4) forest
    expect(fc(s, 'u-hero', 'w-sabre', 'e1').attack.hit).toBe(80);
    U(s, 'e1').pos = { x: 3, y: 2 };
    expect(fc(s, 'u-hero', 'w-sabre', 'e1').attack.hit).toBe(95); // plain
    // hero vs the wasp (flying): cover ignored; aim 140 - dodge (85/2+55=97.5) + 15 -> 58 (rank A on both sides)
    const w = sandbox({ 'u-hero': [2, 4], e4: [3, 4] });
    expect(fc(w, 'u-hero', 'w-sabre', 'e4').attack.hit).toBe(49); // 140 - (86/2 + 58) + 15 - 5 (medium vs small)
  });

  it('HIT-3 adapt ranks multiply aim and dodge, size and terrain shift the result', () => {
    const sp = sandbox({ 'u-hero': [4, 5], g1: [5, 5] }, { stage: 's2' });
    expect(fc(sp, 'u-hero', 'w-sabre', 'g1').attack.hit).toBe(Math.round(140 * 0.8 - 60 * 0.8 + 15)); // space B on both sides
    const V = variant((d) => { d.tuning.sizeHit[3] = -10; });
    const s = duel();
    expect(engine.query.forecast(V, s, 'u-hero', 'w-sabre', 'e1').attack.hit).toBe(85);
    const sm = sandbox({ 'u-hero': [4, 5], e5: [5, 5] });
    // medium attacker vs large target: sizeHit[3 + (1 - 2)] = +5; dodge = 85/2 + 15
    expect(fc(sm, 'u-hero', 'w-sabre', 'e5').attack.hit).toBe(100);
  });

  it('HIT-4 evade x evadeHitMult, lock beats slip, slip is consumed, read adds 10', () => {
    const s = duel();
    expect(fc(s, 'u-hero', 'w-sabre', 'e1', { response: 'evade' }).attack.hit).toBe(57);
    addFx(U(s, 'e1'), 'read', 'phaseEnd', 'player');
    expect(fc(s, 'u-hero', 'w-sabre', 'e1', { response: 'evade' }).attack.hit).toBe(67);
    const t = duel({}, { rng: ROLLS.hit });
    addFx(U(t, 'e1'), 'slip', 'nextIncoming');
    expect(fc(t, 'u-hero', 'w-sabre', 'e1').attack.hit).toBe(0);
    addFx(U(t, 'u-hero'), 'lock');
    expect(fc(t, 'u-hero', 'w-sabre', 'e1').attack.hit).toBe(100);
    const r = exchange(t, attack('u-hero', 'w-sabre', 'e1'), respond('guard'));
    expect(r.result.beats[0]!.outcome).toBe('guarded');
    expect(U(r.state, 'e1').effects.some((e) => e.kind === 'slip')).toBe(false);
    const u = duel({}, { rng: ROLLS.hit });
    addFx(U(u, 'e1'), 'slip', 'nextIncoming');
    expect(exchange(u, attack('u-hero', 'w-sabre', 'e1'), respond('guard')).result.beats[0]!.outcome).toBe('miss');
  });

  it('HIT-5 a roll at or above the hit chance misses, below hits', () => {
    const s = duel({}, { rng: ROLLS.miss }); // first roll 0.9838
    expect(exchange(s, attack('u-hero', 'w-sabre', 'e1'), respond('guard')).result.beats[0]!.outcome).toBe('miss');
    const l = duel({}, { rng: ROLLS.miss });
    addFx(U(l, 'u-hero'), 'lock');
    expect(exchange(l, attack('u-hero', 'w-sabre', 'e1'), respond('guard')).result.beats[0]!.outcome).toBe('guarded');
  });
});

describe('DMG', () => {
  it('DMG-1 ranged weapons use the ranged stat and Fervor', () => {
    const s = sandbox({ 'u-hero': [3, 5], e1: [5, 5] });
    expect(fc(s, 'u-hero', 'w-rifle', 'e1').attack).toMatchObject({ hit: 90, damage: 990 }); // 1800*(90+100)/200 = 1710; defense 720
    U(s, 'u-hero').fervor = 150;
    expect(fc(s, 'u-hero', 'w-rifle', 'e1').attack.damage).toBe(Math.round(1800 * (90 + 150) / 200 - 720));
  });

  it('DMG-2 defense uses armor, defense stat and Fervor of the target', () => {
    const s = duel();
    U(s, 'e1').fervor = 150;
    expect(fc(s, 'u-hero', 'w-sabre', 'e1').attack.damage).toBe(Math.round((2600 - 800 * (80 + 150) / 200) * 1.1));
  });

  it('DMG-3 size damage, terrain guard, minimum damage', () => {
    const V = variant((d) => { d.tuning.sizeDamage.M = 0.5; });
    expect(engine.query.forecast(V, duel(), 'u-hero', 'w-sabre', 'e1').attack.damage).toBe(1034);
    const f = sandbox({ 'u-hero': [2, 3], e1: [3, 3] }); // forest: guard 10
    expect(fc(f, 'u-hero', 'w-sabre', 'e1').attack.damage).toBe(1861);
    const s = duel();
    U(s, 'e1').upgrades.armor = 100;
    expect(fc(s, 'u-hero', 'w-sabre', 'e1').attack.damage).toBe(D.tuning.minDamage);
  });

  it('DMG-3 multipliers: surge x2, brace x0.25, read x1.1, guard, critical, ace damage', () => {
    const s = duel();
    expect(fc(s, 'u-hero', 'w-sabre', 'e1').attack.damage).toBe(2068);
    addFx(U(s, 'u-hero'), 'surge', 'nextAttack');
    expect(fc(s, 'u-hero', 'w-sabre', 'e1').attack.damage).toBe(4136);
    const b = duel();
    addFx(U(b, 'e1'), 'brace');
    expect(fc(b, 'u-hero', 'w-sabre', 'e1').attack.damage).toBe(517);
    const r = duel();
    addFx(U(r, 'e1'), 'read', 'phaseEnd', 'player');
    expect(fc(r, 'u-hero', 'w-sabre', 'e1').attack.damage).toBe(2275);
    const a = duel();
    a.campaign.pilots['pl-hero']!.kills = 3;
    expect(fc(a, 'u-hero', 'w-sabre', 'e1').attack.damage).toBe(2275);
    // gunfight on the ace pilot only for ranged weapons
    const g = sandbox({ 'u-skyhawk': [3, 5], e1: [5, 5] });
    expect(fc(g, 'u-skyhawk', 'w-minigun', 'e1').attack.damage).toBe(223); // (922.5 - 720) x 1.1 gunfight
  });

  it('DMG-4 critical chance is half the skill gap plus the weapon crit, clamped; prevail adds hit, crit and dodge', () => {
    const s = duel();
    expect(fc(s, 'u-hero', 'w-sabre', 'e1').attack.crit).toBe(20);
    const t = sandbox({ 'u-hero': [4, 5], e1: [5, 5] }, { phase: 'enemy' });
    expect(fc(t, 'e1', 'w-e-claw', 'u-hero').attack.crit).toBe(0);
    const p = sandbox({ 'u-skyhawk': [3, 4], e4: [5, 4] });
    const base = fc(p, 'u-skyhawk', 'w-minigun', 'e4').attack;
    U(p, 'u-skyhawk').hp = 1800; // under 50%
    const mid = fc(p, 'u-skyhawk', 'w-minigun', 'e4').attack;
    expect([mid.hit - base.hit, mid.crit - base.crit]).toEqual([10, 10]);
    U(p, 'u-skyhawk').hp = 800; // under 25%
    const low = fc(p, 'u-skyhawk', 'w-minigun', 'e4').attack;
    expect([low.hit - base.hit, low.crit - base.crit]).toEqual([20, 20]);
    // as a defender prevail adds dodge
    const q = sandbox({ 'u-skyhawk': [3, 4], e1: [4, 4] }, { phase: 'enemy' });
    const before = fc(q, 'e1', 'w-e-claw', 'u-skyhawk').attack.hit;
    U(q, 'u-skyhawk').hp = 1800;
    expect(before - fc(q, 'e1', 'w-e-claw', 'u-skyhawk').attack.hit).toBe(10);
  });

  it('DMG-5 barrier negates damage at or below the threshold for its EN; pierce and big hits pass', () => {
    const V = variant((d) => { (d.machines['p-bastion']!.abilities[0] as { threshold: number }).threshold = 100000; });
    const s = sandbox({ 'u-bastion': [4, 5], e1: [5, 5], e4: [4, 3] }, { phase: 'enemy', rng: ROLLS.hit });
    expect(engine.query.forecast(V, s, 'e1', 'w-e-claw', 'u-bastion').attack).toMatchObject({ barrier: true, damage: 0, lethal: false });
    const r = exch(V, s, attack('e1', 'w-e-claw', 'u-bastion'), respond('guard'));
    expect(r.result.beats[0]).toMatchObject({ outcome: 'barrier', damage: 0, hpAfter: 7000 });
    expect(U(r.state, 'u-bastion').en).toBe(125);
    // pierce ignores the barrier
    const p = exch(V, s, attack('e4', 'w-e-pierce', 'u-bastion'), respond('guard'));
    expect(p.result.beats[0]!.outcome).toBe('guarded');
    expect(U(p.state, 'u-bastion').en).toBe(140);
    // above the threshold: full damage, no EN
    const W = variant((d) => { (d.machines['p-bastion']!.abilities[0] as { threshold: number }).threshold = 1; });
    const big = exch(W, s, attack('e1', 'w-e-claw', 'u-bastion'), respond('guard'));
    expect(big.result.beats[0]!.outcome).toBe('guarded');
    expect(U(big.state, 'u-bastion').en).toBe(140);
    // too little EN: the barrier cannot pay
    U(s, 'u-bastion').en = 10;
    expect(engine.query.forecast(V, s, 'e1', 'w-e-claw', 'u-bastion').attack.barrier).toBe(false);
  });

  it('DMG-6 outcomes: miss, barrier, guarded, hit', () => {
    const hit = exchange(duel({}, { rng: ROLLS.hit }), attack('u-hero', 'w-sabre', 'e1'), respond('counter', 'w-e-claw')).result.beats[0]!;
    expect(hit.outcome).toBe('hit');
    expect(exchange(duel({}, { rng: ROLLS.hit }), attack('u-hero', 'w-sabre', 'e1'), respond('guard')).result.beats[0]!.outcome).toBe('guarded');
    expect(exchange(duel({}, { rng: ROLLS.miss }), attack('u-hero', 'w-sabre', 'e1'), respond('evade')).result.beats[0]!.outcome).toBe('miss');
  });
});

describe('FRV', () => {
  it('FRV-1 Fervor starts at startFervor (+ ace bonus) and stays within the caps, higher with limitBreak', () => {
    const { state } = engine.startStage(D, engine.newCampaign(D, 1), 's1', ['u-hero', 'u-skyhawk', 'u-supply', 'u-carrier']);
    expect(U(state, 'u-supply').fervor).toBe(90);
    expect(U(state, 'u-hero').fervor).toBe(100);
    const camp = engine.newCampaign(D, 1);
    camp.pilots['pl-ace']!.kills = 3;
    expect(U(engine.startStage(D, camp, 's1', ['u-hero', 'u-skyhawk', 'u-carrier']).state, 'u-skyhawk').fervor).toBe(110);
    expect(engine.query.stats(D, state, 'u-hero').fervorMax).toBe(150);
    expect(engine.query.stats(D, state, 'u-carrier').fervorMax).toBe(175);
    const s = duel({ e2: [9, 5] }, { rng: ROLLS.hit });
    U(s, 'u-hero').fervor = 148;
    expect(U(exchange(s, attack('u-hero', 'w-sabre', 'e1'), respond('guard')).state, 'u-hero').fervor).toBe(150);
    const c = sandbox({ 'u-carrier': [3, 5], e1: [5, 5] }, { rng: ROLLS.hit });
    U(c, 'u-carrier').fervor = 172;
    expect(U(exchange(c, attack('u-carrier', 'w-deck', 'e1'), respond('guard')).state, 'u-carrier').fervor).toBe(175);
  });

  it('FRV-2 the actor gains hit or miss, the struck unit damaged or evade', () => {
    const h = exchange(duel({}, { rng: ROLLS.hit }), attack('u-hero', 'w-sabre', 'e1'), respond('evade')).result.beats[0]!;
    expect(h.fervor).toEqual([{ unit: 'u-hero', before: 100, after: 105 }, { unit: 'e1', before: 100, after: 102 }]);
    const m = exchange(duel({}, { rng: ROLLS.miss }), attack('u-hero', 'w-sabre', 'e1'), respond('guard')).result.beats[0]!;
    expect(m.fervor).toEqual([{ unit: 'u-hero', before: 100, after: 97 }, { unit: 'e1', before: 100, after: 103 }]);
  });

  it('FRV-3 a kill: killer, its side, and the victim side', () => {
    const s = duel({ e2: [9, 5], 'u-medic': [1, 1] }, { rng: ROLLS.hit });
    U(s, 'e1').hp = 1;
    const b = exchange(s, attack('u-hero', 'w-sabre', 'e1'), respond('guard')).result.beats[0]!;
    expect(b.fervor).toContainEqual({ unit: 'u-hero', before: 100, after: 115 });
    expect(b.fervor).toContainEqual({ unit: 'u-medic', before: 100, after: 101 });
    expect(b.fervor).toContainEqual({ unit: 'e2', before: 100, after: 98 });
  });

  it('FRV-4 rally adds 10 to an ally', () => {
    const s = sandbox({ 'u-hero': [4, 5], 'u-medic': [1, 1], e1: [9, 5] });
    const r = run(s, cmd('u-hero', 'pl-hero', 'rally', 'u-medic'));
    expect(U(r.state, 'u-medic').fervor).toBe(110);
    expect(r.events[0]).toMatchObject({ t: 'command', command: 'rally', target: 'u-medic', amount: 10 });
  });
});

describe('XP', () => {
  it('XP-1 landing a blow pays 10 + 2 per level the target is above; a kill adds 30 + 5 per level; bosses double the kill', () => {
    const s = duel({ e2: [9, 5] }, { rng: ROLLS.hit });
    expect(exchange(s, attack('u-hero', 'w-sabre', 'e1'), respond('guard')).result.beats[0]!.xp).toBe(10);
    const lvl = sandbox({ 'u-hero': [4, 5], e2: [5, 5], e1: [9, 5] }, { rng: ROLLS.hit });
    expect(exchange(lvl, attack('u-hero', 'w-sabre', 'e2'), respond('guard')).result.beats[0]!.xp).toBe(12);
    U(lvl, 'e2').hp = 1;
    expect(exchange(lvl, attack('u-hero', 'w-sabre', 'e2'), respond('guard')).result.beats[0]!.xp).toBe(12 + 35);
    U(s, 'e1').hp = 1;
    U(s, 'e1').boss = true;
    expect(exchange(s, attack('u-hero', 'w-sabre', 'e1'), respond('guard')).result.beats[0]!.xp).toBe(10 + 60);
    // a miss earns nothing; enemies earn nothing
    expect(exchange(duel({}, { rng: ROLLS.miss }), attack('u-hero', 'w-sabre', 'e1'), respond('guard')).result.beats[0]!.xp).toBe(0);
    const en = sandbox({ 'u-hero': [4, 5], e1: [5, 5] }, { phase: 'enemy', rng: ROLLS.hit });
    expect(exchange(en, attack('e1', 'w-e-claw', 'u-hero'), respond('guard')).result.beats[0]!.xp).toBe(0);
  });

  it('XP-2 a level is gained when the running total crosses it, with a levelUp event and immediate stats', () => {
    const s = duel({ e2: [9, 5] }, { rng: ROLLS.hit });
    s.campaign.pilots['pl-hero']!.xp = 95;
    const r = run(run(s, attack('u-hero', 'w-sabre', 'e1')).state, respond('guard'));
    expect(r.events.filter((e) => e.t === 'levelUp')).toEqual([{ t: 'levelUp', pilot: 'pl-hero', level: 2, learned: [] }]);
    expect(U(r.state, 'u-hero').level).toBe(2);
    expect(engine.query.stats(D, r.state, 'u-hero').pilot.melee).toBe(102);
    // the command learned at level 3
    const t = duel({ e2: [9, 5] }, { rng: ROLLS.hit });
    t.campaign.pilots['pl-hero']!.level = 2;
    U(t, 'u-hero').level = 2;
    t.campaign.pilots['pl-hero']!.xp = 99;
    const r2 = run(run(t, attack('u-hero', 'w-sabre', 'e1')).state, respond('guard'));
    expect(r2.events.find((e) => e.t === 'levelUp')).toEqual({ t: 'levelUp', pilot: 'pl-hero', level: 3, learned: ['tempo'] });
  });

  it('XP-3 kill credits by size, doubled for a boss, doubled again under windfall, plus the ace bonus; aces announce once', () => {
    const mk = () => { const s = sandbox({ 'u-hero': [4, 5], e1: [5, 5], e2: [9, 5] }, { rng: ROLLS.hit }); U(s, 'e1').hp = 1; addFx(U(s, 'u-hero'), 'lock'); return s; };
    const go = (s: GameState) => exchange(s, attack('u-hero', 'w-sabre', 'e1'), respond('guard'));
    expect(go(mk()).result.beats[0]!.credits).toBe(300);
    const big = mk(); U(big, 'e1').machine = 'e-juggernaut'; U(big, 'e1').hp = 1;
    expect(go(big).result.beats[0]!.credits).toBe(500);
    const boss = mk(); U(boss, 'e1').boss = true;
    expect(go(boss).result.beats[0]!.credits).toBe(600);
    const wf = mk(); U(wf, 'e1').boss = true; addFx(U(wf, 'u-hero'), 'windfall', 'nextAttack');
    expect(go(wf).result.beats[0]!.credits).toBe(1200);
    const ace = sandbox({ 'u-carrier': [3, 5], e1: [5, 5], e2: [9, 5] }, { rng: ROLLS.hit });
    U(ace, 'e1').hp = 1; addFx(U(ace, 'u-carrier'), 'lock');
    ace.campaign.pilots['pl-cap']!.kills = 3;
    expect(exchange(ace, attack('u-carrier', 'w-deck', 'e1'), respond('guard')).result.beats[0]!.credits).toBe(375);
    // the third total kill raises the ace event
    const third = mk();
    third.campaign.pilots['pl-hero']!.kills = 2;
    const ev = run(run(third, attack('u-hero', 'w-sabre', 'e1')).state, respond('guard')).events;
    expect(ev.filter((e) => e.t === 'ace')).toEqual([{ t: 'ace', pilot: 'pl-hero' }]);
    const again = mk();
    again.campaign.pilots['pl-hero']!.kills = 5;
    expect(run(run(again, attack('u-hero', 'w-sabre', 'e1')).state, respond('guard')).events.some((e) => e.t === 'ace')).toBe(false);
  });

  it('XP-3 enemy kills pay no credits and give the player nothing', () => {
    const s = sandbox({ 'u-hero': [4, 5], e1: [5, 5] }, { phase: 'enemy', rng: ROLLS.hit });
    U(s, 'u-hero').hp = 1;
    addFx(U(s, 'e1'), 'lock');
    const r = exchange(s, attack('e1', 'w-e-claw', 'u-hero'), respond('guard'));
    expect(r.result.beats[0]).toMatchObject({ destroyed: true, credits: 0, xp: 0 });
    expect(r.state.creditsEarned).toBe(0);
  });
});
