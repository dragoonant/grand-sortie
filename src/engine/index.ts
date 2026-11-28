// The rules engine. Pure functions over plain-JSON state; no DOM, PixiJS or React anywhere under src/engine/.
import type { Action, CampaignState, EngineApi, GameData, GameState, Id, Side, StepResult } from './types';
import { mkCtx } from './core';
import { legalActions as legalActionsCtx } from './legal';
import { stepOnce, legalActionsForUnit } from './step';
import { finishStage, newCampaign, startStage } from './campaign';
import * as intermissionFns from './intermission';
import * as q from './query';

export function legalActions(data: GameData, state: GameState): Action[] {
  return legalActionsCtx(mkCtx(data, state));
}
export function step(data: GameData, state: GameState, action: Action): StepResult {
  return stepOnce(data, state, action);
}
/** ENG-6: all information is open. */
export function view(state: GameState, _side: Side): GameState {
  return state;
}

export const query: EngineApi['query'] = {
  stats: q.stats,
  moveRange: q.moveRangeQ,
  path: q.pathQ,
  weapons: q.weaponsQ,
  forecast: q.forecastQ,
  areaTiles: q.areaTilesQ,
  supporters: q.supportersQ,
  coverers: q.coverersQ,
  commands: q.commandsQ,
  threat: q.threatQ,
};

export const intermission: EngineApi['intermission'] = {
  upgradeCost: intermissionFns.upgradeCost,
  upgrade: intermissionFns.upgrade,
  equip: intermissionFns.equip,
  unequip: intermissionFns.unequip,
  buySkill: intermissionFns.buySkill,
  trainStat: intermissionFns.trainStat,
  sheet: intermissionFns.sheet,
};

export { newCampaign, startStage, finishStage, legalActionsForUnit };
export type { Id, CampaignState };

export const engine: EngineApi = { newCampaign, startStage, legalActions, step, finishStage, view, query, intermission };
export default engine;
