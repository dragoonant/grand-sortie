// Melee: slash crescents (with optional second and third arcs) and piercing thrusts with a cone of lines.
import type { Sprite } from 'pixi.js';
import { hash01 } from '../timeline';
import type { FxInst, Point } from '../types';
import { Fx, Ribbon, clamp01, type FxCtx } from './base';
import { col, shade } from './textures';

const pc: Point = { x: 0, y: 0 }, p1: Point = { x: 0, y: 0 };
const N = 24;

export class Slash extends Fx {
  private arcs: { body: Ribbon; edge: Ribbon }[] = [];
  private flare = this.sprite(this.t.star);
  constructor() {
    super();
    for (let i = 0; i < 3; i++) {
      const body = new Ribbon(N, this.t.ribbon, false), edge = new Ribbon(N, this.t.edge);
      this.root.addChild(body.mesh, edge.mesh);
      this.arcs.push({ body, edge });
    }
  }
  apply(inst: FxInst, tl: number, ctx: FxCtx): void {
    const o = inst.opts;
    ctx.ev.resolve(o.at ?? { x: 0, y: 0 }, pc);
    const n = Math.min(3, o.count ?? 1);
    const R = o.radius ?? 180;
    const sweep = o.spread ?? 2.2;
    const dir = o.dir ?? 1;
    const c = col(o.color, 0xc8f8ff), c2 = col(o.color2, 0x46c8ff);
    const wMul = o.width ?? 1;
    const sweepT = Math.min(0.12, inst.dur * 0.35);
    this.arcs.forEach((arc, i) => {
      const t = tl - i * 0.09;
      const on = i < n && t >= 0 && t <= inst.dur;
      arc.body.mesh.visible = arc.edge.mesh.visible = on;
      if (!on) return;
      // the arc centre angle; sweeps downward-forward (mirrored by dir)
      const base = (o.angle ?? 0) + (i === 1 ? 0.9 : i === 2 ? -0.7 : 0);
      const a0 = base - sweep / 2, a1 = base + sweep / 2;
      const head = clamp01(t / sweepT);
      const tail = clamp01((t - sweepT * 0.6) / (inst.dur - sweepT * 0.6));
      const ha = a0 + (a1 - a0) * head;
      const ta = a0 + (a1 - a0) * Math.min(head, tail * 1.1);
      const fade = 1 - clamp01((t - sweepT) / (inst.dur - sweepT));
      const r = R * (1 + i * 0.12) * (0.9 + 0.2 * hash01(inst.seed, i));
      for (let k = 0; k < N; k++) {
        const u = k / (N - 1);
        const a = ta + (ha - ta) * u;
        const x = pc.x + Math.sin(a) * r * dir, y = pc.y - Math.cos(a) * r;
        const crescent = Math.sin(Math.PI * Math.min(1, u * 1.15)) * (0.35 + 0.65 * u);
        arc.body.xs[k] = x; arc.body.ys[k] = y; arc.body.ws[k] = r * 0.46 * crescent * wMul;
        arc.edge.xs[k] = x; arc.edge.ys[k] = y; arc.edge.ws[k] = r * 0.2 * crescent * wMul;
      }
      arc.body.commit(N); arc.edge.commit(N);
      arc.body.mesh.tint = shade(c2, 0.35); arc.body.mesh.alpha = 0.8 * fade;
      arc.edge.mesh.tint = shade(c, 0.6); arc.edge.mesh.alpha = 0.95 * fade;
    });
    const f = tl < sweepT ? tl / sweepT : 1 - clamp01((tl - sweepT) / 0.12);
    this.flare.visible = f > 0.02;
    const fa = (o.angle ?? 0) + sweep / 2 * (2 * clamp01(tl / sweepT) - 1);
    this.flare.position.set(pc.x + Math.sin(fa) * R * dir, pc.y - Math.cos(fa) * R);
    this.flare.tint = shade(c, 0.5); this.flare.alpha = 0.8 * f; this.flare.scale.set(0.5); this.flare.rotation = tl * 8;
  }
}

export class Thrust extends Fx {
  private streak = this.sprite(this.t.streak, true, 1, 0.5);
  private core = this.sprite(this.t.streak, true, 1, 0.5);
  private tip = this.sprite(this.t.star);
  private cone: Sprite[] = this.sprites(10, this.t.streak, true, 1, 0.5);
  apply(inst: FxInst, tl: number, ctx: FxCtx): void {
    const o = inst.opts;
    ctx.ev.resolve(o.at ?? { x: 0, y: 0 }, pc);
    ctx.ev.resolve(o.to ?? { x: pc.x + 200, y: pc.y }, p1);
    const c = col(o.color, 0xc8f8ff), c2 = col(o.color2, 0x46c8ff);
    const ang = Math.atan2(p1.y - pc.y, p1.x - pc.x);
    const dist = Math.hypot(p1.x - pc.x, p1.y - pc.y) + 140;
    const ext = clamp01(tl / 0.06);
    const fade = 1 - clamp01((tl - 0.08) / (inst.dur - 0.08));
    const ex = pc.x + Math.cos(ang) * dist * ext, ey = pc.y + Math.sin(ang) * dist * ext;
    this.streak.visible = this.core.visible = this.tip.visible = fade > 0.01;
    this.streak.position.set(ex, ey); this.streak.rotation = ang; this.streak.scale.set((dist * ext) / 256, 42 / 24); this.streak.tint = c2; this.streak.alpha = 0.75 * fade;
    this.core.position.set(ex, ey); this.core.rotation = ang; this.core.scale.set((dist * ext * 0.9) / 256, 12 / 24); this.core.tint = shade(c, 0.6); this.core.alpha = fade;
    this.tip.position.set(ex, ey); this.tip.tint = shade(c, 0.4); this.tip.alpha = 0.9 * fade; this.tip.scale.set(0.55 * (1 + tl * 2)); this.tip.rotation = ang;
    // speed lines streaming back from the tip
    this.cone.forEach((s, i) => {
      const a = ang + Math.PI + (hash01(inst.seed, i) - 0.5) * 0.7;
      const l = 120 + 220 * hash01(inst.seed, i, 2);
      const d = (tl * 900 + hash01(inst.seed, i, 3) * 200) % 400;
      s.visible = fade > 0.01;
      s.position.set(ex + Math.cos(a) * d, ey + Math.sin(a) * d);
      s.rotation = a + Math.PI; s.scale.set(l / 256, 0.12); s.tint = c; s.alpha = 0.6 * fade;
    });
  }
}
