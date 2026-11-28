// SAVE-1..4: one versioned envelope in localStorage under gs-save.
import { DATA } from '../data';
import type { Action, CampaignState, GameState, StageDef } from '../engine/types';
import type { SaveSummary } from '../screens/types';
import type { Screen } from './store';

export const SAVE_KEY = 'gs-save';

export interface Envelope {
  v: 1;
  savedAt: number;
  screen: Screen;
  stageId: string;
  campaign: CampaignState;
  game: GameState | null;
  seed: number;
  log: Action[];
  summary: SaveSummary;
}

export function stageById(id: string): StageDef | undefined {
  return DATA.stages.find((s) => s.id === id);
}

export function summarize(screen: Screen, campaign: CampaignState, game: GameState | null, savedAt: number): SaveSummary {
  const stage = game ? stageById(game.stage) : DATA.stages[Math.min(campaign.stageIndex, DATA.stages.length - 1)];
  const episode = stage?.episode ?? campaign.stageIndex + 1;
  const title = stage?.title ?? '';
  let where: string;
  if (game && (screen === 'stage' || screen === 'loading')) {
    const mine = game.units.filter((u) => u.side === 'player' && u.gone === 'no').length;
    const theirs = game.units.filter((u) => u.side === 'enemy' && u.gone === 'no').length;
    where = `turn ${game.turn}, ${game.phase} phase, ${mine} v ${theirs} standing`;
  } else if (screen === 'failed') where = 'episode failed';
  else if (screen === 'results' || screen === 'storyOutro' || screen === 'preview') where = 'episode complete';
  else if (screen === 'intermission') where = `Intermission before episode ${episode}`;
  else where = `Before episode ${episode}`;
  return { episode, title, where, savedAt };
}

export function buildEnvelope(screen: Screen, campaign: CampaignState, game: GameState | null, seed: number, log: Action[]): Envelope {
  const savedAt = Date.now();
  const stageId = game?.stage ?? DATA.stages[campaign.stageIndex]?.id ?? '';
  return { v: 1, savedAt, screen, stageId, campaign, game, seed, log, summary: summarize(screen, campaign, game, savedAt) };
}

let warned = false;
/** Returns false when the browser refuses to store. */
export function writeSave(env: Envelope): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(env));
    return true;
  } catch {
    if (!warned) { warned = true; }
    return false;
  }
}

export function clearSave(): void {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* nothing to clear */ }
}

export interface LoadedSave { env: Envelope | null; error: string | null }

const SCREENS: Screen[] = ['episodeCard', 'storyIntro', 'deploy', 'loading', 'stage', 'results', 'failed', 'storyOutro', 'preview', 'intermission'];

function contentProblem(env: Envelope): string | null {
  const stage = stageById(env.stageId);
  if (env.screen !== 'intermission' && !stage) return `episode "${env.stageId}" no longer exists`;
  for (const r of env.campaign.roster) {
    if (!DATA.machines[r.machine]) return `machine "${r.machine}" no longer exists`;
    if (!DATA.pilots[r.pilot]) return `pilot "${r.pilot}" no longer exists`;
  }
  if (env.game) {
    for (const u of env.game.units) {
      if (!DATA.machines[u.machine]) return `machine "${u.machine}" no longer exists`;
      if (!DATA.pilots[u.pilot]) return `pilot "${u.pilot}" no longer exists`;
    }
  }
  return null;
}

export function readSave(): LoadedSave {
  let raw: string | null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch { return { env: null, error: null }; }
  if (raw === null) return { env: null, error: null };
  let env: Envelope;
  try {
    env = JSON.parse(raw) as Envelope;
  } catch {
    return { env: null, error: 'The saved game could not be read (it is damaged).' };
  }
  if (!env || typeof env !== 'object' || env.v !== 1) {
    return { env: null, error: `The saved game is from another version (${String((env as { v?: unknown } | null)?.v ?? 'unknown')}).` };
  }
  if (!env.campaign || !Array.isArray(env.campaign.roster) || !SCREENS.includes(env.screen)) {
    return { env: null, error: 'The saved game is incomplete.' };
  }
  if ((env.screen === 'stage' || env.screen === 'failed' || env.screen === 'results' || env.screen === 'storyOutro' || env.screen === 'preview') && !env.game) {
    return { env: null, error: 'The saved game is incomplete (no battle state).' };
  }
  const problem = contentProblem(env);
  if (problem) return { env: null, error: `The saved game names content that is gone: ${problem}.` };
  return { env, error: null };
}
