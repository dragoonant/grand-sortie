// ENG-5: every number the interface shows. Forecast and resolution share evalBeat.
import type { Forecast, GameData, GameState, Id, Pos, ResponseKind, Side, WeaponStatus } from './types';
import type { Ctx } from './core';
import { getUnit, mkCtx, onMap, tileIdx } from './core';
import {
  areaOptions, areaTilesOf, bestCounter, bestSupport, comboPartners, coverersOf, evalBeat, supportersOf, toForecast, weaponOf, weaponStatus,
} from './combat';
import type { BeatSpec } from './combat';
import { commandList } from './legal';
import { moveRange, pathTo, reachMap, moveBudget } from './move';
import { derive, machineOf, weaponRange } from './stats';
import type { DerivedStats } from './types';
import { dist } from './core';

const need = (c: Ctx, id: Id) => {
  const u = getUnit(c.state, id);
  if (!u) throw new Error(`unknown unit ${id}`);
  return u;
};

export function stats(data: GameData, state: GameState, unit: Id): DerivedStats {
  const c = mkCtx(data, state);
  return derive(c, need(c, unit));
}
export function moveRangeQ(data: GameData, state: GameState, unit: Id) {
  const c = mkCtx(data, state);
  return moveRange(c, need(c, unit));
}
export function pathQ(data: GameData, state: GameState, unit: Id, to: Pos): Pos[] {
  const c = mkCtx(data, state);
  return pathTo(c, need(c, unit), to);
}
export function weaponsQ(data: GameData, state: GameState, unit: Id, from?: Pos): WeaponStatus[] {
  const c = mkCtx(data, state);
  const u = need(c, unit);
  return machineOf(c, u).weapons.map((w) => weaponStatus(c, u, w, from ?? u.pos));
}

export function forecastQ(
  data: GameData, state: GameState, attacker: Id, weapon: Id, target: Id,
  opts: { support?: Id | null; response?: ResponseKind; cover?: Id | null } = {},
): Forecast {
  const c = mkCtx(data, state);
  const A = need(c, attacker);
  const T = need(c, target);
  const w = weaponOf(c, A, weapon);
  if (!w) throw new Error(`unknown weapon ${weapon}`);
  const response = opts.response ?? 'none';
  const cov = opts.cover ? getUnit(state, opts.cover) : undefined;
  const struck = cov ?? T;
  const spec: BeatSpec = {
    kind: 'attack', actor: A.id, partners: w.combo ? comboPartners(c, A, w, A.pos).units.map((x) => x.id) : [], weapon: w, target: struck.id,
    coverFor: cov ? T.id : null, response: cov ? 'guard' : w.area ? 'none' : response,
  };
  const attack = toForecast(spec, evalBeat(c, spec));
  let support: Forecast['support'] = null;
  const S = opts.support && !w.area && !w.combo ? getUnit(state, opts.support) : undefined;
  if (S) {
    const best = bestSupport(c, S, T);
    if (best) {
      const sspec: BeatSpec = { ...best.spec, response };
      support = { ...toForecast(sspec, evalBeat(c, sspec)), by: S.id };
    }
  }
  let counter: Forecast['counter'] = null;
  if (!w.area) {
    const best = bestCounter(c, T, A);
    if (best) counter = toForecast(best.spec, best.nums);
  }
  return { attack, support, counter, response: w.area ? 'none' : response };
}

export function areaTilesQ(data: GameData, state: GameState, unit: Id, weapon: Id, dir?: 0 | 1 | 2 | 3, at?: Pos): Pos[] {
  const c = mkCtx(data, state);
  const u = need(c, unit);
  const w = weaponOf(c, u, weapon);
  return w ? areaTilesOf(c, u, w, dir, at) : [];
}
export function supportersQ(data: GameData, state: GameState, attacker: Id, weapon: Id, target: Id): Id[] {
  const c = mkCtx(data, state);
  const A = need(c, attacker);
  const w = weaponOf(c, A, weapon);
  return w ? supportersOf(c, A, w, need(c, target)).map((x) => x.id) : [];
}
export function coverersQ(data: GameData, state: GameState, target: Id): Id[] {
  const c = mkCtx(data, state);
  const T = need(c, target);
  const p = state.pending;
  const A = p ? getUnit(state, p.attacker) : undefined;
  const w = A && p ? weaponOf(c, A, p.weapon) : undefined;
  return coverersOf(c, T, w).map((x) => x.id);
}
export function commandsQ(data: GameData, state: GameState, unit: Id) {
  const c = mkCtx(data, state);
  return commandList(c, need(c, unit));
}

/** Every tile some unit of `side` could attack next phase: move range plus weapon reach. */
export function threatQ(data: GameData, state: GameState, side: Side): Pos[] {
  const c = mkCtx(data, state);
  const seen = new Set<number>();
  const out: Pos[] = [];
  const mark = (p: Pos) => {
    if (p.x < 0 || p.y < 0 || p.x >= c.stage.width || p.y >= c.stage.height) return;
    const k = tileIdx(c.stage, p);
    if (!seen.has(k)) { seen.add(k); out.push(p); }
  };
  const occ = new Map(state.units.filter(onMap).map((u) => [tileIdx(c.stage, u.pos), u]));
  for (const u of state.units) {
    if (u.side !== side || !onMap(u)) continue;
    const m = machineOf(c, u);
    const reach = reachMap(c, u, moveBudget(c, u), occ);
    for (const w of m.weapons) {
      if (u.en < w.en || (w.ammo !== null && (u.ammo[w.id] ?? 0) <= 0)) continue;
      const [lo, hi0] = weaponRange(c, u, w);
      const hi = hi0 + (w.area && w.area.shape === 'line' ? w.area.size - hi0 : w.area ? w.area.size : 0);
      const origins = w.postMove ? [...reach.values()].map((r) => r.pos) : [u.pos];
      for (const o of origins) {
        const o2 = occ.get(tileIdx(c.stage, o));
        if (o2 && o2.id !== u.id) continue;
        for (let dy = -hi; dy <= hi; dy++) {
          for (let dx = -hi; dx <= hi; dx++) {
            const d = Math.abs(dx) + Math.abs(dy);
            if (d > hi || (d < lo && !w.area)) continue;
            mark({ x: o.x + dx, y: o.y + dy });
          }
        }
      }
    }
  }
  return out.sort((a, b) => a.y - b.y || a.x - b.x);
}

export { areaOptions, dist };
