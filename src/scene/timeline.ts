// Tracks, easing, time-warp and marks. Pure: no PixiJS, no DOM, no hidden state (SCN-2).
import type { Ease, NumKey, NumTrack, StepTrack, WarpData } from './types';

const PI = Math.PI;
export function ease(e: Ease, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  switch (e) {
    case 'linear': return x;
    case 'in': return x * x;
    case 'out': return 1 - (1 - x) * (1 - x);
    case 'inOut': return x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) * (1 - x);
    case 'inCubic': return x * x * x;
    case 'outCubic': return 1 - (1 - x) ** 3;
    case 'inOutCubic': return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
    case 'inQuart': return x ** 4;
    case 'outQuart': return 1 - (1 - x) ** 4;
    case 'inOutQuart': return x < 0.5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2;
    case 'inExpo': return 2 ** (10 * x - 10);
    case 'outExpo': return 1 - 2 ** (-10 * x);
    case 'inOutExpo': return x < 0.5 ? 2 ** (20 * x - 10) / 2 : (2 - 2 ** (-20 * x + 10)) / 2;
    case 'inBack': { const c = 1.70158; return (c + 1) * x * x * x - c * x * x; }
    case 'outBack': { const c = 1.70158; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; }
    case 'outElastic': return 2 ** (-10 * x) * Math.sin((x * 10 - 0.75) * ((2 * PI) / 3)) + 1;
    case 'step': return 0;
  }
}

export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
export const clamp = (v: number, lo = 0, hi = 1): number => (v < lo ? lo : v > hi ? hi : v);

export function lerpColor(a: number, b: number, k: number): number {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(lerp(ar, br, k)) << 16) | (Math.round(lerp(ag, bg, k)) << 8) | Math.round(lerp(ab, bb, k));
}

/** Index of the last element of `arr` (sorted ascending) that is <= t, or -1. */
export function lastLE(arr: readonly number[], t: number): number {
  let lo = 0, hi = arr.length - 1, r = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if ((arr[mid] as number) <= t) { r = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return r;
}
function lastKeyLE(keys: readonly NumKey[], t: number): number {
  let lo = 0, hi = keys.length - 1, r = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if ((keys[mid] as NumKey).t0 <= t) { r = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return r;
}

export function evalNum(tr: NumTrack, t: number): number {
  const i = lastKeyLE(tr.keys, t);
  if (i < 0) return tr.base;
  const k = tr.keys[i] as NumKey;
  if (t >= k.t1 || k.t1 <= k.t0) return k.to;
  const e = ease(k.ease, (t - k.t0) / (k.t1 - k.t0));
  return tr.color ? lerpColor(k.from, k.to, e) : k.from + (k.to - k.from) * e;
}

export function evalStep<T>(tr: StepTrack<T>, t: number): T {
  const i = lastLE(tr.times, t);
  return i < 0 ? tr.base : (tr.values[i] as T);
}

/** A raw authored operation on one numeric property: move to `to` between t0 and t1. */
export interface NumOp { t0: number; t1: number; to: number; ease: Ease; seq: number }

/** Compiles ops into a track. Later-starting ops override earlier ones from their start; each op starts
 *  from the value the track has at its t0 (so overlapping tweens hand over without a jump). */
export function compileNum(base: number, ops: readonly NumOp[], color = false, mapT?: (t: number) => number): NumTrack {
  const sorted = [...ops].sort((a, b) => a.t0 - b.t0 || a.seq - b.seq);
  const tr: NumTrack = { base, keys: [], color };
  for (const op of sorted) {
    const t0 = mapT ? mapT(op.t0) : op.t0;
    const t1 = Math.max(t0, mapT ? mapT(op.t1) : op.t1);
    const from = evalNum(tr, t0);
    tr.keys.push({ t0, t1, from, to: op.to, ease: op.ease });
  }
  // Ties: keys with equal t0 keep insertion order, so evalNum picks the last one, as authored.
  return tr;
}

export interface StepOp<T> { t: number; v: T; seq: number }
export function compileStep<T>(base: T, ops: readonly StepOp<T>[], mapT?: (t: number) => number): StepTrack<T> {
  const sorted = [...ops].sort((a, b) => a.t - b.t || a.seq - b.seq);
  return { base, times: sorted.map((o) => (mapT ? mapT(o.t) : o.t)), values: sorted.map((o) => o.v) };
}

export const constTrack = (v: number): NumTrack => ({ base: v, keys: [], color: false });

// ---------- time-warp ----------
/** Output-time windows with a playback rate for the world: hit-stop (rate 0) and slow-motion. */
export interface WarpOp { t0: number; t1: number; rate: number; kind: 'hitstop' | 'slowmo' }

/** Builds the output -> world time map. Overlapping windows take the slowest rate.
 *  `hitstopRate` is the rate a hit-stop window gets (0 for actors, a little life for effects). */
export function compileWarp(ops: readonly WarpOp[], hitstopRate = 0): WarpData {
  const pts = new Set<number>();
  for (const o of ops) { if (o.t1 > o.t0) { pts.add(o.t0); pts.add(o.t1); } }
  const ts = [...pts].sort((a, b) => a - b);
  const rates: number[] = [];
  const ws: number[] = [];
  let w = ts.length ? (ts[0] as number) : 0;
  for (let i = 0; i < ts.length; i++) {
    const a = ts[i] as number;
    if (i > 0) w += (a - (ts[i - 1] as number)) * (rates[i - 1] as number);
    ws.push(w);
    const b = i + 1 < ts.length ? (ts[i + 1] as number) : Infinity;
    let r = 1;
    for (const o of ops) {
      if (o.t0 <= a && o.t1 >= b && o.t1 > o.t0) r = Math.min(r, o.kind === 'hitstop' ? hitstopRate : o.rate);
    }
    rates.push(i + 1 < ts.length ? r : 1);
  }
  return { ts, ws, rates };
}

/** World time for output time t. Identity before the first window; continuous and monotonic. */
export function warpTime(w: WarpData, t: number): number {
  const i = lastLE(w.ts, t);
  if (i < 0) return t;
  return (w.ws[i] as number) + (t - (w.ts[i] as number)) * (w.rates[i] as number);
}

/** Earliest output time at which world time reaches `wt` (inverse of warpTime). */
export function unwarpTime(w: WarpData, wt: number): number {
  if (!w.ts.length || wt <= (w.ws[0] as number)) return wt;
  for (let i = 0; i < w.ts.length; i++) {
    const r = w.rates[i] as number;
    const wa = w.ws[i] as number;
    const wb = i + 1 < w.ts.length ? (w.ws[i + 1] as number) : Infinity;
    if (r > 0 && wt <= wb) return (w.ts[i] as number) + (wt - wa) / r;
  }
  return wt;
}

// ---------- seeded randomness ----------
/** Integer hash -> [0, 1). Stateless, so any particle can be computed from (seed, index). */
export function hash01(a: number, b = 0, c = 0): number {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13) ^ Math.imul(b | 0, 0xc2b2ae35), 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15) ^ Math.imul(c | 0, 0x165667b1), 0x85ebca6b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** Seeded mulberry32 stream, used only at build time. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Smooth 1D value noise in [-1, 1]. */
export function noise1(seed: number, x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  const a = hash01(seed, i) * 2 - 1;
  const b = hash01(seed, i + 1) * 2 - 1;
  return a + (b - a) * u;
}
export function strSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
