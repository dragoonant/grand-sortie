// newCampaign, startStage (STAT-3, CAR-5), finishStage (XP-2, XP-4).
import type { CampaignState, GameData, GameEvent, GameState, Id, PilotRecord, Placement, RosterUnit } from './types';
import { hashStr, seedRng } from './rng';
import { mkCtx, stageOf } from './core';
import type { DC } from './combat';
import { startPhase } from './conditions';
import { spawnPlacement } from './spawn';
import { ZERO_UPGRADES } from './units';
import { STAT_KEYS } from './stats';

export const zeroStats = () => Object.fromEntries(STAT_KEYS.map((k) => [k, 0])) as PilotRecord['bonus'];
export const freshRecord = (level = 1, kills = 0): PilotRecord => ({ level, xp: 0, kills, tp: 0, bought: [], bonus: zeroStats() });

export function newCampaign(data: GameData, seed: number): CampaignState {
  const roster: RosterUnit[] = data.startRoster.map((r) => ({
    unit: r.unit, machine: r.machine, pilot: r.pilot, subPilots: [...(r.subPilots ?? [])], upgrades: ZERO_UPGRADES(), parts: [],
  }));
  const pilots: Record<Id, PilotRecord> = {};
  for (const r of roster) for (const p of [r.pilot, ...r.subPilots]) pilots[p] ??= freshRecord();
  return { version: 1, seed, stageIndex: 0, credits: data.startCredits, roster, pilots, inventory: [], flags: {}, aceObjectives: 0, cleared: [] };
}

export function startStage(data: GameData, campaign: CampaignState, stageId: Id, deployed: Id[]): { state: GameState; events: GameEvent[] } {
  const stage = stageOf(data, stageId);
  const camp: CampaignState = structuredClone(campaign);
  const state: GameState = {
    version: 1, stage: stageId, campaign: camp,
    rng: seedRng((camp.seed + hashStr(stageId) + camp.stageIndex * 7919) >>> 0),
    turn: 1, phase: 'player', toAct: 'player', units: [], pending: null,
    win: stage.win, lose: stage.lose, objectiveText: stage.objectiveText, loseText: stage.loseText,
    aceFailed: false, fired: [], flags: {}, creditsEarned: 0, partsEarned: [], joined: [], over: null, actionCount: 0,
  };
  const dc: DC = { ...mkCtx(data, state), out: [], post: [] };
  const rosterIds = new Set(camp.roster.map((r) => r.unit));

  // Who deploys: required first, then the player's picks up to max.
  const chosen: Id[] = [];
  for (const id of [...stage.deploy.required, ...deployed]) {
    if (!rosterIds.has(id) || chosen.includes(id)) continue;
    if (!stage.deploy.required.includes(id) && chosen.length >= stage.deploy.max) continue;
    chosen.push(id);
  }

  const jobs: { pl: Placement; docked: boolean }[] = [];
  for (const pl of stage.placements) {
    if (pl.side === 'player' && rosterIds.has(pl.unit)) continue; // handled below with the roster
    jobs.push({ pl, docked: !!pl.docked });
  }
  let tile = 0;
  for (const id of chosen) {
    const own = stage.placements.find((p) => p.side === 'player' && p.unit === id);
    if (own) { jobs.push({ pl: own, docked: !!own.docked }); continue; }
    const ru = camp.roster.find((r) => r.unit === id)!;
    const at = stage.deploy.tiles[tile] ?? stage.deploy.tiles[stage.deploy.tiles.length - 1] ?? { x: 0, y: 0 };
    tile += 1;
    jobs.push({ pl: { unit: id, side: 'player', machine: ru.machine, pilot: ru.pilot, subPilots: ru.subPilots, pos: at }, docked: false });
  }
  // Docked units go last so that their carrier exists (CAR-5).
  for (const j of jobs.filter((x) => !x.docked)) spawnPlacement(dc, j.pl);
  for (const j of jobs.filter((x) => x.docked)) spawnPlacement(dc, j.pl);

  startPhase(dc, 'player');
  return { state, events: dc.out };
}

export function finishStage(data: GameData, state: GameState): CampaignState {
  const camp: CampaignState = structuredClone(state.campaign);
  if (state.over !== 'win') return camp;
  const stage = stageOf(data, state.stage);
  const t = data.tuning;
  camp.credits += state.creditsEarned + stage.rewards.credits;
  for (const p of [...stage.rewards.parts, ...state.partsEarned]) camp.inventory.push(p);

  for (const u of state.units) {
    if (u.side !== 'player') continue;
    const ru = camp.roster.find((r) => r.unit === u.id);
    if (!ru) continue;
    const main = camp.pilots[ru.pilot];
    if (main) {
      const total = main.xp + u.xpThisStage;
      main.level += Math.floor(total / t.xpPerLevel);
      main.xp = total % t.xpPerLevel;
      main.kills += u.killsThisStage;
      main.tp += 30 + 5 * u.killsThisStage;
    }
    for (const sp of ru.subPilots) { const r = camp.pilots[sp]; if (r) r.tp += 30; }
  }

  for (const id of state.joined) {
    const u = state.units.find((x) => x.id === id);
    if (!u || camp.roster.some((r) => r.unit === id)) continue;
    camp.roster.push({ unit: u.id, machine: u.machine, pilot: u.pilot, subPilots: [...u.subPilots], upgrades: { ...u.upgrades }, parts: [] });
    camp.pilots[u.pilot] ??= freshRecord(u.level, u.killsThisStage);
    for (const sp of u.subPilots) camp.pilots[sp] ??= freshRecord(u.level);
  }

  for (const [k, v] of Object.entries(state.flags)) if (!k.startsWith('_')) camp.flags[k] = v;
  if (!state.aceFailed) camp.aceObjectives += 1;
  if (!camp.cleared.includes(stage.id)) camp.cleared.push(stage.id);
  const idx = data.stages.findIndex((s) => s.id === stage.id);
  camp.stageIndex = Math.max(camp.stageIndex, idx + 1);
  return camp;
}
