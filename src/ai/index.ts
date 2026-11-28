// AI-1..AI-6. Reads the world only through view, legalActions and query.*, and returns one legal action.
// The same scoring serves the enemy (enemyPolicy) and, for the bench and ?auto mode, the player (autoPlayer).
import type { Action, GameData, GameState, Id, Pos, Unit } from '../engine/types';
import { engine, legalActionsForUnit } from '../engine/index';

const q = engine.query;

type Opt = { score: number; action: Action; move?: Action; lethal?: boolean };

const hpPct = (data: GameData, state: GameState, u: Unit): number => u.hp / q.stats(data, state, u.id).maxHp;

function hostiles(state: GameState, side: Unit['side']): Unit[] {
  return state.units.filter((u) => u.side !== side && u.gone === 'no' && u.dockedIn === null);
}

function isCarrier(data: GameData, u: Unit): boolean {
  return (data.machines[u.machine]?.abilities ?? []).some((a) => a.kind === 'hangar');
}

const dist = (a: Pos, b: Pos): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// ---------- AI-4: responding ----------

function respond(data: GameData, state: GameState): Action {
  const legal = engine.legalActions(data, state);
  const p = state.pending!;
  const A = state.units.find((u) => u.id === p.attacker)!;
  const T = state.units.find((u) => u.id === p.target)!;
  const fc = (response: 'none' | 'counter' | 'guard' | 'evade', cover?: Id | null) =>
    q.forecast(data, state, A.id, p.weapon, T.id, { support: p.support, response: response === 'none' ? undefined : response, cover: cover ?? null });
  const pick = (kind: string, weapon: Id | undefined, cover: Id | null): Action | undefined =>
    legal.find((a) => a.t === 'respond' && a.kind === kind && (a.weapon ?? undefined) === weapon && (a.cover ?? null) === cover);

  let kind: 'counter' | 'guard' | 'evade' = 'guard';
  let weapon: Id | undefined;
  const counters = legal.filter((a): a is Extract<Action, { t: 'respond' }> => a.t === 'respond' && a.kind === 'counter' && !a.cover);
  if (counters.length) {
    let best: { w: Id; exp: number; lethal: boolean } | null = null;
    for (const c of counters) {
      const f = q.forecast(data, state, T.id, c.weapon!, A.id).attack;
      const exp = f.damage * f.hit / 100;
      if (!best || exp > best.exp) best = { w: c.weapon!, exp, lethal: f.lethal };
    }
    if (best && (!fc('counter').attack.lethal || best.lethal)) { kind = 'counter'; weapon = best.w; }
  }
  if (kind !== 'counter') kind = fc('evade').attack.hit < 60 ? 'evade' : 'guard';
  // Ask for cover when the blow would kill and a coverer survives it.
  let cover: Id | null = null;
  if (fc(kind).attack.lethal) {
    for (const a of legal) {
      if (a.t !== 'respond' || !a.cover || a.kind !== kind || (a.weapon ?? undefined) !== weapon) continue;
      if (!fc(kind, a.cover).attack.lethal) { cover = a.cover; break; }
    }
  }
  return pick(kind, weapon, cover) ?? pick(kind, weapon, null) ?? pick('guard', undefined, null) ?? legal[0]!;
}

// ---------- path distance for stance moves ----------

function distMap(data: GameData, state: GameState, u: Unit, goal: Pos): Float64Array {
  const stage = data.stages.find((s) => s.id === state.stage)!;
  const W = stage.width;
  const out = new Float64Array(W * stage.height).fill(Infinity);
  const fly = stage.env === 'space' || data.machines[u.machine]!.flying;
  out[goal.y * W + goal.x] = 0;
  const queue = [goal.y * W + goal.x];
  for (let i = 0; i < queue.length; i++) {
    // simple label-correcting relaxation; maps are small
    const k = queue[i]!;
    const x = k % W, y = (k - x) / W;
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= stage.height) continue;
      const t = data.terrain[stage.terrain[ny]![nx]!];
      if (t.blocksAir) continue;
      const cost = fly ? 1 : t.moveCost;
      if (cost >= 99) continue;
      // cost of entering the tile we came from is paid walking the other way; symmetric enough for steering
      const nk = ny * W + nx;
      const nd = out[k]! + cost;
      if (nd < out[nk]!) { out[nk] = nd; queue.push(nk); }
    }
  }
  return out;
}

// ---------- planning ----------

function stanceTarget(data: GameData, state: GameState, u: Unit): Unit | null {
  const foes = hostiles(state, u.side);
  if (!foes.length) return null;
  const nearest = (list: Unit[]) => list.reduce((b, x) => (dist(x.pos, u.pos) < dist(b.pos, u.pos) ? x : b));
  if (u.ai === 'target-carrier') {
    const car = foes.filter((f) => isCarrier(data, f));
    if (car.length) return nearest(car);
  }
  if (u.ai === 'hold' || u.ai === 'guardian') {
    const reach = q.stats(data, state, u.id).move + 4;
    const near = foes.filter((f) => dist(f.pos, u.pos) <= reach);
    return near.length ? nearest(near) : null;
  }
  return nearest(foes);
}

function terrainBonus(data: GameData, state: GameState, p: Pos, div = 1000): number {
  const stage = data.stages.find((s) => s.id === state.stage)!;
  const t = data.terrain[stage.terrain[p.y]![p.x]!];
  return (t.cover + t.guard) / div;
}

interface Scored { net: number; gross: number; counter: number; lethal: boolean }
function scoreAttack(data: GameData, state: GameState, u: Unit, weapon: Id, target: Unit, support: Id | null, finish = false): Scored {
  const f = q.forecast(data, state, u.id, weapon, target.id, { support });
  let exp = f.attack.damage * f.attack.hit / 100;
  if (f.support) exp += f.support.damage * f.support.hit / 100;
  const lethal = f.attack.lethal || (f.support !== null && f.attack.damage + f.support.damage >= target.hp);
  let s = exp * (lethal ? 3 : 1);
  if (u.ai === 'target-carrier' && isCarrier(data, target)) s *= 1.2;
  // autoPlayer only: prefer finishing a damaged enemy over chipping a healthy one.
  if (finish && !lethal) s *= 1 + 0.5 * Math.min(1, (f.attack.damage + (f.support?.damage ?? 0)) / Math.max(1, target.hp));
  const counter = f.counter && !lethal ? f.counter.damage * f.counter.hit / 100 : 0;
  // autoPlayer only: never trade a unit for a hit it cannot finish (the counter alone would destroy it).
  if (finish && f.counter && !lethal && f.counter.hit >= 40 && f.counter.damage >= u.hp) return { net: -1, gross: -1, counter, lethal };
  return { net: s - counter * 0.5, gross: s, counter, lethal };
}

function bestSupport(data: GameData, state: GameState, u: Unit, weapon: Id, target: Unit): Id | null {
  let best: Id | null = null;
  let bestExp = 0;
  for (const s of q.supporters(data, state, u.id, weapon, target.id)) {
    const f = q.forecast(data, state, u.id, weapon, target.id, { support: s });
    const e = f.support ? f.support.damage * f.support.hit / 100 : 0;
    if (best === null || e > bestExp) { best = s; bestExp = e; }
  }
  return best;
}

function scoreArea(data: GameData, state: GameState, u: Unit, a: Extract<Action, { t: 'areaAttack' }>): number {
  const tiles = q.areaTiles(data, state, u.id, a.weapon, a.dir, a.at);
  let s = 0;
  for (const v of state.units) {
    if (v.id === u.id || v.gone !== 'no' || v.dockedIn !== null) continue;
    if (!tiles.some((t) => t.x === v.pos.x && t.y === v.pos.y)) continue;
    const f = q.forecast(data, state, u.id, a.weapon, v.id).attack;
    const e = f.damage * f.hit / 100 * (f.lethal ? 3 : 1);
    s += v.side !== u.side ? e : -e;
  }
  return s;
}

/** Extra knobs for the player's planner; the enemy passes none and plans exactly as before. */
interface PlanOpts {
  terrainDiv?: number;
  finish?: boolean;
  noMove?: boolean;
  /** True when ending a move on `to` to hit `T` is a bad idea. */
  avoid?: (to: Pos, T: Unit, lethal: boolean) => boolean;
  areaOk?: (a: Extract<Action, { t: 'areaAttack' }>) => boolean;
}

function bestPlan(data: GameData, state: GameState, u: Unit, legal: Action[], po: PlanOpts = {}): Opt | null {
  let best: Opt | null = null;
  let fallback: Opt | null = null;
  const consider = (o: Opt) => { if (o.score > 0 && (!best || o.score > best.score)) best = o; };
  // AI-2 ruling: a healthy unit that would only lose the counter-trade still attacks, so strong defenders cannot freeze the game.
  const healthy = hpPct(data, state, u) > 0.6;
  const fb = (o: Opt, sc: Scored) => {
    if (healthy && sc.gross > 0 && sc.counter < u.hp * 0.4 && (!fallback || sc.gross > fallback.score)) fallback = { ...o, score: sc.gross };
  };
  const fcCache = new Map<string, Scored>();
  // From the current tile: every legal attack.
  const seen = new Set<string>();
  for (const a of legal) {
    if (a.t === 'attack') {
      const key = `${a.weapon}|${a.target}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const T = state.units.find((x) => x.id === a.target)!;
      const sup = bestSupport(data, state, u, a.weapon, T);
      const act = legal.find((x) => x.t === 'attack' && x.weapon === a.weapon && x.target === a.target && x.support === sup) ?? a;
      const sc = scoreAttack(data, state, u, a.weapon, T, act.t === 'attack' ? act.support : null, po.finish);
      const o: Opt = { score: sc.net * (1 + terrainBonus(data, state, u.pos, po.terrainDiv)), action: act, lethal: sc.lethal };
      consider(o);
      fb(o, sc);
    } else if (a.t === 'areaAttack') {
      if (po.areaOk && !po.areaOk(a)) continue;
      const sc = scoreArea(data, state, u, a);
      consider({ score: sc, action: a });
    }
  }
  // From reachable tiles, with postMove weapons only.
  if (!u.moved && !po.noMove) {
    const moves = legal.filter((a): a is Extract<Action, { t: 'move' }> => a.t === 'move');
    for (const m of moves) {
      const ws = q.weapons(data, state, u.id, m.to);
      for (const s of ws) {
        if (!s.usable) continue;
        const wdef = data.machines[u.machine]!.weapons.find((w) => w.id === s.weapon)!;
        if (!wdef.postMove || wdef.area) continue;
        for (const tid of s.targets) {
          const T = state.units.find((x) => x.id === tid)!;
          const key = `${s.weapon}|${tid}`;
          let sc = fcCache.get(key);
          if (sc === undefined) { sc = scoreAttack(data, state, u, s.weapon, T, null, po.finish); fcCache.set(key, sc); }
          if (po.avoid && po.avoid(m.to, T, sc.lethal)) continue;
          const d = dist(m.to, T.pos);
          const stand = 1 + terrainBonus(data, state, m.to, po.terrainDiv) + (wdef.kind === 'ranged' ? d * 0.001 : 0);
          const o: Opt = { score: sc.net * stand, action: { t: 'attack', unit: u.id, weapon: s.weapon, target: tid, support: null }, move: m, lethal: sc.lethal };
          consider(o);
          fb(o, sc);
        }
      }
    }
  }
  return best ?? fallback;
}

function actForUnit(data: GameData, state: GameState, u: Unit): Action {
  const legal = legalActionsForUnit(data, state, u.id);
  const wait = legal.find((a) => a.t === 'wait') ?? { t: 'wait', unit: u.id } as Action;
  const cmds = legal.filter((a): a is Extract<Action, { t: 'command' }> => a.t === 'command');
  const cmd = (name: string) => cmds.find((a) => a.command === name);
  const pct = hpPct(data, state, u);
  // AI-3: survive first.
  if (pct < 0.3 && cmd('secondWind')) return cmd('secondWind')!;
  if (pct < 0.35 && cmd('brace')) return cmd('brace')!;
  // Repair and resupply (ABL-1/2).
  let rep: Extract<Action, { t: 'repair' }> | null = null;
  let repPct = 0.7;
  for (const a of legal) {
    if (a.t !== 'repair') continue;
    const T = state.units.find((x) => x.id === a.target)!;
    const p = hpPct(data, state, T);
    if (p < repPct) { rep = a; repPct = p; }
  }
  if (rep) return rep;
  for (const a of legal) {
    if (a.t !== 'resupply') continue;
    const T = state.units.find((x) => x.id === a.target)!;
    if (T.en < q.stats(data, state, T.id).maxEn * 0.35) return a;
  }
  // Attack.
  const plan = bestPlan(data, state, u, legal);
  if (plan) {
    if (plan.move) return plan.move;
    const a = plan.action;
    if (a.t === 'attack') {
      const T = state.units.find((x) => x.id === a.target)!;
      const f = q.forecast(data, state, u.id, a.weapon, T.id, { support: a.support });
      if (f.attack.hit < 60 && cmd('lock')) return cmd('lock')!;
      if (!f.attack.lethal && f.attack.damage * 2 >= T.hp && cmd('surge')) return cmd('surge')!;
    }
    return a;
  }
  // Stance movement.
  if (!u.moved) {
    const tgt = stanceTarget(data, state, u);
    if (tgt) {
      const dm = distMap(data, state, u, tgt.pos);
      const stage = data.stages.find((s) => s.id === state.stage)!;
      const at = (p: Pos) => dm[p.y * stage.width + p.x]!;
      let bestMove: Action | null = null;
      let bestD = at(u.pos);
      for (const a of legal) {
        if (a.t !== 'move') continue;
        const d = at(a.to);
        if (d < bestD) { bestD = d; bestMove = a; }
      }
      if (bestMove) return bestMove;
    }
  }
  return wait;
}

function act(data: GameData, state: GameState, side: Unit['side']): Action {
  const mine = state.units.filter((u) => u.side === side && u.gone === 'no');
  // Launch docked units next to the carrier, toward the enemy.
  for (const k of mine) {
    if (k.dockedIn !== null) continue;
    const launches = legalActionsForUnit(data, state, k.id).filter((a): a is Extract<Action, { t: 'launch' }> => a.t === 'launch');
    if (!launches.length) continue;
    const foes = hostiles(state, side);
    const score = (p: Pos) => (foes.length ? Math.min(...foes.map((f) => dist(f.pos, p))) : 0);
    return launches.reduce((b, x) => (score(x.to) < score(b.to) ? x : b));
  }
  const ready = mine.filter((u) => !u.done && u.dockedIn === null)
    .map((u) => ({ u, p: hpPct(data, state, u) }))
    .sort((a, b) => a.p - b.p);
  for (const { u } of ready) return actForUnit(data, state, u);
  return { t: 'endPhase' };
}

export function enemyPolicy(data: GameData, state: GameState): Action {
  const side = state.toAct;
  const s = engine.view(state, side);
  const a = s.pending ? respond(data, s) : act(data, s, side);
  return a;
}

// ---------- autoPlayer: a stand-in for a competent (not expert) human ----------
// Same engine reads as the enemy (view, legalActions, query.*). Behaviour: the carrier holds and shoots what comes to it,
// hurt units fall back and dock, fire is focused on kills, signature attacks get Resolve behind them, nobody walks into
// a boss blow that would one-shot them. Every choice is a fixed rule, so a seed replays exactly.

export const PLAYER_TUNING = { retreatPct: 0.3, relaunchPct: 0.8, repairPct: 0.6, terrainDiv: 200, leash: 9 };

interface PCtx {
  data: GameData;
  state: GameState;
  threat: Pos[];
  bosses: Unit[];
  carrier: Unit | null;
  bossBlows: Map<string, { hi: number; dmg: number }[]>;
}

function mkP(data: GameData, state: GameState, side: Unit['side']): PCtx {
  const foe: Unit['side'] = side === 'player' ? 'enemy' : 'player';
  return {
    data, state,
    threat: q.threat(data, state, foe),
    bosses: hostiles(state, side).filter((u) => u.boss),
    carrier: state.units.find((u) => u.side === side && u.gone === 'no' && u.dockedIn === null && isCarrier(data, u)) ?? null,
    bossBlows: new Map(),
  };
}

/** The boss's reach against `u`: would it one-shot `u` standing on `to`? (Manhattan reach, damage from the forecast.) */
function bossOneShot(P: PCtx, u: Unit, to: Pos, margin = 1): boolean {
  for (const b of P.bosses) {
    const key = `${b.id}|${u.id}`;
    let blows = P.bossBlows.get(key);
    if (!blows) {
      blows = [];
      const mv = q.stats(P.data, P.state, b.id).move;
      const surge = 1;
      for (const w of P.data.machines[b.machine]!.weapons) {
        if (b.en < w.en || b.fervor < w.fervor || (w.ammo !== null && (b.ammo[w.id] ?? 0) <= 0)) continue;
        let dmg = 0;
        try { dmg = q.forecast(P.data, P.state, b.id, w.id, u.id).attack.damage; } catch { dmg = 0; }
        blows.push({ hi: w.range[1] + (w.area?.size ?? 0) + (w.postMove ? mv : 0), dmg: dmg * surge });
      }
      P.bossBlows.set(key, blows);
    }
    const d = dist(b.pos, to);
    if (blows.some((w) => d <= w.hi && w.dmg >= u.hp * margin)) return true;
  }
  return false;
}

function marginFromThreat(P: PCtx, t: Pos): number {
  let m = Infinity;
  for (const th of P.threat) { const d = dist(th, t); if (d < m) m = d; if (m === 0) return 0; }
  return m;
}

const cmdOf = (legal: Action[], name: string, target?: Id): Extract<Action, { t: 'command' }> | undefined =>
  legal.find((a): a is Extract<Action, { t: 'command' }> => a.t === 'command' && a.command === name && (target === undefined || a.target === target));

const sizeRank: Record<string, number> = { S: 0, M: 1, L: 2, XL: 3 };

/** Resolve behind the attack the unit is about to make. Returns a command to cast first, if any. */
function preAttackCommand(P: PCtx, u: Unit, legal: Action[], a: Action): Action | null {
  const { data, state } = P;
  const mdef = data.machines[u.machine]!;
  if (a.t === 'areaAttack') {
    const w = mdef.weapons.find((x) => x.id === a.weapon)!;
    const tiles = q.areaTiles(data, state, u.id, a.weapon, a.dir, a.at);
    const hit = state.units.filter((v) => v.side !== u.side && v.gone === 'no' && v.dockedIn === null && tiles.some((t) => t.x === v.pos.x && t.y === v.pos.y));
    const big = w.tier === 'signature' || w.tier === 'combination';
    if (big && (hit.some((v) => v.boss) || hit.length >= 3)) return cmdOf(legal, 'surge') ?? null;
    return null;
  }
  if (a.t !== 'attack') return null;
  const T = state.units.find((x) => x.id === a.target)!;
  const w = mdef.weapons.find((x) => x.id === a.weapon)!;
  const f = q.forecast(data, state, u.id, a.weapon, T.id, { support: a.support });
  const total = f.attack.damage + (f.support?.damage ?? 0);
  const lethal = f.attack.lethal || total >= T.hp;
  const big = w.tier === 'signature' || w.tier === 'combination';
  // Tempo: a certain kill with another target in reach.
  if (lethal && f.attack.hit >= 95 && cmdOf(legal, 'tempo')) {
    const reach = q.stats(data, state, u.id).move + 6;
    if (hostiles(state, u.side).some((v) => v.id !== T.id && dist(v.pos, u.pos) <= reach)) return cmdOf(legal, 'tempo')!;
  }
  const makesKill = !lethal && f.attack.damage * 2 >= T.hp;
  const bigTarget = T.boss || sizeRank[data.machines[T.machine]!.size]! >= 2;
  const wantSurge = !lethal && (makesKill || (big && bigTarget) || (T.boss && w.tier === 'heavy'));
  if ((wantSurge || lethal) && f.attack.hit < (wantSurge ? 85 : 70) && cmdOf(legal, 'lock')) return cmdOf(legal, 'lock')!;
  if (wantSurge && cmdOf(legal, 'surge')) return cmdOf(legal, 'surge')!;
  return null;
}

/** The Fervor an ally is short of for a weapon it could use within one rally (+10). */
function fervorShort(P: PCtx, u: Unit): boolean {
  for (const w of P.data.machines[u.machine]!.weapons) if (w.fervor > u.fervor && w.fervor <= u.fervor + 10) return true;
  return false;
}

/** What a unit might still cast once everyone has moved and acted (commands work on done units). */
function endCommand(P: PCtx, u: Unit): Action | null {
  const { data, state } = P;
  const legal = legalActionsForUnit(data, state, u.id);
  if (!legal.some((a) => a.t === 'command')) return null;
  const pct = hpPct(data, state, u);
  // Exposure: what the enemy could do to this unit next phase.
  let exposure = 0;
  let attackers = 0;
  let worst = 0;
  for (const e of hostiles(state, u.side)) {
    const mv = q.stats(data, state, e.id).move;
    let best = 0;
    for (const w of data.machines[e.machine]!.weapons) {
      if (e.en < w.en || e.fervor < w.fervor || (w.ammo !== null && (e.ammo[w.id] ?? 0) <= 0)) continue;
      if (dist(e.pos, u.pos) > w.range[1] + (w.postMove ? mv : 0) + (w.area?.size ?? 0)) continue;
      let x = 0;
      try { const f = q.forecast(data, state, e.id, w.id, u.id).attack; x = f.damage * f.hit / 100; } catch { x = 0; }
      if (x > best) best = x;
    }
    if (best > 0) { exposure += best; attackers++; worst = Math.max(worst, best); }
  }
  const sw = cmdOf(legal, 'secondWind');
  if (sw && pct < 0.5 && exposure > 0) return sw;
  if (exposure >= u.hp * 0.5) {
    const slip = cmdOf(legal, 'slip');
    const brace = cmdOf(legal, 'brace');
    // Slip only against a blow that would finish the unit, and never on the carrier: a slipped carrier makes the
    // enemy AI decline every attack, which freezes the stage.
    const slipOk = slip && !isCarrier(data, u) && worst >= u.hp * 0.5;
    if (attackers >= 2 && brace) return brace;
    if (slipOk) return slip;
    if (brace) return brace;
  }
  // Heal and rally allies.
  let pick: Extract<Action, { t: 'command' }> | null = null;
  let low = 0.45;
  for (const a of legal) {
    if (a.t !== 'command' || a.command !== 'mend') continue;
    const T = state.units.find((x) => x.id === a.target);
    if (!T) continue;
    const p = hpPct(data, state, T);
    if (p < low) { low = p; pick = a; }
  }
  if (pick) return pick;
  for (const a of legal) {
    if (a.t !== 'command' || a.command !== 'rally') continue;
    const T = state.units.find((x) => x.id === a.target);
    if (T && fervorShort(P, T)) return a;
  }
  return null;
}

function safeCarrierMove(P: PCtx, u: Unit, legal: Action[]): Action | null {
  const stage = P.data.stages.find((s) => s.id === P.state.stage)!;
  const start = stage.placements.find((p) => p.unit === u.id)?.pos ?? u.pos;
  if (marginFromThreat(P, u.pos) >= 2) return null;
  let best: Action | null = null;
  let bestD = Infinity;
  for (const a of legal) {
    if (a.t !== 'move') continue;
    if (dist(a.to, start) > 4 || marginFromThreat(P, a.to) < 2) continue;
    const d = dist(a.to, start);
    if (d < bestD) { bestD = d; best = a; }
  }
  return best;
}

function playerStance(P: PCtx, u: Unit, legal: Action[]): Action | null {
  if (u.moved) return null;
  const { data, state } = P;
  const foes = hostiles(state, u.side);
  if (!foes.length) return null;
  const line = foes.filter((f) => !f.boss);
  const pool = line.length ? line : foes;
  const tgt = pool.reduce((b, x) => (dist(x.pos, u.pos) < dist(b.pos, u.pos) ? x : b));
  const dm = distMap(data, state, u, tgt.pos);
  const stage = data.stages.find((s) => s.id === state.stage)!;
  const at = (p: Pos) => dm[p.y * stage.width + p.x]!;
  let best: Action | null = null;
  let bestV = at(u.pos);
  for (const a of legal) {
    if (a.t !== 'move') continue;
    if (bossOneShot(P, u, a.to)) continue;
    if (P.carrier && dist(a.to, P.carrier.pos) > PLAYER_TUNING.leash) continue;
    const v = at(a.to) - terrainBonus(data, state, a.to, 40);
    if (v < bestV - 1e-9) { bestV = v; best = a; }
  }
  return best;
}

function retreatMove(P: PCtx, u: Unit, legal: Action[]): Action | null {
  const car = P.carrier;
  if (!car || u.moved) return null;
  const val = (p: Pos) => dist(p, car.pos) * 10 + (marginFromThreat(P, p) === 0 ? 5 : 0) + (bossOneShot(P, u, p) ? 100 : 0);
  let best: Action | null = null;
  let bestV = val(u.pos);
  for (const a of legal) {
    if (a.t !== 'move') continue;
    const v = val(a.to);
    if (v < bestV) { bestV = v; best = a; }
  }
  return best;
}

function playerOpts(P: PCtx, u: Unit, carrier: boolean): PlanOpts {
  const po: PlanOpts = {
    terrainDiv: PLAYER_TUNING.terrainDiv,
    finish: true,
    noMove: carrier,
    avoid: (to, T, lethal) => (!(T.boss && lethal) && bossOneShot(P, u, to)) || (!lethal && !!P.carrier && !carrier && dist(to, P.carrier.pos) > PLAYER_TUNING.leash),
  };
  if (carrier) {
    po.areaOk = (a) => {
      const tiles = q.areaTiles(P.data, P.state, u.id, a.weapon, a.dir, a.at);
      const hit = P.state.units.filter((v) => v.side !== u.side && v.gone === 'no' && v.dockedIn === null && tiles.some((t) => t.x === v.pos.x && t.y === v.pos.y));
      return hit.length >= 2 || hit.some((v) => v.boss);
    };
  }
  return po;
}

function playerUnitAct(P: PCtx, u: Unit, legal: Action[], plan: Opt | null): Action {
  const { data, state } = P;
  const wait = legal.find((a) => a.t === 'wait') ?? ({ t: 'wait', unit: u.id } as Action);
  const pct = hpPct(data, state, u);

  if (isCarrier(data, u)) {
    if (!plan?.lethal) {
      let rep: Extract<Action, { t: 'repair' }> | null = null;
      let rp = PLAYER_TUNING.repairPct;
      for (const a of legal) {
        if (a.t !== 'repair') continue;
        const p = hpPct(data, state, state.units.find((x) => x.id === a.target)!);
        if (p < rp) { rp = p; rep = a; }
      }
      if (rep) return rep;
    }
    for (const a of legal) {
      if (a.t !== 'resupply') continue;
      const T = state.units.find((x) => x.id === a.target)!;
      if (T.en < q.stats(data, state, T.id).maxEn * 0.35) return a;
    }
    if (plan) return preAttackCommand(P, u, legal, plan.action) ?? plan.action;
    return safeCarrierMove(P, u, legal) ?? wait;
  }

  // Hurt units, and units a boss blow would finish, fall back to the carrier and dock.
  const bossKill = plan?.lethal && plan.action.t === 'attack' && !!state.units.find((x) => x.id === (plan.action as Extract<Action, { t: 'attack' }>).target)?.boss;
  const hurt = pct < PLAYER_TUNING.retreatPct && !plan?.lethal;
  const doomed = !bossKill && bossOneShot(P, u, u.pos);
  if ((hurt || doomed) && P.carrier) {
    const dock = legal.find((a) => a.t === 'dock');
    if (dock) return dock;
    const mv = retreatMove(P, u, legal);
    if (mv) return mv;
    const sw = cmdOf(legal, 'secondWind');
    if (sw && hurt) return sw;
    const br = cmdOf(legal, 'brace');
    if (br) return br;
    if (!plan && hurt) return wait;
  }

  if (plan) {
    if (plan.move) return plan.move;
    return preAttackCommand(P, u, legal, plan.action) ?? plan.action;
  }
  // Nothing to shoot: top up in the hangar before the next push.
  if (pct < PLAYER_TUNING.relaunchPct && P.carrier) {
    const dock = legal.find((a) => a.t === 'dock');
    if (dock) return dock;
    const mv = retreatMove(P, u, legal);
    if (mv) return mv;
  }
  return playerStance(P, u, legal) ?? wait;
}

function playerPolicy(data: GameData, state: GameState): Action {
  const side = state.toAct;
  const P = mkP(data, state, side);
  const mine = state.units.filter((u) => u.side === side && u.gone === 'no');
  // Launch docked units that are healthy enough, onto the tile nearest the enemy.
  for (const k of mine) {
    if (k.dockedIn !== null) continue;
    const launches = legalActionsForUnit(data, state, k.id).filter((a): a is Extract<Action, { t: 'launch' }> => a.t === 'launch');
    const foes = hostiles(state, side);
    const score = (p: Pos) => (foes.length ? Math.min(...foes.map((f) => dist(f.pos, p))) : 0);
    const ok = launches.filter((a) => {
      const v = state.units.find((x) => x.id === a.unit)!;
      return hpPct(data, state, v) >= PLAYER_TUNING.relaunchPct && !bossOneShot(P, v, a.to, 0.7);
    });
    if (ok.length) return ok.reduce((b, x) => (score(x.to) < score(b.to) ? x : b));
  }
  const ready = mine.filter((u) => !u.done && u.dockedIn === null);
  const infos = ready.map((u) => {
    const legal = legalActionsForUnit(data, state, u.id);
    const car = isCarrier(data, u);
    const plan = bestPlan(data, state, u, legal, playerOpts(P, u, car));
    return { u, legal, plan, car };
  });
  const kill = infos.filter((i) => !i.car && i.plan?.lethal).sort((a, b) => b.plan!.score - a.plan!.score)[0];
  const order = kill ? [kill] : [...infos.filter((i) => !i.car).sort((a, b) => hpPct(data, state, a.u) - hpPct(data, state, b.u)), ...infos.filter((i) => i.car)];
  if (order.length) { const i = order[0]!; return playerUnitAct(P, i.u, i.legal, i.plan); }
  // Everyone has acted: last Resolve for defence and healing, then end the phase.
  for (const u of mine) {
    if (u.dockedIn !== null) continue;
    const c = endCommand(P, u);
    if (c) return c;
  }
  return { t: 'endPhase' };
}

export function autoPlayer(data: GameData, state: GameState): Action {
  const s = engine.view(state, state.toAct);
  return s.pending ? respond(data, s) : playerPolicy(data, s);
}

/** AI-5: uniform among the legal actions. */
export function randomPolicy(data: GameData, state: GameState, rand: () => number): Action {
  const legal = engine.legalActions(data, state);
  return legal[Math.min(legal.length - 1, Math.floor(rand() * legal.length))]!;
}
