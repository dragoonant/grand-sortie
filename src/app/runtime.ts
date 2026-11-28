// Shared singletons: audio, the board, the battle scene and the helpers every module needs.
import type { Application } from 'pixi.js';
import { createAudio } from '../audio';
import type { AudioApi } from '../audio/api';
import type { Board } from '../board/board';
import { DATA } from '../data';
import { engine } from '../engine';
import type { Action, GameState, Id, MachineDef, PilotDef, Pos, StageDef, Unit } from '../engine/types';
import type { BattleScene } from '../scene';

export const audio: AudioApi = createAudio();

export const rt: { app: Application | null; board: Board | null; scene: BattleScene | null } = { app: null, board: null, scene: null };

export const board = (): Board => {
  if (!rt.board) throw new Error('board not ready');
  return rt.board;
};

export { DATA, engine };

export const stageOf = (state: GameState): StageDef => {
  const s = DATA.stages.find((x) => x.id === state.stage);
  if (!s) throw new Error(`unknown stage ${state.stage}`);
  return s;
};
export const unitById = (state: GameState | null | undefined, id: Id | null | undefined): Unit | undefined => (id && state ? state.units.find((u) => u.id === id) : undefined);
export const onMap = (u: Unit): boolean => u.gone === 'no' && u.dockedIn === null;
export const unitAt = (state: GameState, p: Pos): Unit | undefined => state.units.find((u) => onMap(u) && u.pos.x === p.x && u.pos.y === p.y);
export const machineOf = (u: Unit): MachineDef => {
  const m = DATA.machines[u.machine];
  if (!m) throw new Error(`unknown machine ${u.machine}`);
  return m;
};
export const pilotOf = (id: Id): PilotDef | undefined => DATA.pilots[id];
export const unitLabel = (u: Unit): string => machineOf(u).name;
export const samePos = (a: Pos | null | undefined, b: Pos | null | undefined): boolean => !!a && !!b && a.x === b.x && a.y === b.y;
export const dist = (a: Pos, b: Pos): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

const legalCache = new WeakMap<GameState, Action[]>();
/** engine.legalActions, memoised per state object. */
export function legal(state: GameState): Action[] {
  let l = legalCache.get(state);
  if (!l) { l = engine.legalActions(DATA, state); legalCache.set(state, l); }
  return l;
}

const statsCache = new WeakMap<GameState, Map<Id, ReturnType<typeof engine.query.stats>>>();
export function statsOf(state: GameState, id: Id): ReturnType<typeof engine.query.stats> {
  let m = statsCache.get(state);
  if (!m) { m = new Map(); statsCache.set(state, m); }
  let s = m.get(id);
  if (!s) { s = engine.query.stats(DATA, state, id); m.set(id, s); }
  return s;
}

/** The unit that performs an action (the carrier for a launch), if any. */
export const actorOf = (a: Action): Id | null => {
  if (a.t === 'launch') return a.carrier;
  return 'unit' in a ? a.unit : null;
};
