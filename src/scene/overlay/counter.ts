// The hit counter: "12 HITS" stamped at the right edge, re-stamping on every count.
import { Container, Text, TextStyle } from 'pixi.js';
import type { OverlayInst } from '../types';
import { ease, k01 } from './ctx';

const NUM = new TextStyle({ fontFamily: '"Arial Black", Impact, sans-serif', fontSize: 110, fontWeight: '900', fontStyle: 'italic', fill: 0xfff6a0, stroke: { color: 0x101830, width: 10 } });
const LAB = new TextStyle({ fontFamily: '"Arial Black", Arial, sans-serif', fontSize: 40, fontWeight: '900', fontStyle: 'italic', fill: 0xffffff, letterSpacing: 6, stroke: { color: 0x101830, width: 6 } });

export class CounterLayer {
  readonly root = new Container();
  private num = new Text({ text: '', style: NUM });
  private lab = new Text({ text: '', style: LAB });
  private key = -1;
  constructor() {
    this.num.anchor.set(1, 0.5); this.lab.anchor.set(0, 0.5);
    this.root.addChild(this.num, this.lab);
    this.root.position.set(1560, 360);
    this.root.rotation = -0.06;
    this.root.visible = false;
  }
  apply(o: OverlayInst | undefined, t: number): void {
    const c = o?.counter;
    this.root.visible = !!c;
    if (!o || !c) return;
    if (o.seed !== this.key) { this.key = o.seed; this.num.text = String(c.value); this.lab.text = c.label; }
    const u = t - o.t0;
    this.num.scale.set(1.5 - 0.5 * ease.outBack(k01(u / 0.08)));
    this.lab.position.set(14, 18);
    this.root.alpha = 1 - k01((u - (o.dur - 0.2)) / 0.2);
  }
}
