// BRD-2: terrain drawing. Token-palette flat colours with a motif per terrain; manifest.tiles textures win when present.
import { Container, Graphics, Matrix, Sprite, type Texture } from 'pixi.js';
import type { StageDef, TerrainId } from '../engine/types';
import { ELEV, HH, HW, diamond, hash2, mix, shade, sx, sy } from './iso';

export const GROUND_COLOR = 0x0b0c10;
export const RULE = 0x343846;

// One step brighter than the first pass: the board sits on a near-black page.
const BASE: Record<TerrainId, number> = {
  plain: 0x46665a, road: 0x565a68, forest: 0x2f5a42, city: 0x4d5470, ruin: 0x585055, mountain: 0x6e6a62,
  water: 0x2166a8, base: 0x2f5f7e, wall: 0x7a7488, space: 0x0c0f20, debris: 0x554d46,
};

/** Terrains with a tall motif drawn depth-sorted with units. */
const TALL = new Set<TerrainId>(['forest', 'city', 'ruin', 'mountain', 'wall', 'debris']);

function cube(g: Graphics, cx: number, cy: number, a: number, h: number, top: number, left: number, right: number): void {
  const b = a / 2;
  g.poly([cx, cy - h - b, cx + a, cy - h, cx, cy - h + b, cx - a, cy - h]).fill(top);
  g.poly([cx - a, cy - h, cx, cy - h + b, cx, cy + b, cx - a, cy]).fill(left);
  g.poly([cx + a, cy - h, cx, cy - h + b, cx, cy + b, cx + a, cy]).fill(right);
}

function pine(g: Graphics, x: number, y: number, s: number): void {
  g.rect(x - 2 * s, y - 6 * s, 4 * s, 6 * s).fill(0x2b2118);
  g.poly([x, y - 40 * s, x + 14 * s, y - 8 * s, x - 14 * s, y - 8 * s]).fill(0x214a35);
  g.poly([x, y - 40 * s, x + 14 * s, y - 8 * s, x, y - 8 * s]).fill(0x2c6446);
  g.poly([x, y - 52 * s, x + 10 * s, y - 24 * s, x - 10 * s, y - 24 * s]).fill(0x2a5d41);
  g.poly([x, y - 52 * s, x + 10 * s, y - 24 * s, x, y - 24 * s]).fill(0x377a56);
}

/** Soft contact shadow at the foot of a tall motif (a few stacked ellipses fake the falloff). */
function ambient(g: Graphics, cx: number, cy: number, k: number): void {
  for (let i = 3; i >= 1; i--) g.ellipse(cx, cy + 6, (HW * 0.62 + i * 5) * k, (HH * 0.62 + i * 3) * k).fill({ color: 0x05060a, alpha: 0.1 });
}

function drawTall(g: Graphics, t: TerrainId, x: number, y: number, cx: number, cy: number): void {
  const h1 = hash2(x, y, 1), h2 = hash2(x, y, 2), h3 = hash2(x, y, 3);
  ambient(g, cx, cy, t === 'wall' || t === 'mountain' ? 1.15 : 1);
  switch (t) {
    case 'forest':
      pine(g, cx - 22 + h1 * 6, cy + 4, 0.9);
      pine(g, cx + 24 - h2 * 6, cy + 2, 0.85);
      pine(g, cx + (h3 - 0.5) * 16, cy + 14, 1.05);
      break;
    case 'city': {
      cube(g, cx - 20, cy + 2, 24, 30 + h1 * 34, 0x5a6078, 0x3a3f55, 0x2a2e40);
      cube(g, cx + 22, cy + 6, 22, 22 + h2 * 28, 0x646b86, 0x41475f, 0x2f3447);
      cube(g, cx + 2, cy + 18, 20, 14 + h3 * 20, 0x6e7690, 0x474e68, 0x353a50);
      break;
    }
    case 'ruin':
      cube(g, cx - 18, cy + 4, 24, 14 + h1 * 16, 0x5c5558, 0x3f393c, 0x2e292b);
      cube(g, cx + 20, cy + 8, 18, 8 + h2 * 12, 0x544d50, 0x38333a, 0x2a2629);
      g.poly([cx - 4, cy + 20, cx + 8, cy + 10, cx + 16, cy + 22, cx + 2, cy + 26]).fill(0x4a4448);
      break;
    case 'mountain':
      g.poly([cx - 46, cy + 10, cx - 12, cy - 42 - h1 * 14, cx + 20, cy + 10]).fill(0x5a564f);
      g.poly([cx - 12, cy - 42 - h1 * 14, cx + 20, cy + 10, cx - 12, cy + 10]).fill(0x403d38);
      g.poly([cx - 12, cy - 42 - h1 * 14, cx - 4, cy - 28 - h1 * 14, cx - 20, cy - 28 - h1 * 14]).fill(0xe8e2d0);
      g.poly([cx - 6, cy + 14, cx + 22, cy - 30 - h2 * 10, cx + 52, cy + 14]).fill(0x6b665d);
      g.poly([cx + 22, cy - 30 - h2 * 10, cx + 52, cy + 14, cx + 22, cy + 14]).fill(0x4a463f);
      break;
    case 'wall':
      cube(g, cx, cy + 8, 56, 46, 0x77727f, 0x4c4854, 0x38353f);
      break;
    case 'debris':
      g.poly([cx - 26, cy + 8, cx - 14, cy - 6, cx - 2, cy + 6, cx - 10, cy + 14]).fill(0x4a443f);
      g.poly([cx + 6, cy + 2, cx + 20, cy - 10, cx + 30, cy + 6, cx + 16, cy + 12]).fill(0x5a534c);
      g.poly([cx - 6, cy + 14, cx + 4, cy + 8, cx + 12, cy + 18, cx, cy + 22]).fill(0x3b3632);
      break;
    default:
  }
}

function drawFlat(g: Graphics, t: TerrainId, x: number, y: number, cx: number, cy: number): void {
  const h1 = hash2(x, y, 4), h2 = hash2(x, y, 5);
  switch (t) {
    case 'water':
      for (let i = 0; i < 3; i++) {
        const ox = (hash2(x, y, 10 + i) - 0.5) * 60, oy = (hash2(x, y, 20 + i) - 0.5) * 24;
        g.ellipse(cx + ox, cy + oy, 14 + i * 3, 5 + i).stroke({ width: 1.5, color: 0x5ea8e8, alpha: 0.45 });
      }
      break;
    case 'road':
      for (let i = -1; i <= 1; i++) {
        const px = cx + i * 22, py = cy + i * 11;
        g.poly([px - 5, py - 1.5, px + 5, py + 1.5, px + 5, py + 4, px - 5, py + 1]).fill({ color: 0xcfc8a4, alpha: 0.5 });
      }
      break;
    case 'base':
      g.poly(diamond(cx, cy, 0.62)).stroke({ width: 2, color: 0x2fd1c5, alpha: 0.7 });
      g.poly(diamond(cx, cy, 0.3)).fill({ color: 0x2fd1c5, alpha: 0.25 });
      g.moveTo(cx - HW * 0.62, cy).lineTo(cx + HW * 0.62, cy).stroke({ width: 1, color: 0x2fd1c5, alpha: 0.45 });
      break;
    case 'space':
      for (let i = 0; i < 5; i++) {
        const ox = (hash2(x, y, 30 + i) - 0.5) * 90, oy = (hash2(x, y, 40 + i) - 0.5) * 40;
        if (Math.abs(ox) / HW + Math.abs(oy) / HH > 0.9) continue;
        g.circle(cx + ox, cy + oy, 0.8 + hash2(x, y, 50 + i) * 1.2).fill({ color: 0xf1e9d2, alpha: 0.4 + hash2(x, y, 60 + i) * 0.5 });
      }
      break;
    case 'plain':
      if (h1 > 0.6) g.ellipse(cx + (h2 - 0.5) * 50, cy + (h1 - 0.5) * 20, 6, 2).fill({ color: 0x3b5247, alpha: 0.7 });
      break;
    case 'ruin':
      g.poly(diamond(cx, cy, 0.8)).fill({ color: 0x241f22, alpha: 0.35 });
      break;
    case 'city':
      g.poly(diamond(cx, cy, 0.85)).fill({ color: 0x23273a, alpha: 0.5 });
      break;
    default:
  }
}

export interface TerrainBuild {
  ground: Container;
  sorted: { obj: Container; z: number }[];
  /** Pixel bounds of the map in world space. */
  bounds: { x0: number; y0: number; x1: number; y1: number };
  /** Open water tiles that shimmer. */
  water: { x: number; y: number; e: number }[];
}

/** Animated glints on open water, redrawn every frame by the board. */
export function shimmerWater(g: Graphics, water: { x: number; y: number; e: number }[], t: number): void {
  for (const w of water) {
    const cx = sx(w.x, w.y), cy = sy(w.x, w.y, w.e);
    for (let i = 0; i < 3; i++) {
      const ph = t * (0.8 + hash2(w.x, w.y, 70 + i) * 0.6) + hash2(w.x, w.y, 80 + i) * 6.28;
      const a = Math.max(0, Math.sin(ph)) * 0.5;
      if (a < 0.03) continue;
      const ox = (hash2(w.x, w.y, 90 + i) - 0.5) * 70, oy = (hash2(w.x, w.y, 95 + i) - 0.5) * 28;
      g.moveTo(cx + ox - 9, cy + oy).lineTo(cx + ox + 9, cy + oy + 2).stroke({ width: 1.6, color: 0xcfeaff, alpha: a });
    }
  }
}

function drawWalls(g: Graphics, cx: number, cy: number, hl: number, hr: number, base: number): void {
  const lit = mix(base, 0xffffff, 0.5);
  if (hl > 0) {
    g.poly([cx - HW, cy, cx, cy + HH, cx, cy + HH + hl, cx - HW, cy + hl]).fill(mix(base, 0x000000, 0.3)).stroke({ width: 1, color: RULE, alpha: 0.5 });
    g.poly([cx - HW, cy + hl - 7, cx, cy + HH + hl - 7, cx, cy + HH + hl, cx - HW, cy + hl]).fill({ color: 0x000000, alpha: 0.22 });
    g.moveTo(cx - HW, cy + 1).lineTo(cx, cy + HH + 1).stroke({ width: 2, color: lit, alpha: 0.75 });
  }
  if (hr > 0) {
    g.poly([cx + HW, cy, cx, cy + HH, cx, cy + HH + hr, cx + HW, cy + hr]).fill(mix(base, 0x000000, 0.48)).stroke({ width: 1, color: RULE, alpha: 0.5 });
    g.poly([cx + HW, cy + hr - 7, cx, cy + HH + hr - 7, cx, cy + HH + hr, cx + HW, cy + hr]).fill({ color: 0x000000, alpha: 0.25 });
    g.moveTo(cx + HW, cy + 1).lineTo(cx, cy + HH + 1).stroke({ width: 2, color: lit, alpha: 0.4 });
  }
}

/** Project a square top-down texture onto the 2:1 diamond: u runs down-right, v runs down-left. */
function diamondSprite(t0: Texture, cx: number, cy: number): Sprite {
  const sp = new Sprite(t0);
  const kx = 1 / t0.width, ky = 1 / t0.height;
  sp.setFromMatrix(new Matrix(HW * kx, HH * kx, -HW * ky, HH * ky, cx, cy - HH));
  return sp;
}

export function buildTerrain(stage: StageDef, tex: (t: TerrainId) => Texture | null): TerrainBuild {
  const ground = new Container();
  const flat = new Graphics();
  const fade = new Graphics();
  const texLayer = new Container();
  const lines = new Graphics();
  ground.addChild(fade, flat, texLayer, lines);
  const sorted: { obj: Container; z: number }[] = [];
  const water: { x: number; y: number; e: number }[] = [];
  const W = stage.width, H = stage.height;
  const elevAt = (x: number, y: number): number => {
    if (x < 0 || y < 0 || x >= W || y >= H) return -0.7;
    return stage.elevation[y]?.[x] ?? 0;
  };

  // The map edge fades into the ground colour.
  for (let ring = 3; ring >= 1; ring--) {
    for (let y = -ring; y < H + ring; y++) {
      for (let x = -ring; x < W + ring; x++) {
        const d = Math.max(-x, x - (W - 1), -y, y - (H - 1));
        if (d !== ring) continue;
        fade.poly(diamond(sx(x, y), sy(x, y, 0))).fill({ color: 0x1a1e29, alpha: 0.5 - ring * 0.14 });
      }
    }
  }

  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const t = stage.terrain[y]?.[x] ?? 'plain';
      const e = stage.elevation[y]?.[x] ?? 0;
      const cx = sx(x, y), cy = sy(x, y, e);
      const pad = TALL.has(t) ? 26 : 0;
      x0 = Math.min(x0, cx - HW - pad); x1 = Math.max(x1, cx + HW + pad);
      y0 = Math.min(y0, cy - HH - (TALL.has(t) ? 50 : 0)); y1 = Math.max(y1, cy + HH + e * ELEV);
      const z = (x + y) * 100;
      const t0 = tex(t);
      // Per-tile variation by a position hash: brightness, plus a warm or cool lean.
      const shadeF = 0.9 + hash2(x, y, 7) * 0.2 + ((x + y) % 2 === 0 ? 0.025 : -0.025);
      const lean = hash2(x, y, 8);
      const baseCol = mix(shade(BASE[t], shadeF), lean > 0.5 ? 0xffe2a8 : 0xa8c8ff, 0.07 * Math.abs(lean - 0.5) * 2);
      if (t === 'water' && e === 0) water.push({ x, y, e });

      // The left face looks toward (x, y+1), the right face toward (x+1, y).
      const hl = Math.max(0, (e - elevAt(x, y + 1)) * ELEV);
      const hr = Math.max(0, (e - elevAt(x + 1, y)) * ELEV);
      const own = hl > 0.5 || hr > 0.5;
      const rim = (g: Graphics): void => {
        g.poly(diamond(cx, cy)).stroke({ width: 1, color: RULE, alpha: 0.55 });
        if (own) g.poly(diamond(cx, cy, 0.97)).stroke({ width: 1.5, color: mix(baseCol, 0xffffff, 0.45), alpha: 0.35 });
      };

      if (t0) {
        // The texture is tinted toward the palette colour so every terrain keeps its identity; the motif layer stays on top.
        const sp = diamondSprite(t0, cx, cy);
        sp.tint = mix(0xffffff, baseCol, 0.4);
        if (own) {
          const w = new Graphics();
          drawWalls(w, cx, cy, hl, hr, baseCol);
          sorted.push({ obj: w, z: z - 1 });
          sorted.push({ obj: sp, z });
          const g = new Graphics();
          rim(g);
          if (t === 'base') drawFlat(g, t, x, y, cx, cy);
          if (TALL.has(t)) drawTall(g, t, x, y, cx, cy);
          sorted.push({ obj: g, z: z + 1 });
        } else {
          texLayer.addChild(sp);
          rim(lines);
          if (t === 'base' || t === 'space') drawFlat(lines, t, x, y, cx, cy);
          if (TALL.has(t)) {
            const g = new Graphics();
            drawTall(g, t, x, y, cx, cy);
            sorted.push({ obj: g, z });
          }
        }
        continue;
      }

      if (own) {
        const g = new Graphics();
        drawWalls(g, cx, cy, hl, hr, baseCol);
        g.poly(diamond(cx, cy)).fill(baseCol);
        rim(g);
        drawFlat(g, t, x, y, cx, cy);
        if (TALL.has(t)) drawTall(g, t, x, y, cx, cy);
        sorted.push({ obj: g, z });
      } else {
        flat.poly(diamond(cx, cy)).fill(baseCol).stroke({ width: 1, color: RULE, alpha: 0.5 });
        drawFlat(flat, t, x, y, cx, cy);
        if (TALL.has(t)) {
          const g = new Graphics();
          drawTall(g, t, x, y, cx, cy);
          sorted.push({ obj: g, z });
        }
      }
    }
  }
  if (!Number.isFinite(x0)) { x0 = 0; y0 = 0; x1 = 1; y1 = 1; }
  return { ground, sorted, bounds: { x0, y0, x1, y1 }, water };
}
