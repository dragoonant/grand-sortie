// BRD-7: board effects. Small time-driven objects on a layer above the units.
import { Container, Graphics, Text } from 'pixi.js';

interface Fx {
  obj: Container;
  t: number;
  dur: number;
  step(k: number, ms: number): void;
  done?(): void;
}

const FONT = 'Barlow Condensed, Arial Narrow, sans-serif';
const easeOut = (k: number): number => 1 - (1 - k) * (1 - k);

export class Effects {
  readonly layer = new Container();
  private list: Fx[] = [];

  constructor() {
    this.layer.eventMode = 'none';
    this.layer.interactiveChildren = false;
  }

  private add(fx: Fx): Promise<void> {
    this.layer.addChild(fx.obj);
    return new Promise((res) => {
      const d = fx.done;
      fx.done = () => { d?.(); res(); };
      this.list.push(fx);
    });
  }

  update(dtMs: number): void {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const fx = this.list[i]!;
      fx.t += dtMs;
      const k = Math.min(1, fx.t / fx.dur);
      fx.step(k, dtMs);
      if (k >= 1) {
        this.list.splice(i, 1);
        fx.obj.destroy({ children: true });
        fx.done?.();
      }
    }
  }

  clear(): void {
    for (const fx of this.list) { fx.obj.destroy({ children: true }); fx.done?.(); }
    this.list = [];
  }

  /** A number or word that floats up and fades. */
  text(x: number, y: number, text: string, color = 0xf1e9d2, size = 34, dur = 1000): Promise<void> {
    const t = new Text({
      text,
      style: { fontFamily: FONT, fontWeight: '900', fontSize: size, fill: color, stroke: { color: 0x0b0c10, width: 5, join: 'round' }, letterSpacing: 1 },
    });
    t.anchor.set(0.5, 1);
    t.position.set(x, y);
    const y0 = y;
    return this.add({
      obj: t, t: 0, dur,
      step: (k) => { t.y = y0 - easeOut(k) * 46; t.alpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3; t.scale.set(k < 0.12 ? 0.6 + k / 0.12 * 0.5 : 1.1 - Math.min(0.1, (k - 0.12) * 0.3)); },
    });
  }

  /** An expanding ring on the ground (spawn dust, shock). */
  ring(x: number, y: number, color: number, dur = 600, r = 70): Promise<void> {
    const g = new Graphics();
    g.position.set(x, y);
    return this.add({
      obj: g, t: 0, dur,
      step: (k) => {
        g.clear();
        g.ellipse(0, 0, r * easeOut(k), r * 0.5 * easeOut(k)).stroke({ width: 4 * (1 - k) + 1, color, alpha: 1 - k });
      },
    });
  }

  /** Sparkles rising from a point (heal). */
  sparkle(x: number, y: number, color: number, dur = 800): Promise<void> {
    const g = new Graphics();
    g.position.set(x, y);
    const pts = Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * Math.PI * 2, r: 12 + (i % 3) * 8, s: 2 + (i % 2) * 1.5 }));
    return this.add({
      obj: g, t: 0, dur,
      step: (k) => {
        g.clear();
        for (const p of pts) {
          const px = Math.cos(p.a) * p.r, py = -easeOut(k) * (40 + p.r) + Math.sin(p.a) * p.r * 0.4;
          g.poly([px, py - p.s * 2, px + p.s, py, px, py + p.s * 2, px - p.s, py]).fill({ color, alpha: 1 - k });
        }
      },
    });
  }

  /** A glyph burst: a diamond and four rays over a unit (commands). */
  glyph(x: number, y: number, color: number, dur = 700): Promise<void> {
    const g = new Graphics();
    g.position.set(x, y);
    return this.add({
      obj: g, t: 0, dur,
      step: (k) => {
        g.clear();
        const r = 14 + easeOut(k) * 34;
        g.poly([0, -r, r * 0.7, 0, 0, r, -r * 0.7, 0]).stroke({ width: 3, color, alpha: 1 - k });
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + k * 0.8;
          g.moveTo(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5).lineTo(Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5).stroke({ width: 2, color, alpha: 1 - k });
        }
        g.rotation = 0;
      },
    });
  }

  /** White flash, fireball and rising smoke (destroyed). */
  explosion(x: number, y: number, dur = 900): Promise<void> {
    const g = new Graphics();
    g.position.set(x, y);
    const puffs = Array.from({ length: 7 }, (_, i) => ({ a: (i / 7) * Math.PI * 2 + 0.3, d: 14 + (i % 3) * 10, s: 10 + (i % 4) * 4 }));
    return this.add({
      obj: g, t: 0, dur,
      step: (k) => {
        g.clear();
        if (k < 0.2) g.circle(0, 0, 18 + k * 160).fill({ color: 0xffffff, alpha: 0.9 * (1 - k / 0.2) });
        const fr = 44 * easeOut(Math.min(1, k * 1.6));
        if (k < 0.6) {
          g.circle(0, 0, fr).fill({ color: 0xff9a2e, alpha: 0.85 * (1 - k / 0.6) });
          g.circle(0, 0, fr * 0.6).fill({ color: 0xffd23d, alpha: 0.9 * (1 - k / 0.6) });
        }
        for (const p of puffs) {
          const rise = easeOut(k) * 50;
          g.circle(Math.cos(p.a) * p.d * (0.5 + k), Math.sin(p.a) * p.d * 0.5 * (0.5 + k) - rise, p.s * (0.6 + k * 0.9)).fill({ color: 0x2a2a30, alpha: 0.7 * (1 - k) });
        }
      },
    });
  }

  /** Vertical drop with a dust ring is composed by the caller; this is just a quick flash. */
  flash(x: number, y: number, color: number, dur = 300, r = 50): Promise<void> {
    const g = new Graphics();
    g.position.set(x, y);
    return this.add({
      obj: g, t: 0, dur,
      step: (k) => { g.clear(); g.ellipse(0, 0, r, r * 0.5).fill({ color, alpha: 0.7 * (1 - k) }); },
    });
  }
}
