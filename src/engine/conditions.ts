// TURN-2/3/5: phase start and end, stage events, win and lose.
import type { Cond, GameEvent, Id, Side, StageEffect, Unit } from './types';
import type { Ctx } from './core';
import { dist, getUnit, onMap, other } from './core';
import type { DC } from './combat';
import { fervorCap, maxEnOf, maxHpOf, ability, pilotsAboard, maxResolveOf } from './stats';
import { spawnPlacement } from './spawn';
import { clamp } from './core';

export function evalCond(c: Ctx, cond: Cond): boolean {
  const st = c.state;
  switch (cond.kind) {
    case 'allEnemiesDown': return st.units.every((u) => u.side !== 'enemy' || u.gone !== 'no');
    case 'unitDown': return getUnit(st, cond.unit)?.gone === 'destroyed';
    case 'unitGone': { const u = getUnit(st, cond.unit); return !!u && u.gone !== 'no'; }
    case 'anyPlayerDown':
      return st.units.some((u) => u.side === 'player' && u.gone === 'destroyed' && (cond.units.length === 0 || cond.units.includes(u.id)));
    case 'turnReached': return st.turn >= cond.turn;
    case 'unitAt': {
      const p = { x: cond.x, y: cond.y };
      if (cond.unit === 'anyPlayer') return st.units.some((u) => u.side === 'player' && onMap(u) && dist(u.pos, p) <= cond.r);
      const u = getUnit(st, cond.unit);
      return !!u && onMap(u) && dist(u.pos, p) <= cond.r;
    }
    case 'hpBelowPct': {
      const u = getUnit(st, cond.unit);
      return !!u && u.hp * 100 < cond.pct * maxHpOf(c, u);
    }
    case 'flag': return (st.flags[cond.flag] ?? 0) > 0;
    case 'not': return !evalCond(c, cond.cond);
    case 'all': return cond.conds.every((x) => evalCond(c, x));
    case 'any': return cond.conds.some((x) => evalCond(c, x));
  }
}

function runEffect(dc: DC, e: StageEffect): void {
  const st = dc.state;
  switch (e.kind) {
    case 'story': dc.out.push({ t: 'story', scene: e.scene }); break;
    case 'spawn': {
      const ids: Id[] = [];
      for (const pl of e.units) {
        if (getUnit(st, pl.unit)) continue;
        ids.push(spawnPlacement(dc, pl).id);
      }
      dc.out.push({ t: 'spawned', units: ids });
      break;
    }
    case 'setFlag': st.flags[e.flag] = 1; break;
    case 'objective':
      if (e.win) st.win = e.win;
      if (e.lose) st.lose = e.lose;
      if (e.text !== undefined) st.objectiveText = e.text;
      dc.out.push({ t: 'objective', text: e.text ?? st.objectiveText });
      break;
    case 'fervor':
      for (const u of st.units) if (u.side === e.side && onMap(u)) u.fervor = clamp(u.fervor + e.add, dc.data.tuning.fervorMin, fervorCap(dc, u));
      break;
    case 'grantPart': st.partsEarned.push(e.part); dc.out.push({ t: 'granted', credits: 0, part: e.part }); break;
    case 'grantCredits': st.creditsEarned += e.credits; dc.out.push({ t: 'granted', credits: e.credits, part: null }); break;
    case 'removeUnit': {
      const u = getUnit(st, e.unit);
      if (u && u.gone === 'no') {
        u.gone = 'retreated';
        u.dockedIn = null;
        for (const v of st.units) if (v.dockedIn === u.id) { v.gone = 'retreated'; v.dockedIn = null; }
        dc.out.push({ t: 'removed', unit: u.id });
      }
      break;
    }
    case 'joinRoster':
      if (!st.joined.includes(e.unit)) { st.joined.push(e.unit); dc.out.push({ t: 'joined', unit: e.unit }); }
      break;
  }
}

function fireEvent(dc: DC, id: Id, effects: StageEffect[]): void {
  dc.state.fired.push(id);
  for (const e of effects) runEffect(dc, e);
}

/** TURN-5: events without atPhaseStart, in listed order, each once; repeats while a pass fires something. */
function fireGeneral(dc: DC): void {
  for (let pass = 0; pass < 10; pass++) {
    let any = false;
    for (const ev of dc.stage.events) {
      if (ev.atPhaseStart || dc.state.fired.includes(ev.id)) continue;
      if (evalCond(dc, ev.when)) { fireEvent(dc, ev.id, ev.effects); any = true; }
    }
    if (!any) return;
  }
}

/** Ace condition tracking (XP-4): held at the win and never failed once it had held. */
function trackAce(dc: DC): boolean {
  const ok = evalCond(dc, dc.stage.ace.cond);
  if (ok) dc.state.flags._aceSeen = 1;
  else if (dc.state.flags._aceSeen) dc.state.aceFailed = true;
  return ok;
}

/** TURN-5: events, then win before lose. */
export function settle(dc: DC): void {
  const st = dc.state;
  if (st.over) return;
  fireGeneral(dc);
  const aceOk = trackAce(dc);
  const win = evalCond(dc, st.win);
  const lose = !win && (evalCond(dc, st.lose) || !st.units.some((u) => u.side === 'player' && u.gone === 'no'));
  if (win || lose) {
    st.over = win ? 'win' : 'lose';
    if (win && !aceOk) st.aceFailed = true;
    st.pending = null;
    st.toAct = st.phase;
    dc.out.push({ t: 'over', result: st.over });
  }
}

function heal(dc: DC, u: Unit, hp: number, en: number, cause: 'terrain' | 'regen' | 'dock', by: Id): void {
  const dh = Math.max(0, Math.min(hp, maxHpOf(dc, u) - u.hp));
  const de = Math.max(0, Math.min(en, maxEnOf(dc, u) - u.en));
  u.hp += dh;
  u.en += de;
  if (dh > 0 || de > 0) dc.out.push({ t: 'healed', unit: u.id, by, hp: dh, en: de, cause });
}

/** TURN-2 */
export function startPhase(dc: DC, side: Side): void {
  const st = dc.state;
  dc.out.push({ t: 'phase', side, turn: st.turn });
  for (const ev of dc.stage.events) {
    if (ev.atPhaseStart === side && !st.fired.includes(ev.id) && evalCond(dc, ev.when)) fireEvent(dc, ev.id, ev.effects);
  }
  for (const u of st.units) {
    if (u.side !== side || u.gone !== 'no') continue;
    if (u.dockedIn !== null) {
      const p = dc.data.tuning.dockRegenPct;
      heal(dc, u, Math.floor(maxHpOf(dc, u) * p / 100), Math.floor(maxEnOf(dc, u) * p / 100), 'dock', u.dockedIn);
      for (const w of dc.data.machines[u.machine]?.weapons ?? []) if (w.ammo !== null) u.ammo[w.id] = w.ammo;
      continue;
    }
    const regen = dc.data.terrain[dc.stage.terrain[u.pos.y]?.[u.pos.x] ?? 'plain'].regen;
    if (regen > 0) heal(dc, u, Math.floor(maxHpOf(dc, u) * regen / 100), Math.floor(maxEnOf(dc, u) * regen / 100), 'terrain', u.id);
    const rh = ability(dc, u, 'regenHp');
    const re = ability(dc, u, 'regenEn');
    if (rh || re) heal(dc, u, rh ? Math.floor(maxHpOf(dc, u) * rh.pct / 100) : 0, re ? Math.floor(maxEnOf(dc, u) * re.pct / 100) : 0, 'regen', u.id);
  }
  for (const u of st.units) {
    if (u.side !== side || u.gone !== 'no') continue;
    u.moved = false;
    u.done = false;
    u.movedFrom = null;
    u.supportAttacksLeft = supportRank(dc, u, 'supportAttack');
    u.supportDefendsLeft = supportRank(dc, u, 'supportDefend');
  }
  st.flags._pa = 0;
  settle(dc);
}

function supportRank(dc: DC, u: Unit, s: 'supportAttack' | 'supportDefend'): number {
  const def = dc.data.pilots[u.pilot];
  let r = 0;
  for (const k of def?.skills ?? []) if (k.id === s) r += Math.max(1, k.rank);
  const rec = u.side === 'player' ? dc.campaign.pilots[u.pilot] : undefined;
  for (const k of rec?.bought ?? []) if (k.id === s) r += Math.max(1, k.rank);
  return r;
}

/** TURN-3 and TURN-4 */
export function endPhase(dc: DC): void {
  const st = dc.state;
  const side = st.phase;
  for (const u of st.units) {
    if (u.gone !== 'no') continue;
    let braceDropped = false;
    u.effects = u.effects.filter((e) => {
      if (e.kind === 'read') return e.by !== side;
      if (u.side !== side || e.until !== 'phaseEnd') return true;
      if (e.kind === 'brace') { // two entries: the first ends with this phase, the second with the owner's next phase
        if (!braceDropped) { braceDropped = true; return false; }
        return true;
      }
      return false;
    });
  }
  if (side === 'enemy') st.turn += 1;
  st.phase = other(side);
  st.toAct = st.phase;
  startPhase(dc, st.phase);
}

export { pilotsAboard, maxResolveOf };
