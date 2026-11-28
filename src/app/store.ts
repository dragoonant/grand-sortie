// FLOW-2: the app store. The live state changes only through dispatch() (src/app/dispatch.ts).
import { create } from 'zustand';
import type { CampaignState, CommandId, GameState, Id, Action, Pos, Side } from '../engine/types';
import type { Manifest } from '../assets/manifest';
import { EMPTY_MANIFEST } from '../assets/manifest';
import type { Settings, SaveSummary } from '../screens/types';
import { DEFAULT_SETTINGS } from '../screens/types';
import type { StoryScene } from '../data/story';

export type Screen =
  | 'boot' | 'title' | 'episodeCard' | 'storyIntro' | 'deploy' | 'loading' | 'stage'
  | 'results' | 'failed' | 'storyOutro' | 'preview' | 'intermission' | 'ending';

/** The step of the player's turn (ACT-1..5). */
export type Step =
  | { k: 'none' }
  | { k: 'inspect'; unit: Id }
  | { k: 'menu'; unit: Id }
  | { k: 'weapons'; unit: Id }
  | { k: 'target'; unit: Id; weapon: Id }
  | { k: 'aim'; unit: Id; weapon: Id; dir: 0 | 1 | 2 | 3 | null; at: Pos | null }
  | { k: 'forecast'; unit: Id; weapon: Id; target: Id; support: Id | null }
  | { k: 'commands'; unit: Id }
  | { k: 'cmdTarget'; unit: Id; pilot: Id; command: CommandId; targets: Id[] }
  | { k: 'ability'; unit: Id; kind: 'repair' | 'resupply' }
  | { k: 'dock'; unit: Id }
  | { k: 'launch'; unit: Id }
  | { k: 'launchTile'; unit: Id; docked: Id };

export interface Caption { id: number; text: string; tone: 'info' | 'good' | 'bad' | 'gold' | 'error' }
export type Overlay =
  | { kind: 'eyecatch'; side: Side; turn: number }
  | { kind: 'story'; scene: StoryScene };
export interface Confirm { title: string; body: string; yes: string; no: string; onYes(): void }

export interface AppState {
  screen: Screen;
  campaign: CampaignState | null;
  game: GameState | null;
  presented: GameState | null;
  log: Action[];
  settings: Settings;
  manifest: Manifest;
  /** Campaign after a won stage, for the results screen and the intermission. */
  after: CampaignState | null;
  /** Roster units deployed to the current stage. */
  deployed: Id[];
  save: SaveSummary | null;
  saveError: string | null;
  loading: { label: string; done: number; total: number };
  // stage UI
  step: Step;
  busy: boolean;
  overlay: Overlay | null;
  sceneActive: boolean;
  captions: Caption[];
  confirm: Confirm | null;
  settingsOpen: boolean;
  hint: { id: string; text: string; sticky: boolean } | null;
  creditsOpen: boolean;
  threat: boolean;
  hover: Pos | null;
  ready: boolean;
}

export const useStore = create<AppState>(() => ({
  screen: 'boot',
  campaign: null,
  game: null,
  presented: null,
  log: [],
  settings: { ...DEFAULT_SETTINGS, volumes: { ...DEFAULT_SETTINGS.volumes } },
  manifest: EMPTY_MANIFEST,
  after: null,
  deployed: [],
  save: null,
  saveError: null,
  loading: { label: 'Loading', done: 0, total: 1 },
  step: { k: 'none' },
  busy: false,
  overlay: null,
  sceneActive: false,
  captions: [],
  confirm: null,
  settingsOpen: false,
  hint: null,
  creditsOpen: false,
  threat: false,
  hover: null,
  ready: false,
}));

export const S = (): AppState => useStore.getState();
export const set = (p: Partial<AppState>): void => useStore.setState(p);

let capId = 1;
export function caption(text: string, tone: Caption['tone'] = 'info'): void {
  const id = capId++;
  useStore.setState((s) => ({ captions: [...s.captions, { id, text, tone }].slice(-6) }));
  setTimeout(() => useStore.setState((s) => ({ captions: s.captions.filter((c) => c.id !== id) })), 4000);
}
