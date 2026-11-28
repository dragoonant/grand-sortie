// ATK, HIT, DMG, SUP, COMBO, AREA, FRV, XP: weapon use, numbers, and exchange resolution.
// evalBeat is the single source of numbers: the forecast and the resolved beat both call it (ENG-5).
import type {
  Beat, BeatForecast, BeatKind, Breakdown, Effect, GameEvent, Id, Pos, ResponseKind, Unit, WeaponDef, WeaponStatus,
} from './types';
import type { Ctx } from './core';
import { DIRS, SIZE_INDEX, clamp, dist, getUnit, inBounds, onMap, other, terrainAt, tileIdx } from './core';
import { nextFloat } from './rng';
import {
  ability, aceEffect, derive, envOf, fervorCap, levelOf, machineOf, mainSkill, maxHpOf, rankMult, recordOf, weaponPower, weaponRange,
} from './stats';

export interface DC extends Ctx { out: GameEvent[]; post: GameEvent[] }

export interface BeatSpec {
  kind: BeatKind;
  actor: Id;
  partners: Id[];
  weapon: WeaponDef;
  /** The unit actually struck. */
  target: Id;
  coverFor: Id | null;
  response: 'none' | ResponseKind;
  /** Area attacks evaluate every beat against the effects held when the action began. */
  actorEffects?: Effect[];
}

export interface BeatNums {
  hit: number;
  crit: number;
  /** Damage without a critical, after the barrier. */
  dmg: number;
  dmgCrit: number;
  barrier: boolean;
  barrierCrit: boolean;
  lethal: boolean;
  breakdown: Breakdown[];
}

const hasFx = (effects: Effect[], k: Effect['kind']): boolean => effects.some((e) => e.kind === k);

/** DMG-4: prevail adds 10 (below 50% HP) or 20 (below 25%). */
function prevailBonus(c: Ctx, u: Unit): number {
  if (mainSkill(c, u, 'prevail') <= 0) return 0;
  const mh = maxHpOf(c, u);
  if (u.hp * 4 < mh) return 20;
  if (u.hp * 2 < mh) return 10;
  return 0;
}

/** HIT-1..4, DMG-1..5 and the critical chance for one beat. Pure. */
export function evalBeat(c: Ctx, spec: BeatSpec): BeatNums {
  const A = getUnit(c.state, spec.actor)!;
  const D = getUnit(c.state, spec.target)!;
  const w = spec.weapon;
  const t = c.data.tuning;
  const dA = derive(c, A);
  const dD = derive(c, D);
  const mA = machineOf(c, A);
  const mD = machineOf(c, D);
  const aEff = spec.actorEffects ?? A.effects;
  const prA = prevailBonus(c, A);
  const prD = prevailBonus(c, D);
  const bd: Breakdown[] = [];

  // HIT-1..3
  const aim = dA.pilot.hit / 2 + dA.targeting + t.baseHit + prA;
  const dodge = dD.pilot.evade / 2 + dD.mobility + prD;
  const rA = rankMult(c, mA.adapt[dA.env]);
  const rD = rankMult(c, mD.adapt[dD.env]);
  const sizeHit = t.sizeHit[SIZE_INDEX[mA.size] - SIZE_INDEX[mD.size] + 3] ?? 0;
  const useTerrain = dD.env === 'ground' || dD.env === 'space';
  const tdef = terrainAt(c, D.pos);
  const cover = useTerrain ? tdef.cover : 0;
  const guardT = useTerrain ? tdef.guard : 0;
  let hit = clamp(Math.round(aim * rA - dodge * rD + w.hit + sizeHit - cover), 0, 100);
  bd.push({ label: 'Aim', value: String(Math.round(aim * rA)) });
  bd.push({ label: 'Dodge', value: String(Math.round(dodge * rD)) });
  bd.push({ label: 'Weapon', value: `${w.hit >= 0 ? '+' : ''}${w.hit}` });
  if (sizeHit) bd.push({ label: 'Size', value: `${sizeHit >= 0 ? '+' : ''}${sizeHit}` });
  if (cover) bd.push({ label: 'Cover', value: `-${cover}` });
  // HIT-4
  if (spec.response === 'evade') { hit = Math.round(hit * t.evadeHitMult); bd.push({ label: 'Evade', value: `x${t.evadeHitMult}` }); }
  if (hasFx(D.effects, 'read')) { hit = clamp(hit + 10, 0, 100); bd.push({ label: 'Read', value: '+10' }); }
  if (hasFx(aEff, 'lock')) { hit = 100; bd.push({ label: 'Lock', value: '100' }); }
  else if (hasFx(D.effects, 'slip')) { hit = 0; bd.push({ label: 'Slip', value: '0' }); }

  // DMG-4 critical chance
  const ace = aceEffect(c, A);
  const aceCrit = ace && ace.kind === 'crit' ? ace.add : 0;
  const crit = clamp(Math.round((dA.pilot.skill - dD.pilot.skill) / 2 + w.crit + prA + aceCrit), 0, 100);

  // DMG-1..3
  const stat = w.kind === 'melee' ? dA.pilot.melee : dA.pilot.ranged;
  const attack = weaponPower(c, A, w) * (stat + A.fervor) / 200 * rankMult(c, w.adapt[dD.env]);
  const defense = dD.armor * (dD.pilot.defense + D.fervor) / 200 * rD;
  const base = (attack - defense) * t.sizeDamage[mD.size] * (1 - guardT / 100);
  const covering = spec.coverFor !== null;
  let mult = 1;
  const infight = w.kind === 'melee' ? mainSkill(c, A, 'infight') > 0 : mainSkill(c, A, 'gunfight') > 0;
  if (spec.response === 'guard' || covering) mult *= t.guardMult;
  if (hasFx(aEff, 'surge')) mult *= 2;
  if (hasFx(D.effects, 'brace')) mult *= 0.25;
  if (hasFx(D.effects, 'read')) mult *= 1.1;
  if (spec.kind === 'support') mult *= t.supportAttackMult;
  if (covering) mult *= t.supportDefendMult;
  if (infight) mult *= 1.1;
  if (ace && ace.kind === 'damage') mult *= 1 + ace.pct / 100;
  const finish = (isCrit: boolean): { value: number; barrier: boolean } => {
    const m = isCrit ? mult * t.critMult : mult;
    const dmg = Math.max(t.minDamage, Math.round(base * m));
    const b = ability(c, D, 'barrier');
    if (b && D.en >= b.en && !w.tags.includes('pierce') && dmg <= b.threshold) return { value: 0, barrier: true };
    return { value: dmg, barrier: false };
  };
  const n = finish(false);
  const k = finish(true);
  bd.push({ label: 'Attack', value: String(Math.round(attack)) });
  bd.push({ label: 'Defense', value: String(Math.round(defense)) });
  if (guardT) bd.push({ label: 'Terrain guard', value: `-${guardT}%` });
  if (n.barrier) bd.push({ label: 'Barrier', value: 'negates' });
  return { hit, crit, dmg: n.value, dmgCrit: k.value, barrier: n.barrier, barrierCrit: k.barrier, lethal: n.value >= D.hp, breakdown: bd };
}

export function toForecast(spec: BeatSpec, n: BeatNums): BeatForecast {
  return { weapon: spec.weapon.id, hit: n.hit, damage: n.dmg, crit: n.crit, lethal: n.lethal, barrier: n.barrier, breakdown: n.breakdown };
}

// ---------- weapon use (ATK-1, ATK-2, COMBO-1, AREA-1) ----------

export function weaponOf(c: Ctx, u: Unit, id: Id): WeaponDef | undefined {
  return machineOf(c, u).weapons.find((w) => w.id === id);
}

/** Empty string when the unit could pay for and has the Fervor for the weapon. */
export function costReason(u: Unit, w: WeaponDef): string {
  if (u.en < w.en) return 'not enough EN';
  if (w.ammo !== null && (u.ammo[w.id] ?? 0) <= 0) return 'out of ammo';
  if (u.fervor < w.fervor) return 'Fervor too low';
  return '';
}

/** COMBO-1 */
export function comboPartners(c: Ctx, u: Unit, w: WeaponDef, from: Pos): { ok: boolean; units: Unit[] } {
  if (!w.combo) return { ok: true, units: [] };
  const used = new Set<Id>();
  const units: Unit[] = [];
  for (const mid of w.combo.partners) {
    const p = c.state.units.find((x) => x.side === u.side && x.id !== u.id && onMap(x) && x.machine === mid && !used.has(x.id)
      && dist(x.pos, from) === 1 && x.fervor >= w.fervor && x.en >= w.en);
    if (!p) return { ok: false, units: [] };
    used.add(p.id);
    units.push(p);
  }
  return { ok: true, units };
}

/** ATK-2: a weapon whose adapt rank against the target's environment is D cannot target it. */
export function canTarget(c: Ctx, w: WeaponDef, t: Unit): boolean {
  return w.adapt[envOf(c, t)] !== 'D';
}

export function targetsFrom(c: Ctx, u: Unit, w: WeaponDef, from: Pos): Unit[] {
  const [lo, hi] = weaponRange(c, u, w);
  return c.state.units.filter((t) => t.side !== u.side && onMap(t) && dist(from, t.pos) >= lo && dist(from, t.pos) <= hi && canTarget(c, w, t));
}

// AREA-1
export function areaTilesOf(c: Ctx, u: Unit, w: WeaponDef, dir: 0 | 1 | 2 | 3 | undefined, at: Pos | undefined, from: Pos = u.pos): Pos[] {
  const a = w.area;
  if (!a) return [];
  const tiles: Pos[] = [];
  if (a.shape === 'line') {
    if (dir === undefined) return [];
    const d = DIRS[dir]!;
    const half = Math.floor(a.width / 2);
    for (let i = 1; i <= a.size; i++) {
      for (let k = -half; k <= half; k++) {
        const p = { x: from.x + d.x * i + d.y * k, y: from.y + d.y * i + d.x * k };
        if (inBounds(c.stage, p)) tiles.push(p);
      }
    }
  } else {
    if (!at) return [];
    for (let dy = -a.size; dy <= a.size; dy++) {
      for (let dx = -a.size; dx <= a.size; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > a.size) continue;
        const p = { x: at.x + dx, y: at.y + dy };
        if (inBounds(c.stage, p)) tiles.push(p);
      }
    }
  }
  return tiles;
}

/** AREA-2: every enemy in the area, and every ally if friendlyFire. Units the weapon cannot target (rank D) are not struck. */
export function areaStruck(c: Ctx, u: Unit, w: WeaponDef, tiles: Pos[]): Unit[] {
  if (!w.area) return [];
  const keys = new Set(tiles.map((p) => tileIdx(c.stage, p)));
  return c.state.units.filter((x) => x.id !== u.id && onMap(x) && keys.has(tileIdx(c.stage, x.pos))
    && (x.side !== u.side || w.area!.friendlyFire) && canTarget(c, w, x));
}

export interface AreaOption { dir?: 0 | 1 | 2 | 3; at?: Pos; struck: Unit[] }
/** Every way to fire an area weapon from `from` that hits at least one enemy. */
export function areaOptions(c: Ctx, u: Unit, w: WeaponDef, from: Pos): AreaOption[] {
  const a = w.area;
  if (!a) return [];
  const out: AreaOption[] = [];
  if (a.shape === 'line') {
    for (const dir of [0, 1, 2, 3] as const) {
      const struck = areaStruck(c, u, w, areaTilesOf(c, u, w, dir, undefined, from));
      if (struck.some((x) => x.side !== u.side)) out.push({ dir, struck });
    }
  } else {
    const [lo, hi] = weaponRange(c, u, w);
    for (let y = Math.max(0, from.y - hi); y <= Math.min(c.stage.height - 1, from.y + hi); y++) {
      for (let x = Math.max(0, from.x - hi); x <= Math.min(c.stage.width - 1, from.x + hi); x++) {
        const d = Math.abs(x - from.x) + Math.abs(y - from.y);
        if (d < lo || d > hi) continue;
        const at = { x, y };
        const struck = areaStruck(c, u, w, areaTilesOf(c, u, w, undefined, at, from));
        if (struck.some((q) => q.side !== u.side)) out.push({ at, struck });
      }
    }
  }
  return out;
}

/** ATK-1 as a status row. `from` other than the unit's tile means "after moving there". */
export function weaponStatus(c: Ctx, u: Unit, w: WeaponDef, from: Pos = u.pos): WeaponStatus {
  const power = weaponPower(c, u, w);
  const ammoLeft = w.ammo === null ? null : (u.ammo[w.id] ?? 0);
  const row = (usable: boolean, reason: string, targets: Id[]): WeaponStatus => ({ weapon: w.id, usable, reason, targets, power, ammoLeft });
  if (u.done) return row(false, 'already acted', []);
  const cr = costReason(u, w);
  if (cr) return row(false, cr, []);
  const moved = u.moved || from.x !== u.pos.x || from.y !== u.pos.y;
  if (moved && !w.postMove) return row(false, 'cannot fire after moving', []);
  if (w.combo && !comboPartners(c, u, w, from).ok) return row(false, 'partners not adjacent', []);
  if (w.area) {
    const opts = areaOptions(c, u, w, from);
    if (!opts.length) return row(false, 'no enemy in the area', []);
    const ids: Id[] = [];
    for (const o of opts) for (const s of o.struck) if (s.side !== u.side && !ids.includes(s.id)) ids.push(s.id);
    return row(true, '', ids);
  }
  const t = targetsFrom(c, u, w, from).map((x) => x.id);
  if (!t.length) return row(false, 'no target in range', []);
  return row(true, '', t);
}

// ---------- counters, support, cover ----------

/** ATK-3: weapons the defender could counter with (range from its own tile, postMove not required). */
export function counterWeapons(c: Ctx, D: Unit, A: Unit): WeaponDef[] {
  return machineOf(c, D).weapons.filter((w) => {
    if (w.area || w.combo) return false;
    if (costReason(D, w)) return false;
    const [lo, hi] = weaponRange(c, D, w);
    const d = dist(D.pos, A.pos);
    return d >= lo && d <= hi && canTarget(c, w, A);
  });
}

const expected = (n: BeatNums): number => n.dmg * n.hit / 100;

export function bestCounter(c: Ctx, D: Unit, A: Unit): { weapon: WeaponDef; spec: BeatSpec; nums: BeatNums } | null {
  let best: { weapon: WeaponDef; spec: BeatSpec; nums: BeatNums } | null = null;
  for (const w of counterWeapons(c, D, A)) {
    const spec: BeatSpec = { kind: 'counter', actor: D.id, partners: [], weapon: w, target: A.id, coverFor: null, response: 'none' };
    const nums = evalBeat(c, spec);
    if (!best || expected(nums) > expected(best.nums)) best = { weapon: w, spec, nums };
  }
  return best;
}

/** SUP-1: the supporter's best usable weapon that reaches the target from where it stands. */
export function bestSupport(c: Ctx, S: Unit, T: Unit): { weapon: WeaponDef; spec: BeatSpec; nums: BeatNums } | null {
  let best: { weapon: WeaponDef; spec: BeatSpec; nums: BeatNums } | null = null;
  for (const w of machineOf(c, S).weapons) {
    if (w.area || w.combo || costReason(S, w)) continue;
    const [lo, hi] = weaponRange(c, S, w);
    const d = dist(S.pos, T.pos);
    if (d < lo || d > hi || !canTarget(c, w, T)) continue;
    const spec: BeatSpec = { kind: 'support', actor: S.id, partners: [], weapon: w, target: T.id, coverFor: null, response: 'none' };
    const nums = evalBeat(c, spec);
    if (!best || expected(nums) > expected(best.nums)) best = { weapon: w, spec, nums };
  }
  return best;
}

export function supportersOf(c: Ctx, A: Unit, w: WeaponDef, T: Unit): Unit[] {
  if (w.area || w.combo) return [];
  return c.state.units.filter((S) => S.side === A.side && S.id !== A.id && onMap(S) && S.supportAttacksLeft > 0
    && dist(S.pos, A.pos) === 1 && bestSupport(c, S, T) !== null);
}

/** SUP-2 */
export function coverersOf(c: Ctx, T: Unit, w?: WeaponDef): Unit[] {
  return c.state.units.filter((S) => S.side === T.side && S.id !== T.id && onMap(S) && S.supportDefendsLeft > 0
    && dist(S.pos, T.pos) === 1 && (!w || canTarget(c, w, S)));
}

// ---------- resolution ----------

function bump(dc: DC, u: Unit, delta: number, log: Beat['fervor']): void {
  if (delta === 0 || u.gone !== 'no') return;
  const before = u.fervor;
  const after = clamp(before + delta, dc.data.tuning.fervorMin, fervorCap(dc, u));
  if (after === before) return;
  u.fervor = after;
  const e = log.find((x) => x.unit === u.id);
  if (e) e.after = after; else log.push({ unit: u.id, before, after });
}

function removeFromPlay(dc: DC, u: Unit, how: 'destroyed' | 'retreated'): void {
  u.gone = how;
  u.dockedIn = null;
  if (how === 'destroyed') u.hp = 0;
  // CAR-4: a lost carrier takes its hangar with it.
  for (const v of dc.state.units) {
    if (v.dockedIn === u.id) {
      v.gone = how;
      v.dockedIn = null;
      if (how === 'destroyed') v.hp = 0;
    }
  }
}
export { removeFromPlay };

/** XP-2: within a stage a level is applied at once and announced. */
export function gainXp(dc: DC, u: Unit, amount: number): void {
  if (amount <= 0 || u.side !== 'player') return;
  u.xpThisStage += amount;
  const rec = recordOf(dc, u, u.pilot);
  if (!rec) return;
  const lv = rec.level + Math.floor((rec.xp + u.xpThisStage) / dc.data.tuning.xpPerLevel);
  if (lv > u.level) {
    const old = u.level;
    u.level = lv;
    const learned = (dc.data.pilots[u.pilot]?.commands ?? []).filter((x) => x.level > old && x.level <= lv).map((x) => x.id);
    dc.post.push({ t: 'levelUp', pilot: u.pilot, level: lv, learned });
  }
}

export interface BeatOpts { payCosts?: boolean; consume?: boolean }

/** Resolves one beat, mutating the draft state. ATK-6, HIT-5, DMG-3..6, FRV-2/3, XP-1/3, ATK-7. */
export function resolveBeat(dc: DC, spec: BeatSpec, o: BeatOpts = {}): Beat {
  const st = dc.state;
  const A = getUnit(st, spec.actor)!;
  const D = getUnit(st, spec.target)!;
  const w = spec.weapon;
  const partnerUnits = spec.partners.map((id) => getUnit(st, id)!).filter(Boolean);
  const log: Beat['fervor'] = [];
  if (o.payCosts !== false) {
    A.en = Math.max(0, A.en - w.en);
    if (w.ammo !== null) A.ammo[w.id] = Math.max(0, (A.ammo[w.id] ?? 0) - 1);
    for (const p of partnerUnits) p.en = Math.max(0, p.en - w.en);
  }
  const aEff = spec.actorEffects ?? A.effects;
  const windfall = hasFx(aEff, 'windfall');
  const nums = evalBeat(dc, spec);
  const hit = nextFloat(st.rng) * 100 < nums.hit; // HIT-5
  const crit = hit ? nextFloat(st.rng) * 100 < nums.crit : false;
  let damage = 0;
  let barrier = false;
  if (hit) {
    barrier = crit ? nums.barrierCrit : nums.barrier;
    damage = barrier ? 0 : crit ? nums.dmgCrit : nums.dmg;
    if (barrier) {
      const b = ability(dc, D, 'barrier');
      if (b) D.en = Math.max(0, D.en - b.en);
    }
  }
  const outcome: Beat['outcome'] = !hit ? 'miss' : barrier ? 'barrier' : (spec.response === 'guard' || spec.coverFor !== null) ? 'guarded' : 'hit';
  const maxHp = maxHpOf(dc, D);
  const hpBefore = D.hp;
  D.hp = Math.max(0, D.hp - damage);
  let destroyed = false;
  let retreated = false;
  if (D.hp <= 0) destroyed = true;
  else if (D.retreatAtPct > 0 && D.hp * 100 <= D.retreatAtPct * maxHp) retreated = true;

  if (o.consume !== false) {
    A.effects = A.effects.filter((e) => e.until !== 'nextAttack');
  }
  D.effects = D.effects.filter((e) => e.until !== 'nextIncoming');

  // FRV-2
  const landed = hit;
  const tA = dc.data.pilots[A.pilot]?.temper;
  const tD = dc.data.pilots[D.pilot]?.temper;
  if (tA) bump(dc, A, landed ? tA.hit : tA.miss, log);
  if (landed) for (const p of partnerUnits) { const tp = dc.data.pilots[p.pilot]?.temper; if (tp) bump(dc, p, tp.hit, log); }
  if (tD) {
    if (!hit) bump(dc, D, tD.evade, log);
    else if (damage > 0) bump(dc, D, tD.damaged, log);
  }

  let xp = 0;
  let credits = 0;
  const hostile = A.side !== D.side;
  if (landed && hostile && A.side === 'player') {
    const diff = Math.max(0, levelOf(dc, D, D.pilot) - A.level);
    xp += 10 + 2 * diff;
  }
  if (destroyed || retreated) {
    if (destroyed) {
      // FRV-3
      if (tA) bump(dc, A, tA.kill, log);
      for (const v of st.units) {
        if (v.id === A.id || v.id === D.id || !onMap(v)) continue;
        if (v.side === A.side) bump(dc, v, 1, log);
        else if (v.side === D.side) { const tv = dc.data.pilots[v.pilot]?.temper; if (tv) bump(dc, v, tv.allyDown, log); }
      }
      removeFromPlay(dc, D, 'destroyed');
      if (hostile) {
        A.killsThisStage += 1;
        if (A.side === 'player') {
          const diff = Math.max(0, levelOf(dc, D, D.pilot) - A.level);
          xp += (30 + 5 * diff) * (D.boss ? 2 : 1);
          let cr = dc.data.tuning.killCredits[machineOf(dc, D).size] * (D.boss ? 2 : 1) * (windfall ? 2 : 1);
          const ace = aceEffect(dc, A);
          if (ace && ace.kind === 'credits') cr += Math.round(cr * ace.pct / 100);
          credits = cr;
          st.creditsEarned += cr;
        }
      }
    } else {
      removeFromPlay(dc, D, 'retreated');
    }
  }
  if (xp > 0) gainXp(dc, A, xp);
  if (destroyed && hostile && A.side === 'player') {
    const rec = recordOf(dc, A, A.pilot);
    if (rec && rec.kills + A.killsThisStage === dc.data.tuning.aceKills) dc.post.push({ t: 'ace', pilot: A.pilot });
  }

  return {
    kind: spec.kind, actor: A.id, partners: [...spec.partners], weapon: w.id, target: D.id, coverFor: spec.coverFor,
    response: spec.coverFor !== null ? 'guard' : spec.response, outcome, crit, hitChance: nums.hit, damage, hpBefore, hpAfter: D.hp,
    maxHp, destroyed, retreated, fervor: log, xp, credits,
  };
}

/** ATK-4: the whole exchange, in one step. */
export function resolveExchange(dc: DC, resp: { kind: ResponseKind; weapon?: Id; cover?: Id | null }): void {
  const st = dc.state;
  const p = st.pending!;
  const A = getUnit(st, p.attacker)!;
  const T = getUnit(st, p.target)!;
  const w = weaponOf(dc, A, p.weapon)!;
  const cov = resp.cover ? getUnit(st, resp.cover) : undefined;
  const beats: Beat[] = [];
  const cw = resp.kind === 'counter' && resp.weapon ? weaponOf(dc, T, resp.weapon) : undefined;
  const counterFirst = !!cw && mainSkill(dc, T, 'counter') > 0 && derive(dc, T).pilot.skill > derive(dc, A).pilot.skill;
  const doCounter = (): void => {
    if (!cw || T.gone !== 'no' || A.gone !== 'no' || costReason(T, cw)) return;
    beats.push(resolveBeat(dc, { kind: 'counter', actor: T.id, partners: [], weapon: cw, target: A.id, coverFor: null, response: 'none' }));
  };
  if (cov) cov.supportDefendsLeft = Math.max(0, cov.supportDefendsLeft - 1);
  if (counterFirst) doCounter();
  let attackBeat: Beat | null = null;
  if (A.gone === 'no') {
    const partners = comboPartners(dc, A, w, A.pos).units.map((x) => x.id);
    const struck = cov ?? T;
    attackBeat = resolveBeat(dc, {
      kind: 'attack', actor: A.id, partners, weapon: w, target: struck.id, coverFor: cov ? T.id : null,
      response: cov ? 'guard' : resp.kind,
    });
    beats.push(attackBeat);
    const S = p.support ? getUnit(st, p.support) : undefined;
    if (S && S.gone === 'no' && T.gone === 'no' && A.gone === 'no') {
      const best = bestSupport(dc, S, T);
      if (best) {
        S.supportAttacksLeft = Math.max(0, S.supportAttacksLeft - 1);
        beats.push(resolveBeat(dc, { ...best.spec, response: resp.kind }));
      }
    }
  }
  if (!counterFirst) doCounter();
  finishAttacker(A, attackBeat?.destroyed ?? false);
  st.pending = null;
  st.toAct = st.phase;
  dc.out.push({ t: 'exchange', result: { attacker: A.id, defender: T.id, beats, area: false } });
}

/** ATK-5 */
function finishAttacker(A: Unit, killed: boolean): void {
  A.movedFrom = null;
  if (A.gone !== 'no') return;
  if (killed && A.effects.some((e) => e.kind === 'tempo')) {
    A.effects = A.effects.filter((e) => e.kind !== 'tempo');
    A.moved = false;
    A.done = false;
  } else {
    A.done = true;
  }
}

/** AREA-2 */
export function resolveArea(dc: DC, A: Unit, w: WeaponDef, struck: Unit[]): void {
  const snapshot = A.effects.map((e) => ({ ...e }));
  A.en = Math.max(0, A.en - w.en);
  if (w.ammo !== null) A.ammo[w.id] = Math.max(0, (A.ammo[w.id] ?? 0) - 1);
  const beats: Beat[] = [];
  for (const t of struck) {
    if (t.gone !== 'no' || A.gone !== 'no') continue;
    beats.push(resolveBeat(dc, { kind: 'attack', actor: A.id, partners: [], weapon: w, target: t.id, coverFor: null, response: 'none', actorEffects: snapshot }, { payCosts: false, consume: false }));
  }
  A.effects = A.effects.filter((e) => e.until !== 'nextAttack');
  const killed = beats.some((b) => b.destroyed && getUnit(dc.state, b.target)!.side !== A.side);
  finishAttacker(A, killed);
  dc.out.push({ t: 'exchange', result: { attacker: A.id, defender: beats[0]?.target ?? struck[0]?.id ?? A.id, beats, area: true } });
}

export { other };
