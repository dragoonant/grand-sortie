// Camera maths (docs/spec/20-scene.md section 1). Pure.
// A layer with parallax p draws at  screen = centre + (world - cam * p) * (1 + (zoom - 1) * p).
import { noise1 } from './timeline';
import type { ShakeEv } from './types';

export const VIEW_W = 1920;
export const VIEW_H = 1080;
/** Screen point the camera centre maps to. The actor plane's ground sits low in frame. */
export const CENTRE = { x: VIEW_W / 2, y: VIEW_H / 2 };

export interface CamState { x: number; y: number; zoom: number; rot: number; sx: number; sy: number; srot: number }

export const LAYER_PARALLAX = { sky: 0.04, far: 0.22, mid: 0.55, ground: 1, actors: 1, fore: 1.5 } as const;

/** Scale and offset a layer container gets: screen = offset + world * scale. */
export function layerTransform(cam: CamState, p: number, out: { s: number; ox: number; oy: number }): void {
  const s = 1 + (cam.zoom - 1) * p;
  out.s = s;
  out.ox = CENTRE.x - cam.x * p * s + cam.sx * Math.min(1, p);
  out.oy = CENTRE.y - cam.y * p * s + cam.sy * Math.min(1, p);
}

export function worldToScreen(cam: CamState, p: number, wx: number, wy: number, out: { x: number; y: number }): void {
  const s = 1 + (cam.zoom - 1) * p;
  let x = (wx - cam.x * p) * s + cam.sx * Math.min(1, p);
  let y = (wy - cam.y * p) * s + cam.sy * Math.min(1, p);
  const r = cam.rot + cam.srot;
  if (r !== 0) {
    const c = Math.cos(r), sn = Math.sin(r);
    const rx = x * c - y * sn;
    y = x * sn + y * c;
    x = rx;
  }
  out.x = CENTRE.x + x;
  out.y = CENTRE.y + y;
}

/** Sum of active shakes at output time t: seeded smooth noise, scaled by the player's shake option. */
export function evalShake(shakes: readonly ShakeEv[], t: number, scale: number, out: CamState): void {
  let sx = 0, sy = 0, sr = 0;
  for (const s of shakes) {
    const u = t - s.t0;
    if (u < 0 || u > s.dur) continue;
    const k = u / s.dur;
    // fast attack, then decay (or a flat envelope with soft ends)
    const env = s.decay ? Math.min(1, u / 0.03) * (1 - k) * (1 - k) : Math.min(1, u / 0.05, (s.dur - u) / 0.08);
    const a = s.amp * env;
    const f = s.freq;
    sx += a * noise1(s.seed, u * f);
    sy += a * noise1(s.seed + 17, u * f + 3.1) * 0.8;
    sr += a * 0.00045 * noise1(s.seed + 31, u * f * 0.6);
  }
  out.sx = sx * scale;
  out.sy = sy * scale;
  out.srot = sr * scale;
}
