// Battle scene public API (docs/spec/20-scene.md section 3).
import { Container, Graphics, Text, type Application, type Ticker } from 'pixi.js';
import type { AudioApi, AudioCue } from '../audio/api';
import type { Manifest } from '../assets/manifest';
import type { Id } from '../engine/types';
import { buildClip, type DirectorEnv, type SceneRequest } from './director';
import { SceneRenderer, type LayerToggles } from './renderer';
import type { ClipData } from './types';

export type { SceneUnit, PlayOptions, SceneRequest } from './director';
export { Builder } from './builder';
export { registerSequence, SEQUENCES, getSequence } from './sequences/index';
export type { SequenceDef } from './sequences/index';

export interface Clip {
  duration: number;
  marks: Record<string, number>;
  apply(t: number): void;
  cuesBetween(t0: number, t1: number): AudioCue[];
}
export interface BattleScene {
  container: Container;
  preload(arts: string[], pilots: Id[], backdrops: string[]): Promise<void>;
  build(req: SceneRequest): Clip;
  play(req: SceneRequest): Promise<void>;
  skip(): void;
  setSpeed(rate: number): void;
  resize(w: number, h: number): void;
}
/** Extra hooks for the cutting room. */
export interface BattleSceneDev extends BattleScene {
  renderer: SceneRenderer;
  buildWith(req: SceneRequest, env: Partial<DirectorEnv>): Clip & { data: ClipData };
  setToggles(t: Partial<LayerToggles>): void;
}

export function cuesBetween(data: ClipData, t0: number, t1: number): AudioCue[] {
  const out: AudioCue[] = [];
  if (t1 <= t0) return out;
  for (const c of data.cues) if (c.t > t0 && c.t <= t1) out.push(c);
  return out;
}

export function fireCue(audio: AudioApi, c: AudioCue): void {
  const a = (c.args ?? {}) as Record<string, number | string | undefined>;
  if (c.kind === 'sfx') audio.sfx(c.name, { ...(a.vol !== undefined ? { vol: Number(a.vol) } : {}), ...(a.rate !== undefined ? { rate: Number(a.rate) } : {}), ...(a.pan !== undefined ? { pan: Number(a.pan) } : {}) });
  else if (c.kind === 'voice') audio.voice(String(a.pilot ?? ''), c.name);
  else if (c.name === 'theme') { if (a.id) audio.themeTakeover(String(a.id), { fade: 0.3 }); }
  else if (c.name === 'duck') audio.duck(Number(a.to ?? 1), Number(a.dur ?? 0.2));
  else if (c.name === 'restore') audio.restoreBed({ fade: Number(a.dur ?? 0.6) });
}

export function createScene(app: Application, audio: AudioApi, manifest: Manifest): BattleSceneDev {
  const renderer = new SceneRenderer(manifest);
  const container = new Container();
  container.addChild(renderer.view);
  container.visible = false;
  container.eventMode = 'static';
  // the fast-forward button: hold to play at 3x
  const ff = new Container();
  const ffBg = new Graphics().roundRect(0, 0, 120, 52, 10).fill({ color: 0x000000, alpha: 0.55 }).stroke({ width: 2, color: 0xffffff, alpha: 0.6 });
  const ffT = new Text({ text: '>> 3x', style: { fontFamily: 'Arial Black, Arial', fontSize: 22, fill: 0xffffff } });
  ffT.anchor.set(0.5); ffT.position.set(60, 26);
  ff.addChild(ffBg, ffT);
  ff.eventMode = 'static';
  ff.cursor = 'pointer';
  container.addChild(ff);

  let speed = 1, held = false, rate = 1;
  let skipRequested = false;
  let current: (ClipData & { applyT?: number }) | null = null;

  const makeClip = (data: ClipData): Clip & { data: ClipData } => ({
    data, duration: data.duration, marks: data.marks,
    apply: (t: number) => { if (current !== data) { renderer.bind(data); current = data; } renderer.apply(t); },
    cuesBetween: (t0, t1) => cuesBetween(data, t0, t1),
  });
  const buildWith = (req: SceneRequest, env: Partial<DirectorEnv>) => {
    const bi = audio.beatInfo();
    const data = buildClip(req, { manifest, beatClock: bi ? { bpm: bi.bpm, firstDownbeat: bi.nextDownbeatIn } : null, ...env });
    renderer.bind(data);
    current = data;
    return makeClip(data);
  };
  const resize = (w: number, h: number) => {
    renderer.resize(w, h);
    ff.position.set(w - 140, h - 72);
  };
  resize(app.screen.width, app.screen.height);

  const scene: BattleSceneDev = {
    container, renderer, buildWith,
    setToggles: (t) => { Object.assign(renderer.toggles, t); },
    async preload(arts, pilots, backdrops) {
      await renderer.preloadUnits(arts);
      await renderer.preloadPilots(pilots);
      await renderer.stage.preload(backdrops, false);
      await renderer.stage.preload(backdrops.filter((b) => b.includes('space')), true);
    },
    build: (req) => buildWith(req, {}),
    play(req) {
      const clip = scene.build({ ...req });
      speed = req.options.speed ?? 1;
      skipRequested = false;
      container.visible = true;
      let t = 0;
      clip.apply(0);
      return new Promise<void>((resolve) => {
        const onKey = (e: KeyboardEvent) => {
          if (e.key === 'f' || e.key === 'F') { held = e.type === 'keydown'; return; }
          if (e.type === 'keydown' && (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape')) { e.preventDefault(); skipRequested = true; }
        };
        const onDown = () => { skipRequested = true; };
        const ffDown = (e: { stopPropagation(): void }) => { e.stopPropagation(); held = true; };
        const ffUp = () => { held = false; };
        window.addEventListener('keydown', onKey);
        window.addEventListener('keyup', onKey);
        container.on('pointerdown', onDown);
        ff.on('pointerdown', ffDown); ff.on('pointerup', ffUp); ff.on('pointerupoutside', ffUp);
        const tick = (tk: Ticker) => {
          const dt = Math.min(0.1, tk.deltaMS / 1000) * speed * (held ? 3 : 1) * rate;
          const t0 = t;
          t = skipRequested ? clip.duration : Math.min(clip.duration, t + dt);
          // audio is one-shot, fired only when playback crosses a cue forward (and never on a skip)
          if (!skipRequested) for (const c of clip.cuesBetween(t0, t)) fireCue(audio, c);
          clip.apply(t);
          if (t >= clip.duration) {
            app.ticker.remove(tick);
            window.removeEventListener('keydown', onKey);
            window.removeEventListener('keyup', onKey);
            container.off('pointerdown', onDown);
            ff.off('pointerdown', ffDown); ff.off('pointerup', ffUp); ff.off('pointerupoutside', ffUp);
            if (skipRequested) audio.duck(1, 0.2);
            container.visible = false;
            held = false;
            resolve();
          }
        };
        app.ticker.add(tick);
      });
    },
    skip() { skipRequested = true; },
    setSpeed(r) { rate = r; },
    resize,
  };
  return scene;
}
