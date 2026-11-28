// MOVE-1..5: movement. Costs, passing through allies, ending on empty tiles.
import type { Ctx } from './core';
import { DIRS, inBounds, occupancy, onMap, terrainAt, tileIdx } from './core';
import type { Pos, Unit } from './types';
import { derive, machineOf } from './stats';

/** MOVE-4: cost for the unit to enter a tile, or null when it cannot. */
export function enterCost(c: Ctx, u: Unit, p: Pos): number | null {
  if (!inBounds(c.stage, p)) return null;
  const t = terrainAt(c, p);
  if (t.blocksAir) return null;
  if (c.stage.env === 'space' || machineOf(c, u).flying) return 1;
  return t.moveCost >= 99 ? null : t.moveCost;
}

export interface Reach { pos: Pos; cost: number; prev: number }
/** Relaxation over small integer costs. Returns every tile the unit can pass or stop on, keyed by tile index. */
export function reachMap(c: Ctx, u: Unit, budget: number, occ = occupancy(c)): Map<number, Reach> {
  const best = new Map<number, Reach>();
  const startIdx = tileIdx(c.stage, u.pos);
  best.set(startIdx, { pos: { ...u.pos }, cost: 0, prev: -1 });
  const queue: number[] = [startIdx];
  for (let qi = 0; qi < queue.length; qi++) {
    const cur = best.get(queue[qi]!)!;
    for (const d of DIRS) {
      const np: Pos = { x: cur.pos.x + d.x, y: cur.pos.y + d.y };
      const cost = enterCost(c, u, np);
      if (cost === null) continue;
      const total = cur.cost + cost;
      if (total > budget) continue;
      const idx = tileIdx(c.stage, np);
      const occupant = occ.get(idx);
      if (occupant && occupant.id !== u.id && occupant.side !== u.side) continue; // MOVE-5 enemies block
      const known = best.get(idx);
      if (known && known.cost <= total) continue;
      best.set(idx, { pos: np, cost: total, prev: tileIdx(c.stage, cur.pos) });
      queue.push(idx);
    }
  }
  return best;
}

export function moveBudget(c: Ctx, u: Unit): number {
  return derive(c, u).move;
}

/** MOVE-3/5: tiles the unit may stop on, own tile first with cost 0. A spent unit gets only its own tile. */
export function moveRange(c: Ctx, u: Unit, ignoreSpent = false): { pos: Pos; cost: number }[] {
  if (!onMap(u)) return [];
  const own = [{ pos: { ...u.pos }, cost: 0 }];
  if (!ignoreSpent && (u.moved || u.done)) return own;
  const occ = occupancy(c);
  const reach = reachMap(c, u, moveBudget(c, u), occ);
  const out = [...own];
  const keys = [...reach.keys()].sort((a, b) => a - b);
  for (const k of keys) {
    const r = reach.get(k)!;
    if (r.prev === -1) continue;
    const occupant = occ.get(k);
    if (occupant && occupant.id !== u.id) continue; // allies can be passed, not stood on
    out.push({ pos: r.pos, cost: r.cost });
  }
  return out;
}

export function pathTo(c: Ctx, u: Unit, to: Pos): Pos[] {
  const reach = reachMap(c, u, moveBudget(c, u));
  const target = tileIdx(c.stage, to);
  if (!reach.has(target)) return [];
  const path: Pos[] = [];
  let k = target;
  while (k !== -1) {
    const r = reach.get(k)!;
    path.push({ ...r.pos });
    k = r.prev;
  }
  return path.reverse();
}

/** A tile a unit could be placed on (launch, spawn): in bounds, passable for it, empty. */
export function canStand(c: Ctx, u: Unit, p: Pos, occ: Map<number, Unit>): boolean {
  if (enterCost(c, u, p) === null) return false;
  return !occ.has(tileIdx(c.stage, p));
}

export function onMapOnly(u: Unit): boolean {
  return onMap(u);
}
