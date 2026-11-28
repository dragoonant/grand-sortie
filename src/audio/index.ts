import { Howl, Howler } from 'howler';
import type { AudioManifest, MusicEntry } from '../assets/manifest';
import { assetUrl } from '../assets/manifest';
import type { Id } from '../engine/types';
import type { AudioApi } from './api';
import { playBlip } from './blip';
import {
  DuckEnvelope, RateLimiter, blipFamily, entryPoint, loopRegion, loopSeek, nextDownbeatIn, pickVariant, stepLevel,
} from './logic';

interface Volumes { master: number; music: number; sfx: number; voice: number }
const STORE = 'gs-audio';
const DEFAULT_VOL: Volumes = { master: 1, music: 0.7, sfx: 0.9, voice: 1 };

function loadVolumes(): Volumes {
  try {
    const raw = localStorage.getItem(STORE);
    if (raw) {
      const p = JSON.parse(raw) as Partial<Volumes>;
      const n = (v: unknown, d: number): number => (typeof v === 'number' && v >= 0 && v <= 1 ? v : d);
      return { master: n(p.master, 1), music: n(p.music, DEFAULT_VOL.music), sfx: n(p.sfx, DEFAULT_VOL.sfx), voice: n(p.voice, 1) };
    }
  } catch { /* storage unavailable */ }
  return { ...DEFAULT_VOL };
}

interface Track {
  id: string;
  howl: Howl;
  sid: number;
  entry: number;
  bpm?: number;
  region: [number, number] | null;
  level: number;
  target: number;
  fade: number;
  onZero: 'stop' | 'pause' | null;
  paused: boolean;
}

/** Current playback position in seconds, or null while unknown. */
function position(t: Track): number | null {
  const p: unknown = t.howl.seek(t.sid);
  return typeof p === 'number' ? p : null;
}

export function createAudio(): AudioApi {
  let man: AudioManifest = { music: {}, sfx: {}, voice: {} };
  let vols = loadVolumes();
  const warned = new Set<string>();
  const warnOnce = (key: string, msg: string): void => {
    if (warned.has(key)) return;
    warned.add(key);
    console.warn(`[audio] ${msg}`);
  };

  const musicHowls = new Map<string, Howl>();
  const sfxHowls = new Map<string, Howl[]>();
  const lastVariant = new Map<string, number>();
  const voiceHowls = new Map<string, Howl>();
  const activeVoice = new Map<string, { howl: Howl; sid: number }>();
  const limiter = new RateLimiter(40);
  const duckEnv = new DuckEnvelope();
  const now = (): number => performance.now() / 1000;

  let bed: Track | null = null;
  let theme: Track | null = null;
  let pendingBed: string | null = null;
  const fading: Track[] = [];
  let timer: ReturnType<typeof setInterval> | null = null;
  let lastTick = 0;

  const trackVolume = (t: Track): number => t.level * vols.music * vols.master * duckEnv.value(now());

  const ensureTimer = (): void => {
    if (timer !== null) return;
    lastTick = now();
    timer = setInterval(tick, 33);
  };

  function removeTrack(t: Track): void {
    const i = fading.indexOf(t);
    if (i >= 0) fading.splice(i, 1);
    if (bed === t) bed = null;
    if (theme === t) theme = null;
  }

  function tick(): void {
    const n = now();
    const dt = n - lastTick;
    lastTick = n;
    let busy = duckEnv.value(n) !== 1;
    for (const t of [bed, theme, ...fading]) {
      if (!t) continue;
      t.level = stepLevel(t.level, t.target, dt, t.fade);
      if (!t.paused) {
        t.howl.volume(trackVolume(t), t.sid);
        if (t.region) {
          const pos = position(t);
          const to = pos === null ? null : loopSeek(pos, t.region);
          if (to !== null) t.howl.seek(to, t.sid);
        }
      }
      if (t.level === 0 && t.target === 0 && t.onZero && !t.paused) {
        if (t.onZero === 'stop') {
          t.howl.stop(t.sid);
          removeTrack(t);
        } else {
          t.howl.pause(t.sid);
          t.paused = true;
        }
        continue;
      }
      if (!t.paused) busy = true;
    }
    if (!busy && timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  }

  function musicHowl(id: string, entry: MusicEntry): Howl {
    let h = musicHowls.get(id);
    if (!h) {
      const region = loopRegion(entry.loop);
      h = new Howl({
        src: [assetUrl(entry.file)],
        html5: !region, // a loop region needs accurate seeking, so those are buffered
        loop: !region,
        preload: true,
        onloaderror: () => warnOnce(`load:${entry.file}`, `could not load ${entry.file}`),
      });
      musicHowls.set(id, h);
    }
    return h;
  }

  function startTrack(id: string, entry: MusicEntry, fade: number): Track {
    const howl = musicHowl(id, entry);
    const e = entryPoint(entry.entry);
    const t: Track = {
      id, howl, sid: 0, entry: e, bpm: entry.bpm, region: loopRegion(entry.loop),
      level: fade > 0 ? 0 : 1, target: 1, fade, onZero: null, paused: false,
    };
    t.sid = howl.play();
    howl.volume(trackVolume(t), t.sid);
    if (e > 0) howl.seek(e, t.sid);
    ensureTimer();
    return t;
  }

  /** Fade a track out and drop it (it keeps ticking in `fading`). */
  function retire(t: Track, fade: number): void {
    t.target = 0;
    t.fade = fade;
    t.onZero = 'stop';
    if (!fading.includes(t)) fading.push(t);
    ensureTimer();
  }

  const blip = (name: string, vol: number): void => {
    const ctx = Howler.ctx as AudioContext | undefined;
    if (!ctx) return;
    try {
      playBlip(ctx, ctx.destination, blipFamily(name), vol * vols.sfx * vols.master);
    } catch { /* ignore */ }
  };

  const api: AudioApi = {
    load(manifest) {
      man = manifest;
      const waits: Promise<void>[] = [];
      for (const [name, set] of Object.entries(manifest.sfx)) {
        const arr = set.files.map((f) => {
          const h = new Howl({ src: [assetUrl(f)], preload: true, html5: false });
          waits.push(new Promise<void>((res) => {
            h.once('load', () => res());
            h.once('loaderror', () => { warnOnce(`load:${f}`, `could not load ${f}`); res(); });
          }));
          return h;
        });
        sfxHowls.set(name, arr);
      }
      for (const [pilot, lines] of Object.entries(manifest.voice)) {
        for (const [line, f] of Object.entries(lines)) {
          voiceHowls.set(`${pilot}/${line}`, new Howl({
            src: [assetUrl(f)], preload: true, html5: false,
            onloaderror: () => warnOnce(`load:${f}`, `could not load ${f}`),
          }));
        }
      }
      const timeout = new Promise<void>((res) => setTimeout(res, 10000));
      return Promise.race([Promise.all(waits).then(() => undefined), timeout]);
    },

    unlock() {
      try {
        const ctx = Howler.ctx as AudioContext | undefined;
        if (!ctx) return;
        if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
        // iOS: a one-sample silent buffer started inside the gesture
        const s = ctx.createBufferSource();
        s.buffer = ctx.createBuffer(1, 1, 22050);
        s.connect(ctx.destination);
        s.start(0);
      } catch { /* ignore */ }
    },

    music(id, opts) {
      const fade = opts?.fade ?? 0.8;
      if (id === null) {
        pendingBed = null;
        if (bed) retire(bed, fade);
        bed = null;
        return;
      }
      if ((pendingBed ?? bed?.id ?? null) === id) return;
      const entry = man.music[id];
      if (!entry) {
        warnOnce(`music:${id}`, `unknown music id "${id}"`);
        return;
      }
      if (bed) {
        const old = bed;
        bed = null;
        retire(old, fade);
      }
      if (theme) {
        pendingBed = id; // starts when the theme is restored
        return;
      }
      pendingBed = null;
      bed = startTrack(id, entry, fade);
    },

    themeTakeover(id, opts) {
      const fade = opts?.fade ?? 0.8;
      const entry = man.music[id];
      if (!entry) {
        warnOnce(`music:${id}`, `unknown music id "${id}"`);
        return;
      }
      if (theme) {
        const old = theme;
        theme = null;
        retire(old, fade);
      } else if (bed) {
        bed.target = 0;
        bed.fade = fade;
        bed.onZero = 'pause';
        ensureTimer();
      }
      theme = startTrack(id, entry, fade);
    },

    restoreBed(opts) {
      const fade = opts?.fade ?? 0.8;
      if (!theme) return;
      const old = theme;
      theme = null;
      retire(old, fade);
      if (pendingBed) {
        const e = man.music[pendingBed];
        const id = pendingBed;
        pendingBed = null;
        if (e) bed = startTrack(id, e, fade);
      } else if (bed) {
        if (bed.paused) bed.howl.play(bed.sid);
        bed.paused = false;
        bed.target = 1;
        bed.fade = fade;
        bed.onZero = null;
        ensureTimer();
      }
    },

    duck(to, dur) {
      duckEnv.set(to, dur, now());
      ensureTimer();
    },

    sfx(name, opts) {
      const set = man.sfx[name];
      const howls = sfxHowls.get(name);
      if (!set || !howls || howls.length === 0) {
        warnOnce(`sfx:${name}`, `unknown sfx "${name}", playing a placeholder blip`);
        if (limiter.allow(name, performance.now())) blip(name, opts?.vol ?? 1);
        return;
      }
      if (!limiter.allow(name, performance.now())) return;
      const i = pickVariant(howls.length, lastVariant.get(name), Math.random());
      lastVariant.set(name, i);
      const h = howls[i];
      if (!h) return;
      const sid = h.play();
      h.volume((set.vol ?? 1) * (opts?.vol ?? 1) * vols.sfx * vols.master, sid);
      if (opts?.rate !== undefined) h.rate(opts.rate, sid);
      if (opts?.pan !== undefined) h.stereo(Math.max(-1, Math.min(1, opts.pan)), sid);
    },

    voice(pilot: Id, line) {
      const file = man.voice[pilot]?.[line];
      const h = file ? voiceHowls.get(`${pilot}/${line}`) : undefined;
      if (!h) return false;
      const prev = activeVoice.get(pilot);
      if (prev) prev.howl.stop(prev.sid);
      const sid = h.play();
      h.volume(vols.voice * vols.master, sid);
      activeVoice.set(pilot, { howl: h, sid });
      api.duck(0.6, 0.1);
      const done = (): void => {
        if (activeVoice.get(pilot)?.sid !== sid) return;
        activeVoice.delete(pilot);
        if (activeVoice.size === 0) api.duck(1, 0.4);
      };
      h.once('end', done, sid);
      h.once('stop', done, sid);
      return true;
    },

    beatInfo() {
      const t = theme ?? bed;
      if (!t || !t.bpm || t.bpm <= 0) return null;
      const pos = position(t);
      return pos === null ? null : { bpm: t.bpm, nextDownbeatIn: nextDownbeatIn(t.bpm, pos, t.entry) };
    },

    setVolumes(v) {
      vols = { master: v.master, music: v.music, sfx: v.sfx, voice: v.voice };
      try { localStorage.setItem(STORE, JSON.stringify(vols)); } catch { /* ignore */ }
      for (const t of [bed, theme, ...fading]) if (t && !t.paused) t.howl.volume(trackVolume(t), t.sid);
    },

    stopAll() {
      for (const t of [bed, theme, ...fading]) if (t) t.howl.stop(t.sid);
      bed = null; theme = null; pendingBed = null; fading.length = 0;
      for (const v of activeVoice.values()) v.howl.stop(v.sid);
      activeVoice.clear();
      for (const arr of sfxHowls.values()) for (const h of arr) h.stop();
      duckEnv.set(1, 0, now());
    },
  };
  return api;
}
