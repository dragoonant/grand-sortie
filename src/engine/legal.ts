// ENG-2, ENG-3: the list of legal actions, and the check `step` uses (membership in that list, unit by unit).
import type { Action, CommandId, Id, Pos, ResponseKind, Unit } from './types';
import type { Ctx } from './core';
import { DIRS, dist, getUnit, maxStall, occupancy, onMap, tileIdx } from './core';
import { areaOptions, counterWeapons, coverersOf, supportersOf, weaponOf, weaponStatus } from './combat';
import { canStand, moveRange } from './move';
import { aceEffect, ability, derive, knownCommands, maxEnOf, maxHpOf, fervorCap, machineOf, pilotsAboard, skillRank } from './stats';

// ---------- commands (CMD) ----------

/** CMD-1: resolveSaver and the ace resolveCost bonus reduce the cost (round up). resolveSaver is 20% (RULING). */
export function commandCost(c: Ctx, u: Unit, pilot: Id, cmd: CommandId): number {
  const base = c.data.commands[cmd].cost;
  let m = 1;
  if (skillRank(c, u, pilot, 'resolveSaver') > 0) m *= 0.8;
  const ace = aceEffect(c, u);
  if (ace && ace.kind === 'resolveCost') m *= 1 - ace.pct / 100;
  return Math.max(0, Math.ceil(base * m - 1e-9));
}

export interface CommandStatus { pilot: Id; command: CommandId; cost: number; usable: boolean; reason: string; targets: Id[] }

/** CMD-2..4 */
export function commandStatus(c: Ctx, u: Unit, pilot: Id, cmd: CommandId): CommandStatus {
  const cost = commandCost(c, u, pilot, cmd);
  const row = (usable: boolean, reason: string, targets: Id[] = []): CommandStatus => ({ pilot, command: cmd, cost, usable, reason, targets });
  if (!onMap(u)) return row(false, 'not on the map');
  if ((u.resolve[pilot] ?? 0) < cost) return row(false, 'not enough Resolve');
  const fx = (k: string): boolean => u.effects.some((e) => e.kind === k);
  const d = derive(c, u);
  switch (cmd) {
    case 'lock': case 'slip': case 'brace': case 'surge': case 'windfall': case 'tempo':
      return fx(cmd) ? row(false, 'already active') : row(true, '');
    case 'hustle':
      if (fx('hustle')) return row(false, 'already active');
      if (u.moved) return row(false, 'already moved');
      return row(true, '');
    case 'secondWind':
      return u.hp >= d.maxHp ? row(false, 'HP is full') : row(true, '');
    case 'rally': {
      const t = c.state.units.filter((x) => x.side === u.side && x.id !== u.id && onMap(x) && x.fervor < fervorCap(c, x)).map((x) => x.id);
      return t.length ? row(true, '', t) : row(false, 'no ally to rally');
    }
    case 'mend': {
      const t = c.state.units.filter((x) => x.side === u.side && x.id !== u.id && onMap(x) && x.hp < maxHpOf(c, x)).map((x) => x.id);
      return t.length ? row(true, '', t) : row(false, 'no ally to mend');
    }
    case 'read': {
      const t = c.state.units.filter((x) => x.side !== u.side && onMap(x) && !x.effects.some((e) => e.kind === 'read')).map((x) => x.id);
      return t.length ? row(true, '', t) : row(false, 'no enemy to read');
    }
  }
}

export function commandList(c: Ctx, u: Unit): CommandStatus[] {
  const out: CommandStatus[] = [];
  for (const pid of pilotsAboard(u)) for (const cmd of knownCommands(c, u, pid)) out.push(commandStatus(c, u, pid, cmd));
  return out;
}

// ---------- the list ----------

export function respondActions(c: Ctx): Action[] {
  const p = c.state.pending;
  if (!p) return [];
  const A = getUnit(c.state, p.attacker);
  const D = getUnit(c.state, p.target);
  if (!A || !D) return [];
  const w = weaponOf(c, A, p.weapon);
  const covers: (Id | null)[] = [null, ...coverersOf(c, D, w).map((x) => x.id)];
  const kinds: { kind: ResponseKind; weapon?: Id }[] = [{ kind: 'guard' }, { kind: 'evade' }, ...counterWeapons(c, D, A).map((x) => ({ kind: 'counter' as const, weapon: x.id }))];
  const out: Action[] = [];
  for (const k of kinds) {
    for (const cov of covers) {
      const a: Action = { t: 'respond', kind: k.kind };
      if (k.weapon !== undefined) a.weapon = k.weapon;
      if (cov !== null) a.cover = cov;
      out.push(a);
    }
  }
  return out;
}

const adjacentTiles = (p: Pos): Pos[] => DIRS.map((d) => ({ x: p.x + d.x, y: p.y + d.y }));

export function legalForUnit(c: Ctx, u: Unit): Action[] {
  const st = c.state;
  if (st.over || st.pending || u.side !== st.phase || u.gone !== 'no') return [];
  if ((st.flags._pa ?? 0) >= maxStall) return [];
  const out: Action[] = [];
  const m = machineOf(c, u);
  if (u.dockedIn === null) {
    if (!u.done) {
      if (!u.moved) for (const r of moveRange(c, u)) if (r.pos.x !== u.pos.x || r.pos.y !== u.pos.y) out.push({ t: 'move', unit: u.id, to: r.pos });
      if (u.moved && u.movedFrom && !occupancy(c).has(tileIdx(c.stage, u.movedFrom))) out.push({ t: 'undoMove', unit: u.id });
      for (const w of m.weapons) {
        const status = weaponStatus(c, u, w);
        if (!status.usable) continue;
        if (w.area) {
          for (const o of areaOptions(c, u, w, u.pos)) {
            const a: Action = { t: 'areaAttack', unit: u.id, weapon: w.id };
            if (o.dir !== undefined) a.dir = o.dir;
            if (o.at) a.at = o.at;
            out.push(a);
          }
          continue;
        }
        for (const tid of status.targets) {
          const T = getUnit(st, tid)!;
          out.push({ t: 'attack', unit: u.id, weapon: w.id, target: tid, support: null });
          for (const s of supportersOf(c, u, w, T)) out.push({ t: 'attack', unit: u.id, weapon: w.id, target: tid, support: s.id });
        }
      }
      if (ability(c, u, 'repair')) {
        for (const t of st.units) if (t.side === u.side && t.id !== u.id && onMap(t) && dist(t.pos, u.pos) === 1 && t.hp < maxHpOf(c, t)) out.push({ t: 'repair', unit: u.id, target: t.id });
      }
      if (ability(c, u, 'resupply') && !u.moved) {
        for (const t of st.units) if (t.side === u.side && t.id !== u.id && onMap(t) && dist(t.pos, u.pos) === 1 && needsSupply(c, t)) out.push({ t: 'resupply', unit: u.id, target: t.id });
      }
      if (!ability(c, u, 'hangar')) {
        for (const k of st.units) {
          if (k.side === u.side && k.id !== u.id && onMap(k) && dist(k.pos, u.pos) === 1 && hangarRoom(c, k) > 0) out.push({ t: 'dock', unit: u.id, carrier: k.id });
        }
      }
      out.push({ t: 'wait', unit: u.id });
    }
    for (const s of commandList(c, u)) {
      if (!s.usable) continue;
      if (s.targets.length === 0) out.push({ t: 'command', unit: u.id, pilot: s.pilot, command: s.command });
      else for (const t of s.targets) out.push({ t: 'command', unit: u.id, pilot: s.pilot, command: s.command, target: t });
    }
    if (ability(c, u, 'hangar')) {
      const occ = occupancy(c);
      for (const v of st.units) {
        if (v.dockedIn !== u.id || v.gone !== 'no' || v.done) continue;
        for (const p of adjacentTiles(u.pos)) if (canStand(c, v, p, occ)) out.push({ t: 'launch', carrier: u.id, unit: v.id, to: p });
      }
    }
  }
  return out;
}

export function hangarRoom(c: Ctx, carrier: Unit): number {
  const h = ability(c, carrier, 'hangar');
  if (!h) return 0;
  return h.capacity - c.state.units.filter((x) => x.dockedIn === carrier.id && x.gone === 'no').length;
}

/** ABL-2: only worth doing if the ally is missing EN or ammo. */
export function needsSupply(c: Ctx, t: Unit): boolean {
  if (t.en < maxEnOf(c, t)) return true;
  for (const w of machineOf(c, t).weapons) if (w.ammo !== null && (t.ammo[w.id] ?? 0) < w.ammo) return true;
  return false;
}

export function legalActions(c: Ctx): Action[] {
  const st = c.state;
  if (st.over) return [];
  if (st.pending) return respondActions(c);
  const out: Action[] = [];
  for (const u of st.units) out.push(...legalForUnit(c, u));
  out.push({ t: 'endPhase' });
  return out;
}

// ---------- ENG-3: the check step uses ----------

const ALLOWED: Record<string, string[]> = {
  move: ['t', 'unit', 'to'], undoMove: ['t', 'unit'], attack: ['t', 'unit', 'weapon', 'target', 'support'],
  areaAttack: ['t', 'unit', 'weapon', 'dir', 'at'], respond: ['t', 'kind', 'weapon', 'cover'],
  command: ['t', 'unit', 'pilot', 'command', 'target'], repair: ['t', 'unit', 'target'], resupply: ['t', 'unit', 'target'],
  dock: ['t', 'unit', 'carrier'], launch: ['t', 'carrier', 'unit', 'to'], wait: ['t', 'unit'], endPhase: ['t'],
};

/** Canonical key: optional fields equal whether absent, undefined or null. */
export function canon(a: Action): string {
  const n = (v: unknown): unknown => (v === undefined ? null : v);
  switch (a.t) {
    case 'move': return JSON.stringify(['move', a.unit, n(a.to?.x), n(a.to?.y)]);
    case 'undoMove': return JSON.stringify(['undoMove', a.unit]);
    case 'attack': return JSON.stringify(['attack', a.unit, a.weapon, a.target, n(a.support)]);
    case 'areaAttack': return JSON.stringify(['areaAttack', a.unit, a.weapon, n(a.dir), n(a.at?.x), n(a.at?.y)]);
    case 'respond': return JSON.stringify(['respond', a.kind, n(a.weapon), n(a.cover)]);
    case 'command': return JSON.stringify(['command', a.unit, a.pilot, a.command, n(a.target)]);
    case 'repair': return JSON.stringify(['repair', a.unit, a.target]);
    case 'resupply': return JSON.stringify(['resupply', a.unit, a.target]);
    case 'dock': return JSON.stringify(['dock', a.unit, a.carrier]);
    case 'launch': return JSON.stringify(['launch', a.carrier, a.unit, n(a.to?.x), n(a.to?.y)]);
    case 'wait': return JSON.stringify(['wait', a.unit]);
    case 'endPhase': return JSON.stringify(['endPhase']);
  }
}

export function isLegal(c: Ctx, a: Action): boolean {
  try {
    const st = c.state;
    if (st.over || !a || typeof a !== 'object') return false;
    const allowed = ALLOWED[a.t];
    if (!allowed) return false;
    for (const k of Object.keys(a)) if (!allowed.includes(k) && (a as unknown as Record<string, unknown>)[k] !== undefined) return false;
    const key = canon(a);
    if (st.pending) return a.t === 'respond' && respondActions(c).some((x) => canon(x) === key);
    if (a.t === 'respond') return false;
    if (a.t === 'endPhase') return true;
    const owner = getUnit(st, a.t === 'launch' ? a.carrier : (a as { unit: Id }).unit);
    if (!owner) return false;
    return legalForUnit(c, owner).some((x) => canon(x) === key);
  } catch {
    return false;
  }
}

export { onMap };
