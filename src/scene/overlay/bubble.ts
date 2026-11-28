// Speech bubbles near an actor, subtitle captions (speaker name and line), and summary cards.
import { Container, Graphics, Text, TextStyle } from 'pixi.js';
import type { OverlayInst, Point } from '../types';
import { k01, type OverlayCtx } from './ctx';

const CAP = new TextStyle({ fontFamily: 'Arial, sans-serif', fontSize: 34, fontWeight: '600', fill: 0xffffff, stroke: { color: 0x000000, width: 5 }, wordWrap: true, wordWrapWidth: 1400, align: 'center' });
const SPK = new TextStyle({ fontFamily: '"Arial Black", Arial, sans-serif', fontSize: 24, fontWeight: '900', fill: 0x9fe8ff, letterSpacing: 3, stroke: { color: 0x000000, width: 4 } });
const BUB = new TextStyle({ fontFamily: 'Arial, sans-serif', fontSize: 28, fontWeight: '700', fill: 0x10141a, wordWrap: true, wordWrapWidth: 420 });
const CARD = new TextStyle({ fontFamily: '"Courier New", monospace', fontSize: 34, fontWeight: '700', fill: 0xffffff, lineHeight: 46 });
const tp: Point = { x: 0, y: 0 };

export class TextLayer {
  readonly root = new Container();
  private capSpk = new Text({ text: '', style: SPK });
  private capText = new Text({ text: '', style: CAP });
  private capKey = -1;
  private bubG = new Graphics();
  private bubT = new Text({ text: '', style: BUB });
  private bubKey = -1;
  private cardG = new Graphics();
  private cardT = new Text({ text: '', style: CARD });
  private cardKey = -1;
  constructor() {
    this.capSpk.anchor.set(0.5, 1); this.capText.anchor.set(0.5, 0);
    this.root.addChild(this.bubG, this.bubT, this.capSpk, this.capText, this.cardG, this.cardT);
    this.bubT.anchor.set(0.5);
    this.cardT.anchor.set(0.5);
  }
  apply(caption: OverlayInst | undefined, bubble: OverlayInst | undefined, card: OverlayInst | undefined, t: number, ctx: OverlayCtx, letterbox: number): void {
    // caption above the bottom bar
    const c = caption?.bubble;
    this.capSpk.visible = this.capText.visible = !!c;
    if (caption && c) {
      if (caption.seed !== this.capKey) { this.capKey = caption.seed; this.capSpk.text = c.speaker.toUpperCase(); this.capText.text = c.text; }
      const u = t - caption.t0;
      const a = k01(u / 0.12) * k01((caption.dur - u) / 0.2);
      const y = 1080 - Math.max(40, letterbox * 140) - 20 - this.capText.height;
      this.capSpk.position.set(960, y - 2); this.capText.position.set(960, y);
      this.capSpk.alpha = this.capText.alpha = a;
    }
    const b = bubble?.bubble;
    this.bubG.visible = this.bubT.visible = !!b;
    if (bubble && b) {
      if (bubble.seed !== this.bubKey) {
        this.bubKey = bubble.seed;
        this.bubT.text = b.text;
        const w = this.bubT.width + 40, h = this.bubT.height + 28;
        this.bubG.clear().roundRect(-w / 2, -h / 2, w, h, 18).fill(0xffffff).stroke({ width: 3, color: 0x10141a })
          .poly([-14, h / 2 - 2, 14, h / 2 - 2, -6, h / 2 + 26]).fill(0xffffff);
      }
      ctx.headScreen(b.actor, tp);
      const u = t - bubble.t0;
      const a = k01(u / 0.1) * k01((bubble.dur - u) / 0.2);
      const x = Math.min(1700, Math.max(220, tp.x)), y = Math.max(200, tp.y - 90);
      this.bubG.position.set(x, y); this.bubT.position.set(x, y);
      this.bubG.alpha = this.bubT.alpha = a;
      this.bubG.scale.set(0.8 + 0.2 * k01(u / 0.1));
    }
    const cd = card?.card;
    this.cardG.visible = this.cardT.visible = !!cd;
    if (card && cd) {
      if (card.seed !== this.cardKey) {
        this.cardKey = card.seed;
        this.cardT.text = cd.lines.join('\n');
        const w = this.cardT.width + 80, h = this.cardT.height + 60;
        this.cardG.clear().rect(-w / 2, -h / 2, w, h).fill({ color: 0x06080c, alpha: 0.85 }).stroke({ width: 3, color: 0x9fe8ff });
      }
      const u = t - card.t0;
      const a = k01(u / 0.1) * k01((card.dur - u) / 0.15);
      this.cardG.position.set(960, 540); this.cardT.position.set(960, 540);
      this.cardG.alpha = this.cardT.alpha = a;
    }
  }
}
