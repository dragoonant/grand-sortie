// Beams and lightning: a growing core and coloured sheath with pulsing width, crawling arcs, a ground glow.
import { Sprite } from 'pixi.js';
import { hash01, noise1 } from '../timeline';
import type { FxInst, Point } from '../types';
import { Fx, Ribbon, clamp01, type FxCtx } from './base';
import { col, shade } from './textures';
import { keyAt } from './lines';

const p0: Point = { x: 0, y: 0 }, p1: Point = { x: 0, y: 0 };

/** Jagged polyline between two points into a ribbon; re-rolled every 2 frames. */
function bolt(r: Ribbon, x0: number, y0: number, x1: number, y1: number, seed: number, amp: number, width: number): void {
  const n = r.N;
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const env = Math.sin(Math.PI * u);
    const off = (hash01(seed, i) - 0.5) * 2 * amp * env + (hash01(seed, i, 7) - 0.5) * amp * 0.5;
    r.xs[i] = x0 + dx * u + nx * off;
    r.ys[i] = y0 + dy * u + ny * off;
    r.ws[i] = width * (0.6 + 0.4 * env);
  }
  r.commit(n);
}

export class Beam extends Fx {
  private sheath: Sprite = this.sprite(this.t.beam, true, 0, 0.5);
  private outer: Sprite = this.sprite(this.t.beam, true, 0, 0.5);
  private core: Sprite = this.sprite(this.t.beam, true, 0, 0.5);
  private src: Sprite = this.sprite(this.t.glow);
  private srcStar: Sprite = this.sprite(this.t.star);
  private end: Sprite = this.sprite(this.t.glow);
  private endCore: Sprite = this.sprite(this.t.soft);
  private groundGlow: Sprite = this.sprite(this.t.glow);
  private arcs: Ribbon[] = [0, 1, 2].map(() => { const r = new Ribbon(14, this.t.line); this.root.addChild(r.mesh); return r; });
  apply(inst: FxInst, tl: number, ctx: FxCtx): void {
    const o = inst.opts;
    ctx.ev.resolve(o.at ?? { x: 0, y: 0 }, p0);
    ctx.ev.resolve(o.to ?? { x: 0, y: 0 }, p1);
    const c = col(o.color, 0x8af6ff), c2 = col(o.color2, 0x1f8fff);
    const W = (o.width ?? 36) * keyAt(o.curve?.width, tl, 1);
    const dx = p1.x - p0.x, dy = p1.y - p0.y, dist = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(dy, dx);
    const grow = 0.12, fadeOut = 0.4;
    const g = clamp01(tl / grow);
    const out = clamp01((inst.dur - tl) / fadeOut);
    // pulsing width; thins out at the end
    const pulse = 1 + 0.12 * Math.sin(tl * 55) + 0.08 * noise1(inst.seed, tl * 18);
    const width = W * pulse * (0.35 + 0.65 * Math.min(1, tl / 0.05)) * (0.15 + 0.85 * out);
    const len = dist * g;
    const vis = tl >= 0 && tl <= inst.dur;
    for (const s of [this.sheath, this.outer, this.core]) { s.visible = vis; s.position.set(p0.x, p0.y); s.rotation = ang; s.scale.x = len / 16; }
    this.outer.scale.y = (width * 3.2) / 128; this.outer.tint = c2; this.outer.alpha = 0.45 * out;
    this.sheath.scale.y = (width * 1.6) / 128; this.sheath.tint = c; this.sheath.alpha = 0.85 * out;
    // the core stays below full white except on the snap
    this.core.scale.y = (width * 0.55) / 128; this.core.tint = tl < 0.07 ? 0xffffff : shade(c, 0.75); this.core.alpha = 0.95 * out;
    this.src.visible = this.srcStar.visible = vis;
    this.src.position.set(p0.x, p0.y); this.src.tint = c; this.src.alpha = 0.7 * out; this.src.scale.set((width / 22) * (1 + 0.1 * Math.sin(tl * 40)));
    this.srcStar.position.set(p0.x, p0.y); this.srcStar.tint = shade(c, 0.4); this.srcStar.alpha = 0.8 * out; this.srcStar.rotation = tl * 3; this.srcStar.scale.set(width / 60);
    const hitVis = vis && g >= 1;
    this.end.visible = this.endCore.visible = hitVis;
    const ex = p0.x + dx * g, ey = p0.y + dy * g;
    this.end.position.set(ex, ey); this.end.tint = c; this.end.alpha = 0.75 * out; this.end.scale.set((width / 14) * (1 + 0.2 * noise1(inst.seed + 1, tl * 25)));
    this.endCore.position.set(ex, ey); this.endCore.tint = shade(c, 0.6); this.endCore.alpha = 0.8 * out; this.endCore.scale.set(width / 40);
    // light on the ground under the beam
    const gy = 0;
    const height = Math.abs((p0.y + ey) / 2 - gy);
    this.groundGlow.visible = vis && height < 700;
    this.groundGlow.position.set((p0.x + ex) / 2, gy);
    this.groundGlow.scale.set(Math.max(1, len / 110), 0.35);
    this.groundGlow.tint = c2; this.groundGlow.alpha = 0.4 * out * (1 - height / 700);
    // crawling arcs, re-rolled every 2 frames
    const frame = Math.floor(tl * 15);
    this.arcs.forEach((r, i) => {
      const on = vis && len > 40;
      r.mesh.visible = on;
      if (!on) return;
      const a0 = clamp01(hash01(inst.seed, frame, i) * 0.6), a1 = clamp01(a0 + 0.25 + 0.3 * hash01(inst.seed, frame, i + 9));
      bolt(r, p0.x + dx * g * a0, p0.y + dy * g * a0, p0.x + dx * g * a1, p0.y + dy * g * a1, inst.seed + frame * 13 + i, width * 0.9, 3);
      r.mesh.tint = shade(c, 0.5);
      r.mesh.alpha = 0.8 * out;
    });
    if (typeof o.at === 'object' && 'actor' in o.at) ctx.light(o.at.actor, c, 0.35 * out);
    if (typeof o.to === 'object' && 'actor' in o.to && g >= 1) ctx.light(o.to.actor, c, 0.3 * out);
  }
}

export class Lightning extends Fx {
  // a coloured halo drawn normally under each additive core, so bolts read on bright skies too
  private halo: Ribbon[] = [0, 1, 2, 3].map(() => { const r = new Ribbon(18, this.t.line, false); this.root.addChild(r.mesh); return r; });
  private main: Ribbon[] = [0, 1, 2, 3].map(() => { const r = new Ribbon(18, this.t.line); this.root.addChild(r.mesh); return r; });
  private glow = this.sprite(this.t.glow);
  apply(inst: FxInst, tl: number, ctx: FxCtx): void {
    const o = inst.opts;
    ctx.ev.resolve(o.at ?? { x: 0, y: 0 }, p0);
    ctx.ev.resolve(o.to ?? { x: 0, y: 0 }, p1);
    const n = Math.min(4, o.count ?? 3);
    const c = col(o.color, 0xbfe6ff);
    const s = o.scale ?? 1;
    const frame = Math.floor(tl * 15); // a new bolt every 2 frames at 30 fps
    const flicker = 0.55 + 0.45 * hash01(inst.seed, frame, 99);
    // a bolt holds, then flickers out over its last 0.15 s (at least 0.25 s on screen in all)
    const tail = inst.dur - tl;
    const fade = tail > 0.15 ? 1 : hash01(inst.seed, frame, 5) > 0.45 ? clamp01(tail / 0.15) + 0.2 : 0;
    const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    this.main.forEach((r, i) => {
      const on = i < n;
      r.mesh.visible = on;
      if (!on) return;
      const seed = inst.seed + frame * 31 + i * 7;
      if (i === 0) bolt(r, p0.x, p0.y, p1.x, p1.y, seed, dist * 0.08, 5 * s);
      else {
        // a branch off the main line
        const u = 0.2 + 0.5 * hash01(seed, 1);
        const bx = p0.x + (p1.x - p0.x) * u, by = p0.y + (p1.y - p0.y) * u;
        const a = Math.atan2(p1.y - p0.y, p1.x - p0.x) + (hash01(seed, 2) - 0.5) * 1.6;
        const l = dist * (0.15 + 0.2 * hash01(seed, 3));
        bolt(r, bx, by, bx + Math.cos(a) * l, by + Math.sin(a) * l, seed, l * 0.15, 2.5 * s);
      }
      r.mesh.tint = shade(c, 0.4);
      r.mesh.alpha = flicker * fade;
      const h = this.halo[i] as Ribbon;
      for (let k = 0; k < r.N; k++) { h.xs[k] = r.xs[k] as number; h.ys[k] = r.ys[k] as number; h.ws[k] = (r.ws[k] as number) * 3.2; }
      h.commit(r.N);
      h.mesh.tint = col(o.color2, 0x3a6cff);
      h.mesh.alpha = 0.55 * flicker * fade;
    });
    this.halo.forEach((h, i) => { h.mesh.visible = i < n; });
    this.glow.visible = true;
    this.glow.position.set(p1.x, p1.y); this.glow.tint = c; this.glow.alpha = 0.5 * flicker * fade; this.glow.scale.set(1.2 * s);
  }
}
