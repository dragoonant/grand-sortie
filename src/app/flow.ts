// FLOW-1: title -> for each stage: episodeCard -> story(intro) -> deploy -> stage -> results -> story(outro)
// -> preview -> intermission -> next stage. After the last stage: ending -> title.
import { loadManifest } from '../assets/manifest';
import { Board } from '../board/board';
import { attachInput } from '../board/input';
import { STORY } from '../data/story';
import type { CampaignState, GameState, Id, MachineDef, StageDef, TerrainId } from '../engine/types';
import { createScene } from '../scene';
import type { Settings } from '../screens/types';
import { bindBoard, resetBinding } from './binding';
import { startControllers, kick } from './controllers';
import { FLAGS } from './flags';
import { installHints, resetHints } from './hints';
import { autosave } from './persist';
import { initApp } from './pixi';
import { enqueue, resetPresenter, setOverHandler } from './presenter';
import { DATA, audio, engine, machineOf, rt, stageOf } from './runtime';
import { clearSave, readSave } from './save';
import { loadSettings, saveSettings } from './settings';
import { S, caption, set, useStore, type Screen } from './store';
import { tapTile, back } from './ui';

const skipCards = (): boolean => FLAGS.fast || FLAGS.auto;

export function go(screen: Screen): void {
  set({ screen });
  autosave();
}

export function refreshSave(): void {
  const { env, error } = readSave();
  set({ save: env?.summary ?? null, saveError: error });
}

export function applySettings(s: Settings): void {
  set({ settings: s });
  saveSettings(s);
  audio.setVolumes(s.volumes);
}

export function copyReport(): void {
  const s = S();
  const report = {
    seed: s.campaign?.seed ?? null,
    stage: s.game?.stage ?? (s.campaign ? DATA.stages[s.campaign.stageIndex]?.id : null) ?? null,
    log: s.log,
    state: s.game ? { turn: s.game.turn, phase: s.game.phase, actionCount: s.game.actionCount, units: s.game.units.map((u) => ({ id: u.id, side: u.side, hp: u.hp, pos: u.pos, gone: u.gone })) } : null,
    userAgent: navigator.userAgent,
  };
  const text = JSON.stringify(report, null, 2);
  navigator.clipboard?.writeText(text).then(() => caption('Report copied to the clipboard', 'good'), () => caption('Could not copy the report', 'error'));
}

// ---------- boot ----------

export async function boot(host: HTMLElement): Promise<void> {
  const settings = loadSettings();
  set({ settings });
  const manifest = await loadManifest();
  set({ manifest });
  try {
    await Promise.all([
      document.fonts.load("900 20px 'Barlow Condensed'"),
      document.fonts.load("700 20px 'Barlow Condensed'"),
      document.fonts.load("400 16px 'Barlow'"),
    ]);
  } catch { /* fonts fall back */ }
  const app = await initApp(host);
  rt.app = app;
  const board = new Board(app, manifest, DATA);
  board.fast = FLAGS.fast;
  rt.board = board;
  try {
    const sc = createScene(app, audio, manifest);
    if (!sc.container.parent) app.stage.addChild(sc.container);
    rt.scene = sc;
    app.renderer.on('resize', (w: number, h: number) => sc.resize(w, h));
  } catch (e) {
    console.error('battle scene unavailable', e);
    rt.scene = null;
  }
  void audio.load(manifest.audio).catch((e) => console.error('audio load failed', e));
  audio.setVolumes(settings.volumes);
  attachInput(app.canvas, board, {
    onTap: (t) => tapTile(t),
    onBack: () => back(),
    onHover: (t) => set({ hover: t }),
    onFirstGesture: () => audio.unlock(),
  });
  bindBoard();
  installHints();
  startControllers();
  setOverHandler(onOver);
  if (FLAGS.perf) installPerf(app);
  refreshSave();
  if (FLAGS.stage !== null) startNewGame(Math.max(0, Math.min(DATA.stages.length - 1, Math.floor(FLAGS.stage) - 1)));
  else toTitle();
  set({ ready: true });
}

function installPerf(app: import('pixi.js').Application): void {
  const w = window as unknown as { __perf?: { fps: number; calls: number } };
  w.__perf = { fps: 0, calls: 0 };
  try {
    const gl = (app.renderer as unknown as { gl?: WebGL2RenderingContext }).gl;
    if (gl) {
      for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced'] as const) {
        const orig = gl[name].bind(gl) as (...a: unknown[]) => void;
        (gl as unknown as Record<string, unknown>)[name] = (...a: unknown[]) => { frameCalls++; return orig(...a); };
      }
    }
  } catch (e) { console.warn('draw-call counter unavailable', e); }
  let acc = 0, frames = 0;
  app.ticker.add((t) => {
    acc += t.deltaMS; frames++;
    w.__perf!.calls = frameCalls; frameCalls = 0;
    if (acc >= 500) { w.__perf!.fps = Math.round((frames * 1000) / acc); acc = 0; frames = 0; }
  });
}
let frameCalls = 0;

// ---------- title ----------

export function toTitle(): void {
  resetPresenter();
  set({ game: null, presented: null, after: null, step: { k: 'none' }, log: [], settingsOpen: false });
  audio.music('title');
  refreshSave();
  set({ screen: 'title' });
}

export function newGameFromTitle(): void {
  const s = S();
  if (s.save) {
    const sum = s.save;
    set({
      confirm: {
        title: 'Start a new game?',
        body: `This replaces the saved game: episode ${sum.episode}, ${sum.title}, ${sum.where}.`,
        yes: 'Replace it', no: 'Keep it',
        onYes: () => { set({ confirm: null }); startNewGame(0); },
      },
    });
  } else startNewGame(0);
}

export function startNewGame(stageIndex: number): void {
  const seed = FLAGS.seed ?? (Date.now() % 1_000_000);
  const base = engine.newCampaign(DATA, seed);
  const campaign: CampaignState = { ...base, stageIndex };
  resetHints();
  set({ campaign, game: null, presented: null, log: [], after: null, step: { k: 'none' } });
  goEpisode();
}

export function discardSave(): void {
  clearSave();
  refreshSave();
}

export function continueGame(): void {
  const { env, error } = readSave();
  if (!env) { set({ saveError: error }); return; }
  resetPresenter();
  const game = env.game;
  const base = { campaign: env.campaign, log: env.log, step: { k: 'none' } as const, after: null };
  const finish = (): CampaignState | null => (game ? engine.finishStage(DATA, game) : null);
  switch (env.screen) {
    case 'stage':
    case 'loading': {
      if (!game) { set({ ...base, game: null, presented: null }); goEpisode(); return; }
      set({ ...base, game, presented: game, deployed: deployedOf(game) });
      if (game.over === 'lose') { go('failed'); return; }
      if (game.over === 'win') { set({ after: finish() }); go('results'); return; }
      void enterStage(stageOf(game), env.campaign, deployedOf(game), game);
      return;
    }
    case 'failed':
      set({ ...base, game, presented: game, deployed: game ? deployedOf(game) : [] });
      go('failed');
      return;
    case 'results':
    case 'storyOutro':
    case 'preview':
      set({ ...base, game, presented: game, after: finish(), deployed: game ? deployedOf(game) : [] });
      go(env.screen);
      return;
    case 'intermission':
      set({ ...base, game: null, presented: null });
      go('intermission');
      return;
    default:
      set({ ...base, game: null, presented: null });
      goEpisode();
  }
}

/** Roster units that were deployed: the player units of a stage that belong to the roster. */
function deployedOf(game: GameState): Id[] {
  const roster = new Set(game.campaign.roster.map((r) => r.unit));
  return game.units.filter((u) => u.side === 'player' && roster.has(u.id)).map((u) => u.id);
}

// ---------- episode flow ----------

export function currentStage(): StageDef | null {
  const c = S().campaign;
  if (!c) return null;
  return DATA.stages[c.stageIndex] ?? null;
}

export function goEpisode(): void {
  if (skipCards()) { afterEpisodeCard(); return; }
  go('episodeCard');
}

export function afterEpisodeCard(): void {
  const st = currentStage();
  if (!st) return;
  if (STORY[st.intro] && !skipCards()) go('storyIntro');
  else afterIntro();
}

export function afterIntro(): void {
  const st = currentStage();
  const c = S().campaign;
  if (!st || !c) return;
  if (skipCards()) {
    const req = st.deploy.required;
    const rest = c.roster.map((r) => r.unit).filter((id) => !req.includes(id));
    sortie([...req, ...rest].slice(0, Math.max(st.deploy.max, req.length)));
  } else go('deploy');
}

export function sortie(deployed: Id[]): void {
  const st = currentStage();
  const c = S().campaign;
  if (!st || !c) return;
  set({ deployed });
  void enterStage(st, c, deployed, null);
}

function machinesIn(stage: StageDef, campaign: CampaignState, deployed: Id[]): { machines: MachineDef[]; pilots: Id[]; terrains: TerrainId[] } {
  const ms = new Map<Id, MachineDef>();
  const pilots = new Set<Id>();
  const add = (machine: Id, pilot: Id, subs: Id[] = []): void => {
    const m = DATA.machines[machine];
    if (m) ms.set(machine, m);
    pilots.add(pilot);
    for (const s of subs) pilots.add(s);
  };
  for (const p of stage.placements) add(p.machine, p.pilot, p.subPilots);
  for (const ev of stage.events) for (const ef of ev.effects) if (ef.kind === 'spawn') for (const p of ef.units) add(p.machine, p.pilot, p.subPilots);
  for (const r of campaign.roster) if (deployed.includes(r.unit)) add(r.machine, r.pilot, r.subPilots);
  const terrains = new Set<TerrainId>();
  for (const row of stage.terrain) for (const t of row) terrains.add(t);
  return { machines: [...ms.values()], pilots: [...pilots], terrains: [...terrains] };
}

/** Load everything the stage needs behind the loading card (rule 26), then show the board. */
export async function enterStage(stage: StageDef, campaign: CampaignState, deployed: Id[], resume: GameState | null): Promise<void> {
  const board = rt.board;
  if (!board) return;
  resetPresenter();
  set({ screen: 'loading', loading: { label: 'Loading machines', done: 0, total: 1 }, step: { k: 'none' }, overlay: null });
  const { machines, pilots, terrains } = machinesIn(stage, campaign, deployed);
  try {
    await board.preload(machines, terrains, (done, total) => set({ loading: { label: 'Loading machines', done, total } }));
  } catch (e) { console.error('board preload failed', e); }
  try {
    set({ loading: { label: 'Preparing battle scenes', done: 0, total: 1 } });
    await rt.scene?.preload(machines.map((m) => m.art), pilots, [stage.backdrop]);
    set({ loading: { label: 'Preparing battle scenes', done: 1, total: 1 } });
  } catch (e) { console.error('scene preload failed', e); }

  let game: GameState;
  let events: import('../engine/types').GameEvent[] = [];
  if (resume) game = resume;
  else {
    const r = engine.startStage(DATA, campaign, stage.id, deployed);
    game = r.state;
    events = r.events;
  }
  board.loadStage(stage);
  resetBinding();
  set({ game, presented: game, log: resume ? S().log : [], step: { k: 'none' }, hover: null, threat: false, captions: [] });
  board.fitCamera(true);
  set({ screen: 'stage' });
  autosave();
  audio.music(game.phase === 'player' ? stage.music.player : stage.music.enemy);
  if (!resume && events.length > 0) enqueue({ events, final: game });
  kick();
}

// ---------- end of a stage ----------

function onOver(final: GameState): void {
  if (S().screen !== 'stage') return;
  if (final.over === 'win') {
    const after = engine.finishStage(DATA, final);
    after.flags = { ...after.flags, turns: (after.flags['turns'] ?? final.campaign.flags['turns'] ?? 0) + final.turn };
    set({ after });
    audio.music('victory');
    go('results');
  } else { audio.music('defeat'); go('failed'); }
}

export function retry(): void {
  const g = S().game;
  if (!g) return;
  const stage = stageOf(g);
  const campaign = g.campaign;
  const deployed = deployedOf(g);
  set({ campaign, deployed });
  void enterStage(stage, campaign, deployed, null);
}

export function afterResults(): void {
  const s = S();
  const st = s.game ? stageOf(s.game) : null;
  if (STORY[st?.outro ?? ''] && !skipCards()) go('storyOutro');
  else afterOutro();
}

export function afterOutro(): void {
  const s = S();
  const after = s.after;
  if (!after) { toTitle(); return; }
  const next = DATA.stages[after.stageIndex];
  set({ campaign: after });
  if (!next) { go('ending'); return; }
  if (!skipCards()) go('preview'); else afterPreview();
}

export function afterPreview(): void {
  audio.music('intermission');
  set({ game: null, presented: null, log: [] });
  go('intermission');
}

export function afterIntermission(): void {
  goEpisode();
}

export function afterEnding(): void {
  clearSave();
  set({ campaign: null, game: null, presented: null, after: null, log: [] });
  toTitle();
}

export function changeCampaign(c: CampaignState): void {
  set({ campaign: c });
  autosave();
}

export const store = useStore;
export { machineOf };
