// Line effects: thruster flames, cables, ink strokes, and the screen-level glitch request.
import type { Sprite } from 'pixi.js';
import { hash01, noise1 } from '../timeline';
import type { FxInst, Point } from '../types';
import { Fx, Ribbon, bez, clamp01, type FxCtx } from './base';
import { col, shade } from './textures';

const p0: Point = { x: 0, y: 0 }, p1: Point = { x: 0, y: 0 };

function throttleAt(keys: [number, number][] | undefined, t: number): number {
  if (!keys || keys.length === 0) return 1;
  let prev = keys[0] as [number, number];
  if (t <= prev[0]) return prev[1];
  for (const k of keys) {
    if (t <= k[0]) { const u = (t - prev[0]) / Math.max(1e-6, k[0] - prev[0]); return prev[1] + (k[1] - prev[1]) * u; }
    prev = k;
  }
  return prev[1];
}

export class Thruster extends Fx {
  private outer = this.sprite(this.t.flame, true, 0, 0.5);
  private inner = this.sprite(this.t.flame, true, 0, 0.5);
  private glow = this.sprite(this.t.glow);
  private diamonds: Sprite[] = this.sprites(3, this.t.soft);
  apply(inst: FxInst, tl: number, ctx: FxCtx): void {
    const o = inst.opts;
    ctx.ev.resolve(o.at ?? { x: 0, y: 0 }, p0);
    const th = throttleAt(o.throttle, tl) * clamp01((inst.dur - tl) / 0.1 + 0.001);
    const c = col(o.color, 0x9fe8ff);
    const S = o.scale ?? 1;
    const flick = 0.85 + 0.3 * hash01(inst.seed, Math.floor(tl * 30));
    const L = (40 + 200 * th) * S * flick;
    const ang = o.angle ?? Math.PI;
    const on = th > 0.02;
    this.outer.visible = this.inner.visible = this.glow.visible = on;
    this.outer.position.set(p0.x, p0.y); this.outer.rotation = ang; this.outer.scale.set(L / 128, (26 * S) / 48 * (0.7 + 0.5 * th)); this.outer.tint = c; this.outer.alpha = 0.8;
    this.inner.position.set(p0.x, p0.y); this.inner.rotation = ang; this.inner.scale.set((L * 0.55) / 128, (12 * S) / 48); this.inner.tint = shade(c, 0.7); this.inner.alpha = 0.95;
    this.glow.position.set(p0.x, p0.y); this.glow.tint = c; this.glow.alpha = 0.5 * th; this.glow.scale.set(0.5 * S * (0.6 + th));
    this.diamonds.forEach((s, i) => {
      s.visible = on && th > 0.6;
      const d = L * (0.25 + i * 0.22);
      s.position.set(p0.x + Math.cos(ang) * d, p0.y + Math.sin(ang) * d); s.tint = shade(c, 0.5); s.alpha = 0.6 * (1 - i * 0.25); s.scale.set(0.12 * S, 0.08 * S);
    });
    if (typeof o.at === 'object' && 'actor' in o.at) ctx.light(o.at.actor, c, 0.15 * th);
  }
}

/** Value of a [t, v] key list at t (linear between keys, held outside). */
export function keyAt(keys: [number, number][] | undefined, t: number, d: number): number {
  if (!keys || keys.length === 0) return d;
  let prev = keys[0] as [number, number];
  if (t <= prev[0]) return prev[1];
  for (const k of keys) {
    if (t <= k[0]) { const u = (t - prev[0]) / Math.max(1e-6, k[0] - prev[0]); return prev[1] + (k[1] - prev[1]) * u; }
    prev = k;
  }
  return prev[1];
}

/**
 * A cable from a socket to a point: the anchor flies out over `travel`, bites, then the line follows
 * curves over local time: `slack` (0 taut .. 1 hanging, sags under gravity), `vib` (vibration amplitude
 * in px; default a decaying twang after the bite), `retract` (0..1, the far end reeled back to the source).
 */
export class Cable extends Fx {
  private line = new Ribbon(32, this.t.line, false);
  private shine = new Ribbon(32, this.t.line, true);
  private head = this.sprite(this.t.shard, false);
  private bite = this.sprite(this.t.glow);
  constructor() { super(); this.root.addChild(this.line.mesh, this.shine.mesh); this.root.addChild(this.head, this.bite); }
  apply(inst: FxInst, tl: number, ctx: FxCtx): void {
    const o = inst.opts;
    ctx.ev.resolve(o.at ?? { x: 0, y: 0 }, p0);
    ctx.ev.resolve(o.to ?? { x: 0, y: 0 }, p1);
    const travel = o.travel ?? 0.2;
    const shoot = clamp01(tl / travel);
    const S = o.scale ?? 1;
    const retract = keyAt(o.curve?.retract, tl, 0);
    const slack = keyAt(o.curve?.slack, tl, 0) + (1 - shoot) * 0.25;
    const after = tl - travel;
    const vib = o.curve?.vib ? keyAt(o.curve.vib, tl, 0) : after > 0 ? 26 * Math.exp(-after * 3) : 4;
    const reach = shoot * (1 - retract);
    const ex = p0.x + (p1.x - p0.x) * reach, ey = p0.y + (p1.y - p0.y) * reach;
    const dx = ex - p0.x, dy = ey - p0.y, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const n = this.line.N;
    const freq = 2 + (inst.seed % 3);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const env = Math.sin(Math.PI * u);
      // a standing wave across the span plus gravity sag
      const w = Math.sin(u * Math.PI * freq + tl * 55) * env * vib;
      const sag = env * slack * (len * 0.22 + 30);
      const x = p0.x + dx * u + nx * w, y = p0.y + dy * u + ny * w + sag;
      this.line.xs[i] = x; this.line.ys[i] = y; this.line.ws[i] = 15 * S;
      this.shine.xs[i] = x; this.shine.ys[i] = y - 2 * S; this.shine.ws[i] = 6 * S;
    }
    this.line.commit(n); this.shine.commit(n);
    const fade = clamp01((inst.dur - tl) / 0.15);
    const vis = fade > 0.01 && reach > 0.01;
    this.line.mesh.visible = this.shine.mesh.visible = this.head.visible = vis;
    this.line.mesh.tint = col(o.color2, 0x3c404c); this.line.mesh.alpha = fade;
    this.shine.mesh.tint = col(o.color, 0xc8f0ff);
    this.shine.mesh.alpha = fade * (0.75 + 0.25 * Math.min(1, vib / 20)) * (0.8 + 0.2 * noise1(inst.seed, tl * 12));
    const hx = this.line.xs[n - 1] as number, hy = this.line.ys[n - 1] as number;
    const px = this.line.xs[n - 3] as number, py = this.line.ys[n - 3] as number;
    this.head.position.set(hx, hy); this.head.rotation = Math.atan2(hy - py, hx - px) + Math.PI / 2;
    this.head.scale.set(1.6 * S, 2.2 * S); this.head.tint = 0x9a9ca8;
    const bk = after >= 0 && after < 0.18 && retract < 0.05 ? 1 - after / 0.18 : 0;
    this.bite.visible = bk > 0;
    this.bite.position.set(hx, hy); this.bite.tint = col(o.color, 0xc8f0ff); this.bite.alpha = 0.9 * bk; this.bite.scale.set(0.8 * S);
  }
}

/** A brush stroke that draws itself along a path (relative to `at`), hangs for `hang`, then bursts
 *  along its length in stroke order. `color` is the edge glow, `color2` the stroke body. */
export class Ink extends Fx {
  private stroke = new Ribbon(32, this.t.ink, false);
  private edge = new Ribbon(32, this.t.ribbon, true);
  private bursts: Sprite[] = this.sprites(8, this.t.smoke, false);
  private flares: Sprite[] = this.sprites(8, this.t.glow);
  constructor() { super(); this.root.addChildAt(this.edge.mesh, 0); this.root.addChildAt(this.stroke.mesh, 1); }
  apply(inst: FxInst, tl: number, ctx: FxCtx): void {
    const o = inst.opts;
    ctx.ev.resolve(o.at ?? { x: 0, y: 0 }, p0);
    const path = o.path && o.path.length >= 2 ? o.path : [{ x: -200, y: 60 }, { x: -40, y: -120 }, { x: 120, y: -40 }, { x: 240, y: -200 }];
    const S = o.scale ?? 1;
    const draw = o.travel ?? 0.35;
    const hang = o.hang ?? inst.dur * 0.45;
    const reveal = clamp01(tl / draw);
    const n = this.stroke.N;
    const q = (u: number, k: 'x' | 'y'): number => {
      const segs = path.length - 1;
      const f = Math.min(segs - 1e-6, u * segs);
      const i = Math.floor(f), l = f - i;
      const a = path[i] as Point, b = path[i + 1] as Point;
      const pa = path[Math.max(0, i - 1)] as Point, pb = path[Math.min(path.length - 1, i + 2)] as Point;
      return bez(a[k], a[k] + (b[k] - pa[k]) / 6, b[k] - (pb[k] - a[k]) / 6, b[k], l);
    };
    const W = o.width ?? 34;
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * reveal;
      const press = Math.sin(Math.PI * Math.min(1, (i / (n - 1)) * 1.05)) ** 0.6;
      this.stroke.xs[i] = p0.x + q(u, 'x') * S; this.stroke.ys[i] = p0.y + q(u, 'y') * S;
      this.stroke.ws[i] = W * S * press * (0.8 + 0.4 * hash01(inst.seed, i));
      this.edge.xs[i] = this.stroke.xs[i] as number; this.edge.ys[i] = this.stroke.ys[i] as number; this.edge.ws[i] = (this.stroke.ws[i] as number) * 2;
    }
    this.stroke.commit(n); this.edge.commit(n);
    const bt = tl - hang;
    const gone = clamp01(bt / 0.35);
    this.stroke.mesh.visible = this.edge.mesh.visible = gone < 1 && reveal > 0.01;
    this.stroke.mesh.tint = col(o.color2, 0x120a18); this.stroke.mesh.alpha = 1 - gone;
    this.edge.mesh.tint = col(o.color, 0xff3a4a); this.edge.mesh.alpha = 0.6 * (1 - gone) * (0.75 + 0.25 * Math.sin(tl * 20));
    // detonations along the stroke, in the order it was drawn
    this.bursts.forEach((s, i) => {
      const f = this.flares[i] as Sprite;
      const t = bt - i * 0.035;
      const on = t >= 0 && t < 0.6;
      s.visible = f.visible = on;
      if (!on) return;
      const u = (i + 0.5) / this.bursts.length;
      const x = p0.x + q(u, 'x') * S, y = p0.y + q(u, 'y') * S;
      const k = t / 0.6;
      s.position.set(x, y - k * 30); s.scale.set(S * (0.35 + k)); s.tint = col(o.color2, 0x1a1020); s.alpha = 0.7 * (1 - k);
      f.position.set(x, y); f.scale.set(S * (0.45 + k * 0.9)); f.tint = col(o.color, 0xff3a4a); f.alpha = 0.85 * (1 - k) ** 2;
    });
  }
}

/** A crescent moon that orbits a point: `radius`, start `angle`, angular speed `spread` (rad/s),
 *  curves `rad` (radius multiplier) and `alpha`. The orbit is squashed into an ellipse. */
export class Crescent extends Fx {
  private body = new Ribbon(24, this.t.ribbon, true);
  private edge = new Ribbon(24, this.t.edge, true);
  private glow = this.sprite(this.t.glow);
  constructor() { super(); this.root.addChild(this.body.mesh, this.edge.mesh); }
  apply(inst: FxInst, tl: number, ctx: FxCtx): void {
    const o = inst.opts;
    ctx.ev.resolve(o.at ?? { x: 0, y: 0 }, p0);
    const R = (o.radius ?? 260) * keyAt(o.curve?.rad, tl, 1);
    const a0 = (o.angle ?? 0) + (o.spread ?? 1.2) * tl;
    const S = o.scale ?? 1;
    const c = col(o.color, 0xff5ad0);
    const alpha = keyAt(o.curve?.alpha, tl, 1) * clamp01(tl / 0.2) * clamp01((inst.dur - tl) / 0.25);
    const cx = p0.x + Math.cos(a0) * R, cy = p0.y + Math.sin(a0) * R * 0.55;
    const n = this.body.N, cr = 150 * S;
    // the crescent itself spins slowly as it orbits
    const spin = a0 * 0.5 + Math.PI / 2;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const a = spin - 1.3 + 2.6 * u;
      const x = cx + Math.cos(a) * cr, y = cy + Math.sin(a) * cr;
      const w = Math.sin(Math.PI * u) * 46 * S;
      this.body.xs[i] = x; this.body.ys[i] = y; this.body.ws[i] = w;
      this.edge.xs[i] = x; this.edge.ys[i] = y; this.edge.ws[i] = w * 0.45;
    }
    this.body.commit(n); this.edge.commit(n);
    const vis = alpha > 0.01;
    this.body.mesh.visible = this.edge.mesh.visible = this.glow.visible = vis;
    this.body.mesh.tint = c; this.body.mesh.alpha = 0.75 * alpha;
    this.edge.mesh.tint = shade(c, 0.7); this.edge.mesh.alpha = alpha;
    this.glow.position.set(cx, cy); this.glow.tint = c; this.glow.alpha = 0.35 * alpha; this.glow.scale.set(1.6 * S);
  }
}

/** Screen-tearing strips and a brief channel split (outsiders only). Requests the post glitch. */
export class Glitch extends Fx {
  apply(inst: FxInst, tl: number, ctx: FxCtx): void {
    const k = 1 - clamp01(tl / inst.dur);
    const frame = Math.floor(tl * 15);
    const v = (inst.opts.strength ?? 1) * k * (0.4 + 0.6 * hash01(inst.seed, frame));
    if (v > ctx.post.glitch) { ctx.post.glitch = v; ctx.post.glitchSeed = hash01(inst.seed, frame, 3); }
  }
}
