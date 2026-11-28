// Drawn lines: speed lines on travel shots, focus lines on wind-ups. Closed-form from (seed, index, t).
import { Container, Sprite } from 'pixi.js';
import { hash01 } from '../timeline';
import type { OverlayInst, Point } from '../types';
import { col, fxTextures } from '../fx/textures';
import { k01, type OverlayCtx } from './ctx';

const N = 44;
const tp: Point = { x: 0, y: 0 };

export class LinesLayer {
  readonly root = new Container();
  private speed: Sprite[] = [];
  private focus: Sprite[] = [];
  constructor() {
    const tex = fxTextures().streak;
    for (let i = 0; i < N; i++) {
      const s = new Sprite(tex); s.anchor.set(1, 0.5); s.visible = false; this.speed.push(s); this.root.addChild(s);
      const f = new Sprite(tex); f.anchor.set(1, 0.5); f.visible = false; this.focus.push(f); this.root.addChild(f);
    }
  }
  apply(speed: OverlayInst | undefined, focus: OverlayInst | undefined, t: number, ctx: OverlayCtx): void {
    // speed lines stream against the motion
    const so = speed?.lines;
    this.speed.forEach((s, i) => {
      if (!speed || !so) { s.visible = false; return; }
      const u = t - speed.t0;
      const env = k01(u / 0.06) * k01((speed.dur - u) / 0.12) * so.strength;
      const h = (k: number) => hash01(speed.seed, i, k);
      const sp = 2600 + 2400 * h(1);
      const len = 260 + 520 * h(2);
      const x = ((h(3) * 2400 + u * sp) % 2600) - 340;
      const dir = so.dir >= 0 ? 1 : -1;
      s.visible = env > 0.01;
      s.position.set(dir > 0 ? 1920 - x : x, 60 + h(4) * 960);
      s.rotation = dir > 0 ? Math.PI : 0;
      s.scale.set(len / 256, 0.08 + 0.12 * h(5));
      s.tint = col(so.color);
      s.alpha = env * (0.25 + 0.35 * h(6));
    });
    const fo = focus?.lines;
    if (focus && fo?.target) ctx.toScreen(fo.target, tp);
    this.focus.forEach((s, i) => {
      if (!focus || !fo) { s.visible = false; return; }
      const u = t - focus.t0;
      const env = k01(u / 0.1) * k01((focus.dur - u) / 0.15) * fo.strength;
      const h = (k: number) => hash01(focus.seed, i, k);
      const a = (i / N) * Math.PI * 2 + h(1) * 0.12;
      const f = Math.floor(u * 15);
      const r0 = 380 + 260 * hash01(focus.seed, i, f);
      const len = 900;
      s.visible = env > 0.01;
      s.position.set(tp.x + Math.cos(a) * r0, tp.y + Math.sin(a) * r0);
      s.rotation = a + Math.PI;
      s.scale.set(-len / 256, 0.1 + 0.25 * h(2));
      s.tint = col(fo.color);
      s.alpha = env * 0.4;
    });
  }
}
