// Placements: stage start, spawn events, CAR-5.
import type { Placement, Pos, Unit } from './types';
import type { Ctx } from './core';
import { DIRS, dist, occupancy, onMap, tileIdx } from './core';
import { enterCost } from './move';
import { ability } from './stats';
import { buildUnit } from './units';

/** The nearest tile to `want` the unit can stand on and nobody holds. */
export function findFree(c: Ctx, u: Unit, want: Pos): Pos {
  const occ = occupancy(c);
  const maxR = c.stage.width + c.stage.height;
  for (let r = 0; r <= maxR; r++) {
    for (let dy = -r; dy <= r; dy++) {
      const rem = r - Math.abs(dy);
      for (const dx of rem === 0 ? [0] : [-rem, rem]) {
        const p = { x: want.x + dx, y: want.y + dy };
        if (enterCost(c, u, p) === null) continue;
        if (occ.has(tileIdx(c.stage, p))) continue;
        return p;
      }
    }
  }
  return { ...want };
}

/** CAR-5: the first allied carrier with room. */
export function firstCarrierWithRoom(c: Ctx, side: Unit['side']): Unit | undefined {
  return c.state.units.find((v) => v.side === side && onMap(v) && ability(c, v, 'hangar') !== undefined
    && c.state.units.filter((x) => x.dockedIn === v.id).length < (ability(c, v, 'hangar')?.capacity ?? 0));
}

/** Allied reinforcements without a campaign record fight at the average level of the roster's pilots (RULING). */
export function rosterAverageLevel(c: Ctx): number {
  const lv = c.campaign.roster.map((r) => c.campaign.pilots[r.pilot]?.level ?? 1);
  return lv.length ? Math.round(lv.reduce((a, b) => a + b, 0) / lv.length) : 1;
}

/** Builds the unit a placement describes, drops it on the nearest free tile (or into a hangar) and adds it to the state. */
export function spawnPlacement(c: Ctx, pl: Placement, at?: Pos): Unit {
  const st = c.state;
  const roster = pl.side === 'player' ? c.campaign.roster.find((r) => r.unit === pl.unit) : undefined;
  const rec = roster ? c.campaign.pilots[roster.pilot] : undefined;
  const u = roster
    ? buildUnit(c, {
      id: pl.unit, side: 'player', machine: roster.machine, pilot: roster.pilot, subPilots: roster.subPilots, pos: at ?? pl.pos,
      level: rec?.level ?? 1, upgrades: roster.upgrades, parts: roster.parts, ai: 'advance', boss: false, retreatAtPct: 0,
    })
    : buildUnit(c, {
      id: pl.unit, side: pl.side, machine: pl.machine, pilot: pl.pilot, subPilots: pl.subPilots ?? [], pos: at ?? pl.pos,
      level: pl.side === 'player' ? (c.campaign.pilots[pl.pilot]?.level ?? rosterAverageLevel(c)) : (pl.level ?? 1), upgrades: pl.upgrades ?? 0, parts: [], ai: pl.ai ?? 'advance', boss: pl.boss ?? false, retreatAtPct: pl.retreatAtPct ?? 0,
    });
  const carrier = pl.docked ? firstCarrierWithRoom(c, u.side) : undefined;
  if (carrier) {
    u.dockedIn = carrier.id;
    u.pos = { ...carrier.pos };
  } else {
    u.pos = findFree(c, u, at ?? pl.pos);
  }
  st.units.push(u);
  return u;
}

export const adjacent = (a: Pos, b: Pos): boolean => dist(a, b) === 1;
export { DIRS };
