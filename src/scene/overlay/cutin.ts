// Pilot cut-ins: bust panels that slide in on a diagonal; split panels slam together for partners.
import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { hash01 } from '../timeline';
import type { OverlayInst } from '../types';
import { fxTextures } from '../fx/textures';
import { SERIES_COLORS, ease, k01, type OverlayCtx } from './ctx';

class CutinView {
  readonly root = new Container();
  private bg = new Sprite(Texture.WHITE);
  private glow = new Sprite(fxTextures().glow);
  private lines: Sprite[] = [];
  private portrait = new Sprite();
  private frame = new Graphics();
  private mask = new Graphics();
  private name = new Text({ text: '', style: { fontFamily: 'Arial Black, Arial, sans-serif', fontSize: 30, fontWeight: '900', fill: 0xffffff, letterSpacing: 2, stroke: { color: 0x000000, width: 4 } } });
  private line = new Text({ text: '', style: { fontFamily: 'Arial, sans-serif', fontSize: 34, fontWeight: '700', fontStyle: 'italic', fill: 0xffffff, stroke: { color: 0x000000, width: 5 }, wordWrap: true, wordWrapWidth: 640 } });
  private content = new Container();
  private key = '';
  private W = 1100; private H = 300;
  constructor() {
    this.content.addChild(this.bg, this.glow);
    for (let i = 0; i < 14; i++) { const s = new Sprite(fxTextures().streak); s.anchor.set(1, 0.5); s.blendMode = 'add'; this.lines.push(s); this.content.addChild(s); }
    this.content.addChild(this.portrait, this.name, this.line);
    this.content.mask = this.mask;
    this.root.addChild(this.content, this.mask, this.frame);
    this.glow.anchor.set(0.5); this.glow.blendMode = 'add';
    this.portrait.anchor.set(0.5, 1);
    this.root.visible = false;
  }
  apply(o: OverlayInst, t: number, ctx: OverlayCtx): void {
    const c = o.cutin;
    if (!c) return;
    const n = c.slots, i = c.slot;
    const big = c.big;
    const W = n > 1 ? 1920 / Math.min(n, 2) + 160 : big ? 1500 : 1180;
    const H = n > 1 ? (n > 2 ? 300 : 420) : big ? 420 : 300;
    const key = `${o.seed}|${W}|${H}`;
    const fromLeft = c.from === 'left';
    if (key !== this.key) {
      this.key = key; this.W = W; this.H = H;
      const sk = H * 0.28;
      // a parallelogram panel, leaning into the direction of travel
      this.mask.clear().poly([sk, 0, W, 0, W - sk, H, 0, H]).fill(0xffffff);
      this.frame.clear().poly([sk, 0, W, 0, W - sk, H, 0, H]).stroke({ width: 5, color: 0xffffff, alpha: 0.9 })
        .moveTo(sk + 10, 8).lineTo(W - 10, 8).stroke({ width: 2, color: 0xffffff, alpha: 0.4 });
      const [dark] = SERIES_COLORS[c.series] ?? SERIES_COLORS.X as [number, number];
      this.bg.tint = dark; this.bg.width = W; this.bg.height = H;
      this.portrait.texture = ctx.portrait(c.pilot, c.side, c.expr);
      const ps = (H * 1.05) / this.portrait.texture.height;
      this.portrait.scale.set(fromLeft ? ps : -ps, ps);
      this.name.text = c.name.toUpperCase();
      this.line.text = c.text ?? '';
      this.line.style.wordWrapWidth = W * 0.5;
    }
    const [, light] = SERIES_COLORS[c.series] ?? SERIES_COLORS.X as [number, number];
    const u = t - o.t0;
    const inT = 0.16, outT = 0.16;
    const kin = ease.outExpo(k01(u / inT));
    const kout = ease.inExpo(k01((u - (o.dur - outT)) / outT));
    const dir = fromLeft ? 1 : -1;
    // splits stack vertically and slam toward the centre
    const y = n > 1 ? 1080 / 2 - (n * H) / 2 + i * H + (i - (n - 1) / 2) * 10 : big ? 300 : 600;
    const restX = n > 1 ? (i % 2 === 0 ? -80 : 1920 - W + 80) : fromLeft ? 40 : 1920 - W - 40;
    const off = (1 - kin) * -dir * (W + 200) + kout * dir * (W + 400);
    this.root.position.set(restX + off, y);
    this.root.alpha = 1 - kout * 0.3;
    // inside the panel: drifting speed lines, cockpit light, the portrait sliding a little
    const W2 = this.W, H2 = this.H;
    this.glow.position.set(fromLeft ? W2 * 0.3 : W2 * 0.7, H2 * 0.5); this.glow.tint = light; this.glow.alpha = 0.7; this.glow.scale.set(W2 / 180, H2 / 110);
    this.lines.forEach((s, k) => {
      const sp = 1400 + hash01(o.seed, k) * 1200;
      const x = (((hash01(o.seed, k, 2) * W2 + u * sp) % (W2 + 300)) - 150);
      s.position.set(fromLeft ? x : W2 - x, H2 * hash01(o.seed, k, 3));
      s.rotation = fromLeft ? 0 : Math.PI;
      s.scale.set((120 + 200 * hash01(o.seed, k, 4)) / 256, 0.12);
      s.tint = light; s.alpha = 0.5;
    });
    const px = fromLeft ? W2 * 0.24 + u * 20 : W2 * 0.76 - u * 20;
    this.portrait.position.set(px, H2 + 6);
    this.name.anchor.set(fromLeft ? 0 : 1, 0);
    this.name.position.set(fromLeft ? W2 * 0.46 : W2 * 0.54, 22);
    this.line.anchor.set(fromLeft ? 0 : 1, 0);
    this.line.position.set(fromLeft ? W2 * 0.44 : W2 * 0.56, 72);
    this.line.visible = !!c.text;
    this.root.visible = true;
  }
  hide(): void { this.root.visible = false; }
}

export class CutinLayer {
  readonly root = new Container();
  private views = Array.from({ length: 4 }, () => new CutinView());
  constructor() { for (const v of this.views) this.root.addChild(v.root); }
  apply(active: OverlayInst[], t: number, ctx: OverlayCtx): void {
    this.views.forEach((v, i) => { const o = active[i]; if (o) v.apply(o, t, ctx); else v.hide(); });
  }
}
