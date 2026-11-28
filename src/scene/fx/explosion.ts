// Explosions and their debris family: explosion, spark, debris, smoke, dust.
// Colour rule: flash spheres stay small and fade in two frames; fire darkens fast so stacks never white out.
import type { Sprite } from 'pixi.js';
import { hash01 } from '../timeline';
import type { FxInst, Point } from '../types';
import { Fx, clamp01, type FxCtx } from './base';
import { col, shade } from './textures';

const p0: Point = { x: 0, y: 0 };
const SIZE = { small: 0.55, medium: 1, large: 1.7 } as const;
const FIRE = [0xfff0c8, 0xffc060, 0xff8a2a, 0xd8461a, 0x7a2010];

export class Explosion extends Fx {
  private flash = this.sprite(this.t.soft);
  private ring = this.sprite(this.t.ring);
  private fire: Sprite[] = this.sprites(9, this.t.fire, true);
  private smoke: Sprite[] = this.sprites(10, this.t.smoke, false);
  private chips: Sprite[] = this.sprites(10, this.t.chip, false);
  private chipTrails: Sprite[] = this.sprites(10, this.t.streak, true, 1, 0.5);
  constructor() {
    super();
    // smoke behind fire
    for (const s of this.smoke) this.root.addChildAt(s, 0);
  }
  apply(inst: FxInst, tl: number, _ctx: FxCtx): void {
    const o = inst.opts;
    _ctx.ev.resolve(o.at ?? { x: 0, y: 0 }, p0);
    const S = SIZE[o.size ?? 'medium'] * (o.scale ?? 1);
    const D = inst.dur;
    const h = (i: number, k: number) => hash01(inst.seed, i, k);
    // flash sphere: tiny and brief
    const fk = clamp01(1 - tl / 0.12);
    this.flash.visible = fk > 0;
    this.flash.position.set(p0.x, p0.y); this.flash.scale.set(S * (0.9 + tl * 6)); this.flash.alpha = fk * fk * 0.95; this.flash.tint = 0xfffaf0;
    // shock ring
    const rk = clamp01(tl / 0.45);
    this.ring.visible = rk < 1;
    this.ring.position.set(p0.x, p0.y); this.ring.scale.set(S * (0.3 + rk * 2.4), S * (0.3 + rk * 2.4) * 0.8); this.ring.alpha = 0.55 * (1 - rk); this.ring.tint = 0xffe8c0;
    // fireball: layered soft circles, orange to dark red, rising and darkening
    this.fire.forEach((s, i) => {
      const t = tl - i * 0.018;
      const life = D * (0.35 + 0.25 * h(i, 1));
      const k = t / life;
      s.visible = t >= 0 && k < 1;
      if (!s.visible) return;
      const a = h(i, 2) * Math.PI * 2, r = S * 70 * h(i, 3) * Math.min(1, k * 3 + 0.3);
      s.position.set(p0.x + Math.cos(a) * r, p0.y + Math.sin(a) * r * 0.8 - k * S * 50);
      s.scale.set(S * (0.55 + 0.5 * h(i, 4)) * (0.5 + Math.min(1, k * 2.5)));
      const ci = Math.min(FIRE.length - 1, Math.floor(k * FIRE.length + h(i, 5)));
      s.tint = FIRE[ci] as number;
      s.alpha = (k < 0.1 ? 0.85 : 0.85 * (1 - k)) * (i === 0 ? 0.75 : 1);
    });
    // rolling smoke that rises and darkens
    const smokeC = col(o.color2, 0x55555c);
    this.smoke.forEach((s, i) => {
      const t = tl - 0.05 - i * 0.03;
      const k = t / (D - 0.05);
      s.visible = t >= 0 && k < 1;
      if (!s.visible) return;
      const a = h(i, 6) * Math.PI * 2, r = S * (40 + 70 * h(i, 7)) * Math.min(1, k * 2 + 0.2);
      s.position.set(p0.x + Math.cos(a) * r, p0.y + Math.sin(a) * r * 0.5 - k * S * (120 + 80 * h(i, 8)));
      s.scale.set(S * (0.7 + 0.6 * h(i, 9)) * (0.6 + k * 1.4));
      s.rotation = h(i, 10) * 6 + k * (h(i, 11) - 0.5) * 2;
      s.tint = shade(smokeC, -0.2 - 0.4 * k);
      s.alpha = 0.75 * Math.min(1, k * 5) * (1 - k);
    });
    // debris chips with short trails
    this.chips.forEach((s, i) => {
      const tr = this.chipTrails[i] as Sprite;
      const on = S >= 0.8 && tl < D * 0.7;
      s.visible = tr.visible = on;
      if (!on) return;
      const a = -Math.PI / 2 + (h(i, 12) - 0.5) * 2.6;
      const v = S * (380 + 420 * h(i, 13));
      const x = p0.x + Math.cos(a) * v * tl, y = p0.y + Math.sin(a) * v * tl + 700 * tl * tl;
      s.position.set(x, y); s.rotation = tl * 14 * (h(i, 14) - 0.5); s.scale.set(S * 0.5 * (0.5 + h(i, 15))); s.tint = 0x2a2624;
      const vx = Math.cos(a) * v, vy = Math.sin(a) * v + 1400 * tl;
      tr.position.set(x, y); tr.rotation = Math.atan2(vy, vx); tr.scale.set(0.25, 0.25); tr.tint = 0xffa050; tr.alpha = 0.7 * (1 - tl / (D * 0.7));
    });
  }
}

export class Spark extends Fx {
  private s: Sprite[] = this.sprites(28, this.t.streak, true, 1, 0.5);
  private glow = this.sprite(this.t.glow);
  apply(inst: FxInst, tl: number, ctx: FxCtx): void {
    const o = inst.opts;
    ctx.ev.resolve(o.at ?? { x: 0, y: 0 }, p0);
    const n = Math.min(28, o.count ?? 12);
    const S = o.scale ?? 1;
    const c = col(o.color, 0xfff2b0);
    const base = o.angle ?? -Math.PI / 2, spread = o.spread ?? 2.4;
    this.s.forEach((sp, i) => {
      const life = inst.dur * (0.45 + 0.55 * hash01(inst.seed, i, 1));
      const on = i < n && tl < life;
      sp.visible = on;
      if (!on) return;
      const a = base + (hash01(inst.seed, i) - 0.5) * spread;
      const v = (420 + 700 * hash01(inst.seed, i, 2)) * S;
      const vx = Math.cos(a) * v, vy0 = Math.sin(a) * v;
      const g = 1500;
      const x = p0.x + vx * tl, y = p0.y + vy0 * tl + 0.5 * g * tl * tl;
      const vy = vy0 + g * tl;
      const speed = Math.hypot(vx, vy);
      sp.position.set(x, y); sp.rotation = Math.atan2(vy, vx);
      sp.scale.set((speed * 0.05 * S) / 256 * 4, 0.22 * S);
      sp.tint = tl < 0.05 ? 0xffffff : c;
      sp.alpha = 1 - tl / life;
    });
    const gk = clamp01(1 - tl / 0.1);
    this.glow.visible = gk > 0;
    this.glow.position.set(p0.x, p0.y); this.glow.tint = c; this.glow.alpha = 0.7 * gk; this.glow.scale.set(0.7 * S);
  }
}

export class Debris extends Fx {
  private s: Sprite[] = this.sprites(18, this.t.chip, false);
  apply(inst: FxInst, tl: number, ctx: FxCtx): void {
    const o = inst.opts;
    ctx.ev.resolve(o.at ?? { x: 0, y: 0 }, p0);
    const n = Math.min(18, o.count ?? 10);
    const S = o.scale ?? 1;
    const groundY = 0;
    this.s.forEach((sp, i) => {
      const on = i < n;
      sp.visible = on;
      if (!on) return;
      const h = (k: number) => hash01(inst.seed, i, k);
      const a = -Math.PI / 2 + (h(1) - 0.5) * 2.2;
      const v = (300 + 500 * h(2)) * S;
      const vx = Math.cos(a) * v, vy = Math.sin(a) * v, g = 1400;
      // closed-form ballistic with one bounce at the ground
      const tHit = (-vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, groundY - p0.y))) / g;
      let x: number, y: number;
      if (tl < tHit || p0.y > groundY) { x = p0.x + vx * tl; y = p0.y + vy * tl + 0.5 * g * tl * tl; }
      else {
        const t2 = tl - tHit, bvx = vx * 0.4, bvy = -(vy + g * tHit) * 0.3;
        x = p0.x + vx * tHit + bvx * t2;
        y = Math.min(groundY, groundY + bvy * t2 + 0.5 * g * t2 * t2);
      }
      sp.position.set(x, y);
      sp.rotation = tl * (h(3) - 0.5) * 16;
      sp.scale.set(S * (0.8 + 1.6 * h(4)), S * (0.6 + 1.2 * h(5)));
      sp.tint = h(6) < 0.3 ? 0x5a5650 : 0x302c2a;
      sp.alpha = 1 - clamp01((tl - inst.dur * 0.75) / (inst.dur * 0.25));
    });
  }
}

/** A lingering column: puffs born continuously at the base, rising and spreading. */
export class Smoke extends Fx {
  private s: Sprite[] = this.sprites(14, this.t.smoke, false);
  apply(inst: FxInst, tl: number, ctx: FxCtx): void {
    const o = inst.opts;
    ctx.ev.resolve(o.at ?? { x: 0, y: 0 }, p0);
    const S = o.scale ?? 1;
    const c = col(o.color2, 0x46464c);
    const life = 1.8;
    const period = life / this.s.length;
    const fadeAll = clamp01((inst.dur - tl) / 0.8) * clamp01(tl / 0.2);
    this.s.forEach((sp, i) => {
      // particle i is born at i*period, (i+N)*period, ... (closed form, no state)
      const born = i * period;
      if (tl < born) { sp.visible = false; return; }
      const age = (tl - born) % life;
      const gen = Math.floor((tl - born) / life);
      const k = age / life;
      const h = (q: number) => hash01(inst.seed, i * 31 + gen, q);
      sp.visible = true;
      sp.position.set(p0.x + (h(1) - 0.5) * 40 * S + Math.sin(age * 1.3 + i) * 20 * S * k, p0.y - k * 260 * S);
      sp.scale.set(S * (0.5 + k * 1.3) * (0.8 + 0.4 * h(2)));
      sp.rotation = h(3) * 6 + k;
      sp.tint = shade(c, 0.1 - k * 0.3);
      sp.alpha = 0.55 * Math.min(1, k * 4) * (1 - k) * fadeAll;
    });
  }
}

/** Low rolling puffs at the feet, moving opposite to the motion (opts.dir). */
export class Dust extends Fx {
  private s: Sprite[] = this.sprites(10, this.t.smoke, false);
  apply(inst: FxInst, tl: number, ctx: FxCtx): void {
    const o = inst.opts;
    ctx.ev.resolve(o.at ?? { x: 0, y: 0 }, p0);
    const S = o.scale ?? 1, dir = o.dir ?? 0;
    const c = col(o.color, 0xa89a88);
    this.s.forEach((sp, i) => {
      const h = (q: number) => hash01(inst.seed, i, q);
      const t = tl - h(1) * 0.12;
      const life = inst.dur * (0.6 + 0.4 * h(2));
      const k = t / life;
      sp.visible = t >= 0 && k < 1;
      if (!sp.visible) return;
      const side = dir === 0 ? (i % 2 ? 1 : -1) : dir;
      const v = (160 + 260 * h(3)) * S;
      const x = p0.x + side * v * (1 - (1 - k) * (1 - k)) * life * 0.6 + (h(4) - 0.5) * 30 * S;
      const y = p0.y - 8 * S - k * 45 * S * h(5);
      sp.position.set(x, y);
      sp.scale.set(S * (0.4 + 0.9 * k) * (0.8 + 0.5 * h(6)), S * (0.25 + 0.5 * k));
      sp.rotation = h(7) * 6;
      sp.tint = shade(c, -0.15 * h(8));
      sp.alpha = 0.65 * Math.min(1, k * 6) * (1 - k);
    });
  }
}
