// Damage numbers and labels: the engine's number, landing with a small stamp, then lifting away.
import { Container, Text, TextStyle } from 'pixi.js';
import type { OverlayInst, Point } from '../types';
import { col } from '../fx/textures';
import { ease, k01, type OverlayCtx } from './ctx';

const NUM = new TextStyle({ fontFamily: '"Arial Black", Impact, sans-serif', fontSize: 96, fontWeight: '900', fill: 0xffffff, stroke: { color: 0x10141a, width: 10 }, letterSpacing: 2 });
const LABEL = new TextStyle({ fontFamily: '"Arial Black", Arial, sans-serif', fontSize: 48, fontWeight: '900', fill: 0xffffff, stroke: { color: 0x0a1a24, width: 7 }, letterSpacing: 6 });
const tp: Point = { x: 0, y: 0 };

class NumberView {
  readonly t = new Text({ text: '', style: NUM });
  private key = -1;
  constructor() { this.t.anchor.set(0.5); this.t.visible = false; }
  apply(o: OverlayInst, t: number, ctx: OverlayCtx, stack: number): void {
    const n = o.number;
    if (!n) return;
    if (o.seed !== this.key) {
      this.key = o.seed;
      this.t.style = n.label ? LABEL : NUM;
      this.t.text = n.text;
      this.t.tint = col(n.color);
    }
    const u = t - o.t0;
    ctx.headScreen(n.actor, tp);
    const stamp = ease.outBack(k01(u / 0.12));
    const out = k01((u - (o.dur - 0.35)) / 0.35);
    const sc = (n.crit ? 1.25 : 1) * (1.8 - 0.8 * stamp);
    this.t.visible = true;
    this.t.scale.set(sc);
    this.t.position.set(Math.min(1780, Math.max(140, tp.x)), Math.max(270, tp.y - 30 - u * 22 - out * 40 + stack * (n.label ? 70 : 0)));
    this.t.alpha = (u < 0.03 ? u / 0.03 : 1) * (1 - out);
    this.t.rotation = n.crit ? -0.05 : 0;
  }
  hide(): void { this.t.visible = false; }
}

export class NumbersLayer {
  readonly root = new Container();
  private views = Array.from({ length: 6 }, () => new NumberView());
  constructor() { for (const v of this.views) this.root.addChild(v.t); }
  apply(active: OverlayInst[], t: number, ctx: OverlayCtx): void {
    this.views.forEach((v, i) => { const o = active[i]; if (o) v.apply(o, t, ctx, o.number?.label ? 1 : 0); else v.hide(); });
  }
}
