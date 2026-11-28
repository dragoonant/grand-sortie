// Missiles: N bodies on individually seeded bezier paths with ribbon smoke trails that thin and fade;
// staggered launch; each ends in a small burst at the target or flies past on a miss.
import type { Sprite } from 'pixi.js';
import { hash01 } from '../timeline';
import type { FxInst, Point } from '../types';
import { Fx, Ribbon, bez, clamp01, type FxCtx } from './base';
import { col, shade } from './textures';

const MAX = 18;
const TRAIL = 18;
const p0: Point = { x: 0, y: 0 }, p1: Point = { x: 0, y: 0 };

export class Missile extends Fx {
  private trails: Ribbon[] = [];
  private bodies: Sprite[];
  private flames: Sprite[];
  private bursts: Sprite[];
  private fire: Sprite[];
  private puffs: Sprite[];
  private cores: Sprite[];
  constructor() {
    super();
    for (let i = 0; i < MAX; i++) { const r = new Ribbon(TRAIL, this.t.ribbon, false); this.root.addChild(r.mesh); this.trails.push(r); }
    this.flames = this.sprites(MAX, this.t.glow);
    this.bodies = this.sprites(MAX, this.t.streak, false, 1, 0.5);
    this.fire = this.sprites(MAX, this.t.fire, false);
    this.puffs = this.sprites(MAX, this.t.smoke, false);
    this.bursts = this.sprites(MAX, this.t.glow);
    this.cores = this.sprites(MAX, this.t.star);
  }
  apply(inst: FxInst, tl: number, ctx: FxCtx): void {
    const o = inst.opts;
    const n = Math.min(MAX, o.count ?? 8);
    const interval = o.interval ?? 0.07, travel = o.travel ?? 0.9;
    const c = col(o.color, 0xfff0c0), smokeC = col(o.color2, 0xd8d8e0);
    const dir = o.dir ?? 1;
    const spread = o.spread ?? 1;
    const launchUp = o.angle ?? -Math.PI / 2;
    for (let i = 0; i < MAX; i++) {
      const tr = this.trails[i] as Ribbon, body = this.bodies[i] as Sprite, fl = this.flames[i] as Sprite;
      const bu = this.bursts[i] as Sprite, fi = this.fire[i] as Sprite, pu = this.puffs[i] as Sprite, co = this.cores[i] as Sprite;
      const tf = tl - i * interval;
      if (i >= n || tf < 0) { tr.mesh.visible = body.visible = fl.visible = bu.visible = fi.visible = pu.visible = co.visible = false; continue; }
      ctx.ev.resolve(o.at ?? { x: 0, y: 0 }, p0);
      ctx.ev.resolve(o.to ?? { x: 0, y: 0 }, p1);
      const h = (k: number) => hash01(inst.seed, i, k);
      const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1;
      // a seeded path: launch outward (up), swing wide, converge on the target
      const lx = p0.x + (h(1) - 0.5) * 60, ly = p0.y + (h(2) - 0.5) * 40;
      const ux = Math.cos(launchUp + (h(3) - 0.5) * 1.1), uy = Math.sin(launchUp + (h(3) - 0.5) * 1.1);
      const c1x = lx + ux * (220 + 260 * h(4)) * spread + dir * dist * 0.15, c1y = ly + uy * (220 + 260 * h(4)) * spread;
      const tx = p1.x + (h(5) - 0.5) * 90 * spread, ty = p1.y + (h(6) - 0.5) * 120 * spread;
      const c2x = tx - dir * dist * (0.25 + 0.2 * h(7)), c2y = ty + (h(8) - 0.6) * 500 * spread;
      const end = o.miss ? 1.25 : 1;
      const T = travel * (0.85 + 0.3 * h(9));
      const head = Math.min(end, tf / T);
      const arrived = !o.miss && tf >= T;
      // a few corkscrew: a small spiral around the path
      const cork = i % 3 === 0 ? 22 * spread : 0;
      const ptX = (u: number) => (u <= 1 ? bez(lx, c1x, c2x, tx, u) : tx + (tx - c2x) * (u - 1) * 1.2) + cork * Math.sin(u * 19 + i);
      const ptY = (u: number) => (u <= 1 ? bez(ly, c1y, c2y, ty, u) : ty + (ty - c2y) * (u - 1) * 1.2) + cork * Math.cos(u * 19 + i);
      // trail: the path behind the head, thinning and fading as it ages
      const age = Math.max(0, tf - T);
      const trailLen = 0.35;
      const fade = arrived || head >= end ? clamp01(1 - (tf - Math.min(tf, T * end)) / 0.8) : 1;
      tr.mesh.visible = fade > 0.01;
      if (tr.mesh.visible) {
        const u1 = Math.min(head, end), u0 = Math.max(0, u1 - trailLen - age * 0.3);
        for (let k = 0; k < TRAIL; k++) {
          const u = u0 + ((u1 - u0) * k) / (TRAIL - 1);
          const ageK = (u1 - u) * T;
          tr.xs[k] = ptX(u) + Math.sin(ageK * 9 + i) * ageK * 14;
          tr.ys[k] = ptY(u) - ageK * 26;
          tr.ws[k] = (14 + Math.min(0.8, ageK) * 90) * (o.scale ?? 1) * (k === TRAIL - 1 ? 0.5 : 1);
        }
        tr.commit(TRAIL);
        tr.mesh.tint = smokeC;
        tr.mesh.alpha = 0.85 * fade;
      }
      const flying = !arrived && head < end;
      body.visible = fl.visible = co.visible = flying;
      if (flying) {
        const x = ptX(head), y = ptY(head);
        const x2 = ptX(Math.max(0, head - 0.02)), y2 = ptY(Math.max(0, head - 0.02));
        const ang = Math.atan2(y - y2, x - x2);
        body.position.set(x, y); body.rotation = ang; body.scale.set(0.3, 0.75); body.tint = 0xffffff;
        fl.position.set(x2, y2); fl.tint = 0xffa040; fl.alpha = 1; fl.scale.set(0.8 + 0.25 * hash01(inst.seed, i, Math.floor(tl * 30)));
        co.position.set(x2, y2); co.tint = c; co.alpha = 0.95; co.rotation = tl * 9 + i; co.scale.set(0.32 + 0.1 * hash01(inst.seed, i, Math.floor(tl * 30) + 7));
      }
      // the small burst at the target
      const bt = tf - T;
      const bursting = arrived && bt < 0.7;
      bu.visible = fi.visible = pu.visible = bursting;
      if (bursting) {
        const k = bt / 0.7;
        bu.position.set(tx, ty); bu.tint = 0xfff2d0; bu.alpha = bt < 0.05 ? 0.9 : 0.9 * (1 - k) ** 3; bu.scale.set(0.6 + bt * 3);
        fi.position.set(tx, ty - bt * 30); fi.tint = shade(0xff7a2a, -k * 0.7); fi.alpha = 0.9 * (1 - k); fi.scale.set(0.35 + bt * 1.4);
        pu.position.set(tx + (h(10) - 0.5) * 30, ty - bt * 70); pu.tint = 0x707078; pu.alpha = 0.7 * Math.min(1, k * 4) * (1 - k); pu.scale.set(0.5 + bt * 1.3);
      }
    }
  }
}
