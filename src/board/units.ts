// BRD-3: unit standees and sprites. Unit views never take pointer events (rule 25).
import { ColorMatrixFilter, Container, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import type { MachineDef, Side } from '../engine/types';

export const PLAYER_COL = 0x2fd1c5;
export const ENEMY_COL = 0xff4a3d;
export const CREAM = 0xf1e9d2;

/** Every unit, the carrier included, stands inside its own tile on the map (BRD-3): the battle scene shows true scale. */
const MAP_HEIGHT: Record<MachineDef['size'], number> = { S: 70, M: 82, L: 96, XL: 84 };
/** The widest a map sprite may be, so wings and weapons do not cover the neighbouring tiles. */
export const MAP_MAX_WIDTH = 110;
/** Display height in pixels for a machine on the map, before the width cap. */
export function machineHeightPx(m: MachineDef): number {
  return MAP_HEIGHT[m.size];
}

export function initialsOf(name: string): string {
  const parts = name.split(/[\s\-_.]+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return (parts[0] ?? '?').slice(0, 2).toUpperCase();
  return ((parts[0]?.[0] ?? '') + (parts[parts.length - 1]?.[0] ?? '')).toUpperCase();
}

interface Pal { body: number; dark: number; light: number; accent: number }
const PAL: Record<Side, Pal> = {
  player: { body: 0x2f5560, dark: 0x1a323a, light: 0x4a8794, accent: PLAYER_COL },
  enemy: { body: 0x5c2f2d, dark: 0x371a19, light: 0x8e4a46, accent: ENEMY_COL },
};
const GREY: Pal = { body: 0x4a4c52, dark: 0x2c2d31, light: 0x66686f, accent: 0x7d7f86 };

export type Kind = 'biped' | 'flyer' | 'carrier';

/** A clean two-tone silhouette standing on (0, 0), height H. */
function drawStandee(g: Graphics, H: number, pal: Pal, kind: Kind, wide: number): void {
  const W = H * 0.5 * wide;
  const line = { width: 2, color: CREAM, alpha: 0.75 } as const;
  if (kind === 'carrier') {
    const L = H * 1.5;
    g.poly([-L * 0.5, -H * 0.22, L * 0.42, -H * 0.3, L * 0.56, -H * 0.14, L * 0.4, 0, -L * 0.46, 0, -L * 0.56, -H * 0.1]).fill(pal.body).stroke(line);
    g.poly([-L * 0.5, -H * 0.22, L * 0.42, -H * 0.3, L * 0.56, -H * 0.14, -L * 0.56, -H * 0.1]).fill(pal.light);
    g.rect(-L * 0.12, -H * 0.62, L * 0.24, H * 0.34).fill(pal.dark).stroke(line);
    g.rect(-L * 0.06, -H * 0.78, L * 0.12, H * 0.18).fill(pal.body).stroke(line);
    g.rect(-L * 0.46, -H * 0.12, L * 0.9, H * 0.04).fill(pal.accent);
    for (let i = 0; i < 5; i++) g.rect(-L * 0.4 + i * L * 0.17, -H * 0.2, L * 0.07, H * 0.04).fill({ color: pal.accent, alpha: 0.7 });
    return;
  }
  if (kind === 'flyer') {
    g.poly([-W * 0.2, -H * 0.62, -W * 1.15, -H * 0.5, -W * 1.0, -H * 0.4, -W * 0.15, -H * 0.5]).fill(pal.dark).stroke(line);
    g.poly([W * 0.2, -H * 0.62, W * 1.15, -H * 0.5, W * 1.0, -H * 0.4, W * 0.15, -H * 0.5]).fill(pal.dark).stroke(line);
  }
  // legs
  g.poly([-W * 0.34, -H * 0.42, -W * 0.04, -H * 0.42, -W * 0.08, 0, -W * 0.36, 0]).fill(pal.dark).stroke(line);
  g.poly([W * 0.04, -H * 0.42, W * 0.34, -H * 0.42, W * 0.36, 0, W * 0.08, 0]).fill(pal.dark).stroke(line);
  g.rect(-W * 0.4, -H * 0.05, W * 0.36, H * 0.05).fill(pal.accent);
  g.rect(W * 0.04, -H * 0.05, W * 0.36, H * 0.05).fill(pal.accent);
  // arms
  g.poly([-W * 0.56, -H * 0.78, -W * 0.4, -H * 0.78, -W * 0.38, -H * 0.46, -W * 0.58, -H * 0.46]).fill(pal.body).stroke(line);
  g.poly([W * 0.4, -H * 0.78, W * 0.56, -H * 0.78, W * 0.58, -H * 0.5, W * 0.4, -H * 0.5]).fill(pal.body).stroke(line);
  // weapon, held on the facing side
  g.rect(W * 0.48, -H * 0.62, W * 0.62, H * 0.06).fill(pal.dark).stroke(line);
  // torso
  g.poly([-W * 0.46, -H * 0.82, W * 0.46, -H * 0.82, W * 0.3, -H * 0.4, -W * 0.3, -H * 0.4]).fill(pal.body).stroke(line);
  g.poly([-W * 0.46, -H * 0.82, W * 0.46, -H * 0.82, W * 0.4, -H * 0.7, -W * 0.4, -H * 0.7]).fill(pal.light);
  g.rect(-W * 0.3, -H * 0.5, W * 0.6, H * 0.05).fill(pal.accent);
  // head
  g.poly([-W * 0.17, -H * 0.99, W * 0.17, -H * 0.99, W * 0.2, -H * 0.82, -W * 0.2, -H * 0.82]).fill(pal.body).stroke(line);
  g.rect(-W * 0.14, -H * 0.93, W * 0.28, H * 0.035).fill(pal.accent);
  g.poly([0, -H * 1.07, W * 0.06, -H * 0.99, -W * 0.06, -H * 0.99]).fill(pal.accent);
}

export interface UnitViewInit {
  id: string;
  side: Side;
  machine: MachineDef;
  name: string;
  boss: boolean;
  tex: Texture | null;
  faces: 'left' | 'right';
  maxHp: number;
  hp: number;
  /** Feet anchor in the texture, 0..1. */
  feet: [number, number];
}

export class UnitView {
  readonly root = new Container();
  readonly id: string;
  readonly side: Side;
  readonly flying: boolean;
  /** Tile position, fractional while moving. */
  fx = 0; fy = 0; fe = 0;
  /** Extra offsets in pixels for lunges and hits. */
  ox = 0; oy = 0;
  dir: 1 | -1 = 1;
  alpha = 1;
  scaleK = 1;
  private shadow = new Graphics();
  private ring = new Graphics();
  private body = new Container();
  private art: Container;
  private grey: Container | null = null;
  private bar = new Graphics();
  private crown: Graphics | null = null;
  private chip = new Graphics();
  private doneFilter: ColorMatrixFilter | null = null;
  private lab: Text | null = null;
  private hpShown: number;
  hpTarget: number;
  maxHp: number;
  private done = false;
  private phase = Math.random() * 6;
  private faces: 'left' | 'right';
  private H: number;
  private lift = 0;
  private kind: Kind;

  constructor(init: UnitViewInit) {
    this.id = init.id;
    this.side = init.side;
    this.flying = init.machine.flying;
    this.faces = init.faces;
    this.maxHp = init.maxHp;
    this.hpShown = init.hp;
    this.hpTarget = init.hp;
    this.root.eventMode = 'none';
    this.root.interactiveChildren = false;
    const H = machineHeightPx(init.machine);
    this.H = H;
    this.kind = init.machine.size === 'XL' ? 'carrier' : init.machine.flying ? 'flyer' : 'biped';
    this.lift = init.machine.flying ? 14 : 0;

    const col = init.side === 'player' ? PLAYER_COL : ENEMY_COL;
    this.drawRing(col);
    this.art = new Container();
    if (init.tex) {
      const s = new Sprite(init.tex);
      s.anchor.set(init.feet[0], init.feet[1]);
      // fit the tile: the class height, unless the art is so wide that it would spill onto the neighbours
      const k = Math.min(H / init.tex.height, MAP_MAX_WIDTH / init.tex.width);
      s.scale.set(k);
      this.H = init.tex.height * k;
      this.art.addChild(s);
      this.body.addChild(s);
    } else {
      const wide = this.kind === 'carrier' ? 1 : 1;
      const g = new Graphics();
      drawStandee(g, H, PAL[init.side], this.kind, wide);
      const gg = new Graphics();
      drawStandee(gg, H, GREY, this.kind, wide);
      gg.visible = false;
      this.grey = gg;
      this.body.addChild(g, gg);
      const lab = new Text({
        text: initialsOf(init.machine.name),
        style: { fontFamily: 'Barlow Condensed, Arial Narrow, sans-serif', fontWeight: '900', fontSize: Math.round(H * 0.17), fill: CREAM, letterSpacing: 1 },
      });
      lab.anchor.set(0.5);
      lab.position.set(0, -H * (this.kind === 'carrier' ? 0.2 : 0.64));
      lab.eventMode = 'none';
      this.lab = lab;
      this.body.addChild(lab);
    }
    this.root.addChild(this.shadow, this.ring, this.body, this.bar, this.chip);
    if (init.boss) {
      const c = new Graphics();
      const top = -this.H - (this.kind === 'flyer' ? 8 : 4);
      c.poly([-10, top, -10, top - 10, -5, top - 5, 0, top - 14, 5, top - 5, 10, top - 10, 10, top]).fill(0xffc23d).stroke({ width: 1.5, color: 0x0b0c10 });
      this.crown = c;
      this.root.addChild(c);
    }
    this.drawShadow();
    this.redrawBar();
    this.setFacing(1);
  }

  /** A small check chip beside the unit once it has acted. */
  private drawChip(on: boolean): void {
    const c = this.chip;
    c.clear();
    if (!on) return;
    const x = 40, y = -Math.min(this.H * 0.5, 80) - this.lift;
    c.circle(x, y, 11).fill(0x14161d).stroke({ width: 2, color: 0xf1e9d2 });
    c.moveTo(x - 5, y).lineTo(x - 1.5, y + 4).lineTo(x + 5.5, y - 4).stroke({ width: 2.5, color: 0x2fd1c5, cap: 'round', join: 'round' });
  }

  private drawRing(col: number): void {
    this.ring.clear();
    this.ring.ellipse(0, 0, 46, 23).stroke({ width: 3, color: col, alpha: 0.95 });
    this.ring.ellipse(0, 0, 46, 23).fill({ color: col, alpha: 0.12 });
  }

  private drawShadow(): void {
    this.shadow.clear();
    const w = this.flying ? 30 : 38;
    this.shadow.ellipse(0, 2, w, w * 0.45).fill({ color: 0x000000, alpha: this.flying ? 0.28 : 0.4 });
  }

  setFacing(dir: 1 | -1): void {
    this.dir = dir;
    const s = dir * (this.faces === 'left' ? -1 : 1);
    this.body.scale.x = s;
    if (this.lab) this.lab.scale.x = s;
  }

  setDone(done: boolean): void {
    if (this.done === done) return;
    this.done = done;
    if (this.grey) {
      // standee: swap to the grey silhouette
      const first = this.body.children[0];
      if (first) first.visible = !done;
      this.grey.visible = done;
    } else if (done) {
      // art: drained of colour and a step darker
      const f = new ColorMatrixFilter();
      f.desaturate();
      f.brightness(0.78, true);
      this.doneFilter = f;
      this.body.filters = [f];
    } else {
      this.body.filters = [];
      this.doneFilter = null;
    }
    this.drawChip(done);
    if (this.lab) this.lab.alpha = done ? 0.55 : 1;
    this.drawRing(done ? 0x7d7f86 : this.side === 'player' ? PLAYER_COL : ENEMY_COL);
  }

  setHp(hp: number, maxHp: number, snap = false): void {
    this.hpTarget = hp;
    this.maxHp = maxHp;
    if (snap) { this.hpShown = hp; this.redrawBar(); }
  }

  private redrawBar(): void {
    const w = 60, h = 6, y = 16;
    const f = Math.max(0, Math.min(1, this.hpShown / Math.max(1, this.maxHp)));
    this.bar.clear();
    this.bar.rect(-w / 2 - 1, y - 1, w + 2, h + 2).fill({ color: 0x0b0c10, alpha: 0.9 });
    const c = f > 0.5 ? 0x7be05a : f > 0.25 ? 0xff9a2e : 0xff4a3d;
    this.bar.rect(-w / 2, y, w * f, h).fill(c);
  }

  /** Called every frame with elapsed ms and absolute seconds. */
  update(dtMs: number, tSec: number, px: number, py: number): void {
    if (this.hpShown !== this.hpTarget) {
      const d = this.hpTarget - this.hpShown;
      const step = Math.max(Math.abs(d) * Math.min(1, dtMs / 160), 0.5);
      this.hpShown = Math.abs(d) <= step ? this.hpTarget : this.hpShown + Math.sign(d) * step;
      this.redrawBar();
    }
    const bob = this.flying ? Math.sin(tSec * 2.2 + this.phase) * 4 : 0;
    this.root.position.set(px + this.ox, py + this.oy);
    this.body.y = -this.lift + bob;
    this.shadow.scale.set(this.flying ? 0.8 - bob * 0.01 : 1);
    this.root.alpha = this.alpha;
    this.root.scale.set(this.scaleK);
    if (this.crown) this.crown.y = -this.lift + bob;
  }

  get height(): number { return this.H + this.lift; }

  destroy(): void { this.root.destroy({ children: true }); }
}
