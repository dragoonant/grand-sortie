// ENG-1: step is pure. A rejection returns the same state object and a reason.
import type { Action, Effect, EffectKind, GameEvent, GameState, GameData, Id, StepResult, Unit } from './types';
import type { Ctx } from './core';
import { areaStruck, areaTilesOf, gainXp, resolveArea, resolveExchange, weaponOf } from './combat';
import type { DC } from './combat';
import { clamp, draftOf, getUnit, mkCtx, other } from './core';
import { endPhase, settle } from './conditions';
import { commandCost, isLegal, legalActions, legalForUnit } from './legal';
import { pathTo } from './move';
import { ability, derive, fervorCap, maxEnOf, machineOf, maxHpOf } from './stats';

export function stepOnce(data: GameData, state: GameState, action: Action): StepResult {
  const reject = (reason: string): StepResult => ({ ok: false, state, reason });
  if (state.over) return reject('the stage is over');
  let c0: Ctx;
  try { c0 = mkCtx(data, state); } catch (e) { return reject(`bad state: ${(e as Error).message}`); }
  if (!isLegal(c0, action)) return reject(`illegal action: ${JSON.stringify(action)}`);
  const d = draftOf(state);
  const dc: DC = { ...mkCtx(data, d), out: [], post: [] };
  apply(dc, action);
  d.actionCount += 1;
  if (action.t !== 'endPhase') d.flags._pa = (d.flags._pa ?? 0) + 1;
  dc.out.push(...dc.post);
  dc.post.length = 0;
  settle(dc);
  return { ok: true, state: d, events: dc.out };
}

function push(u: Unit, kind: EffectKind, until: Effect['until'], by: Unit['side']): void {
  u.effects.push({ kind, until, by });
}

function healHp(dc: DC, u: Unit, amount: number): number {
  const before = u.hp;
  u.hp = Math.min(maxHpOf(dc, u), u.hp + amount);
  return u.hp - before;
}

function apply(dc: DC, a: Action): void {
  const st = dc.state;
  const ev: GameEvent[] = dc.out;
  switch (a.t) {
    case 'move': {
      const u = getUnit(st, a.unit)!;
      const path = pathTo(dc, u, a.to);
      u.movedFrom = { ...u.pos };
      u.pos = { x: a.to.x, y: a.to.y };
      u.moved = true;
      ev.push({ t: 'moved', unit: u.id, path });
      break;
    }
    case 'undoMove': {
      const u = getUnit(st, a.unit)!;
      u.pos = { ...u.movedFrom! };
      u.movedFrom = null;
      u.moved = false;
      ev.push({ t: 'moveUndone', unit: u.id, to: { ...u.pos } });
      break;
    }
    case 'attack': {
      const u = getUnit(st, a.unit)!;
      const t = getUnit(st, a.target)!;
      u.movedFrom = null;
      st.pending = { attacker: u.id, weapon: a.weapon, target: t.id, support: a.support ?? null };
      st.toAct = t.side;
      break;
    }
    case 'respond':
      resolveExchange(dc, { kind: a.kind, weapon: a.weapon, cover: a.cover ?? null });
      break;
    case 'areaAttack': {
      const u = getUnit(st, a.unit)!;
      const w = weaponOf(dc, u, a.weapon)!;
      const tiles = areaTilesOf(dc, u, w, a.dir, a.at);
      u.movedFrom = null;
      resolveArea(dc, u, w, areaStruck(dc, u, w, tiles));
      break;
    }
    case 'command': applyCommand(dc, a); break;
    case 'repair': {
      const u = getUnit(st, a.unit)!;
      const t = getUnit(st, a.target)!;
      const r = ability(dc, u, 'repair')!;
      const amt = healHp(dc, t, Math.floor(maxHpOf(dc, t) * r.pct / 100));
      u.done = true;
      u.movedFrom = null;
      ev.push({ t: 'healed', unit: t.id, by: u.id, hp: amt, en: 0, cause: 'repair' });
      gainXp(dc, u, 10);
      break;
    }
    case 'resupply': {
      const u = getUnit(st, a.unit)!;
      const t = getUnit(st, a.target)!;
      const before = t.en;
      t.en = maxEnOf(dc, t);
      for (const w of machineOf(dc, t).weapons) if (w.ammo !== null) t.ammo[w.id] = w.ammo;
      t.fervor = clamp(t.fervor - 5, dc.data.tuning.fervorMin, fervorCap(dc, t));
      u.done = true;
      u.movedFrom = null;
      ev.push({ t: 'healed', unit: t.id, by: u.id, hp: 0, en: t.en - before, cause: 'resupply' });
      break;
    }
    case 'dock': {
      const u = getUnit(st, a.unit)!;
      const k = getUnit(st, a.carrier)!;
      u.dockedIn = k.id;
      u.pos = { ...k.pos };
      u.done = true;
      u.movedFrom = null;
      k.movedFrom = null;
      ev.push({ t: 'docked', unit: u.id, carrier: k.id });
      break;
    }
    case 'launch': {
      const u = getUnit(st, a.unit)!;
      const k = getUnit(st, a.carrier)!;
      u.dockedIn = null;
      u.pos = { x: a.to.x, y: a.to.y };
      u.moved = true;
      u.movedFrom = null;
      u.done = false;
      k.movedFrom = null;
      ev.push({ t: 'launched', unit: u.id, carrier: k.id, to: { ...u.pos } });
      break;
    }
    case 'wait': {
      const u = getUnit(st, a.unit)!;
      u.done = true;
      u.movedFrom = null;
      ev.push({ t: 'waited', unit: u.id });
      break;
    }
    case 'endPhase': endPhase(dc); break;
  }
}

/** CMD-1, CMD-2 */
function applyCommand(dc: DC, a: Extract<Action, { t: 'command' }>): void {
  const u = getUnit(dc.state, a.unit)!;
  const side = u.side;
  u.resolve[a.pilot] = (u.resolve[a.pilot] ?? 0) - commandCost(dc, u, a.pilot, a.command);
  let amount = 0;
  const tgt = a.target ? getUnit(dc.state, a.target) : undefined;
  switch (a.command) {
    case 'lock': push(u, 'lock', 'phaseEnd', side); break;
    case 'slip': push(u, 'slip', 'nextIncoming', side); break;
    case 'brace': push(u, 'brace', 'phaseEnd', side); push(u, 'brace', 'phaseEnd', side); break; // two entries: see endPhase
    case 'surge': push(u, 'surge', 'nextAttack', side); break;
    case 'windfall': push(u, 'windfall', 'nextAttack', side); break;
    case 'tempo': push(u, 'tempo', 'phaseEnd', side); break;
    case 'hustle': push(u, 'hustle', 'phaseEnd', side); break;
    case 'secondWind': amount = healHp(dc, u, Math.floor(maxHpOf(dc, u) * 0.4)); break;
    case 'mend': if (tgt) amount = healHp(dc, tgt, Math.floor(maxHpOf(dc, tgt) * 0.5)); break;
    case 'rally':
      if (tgt) { const b = tgt.fervor; tgt.fervor = Math.min(fervorCap(dc, tgt), tgt.fervor + 10); amount = tgt.fervor - b; }
      break;
    case 'read': if (tgt) push(tgt, 'read', 'phaseEnd', side); break;
  }
  u.movedFrom = null;
  dc.out.push({ t: 'command', unit: u.id, pilot: a.pilot, command: a.command, target: tgt ? tgt.id : null, amount });
}

export const legalActionsOf = (data: GameData, state: GameState): Action[] => legalActions(mkCtx(data, state));
export const legalActionsForUnit = (data: GameData, state: GameState, unit: Id): Action[] => {
  const c = mkCtx(data, state);
  const u = getUnit(state, unit);
  return u ? legalForUnit(c, u) : [];
};
export { other, derive };
