// Attack title cards, once, on the release. Typography per series: stencilled plates (A), brush strokes (B),
// engraved script (C), unstable glyphs (D), plain (X).
import { Container, Graphics, Sprite, Text, TextStyle } from 'pixi.js';
import { hash01 } from '../timeline';
import type { OverlayInst } from '../types';
import { fxTextures } from '../fx/textures';
import { ease, k01, type OverlayCtx } from './ctx';

const STYLES: Record<string, TextStyle> = {
  A: new TextStyle({ fontFamily: 'Impact, "Arial Narrow", Arial, sans-serif', fontSize: 84, fill: 0xf0ead8, letterSpacing: 10, stroke: { color: 0x101418, width: 6 } }),
  B: new TextStyle({ fontFamily: '"Arial Black", Impact, sans-serif', fontSize: 96, fontStyle: 'italic', fontWeight: '900', fill: 0xffffff, letterSpacing: 2, stroke: { color: 0x2a0806, width: 10 }, dropShadow: { color: 0xff3a1a, distance: 6, angle: 0.6, blur: 0, alpha: 1 } }),
  C: new TextStyle({ fontFamily: 'Georgia, "Times New Roman", serif', fontSize: 80, fontStyle: 'italic', fill: 0xf4e8ff, letterSpacing: 6, stroke: { color: 0x1a1030, width: 4 } }),
  D: new TextStyle({ fontFamily: '"Courier New", monospace', fontSize: 78, fontWeight: '700', fill: 0xd8fff0, letterSpacing: 14 }),
  X: new TextStyle({ fontFamily: 'Arial, sans-serif', fontSize: 80, fontWeight: '800', fill: 0xffffff, letterSpacing: 4, stroke: { color: 0x000000, width: 6 } }),
};

class TitleView {
  readonly root = new Container();
  private plate = new Graphics();
  private brush = new Sprite(fxTextures().ink);
  private text = new Text({ text: '' });
  private ghostR = new Text({ text: '' });
  private ghostC = new Text({ text: '' });
  private key = -1;
  private series = 'X';
  constructor() {
    this.brush.anchor.set(0, 0.5);
    this.text.anchor.set(0.5); this.ghostR.anchor.set(0.5); this.ghostC.anchor.set(0.5);
    this.ghostR.tint = 0xff3050; this.ghostC.tint = 0x30f0ff;
    this.ghostR.blendMode = 'add'; this.ghostC.blendMode = 'add';
    this.root.addChild(this.plate, this.brush, this.ghostR, this.ghostC, this.text);
    this.root.visible = false;
  }
  apply(o: OverlayInst, t: number): void {
    const ti = o.title;
    if (!ti) return;
    if (o.seed !== this.key) {
      this.key = o.seed;
      this.series = ti.series;
      const st = STYLES[ti.series] ?? (STYLES.X as TextStyle);
      for (const tx of [this.text, this.ghostR, this.ghostC]) { tx.style = st; tx.text = ti.series === 'A' ? ti.text.toUpperCase() : ti.text; }
      const w = this.text.width, h = this.text.height;
      this.plate.clear();
      if (ti.series === 'A') {
        this.plate.rect(-w / 2 - 40, -h / 2 - 14, w + 80, h + 28).fill({ color: 0x1a2026, alpha: 0.9 }).stroke({ width: 3, color: 0xd8d0b8 });
        for (let i = 0; i < 6; i++) this.plate.rect(-w / 2 - 40 + i * 22, h / 2 + 18, 12, 8).fill(0xd8b040);
      } else if (ti.series === 'C') {
        this.plate.moveTo(-w / 2 - 60, -h / 2 - 6).lineTo(w / 2 + 60, -h / 2 - 6).stroke({ width: 2, color: 0xc8b8ff, alpha: 0.8 })
          .moveTo(-w / 2 - 30, h / 2 + 8).lineTo(w / 2 + 30, h / 2 + 8).stroke({ width: 1.5, color: 0xc8b8ff, alpha: 0.6 });
      } else if (ti.series === 'X') {
        this.plate.rect(-w / 2, h / 2 + 4, w, 5).fill(0xffffff);
      }
      this.brush.visible = ti.series === 'B';
      this.brush.tint = 0xc01a10;
      this.brush.position.set(-w / 2 - 70, 6);
      this.brush.height = h * 1.15;
      this.ghostR.visible = this.ghostC.visible = ti.series === 'D';
    }
    const u = t - o.t0;
    const kin = k01(u / 0.12), kout = k01((u - (o.dur - 0.25)) / 0.25);
    this.root.visible = true;
    this.root.position.set(960, 860);
    this.root.alpha = 1 - kout;
    const s = this.series;
    if (s === 'A') {
      // the plate slams down, the stencil stamps
      this.root.scale.set(1 + (1 - ease.outBack(kin)) * 0.4);
      this.root.rotation = 0;
    } else if (s === 'B') {
      this.root.scale.set(1.25 - 0.25 * ease.outExpo(kin));
      this.root.rotation = -0.06;
      this.brush.width = (this.text.width + 140) * ease.outExpo(k01(u / 0.2));
    } else if (s === 'C') {
      this.root.scale.set(1);
      this.root.rotation = 0;
      this.text.alpha = k01(u / 0.3);
      this.text.style.letterSpacing = 6 + (1 - ease.outExpo(k01(u / 0.4))) * 30;
    } else if (s === 'D') {
      // unstable: offsets re-rolled every 2 frames, channels drifting apart
      const f = Math.floor(u * 15);
      const j = (hash01(o.seed, f) - 0.5) * 18;
      this.root.scale.set(1);
      this.root.rotation = (hash01(o.seed, f, 2) - 0.5) * 0.03;
      this.text.position.set(j, 0);
      this.ghostR.position.set(j - 6 - 8 * hash01(o.seed, f, 3), 2);
      this.ghostC.position.set(j + 6 + 8 * hash01(o.seed, f, 4), -2);
      this.text.alpha = hash01(o.seed, f, 5) < 0.12 ? 0.3 : 1;
    } else {
      this.root.scale.set(1.15 - 0.15 * ease.outExpo(kin));
      this.root.rotation = 0;
    }
  }
  hide(): void { this.root.visible = false; }
}

export class TitleLayer {
  readonly root = new Container();
  private v = new TitleView();
  constructor() { this.root.addChild(this.v.root); }
  apply(active: OverlayInst[], t: number, _ctx: OverlayCtx): void {
    const o = active[active.length - 1];
    if (o) this.v.apply(o, t); else this.v.hide();
  }
}
