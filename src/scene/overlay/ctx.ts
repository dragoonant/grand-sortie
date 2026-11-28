// Shared context for screen-space overlay views.
import type { Texture } from 'pixi.js';
import type { Evaluator } from '../evaluate';
import type { Point, Where } from '../types';

export interface OverlayCtx {
  ev: Evaluator;
  /** Screen position (1920x1080 logical) of a world point or socket on the actor plane. */
  toScreen(w: Where, out: Point): Point;
  /** Screen position above an actor's head. */
  headScreen(actor: string, out: Point): Point;
  portrait(pilot: string, side: 'player' | 'enemy', expr: string): Texture;
  reducedFlash: boolean;
}
export const SERIES_COLORS: Record<string, [number, number]> = {
  A: [0x1c3446, 0x6aa8d0], B: [0x4a1810, 0xff7a3a], C: [0x1c1834, 0x9a7ae0], D: [0x06100e, 0x4af0b8], X: [0x22262c, 0xa0a8b8],
};
export const ease = {
  outExpo: (x: number) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x)),
  inExpo: (x: number) => (x <= 0 ? 0 : 2 ** (10 * x - 10)),
  outBack: (x: number) => { const c = 1.70158; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; },
};
export const k01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
