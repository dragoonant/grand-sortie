import type { Manifest } from '../assets/manifest';
import type { CampaignState, EngineApi, GameData } from '../engine/types';

export interface PurchaseResult { ok: boolean; campaign: CampaignState; reason: string }

/** What every Intermission tab receives. `run` applies a purchase result: ok -> onChange, else shows the reason. */
export interface InterProps {
  campaign: CampaignState;
  data: GameData;
  engine: EngineApi;
  manifest: Manifest;
  run(res: PurchaseResult, done: string): void;
}

/** A campaign with plenty of credits and training points, used only to ask the engine "what would this purchase do". */
export function rich(c: CampaignState): CampaignState {
  const pilots = Object.fromEntries(Object.entries(c.pilots).map(([id, r]) => [id, { ...r, tp: 1_000_000 }]));
  return { ...c, credits: 1_000_000_000, pilots };
}

export function modText(mods: Partial<Record<string, number>>): string {
  const names: Record<string, string> = { hp: 'HP', en: 'EN', armor: 'Armor', mobility: 'Mobility', targeting: 'Targeting', move: 'Move', range: 'Range' };
  return Object.entries(mods)
    .filter(([, v]) => typeof v === 'number' && v !== 0)
    .map(([k, v]) => `${names[k] ?? k} ${(v as number) > 0 ? '+' : ''}${v}`)
    .join(', ');
}
