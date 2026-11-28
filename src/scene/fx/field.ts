// Fields and waves: shockwave, barrier, sound rings, charge-up.
import type { Sprite } from 'pixi.js';
import { hash01 } from '../timeline';
import type { FxInst, Point } from '../types';
import { Fx, clamp01, type FxCtx } from './base';
import { col, shade } from './textures';

const p0: Point = { x: 0, y: 0 }, p1: Point = { x: 0, y: 0 };

/** An expanding ring (squashed on the ground), plus a real screen distortion via the shared post filter. */
export class Shockwave extends Fx {
  private ring = this.sprite(this.t.ringSoft);
  private thin = this.sprite(this.t.ring);
  apply(inst: FxInst, tl: number, ctx: FxCtx): void {
    const o = inst.opts;
    ctx.ev.resolve(o.at ?? { x: 0, y: 0 }, p0);
    const S = o.scale ?? 1;
    const k = clamp01(tl / inst.dur);
    const e = 1 - (1 - k) * (1 - k);
    const sy = o.ground ? 0.22 : 0.9;
    const r = S * (0.4 + e * 3.2);
    this.ring.visible = this.thin.visible = k < 1;
    this.ring.position.set(p0.x, p0.y); this.ring.scale.set(r, r * sy); this.ring.alpha = 0.35 * (1 - k); this.ring.tint = o.ground ? 0xd8c8b0 : 0xe8f0ff;
    this.thin.position.set(p0.x, p0.y); this.thin.scale.set(r * 1.05, r * sy * 1.05); this.thin.alpha = 0.6 * (1 - k) ** 2; this.thin.tint = 0xffffff;
    if (!o.ground && tl < inst.dur && (ctx.post.shockAmp === 0 || tl < ctx.post.shockT)) {
      ctx.post.shockX = p0.x; ctx.post.shockY = p0.y; ctx.post.shockT = tl; ctx.post.shockAmp = 30 * S * (1 - k);
    }
  }
}

/** A curved translucent field in front of the actor; ripples at the hit point; `break` shatters it. */
export class Barrier extends Fx {
  private field = this.sprite(this.t.barrier, true, 0.3, 0.5);
  private ripples: Sprite[] = this.sprites(3, this.t.ring);
  private glow = this.sprite(this.t.glow);
  private shards: Sprite[] = this.sprites(16, this.t.shard, true);
  apply(inst: FxInst, tl: number, ctx: FxCtx): void {
    const o = inst.opts;
    ctx.ev.resolve(o.at ?? { x: 0, y: 0 }, p0);
    const hitW = o.to ?? o.at ?? { x: 0, y: 0 };
    ctx.ev.resolve(hitW, p1);
    const R = o.radius ?? 260;
    const dir = o.dir ?? -1; // the side the field faces
    const c = col(o.color, 0x9ff4ff);
    const up = clamp01(tl / 0.08), down = clamp01((inst.dur - tl) / 0.3);
    const broken = !!o.break && tl > inst.dur * 0.35;
    const a = up * down * (broken ? 0 : 1);
    const fx = p0.x + dir * R * 0.55;
    this.field.visible = a > 0.01;
    this.field.position.set(fx, p0.y);
    this.field.scale.set((dir * R * 0.9) / 128, (R * 2) / 384);
    this.field.tint = c;
    this.field.alpha = (0.55 + 0.25 * Math.sin(tl * 30)) * a;
    const hx = Math.abs(p1.x - p0.x) < 1 ? fx : p1.x, hy = p1.y;
    this.ripples.forEach((s, i) => {
      const t = tl - i * 0.07;
      const k = t / 0.5;
      s.visible = t >= 0 && k < 1 && !broken;
      if (!s.visible) return;
      s.position.set(hx, hy); s.scale.set(0.2 + k * 0.9 * (R / 260), (0.2 + k * 1.3) * (R / 260)); s.tint = shade(c, 0.4); s.alpha = 0.8 * (1 - k);
    });
    const gk = clamp01(1 - tl / 0.25);
    this.glow.visible = gk > 0;
    this.glow.position.set(hx, hy); this.glow.tint = c; this.glow.alpha = 0.7 * gk; this.glow.scale.set(R / 220);
    this.shards.forEach((s, i) => {
      const bt = tl - inst.dur * 0.35;
      s.visible = !!o.break && bt >= 0 && bt < 0.8;
      if (!s.visible) return;
      const h = (q: number) => hash01(inst.seed, i, q);
      const sy = p0.y + (h(1) - 0.5) * R * 1.8;
      const vx = dir * -(100 + 300 * h(2)) + (h(3) - 0.5) * 200, vy = (h(4) - 0.7) * 300;
      s.position.set(fx + vx * bt, sy + vy * bt + 600 * bt * bt);
      s.rotation = bt * (h(5) - 0.5) * 20; s.scale.set(0.8 + h(6) * 1.4); s.tint = c; s.alpha = 0.9 * (1 - bt / 0.8);
    });
  }
}

/** Sound rings: concentric thin rings expanding from a point. */
export class Ring extends Fx {
  private rings: Sprite[] = this.sprites(6, this.t.ring);
  private core = this.sprite(this.t.glow);
  apply(inst: FxInst, tl: number, ctx: FxCtx): void {
    const o = inst.opts;
    ctx.ev.resolve(o.at ?? { x: 0, y: 0 }, p0);
    const n = Math.min(6, o.count ?? 4);
    const S = o.scale ?? 1, R = o.radius ?? 600;
    const c = col(o.color, 0xffe0a0);
    this.rings.forEach((s, i) => {
      const t = tl - i * (o.interval ?? 0.12);
      const k = t / (inst.dur * 0.8);
      s.visible = i < n && t >= 0 && k < 1;
      if (!s.visible) return;
      const r = (R / 128) * S * (0.05 + (1 - (1 - k) ** 2));
      s.position.set(p0.x, p0.y); s.scale.set(r, r * 0.92); s.tint = i % 2 ? c : shade(c, 0.5); s.alpha = 0.85 * (1 - k);
    });
    const ck = clamp01(1 - tl / 0.4);
    this.core.visible = ck > 0;
    this.core.position.set(p0.x, p0.y); this.core.tint = c; this.core.alpha = 0.6 * ck; this.core.scale.set(S);
  }
}

/** Charge-up: particles drawn inward, a growing glow, then a snap shut at the end. */
export class Charge extends Fx {
  private parts: Sprite[] = this.sprites(32, this.t.streak, true, 1, 0.5);
  private glow = this.sprite(this.t.glow);
  private core = this.sprite(this.t.soft);
  private star = this.sprite(this.t.star);
  apply(inst: FxInst, tl: number, ctx: FxCtx): void {
    const o = inst.opts;
    ctx.ev.resolve(o.at ?? { x: 0, y: 0 }, p0);
    const n = Math.min(32, o.count ?? 20);
    const S = o.scale ?? 1;
    const c = col(o.color, 0x8af6ff);
    const D = inst.dur;
    const k = clamp01(tl / D);
    const snap = tl > D - 0.14;
    this.parts.forEach((s, i) => {
      const life = 0.45;
      const born = (i / n) * life;
      const on = i < n && tl >= born && !snap;
      s.visible = on;
      if (!on) return;
      const age = (tl - born) % life;
      const gen = Math.floor((tl - born) / life);
      const a = hash01(inst.seed, i * 17 + gen) * Math.PI * 2;
      const r0 = (130 + 140 * hash01(inst.seed, i, gen)) * S;
      const u = age / life;
      const r = r0 * (1 - u * u);
      s.position.set(p0.x + Math.cos(a) * r, p0.y + Math.sin(a) * r);
      s.rotation = a + Math.PI;
      s.scale.set((40 + 60 * u) * S / 256 * 2, 0.16 * S);
      s.tint = c; s.alpha = 0.9 * Math.min(1, u * 3) * (0.5 + 0.5 * k);
    });
    const gs = snap ? 1.3 + (1 - (tl - (D - 0.14)) / 0.14) * 0.9 : 0.2 + k * 1.1;
    this.glow.visible = this.core.visible = gs > 0.02;
    this.glow.position.set(p0.x, p0.y); this.glow.tint = c; this.glow.alpha = 0.7; this.glow.scale.set(gs * S * (1 + 0.06 * Math.sin(tl * 40)));
    this.core.position.set(p0.x, p0.y); this.core.tint = shade(c, 0.6); this.core.alpha = 0.85; this.core.scale.set(gs * S * 0.35);
    this.star.visible = snap; this.star.alpha = 1;
    this.star.position.set(p0.x, p0.y); this.star.tint = shade(c, 0.5); this.star.alpha = 0.9; this.star.scale.set(S * 0.9); this.star.rotation = 0.3;
    if (typeof o.at === 'object' && 'actor' in o.at) ctx.light(o.at.actor, c, 0.25 * k);
  }
}
