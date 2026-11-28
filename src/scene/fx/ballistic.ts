// Ballistics: muzzle flash and tracers (with casings).
import type { Sprite } from 'pixi.js';
import { hash01 } from '../timeline';
import type { FxInst, Point } from '../types';
import { Fx, clamp01, type FxCtx } from './base';
import { col, shade } from './textures';

const p0: Point = { x: 0, y: 0 }, p1: Point = { x: 0, y: 0 };

export class Muzzle extends Fx {
  private star = this.sprite(this.t.star);
  private glow = this.sprite(this.t.glow);
  private core = this.sprite(this.t.soft);
  apply(inst: FxInst, tl: number, ctx: FxCtx): void {
    const o = inst.opts;
    ctx.ev.resolve(o.at ?? { x: 0, y: 0 }, p0);
    const c = col(o.color, 0xffd890);
    const s = o.scale ?? 1;
    // two frames at full, then a fast fade
    const k = tl < 0.034 ? 1 : Math.max(0, 1 - (tl - 0.034) / Math.max(0.02, inst.dur - 0.034)) ** 2;
    const ang = (o.angle ?? 0) + (hash01(inst.seed, Math.floor(tl * 30)) - 0.5) * 0.5;
    for (const sp of [this.star, this.glow, this.core]) { sp.visible = k > 0.01; sp.position.set(p0.x, p0.y); }
    this.star.tint = shade(c, 0.35); this.star.alpha = 0.9 * k; this.star.rotation = ang;
    this.star.scale.set(0.75 * s * (0.8 + 0.4 * hash01(inst.seed, 3)), 0.5 * s);
    this.glow.tint = c; this.glow.alpha = 0.55 * k; this.glow.scale.set(1.6 * s);
    this.core.tint = 0xffffff; this.core.alpha = 0.8 * k; this.core.scale.set(0.35 * s);
    if (typeof o.at === 'object' && 'actor' in o.at) ctx.light(o.at.actor, c, 0.22 * k);
  }
}

const MAX_ROUNDS = 24;
export class Tracer extends Fx {
  private sheath: Sprite[] = this.sprites(MAX_ROUNDS, this.t.streak, true, 1, 0.5);
  private core: Sprite[] = this.sprites(MAX_ROUNDS, this.t.streak, true, 1, 0.5);
  private hit: Sprite[] = this.sprites(MAX_ROUNDS, this.t.soft);
  private casing: Sprite[] = this.sprites(MAX_ROUNDS, this.t.chip, false);
  apply(inst: FxInst, tl: number, ctx: FxCtx): void {
    const o = inst.opts;
    const n = Math.min(MAX_ROUNDS, o.count ?? 1);
    const interval = o.interval ?? 0.09, travel = o.travel ?? 0.16;
    const c = col(o.color, 0xffe6a8), c2 = col(o.color2, 0xff9a3a);
    const s = o.scale ?? 1, w = (o.width ?? 5) * s;
    for (let i = 0; i < MAX_ROUNDS; i++) {
      const sh = this.sheath[i] as Sprite, co = this.core[i] as Sprite, hi = this.hit[i] as Sprite, ca = this.casing[i] as Sprite;
      if (i >= n) { sh.visible = co.visible = hi.visible = ca.visible = false; continue; }
      const tf = tl - i * interval;
      // positions are taken now (sockets follow the actors), so a round tracks a moving target
      ctx.ev.resolve(o.at ?? { x: 0, y: 0 }, p0);
      ctx.ev.resolve(o.to ?? { x: 0, y: 0 }, p1);
      const dx = p1.x - p0.x, dy = p1.y - p0.y, dist = Math.hypot(dx, dy) || 1;
      const spread = (o.spread ?? 0.02) * dist;
      const ex = p1.x + (-dy / dist) * (hash01(inst.seed, i) - 0.5) * spread * 2;
      const ey = p1.y + (dx / dist) * (hash01(inst.seed, i) - 0.5) * spread * 2;
      const u = tf / travel;
      const end = o.miss ? 1.6 : 1;
      const flying = tf >= 0 && u <= end;
      sh.visible = co.visible = flying;
      if (flying) {
        const x = p0.x + (ex - p0.x) * u, y = p0.y + (ey - p0.y) * u;
        const len = Math.min(dist * 0.45, 140 + 260 * s) * Math.min(1, u * 4 + 0.15);
        const ang = Math.atan2(ey - p0.y, ex - p0.x);
        const fade = o.miss && u > 1 ? 1 - (u - 1) / (end - 1) : 1;
        sh.position.set(x, y); sh.rotation = ang; sh.scale.set(len / 256, (w * 3.2) / 24); sh.tint = c2; sh.alpha = 0.8 * fade;
        co.position.set(x, y); co.rotation = ang; co.scale.set((len * 0.8) / 256, (w * 1.1) / 24); co.tint = shade(c, 0.5); co.alpha = 0.95 * fade;
      }
      const th = tf - travel;
      hi.visible = !o.miss && th >= 0 && th < 0.09;
      if (hi.visible) { hi.position.set(ex, ey); hi.tint = shade(c, 0.3); hi.alpha = 0.9 * (1 - th / 0.09); hi.scale.set((0.5 + th * 6) * s); }
      // casings: thrown up and back, falling, spinning
      ca.visible = tf >= 0 && tf < 0.7 && s < 1.5;
      if (ca.visible) {
        const dir = dx >= 0 ? -1 : 1;
        const vx = dir * (90 + 60 * hash01(inst.seed, i, 2)), vy = -220 - 80 * hash01(inst.seed, i, 3);
        ca.position.set(p0.x + vx * tf - dir * 30, p0.y + 10 + vy * tf + 900 * tf * tf);
        ca.rotation = tf * 20 * dir; ca.scale.set(0.45 * s); ca.tint = 0xd8b060; ca.alpha = 1 - clamp01((tf - 0.5) / 0.2);
      }
    }
  }
}
