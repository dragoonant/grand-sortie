// BRD-2: isometric 2:1 diamonds, 128 x 64 px at zoom 1.
import type { Pos } from '../engine/types';

export const TW = 128;
export const TH = 64;
export const HW = TW / 2;
export const HH = TH / 2;
export const ELEV = 20;

export const sx = (x: number, y: number): number => (x - y) * HW;
export const sy = (x: number, y: number, e: number): number => (x + y) * HH - e * ELEV;
export const key = (p: Pos): string => `${p.x},${p.y}`;
export const posKey = (x: number, y: number): string => `${x},${y}`;

/** Diamond outline around a centre, optionally shrunk. */
export function diamond(cx: number, cy: number, k = 1): number[] {
  return [cx, cy - HH * k, cx + HW * k, cy, cx, cy + HH * k, cx - HW * k, cy];
}

export function hash2(x: number, y: number, salt = 0): number {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return ((h >>> 0) % 10000) / 10000;
}

export function shade(color: number, f: number): number {
  const r = Math.max(0, Math.min(255, Math.round(((color >> 16) & 255) * f)));
  const g = Math.max(0, Math.min(255, Math.round(((color >> 8) & 255) * f)));
  const b = Math.max(0, Math.min(255, Math.round((color & 255) * f)));
  return (r << 16) | (g << 8) | b;
}

export function mix(a: number, b: number, t: number): number {
  const ch = (s: number): number => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
