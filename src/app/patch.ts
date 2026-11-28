// FLOW-4: the presented state lags the live state. These pure patches advance it one event at a time.
import type { Beat, GameEvent, GameState, Id, Unit } from '../engine/types';

const upd = (p: GameState, id: Id, f: (u: Unit) => Unit): GameState => ({ ...p, units: p.units.map((u) => (u.id === id ? f(u) : u)) });

export function applyBeat(p: GameState, beat: Beat): GameState {
  let next: GameState = {
    ...p,
    units: p.units.map((u) => {
      if (u.id !== beat.target) return u;
      return { ...u, hp: beat.hpAfter, gone: beat.destroyed ? 'destroyed' : beat.retreated ? 'retreated' : u.gone };
    }),
  };
  for (const f of beat.fervor) next = upd(next, f.unit, (u) => ({ ...u, fervor: f.after }));
  return next;
}

/** Copy the scalar bookkeeping of some units from the final state (done, EN, ammo, support counters). */
function copyScalars(p: GameState, final: GameState, ids: Id[]): GameState {
  const set = new Set(ids);
  return {
    ...p,
    units: p.units.map((u) => {
      if (!set.has(u.id)) return u;
      const f = final.units.find((x) => x.id === u.id);
      if (!f) return u;
      return { ...u, done: f.done, moved: f.moved, movedFrom: f.movedFrom, en: f.en, ammo: f.ammo, fervor: f.fervor, resolve: f.resolve, effects: f.effects, supportAttacksLeft: f.supportAttacksLeft, supportDefendsLeft: f.supportDefendsLeft, level: f.level, xpThisStage: f.xpThisStage, killsThisStage: f.killsThisStage };
    }),
  };
}

export function applyEvent(p: GameState, e: GameEvent, final: GameState): GameState {
  switch (e.t) {
    case 'moved': {
      const end = e.path[e.path.length - 1];
      return end ? upd(p, e.unit, (u) => ({ ...u, pos: end, moved: true })) : p;
    }
    case 'moveUndone':
      return upd(p, e.unit, (u) => ({ ...u, pos: e.to, moved: false, movedFrom: null }));
    case 'exchange': {
      let next = p;
      for (const b of e.result.beats) next = applyBeat(next, b);
      const ids = new Set<Id>([e.result.attacker, e.result.defender]);
      for (const b of e.result.beats) { ids.add(b.actor); for (const x of b.partners) ids.add(x); }
      return copyScalars(next, final, [...ids]);
    }
    case 'command':
      return copyScalars(p, final, [e.unit]);
    case 'healed':
      return upd(p, e.unit, (u) => ({ ...u, hp: e.hp, en: e.en }));
    case 'docked':
      return upd(p, e.unit, (u) => ({ ...u, dockedIn: e.carrier, done: true }));
    case 'launched':
      return upd(p, e.unit, (u) => ({ ...u, dockedIn: null, pos: e.to, moved: true }));
    case 'waited':
      return upd(p, e.unit, (u) => ({ ...u, done: true }));
    case 'phase': {
      const ids = final.units.filter((u) => u.side === e.side).map((u) => u.id);
      return { ...copyScalars(p, final, ids), phase: e.side, turn: e.turn, toAct: e.side };
    }
    case 'spawned': {
      const ids = new Set(e.units);
      return { ...p, units: [...p.units.filter((u) => !ids.has(u.id)), ...final.units.filter((u) => ids.has(u.id))] };
    }
    case 'removed': {
      const f = final.units.find((u) => u.id === e.unit);
      return upd(p, e.unit, (u) => ({ ...u, gone: f && f.gone !== 'no' ? f.gone : 'retreated' }));
    }
    default:
      return p;
  }
}
