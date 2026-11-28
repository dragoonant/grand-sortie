// Effect base class, the shared context and a ribbon mesh with per-point width.
import { Container, MeshSimple, Sprite, type Texture } from 'pixi.js';
import type { Evaluator } from '../evaluate';
import type { FxInst, Point } from '../types';
import { fxTextures, type FxTextures } from './textures';

export interface PostRequest { shockX: number; shockY: number; shockT: number; shockAmp: number; glitch: number; glitchSeed: number }
export interface FxCtx {
  ev: Evaluator;
  tex: FxTextures;
  /** Additive light cast on an actor (muzzle flashes). */
  light(actor: string, color: number, amount: number): void;
  post: PostRequest;
  /** World seconds since the fx world clock started (for global flicker). */
  wf: number;
}

/** One pooled effect instance. `apply` positions everything from (inst.seed, tLocal) alone. */
export abstract class Fx {
  readonly root = new Container();
  protected readonly t: FxTextures = fxTextures();
  private shown = true;
  constructor() { this.root.visible = false; this.shown = false; }
  abstract apply(inst: FxInst, tl: number, ctx: FxCtx): void;
  show(v: boolean): void { if (v !== this.shown) { this.root.visible = v; this.shown = v; } }
  protected sprite(tex: Texture, add = true, anchorX = 0.5, anchorY = 0.5, parent: Container = this.root): Sprite {
    const s = new Sprite(tex);
    s.anchor.set(anchorX, anchorY);
    if (add) s.blendMode = 'add';
    s.visible = false;
    parent.addChild(s);
    return s;
  }
  protected sprites(n: number, tex: Texture, add = true, ax = 0.5, ay = 0.5, parent: Container = this.root): Sprite[] {
    return Array.from({ length: n }, () => this.sprite(tex, add, ax, ay, parent));
  }
}

const tmpA: Point = { x: 0, y: 0 };
const tmpB: Point = { x: 0, y: 0 };
export const P = { a: tmpA, b: tmpB };

/** A triangle-strip ribbon through up to N points, with a width per point. u runs tail (0) to head (1). */
export class Ribbon {
  readonly mesh: MeshSimple;
  private readonly v: Float32Array;
  readonly xs: Float32Array; readonly ys: Float32Array; readonly ws: Float32Array;
  constructor(readonly N: number, tex: Texture, add = true) {
    const verts = new Float32Array(N * 4);
    const uvs = new Float32Array(N * 4);
    const idx = new Uint32Array((N - 1) * 6);
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      uvs[i * 4] = u; uvs[i * 4 + 1] = 0; uvs[i * 4 + 2] = u; uvs[i * 4 + 3] = 1;
    }
    for (let i = 0; i < N - 1; i++) {
      const a = i * 2, o = i * 6;
      idx[o] = a; idx[o + 1] = a + 1; idx[o + 2] = a + 2; idx[o + 3] = a + 1; idx[o + 4] = a + 3; idx[o + 5] = a + 2;
    }
    this.mesh = new MeshSimple({ texture: tex, vertices: verts, uvs, indices: idx });
    this.mesh.autoUpdate = false;
    if (add) this.mesh.blendMode = 'add';
    this.v = this.mesh.vertices as Float32Array;
    this.xs = new Float32Array(N); this.ys = new Float32Array(N); this.ws = new Float32Array(N);
    this.mesh.visible = false;
  }
  /** Writes the strip from xs/ys/ws[0..n). Points past n collapse onto the last. */
  commit(n: number): void {
    const { xs, ys, ws, v, N } = this;
    const m = Math.max(2, Math.min(N, n));
    for (let i = 0; i < N; i++) {
      const k = Math.min(i, m - 1);
      const k0 = Math.max(0, k - 1), k1 = Math.min(m - 1, k + 1);
      let dx = (xs[k1] as number) - (xs[k0] as number), dy = (ys[k1] as number) - (ys[k0] as number);
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      const w = i < m ? (ws[k] as number) * 0.5 : 0;
      const x = xs[k] as number, y = ys[k] as number;
      v[i * 4] = x - dy * w; v[i * 4 + 1] = y + dx * w;
      v[i * 4 + 2] = x + dy * w; v[i * 4 + 3] = y - dx * w;
    }
    this.mesh.geometry.getBuffer('aPosition').update();
  }
}

/** Cubic bezier point. */
export function bez(p0: number, p1: number, p2: number, p3: number, u: number): number {
  const m = 1 - u;
  return m * m * m * p0 + 3 * m * m * u * p1 + 3 * m * u * u * p2 + u * u * u * p3;
}
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
