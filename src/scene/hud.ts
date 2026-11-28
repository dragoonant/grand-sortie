// HUD: per side, machine name, pilot name, HP bar with numbers, Fervor, and the acting unit's weapon plate.
// Numbers are read from the HUD tracks, which hold only engine numbers (SCN-7).
import { Container, Graphics, Sprite, Text, TextStyle, Texture } from 'pixi.js';
import { evalNum, evalStep } from './timeline';
import type { HudTracks, HudUnit } from './types';
import type { Side } from '../engine/types';
import { barHeight } from './overlay/screen';

const NAME = new TextStyle({ fontFamily: '"Arial Black", Arial, sans-serif', fontSize: 26, fontWeight: '900', fill: 0xffffff, letterSpacing: 2, stroke: { color: 0x000000, width: 4 } });
const SUB = new TextStyle({ fontFamily: 'Arial, sans-serif', fontSize: 19, fontWeight: '700', fill: 0xb8c8d4, letterSpacing: 1 });
const NUMS = new TextStyle({ fontFamily: '"Arial Black", Arial, sans-serif', fontSize: 24, fontWeight: '900', fill: 0xffffff, stroke: { color: 0x000000, width: 4 } });
const PLATE = new TextStyle({ fontFamily: '"Arial Black", Arial, sans-serif', fontSize: 24, fontWeight: '900', fill: 0x10141a, letterSpacing: 3 });
const W = 560, BAR_W = 520, BAR_H = 16;

class Panel {
  readonly root = new Container();
  private bg = new Graphics();
  private name = new Text({ text: '', style: NAME });
  private pilot = new Text({ text: '', style: SUB });
  private hp = new Text({ text: '', style: NUMS });
  private fer = new Text({ text: '', style: SUB });
  private barBg = new Sprite(Texture.WHITE);
  private lag = new Sprite(Texture.WHITE);
  private bar = new Sprite(Texture.WHITE);
  private plateG = new Graphics();
  private plateT = new Text({ text: '', style: PLATE });
  private cache = { name: '', pilot: '', hp: '', fer: '', plate: '' };
  constructor(private side: Side) {
    const right = side === 'enemy';
    this.bg.poly(right ? [30, 0, W, 0, W, 104, 0, 104] : [0, 0, W - 30, 0, W, 104, 0, 104]).fill({ color: 0x06090e, alpha: 0.72 })
      .rect(right ? W - 6 : 0, 0, 6, 104).fill(side === 'player' ? 0x3ad0c8 : 0xe04a40);
    this.barBg.tint = 0x1a1e24; this.lag.tint = 0xff7a3a;
    for (const s of [this.barBg, this.lag, this.bar]) { s.height = BAR_H; s.position.set(20, 66); }
    this.barBg.width = BAR_W;
    this.name.position.set(20, 8); this.pilot.position.set(20, 40);
    this.hp.anchor.set(1, 0); this.hp.position.set(W - 20, 34);
    this.fer.anchor.set(1, 0); this.fer.position.set(W - 20, 86);
    this.plateT.anchor.set(0.5);
    this.root.addChild(this.bg, this.name, this.pilot, this.hp, this.barBg, this.lag, this.bar, this.fer, this.plateG, this.plateT);
  }
  apply(u: HudUnit | undefined, t: number, plate: string, top: number): void {
    this.root.visible = !!u;
    if (!u) return;
    this.root.position.set(this.side === 'player' ? 24 : 1920 - 24 - W, top);
    const set = (k: keyof Panel['cache'], tx: Text, v: string) => { if (this.cache[k] !== v) { this.cache[k] = v; tx.text = v; } };
    set('name', this.name, u.machine.toUpperCase());
    set('pilot', this.pilot, u.pilot);
    const hp = evalStep(u.hpNum, t);
    set('hp', this.hp, `${hp} / ${u.maxHp}`);
    set('fer', this.fer, `FERVOR ${evalStep(u.fervor, t)}`);
    const f = Math.max(0, Math.min(1, evalNum(u.hpBar, t)));
    const lagF = Math.max(f, Math.min(1, evalNum(u.hpLag, t)));
    this.bar.width = BAR_W * f;
    this.lag.width = BAR_W * lagF;
    this.bar.tint = f > 0.5 ? 0x5af08a : f > 0.25 ? 0xf0d04a : 0xf04a3a;
    if (this.cache.plate !== plate) {
      this.cache.plate = plate;
      this.plateT.text = plate.toUpperCase();
      const w = this.plateT.width + 60;
      const x = this.side === 'player' ? 10 : W - w - 10;
      this.plateG.clear().poly([x + 14, 0, x + w, 0, x + w - 14, 40, x, 40]).fill(this.side === 'player' ? 0x9ff0e8 : 0xffb0a0);
      this.plateG.position.set(0, 118);
      this.plateT.position.set(x + w / 2, 138);
    }
    this.plateG.visible = this.plateT.visible = plate !== '';
  }
}

export class Hud {
  readonly root = new Container();
  private panels = { player: new Panel('player'), enemy: new Panel('enemy') };
  constructor() { this.root.addChild(this.panels.player.root, this.panels.enemy.root); }
  apply(h: HudTracks, t: number, letterbox: number): void {
    this.root.alpha = evalNum(h.alpha, t);
    this.root.visible = this.root.alpha > 0.01;
    const top = barHeight(letterbox) + 14;
    // the weapon plate shows for the side that acted last, for a while
    const lastSet = (side: Side): number => { const tr = h.plates[side]; let r = -1; for (const x of tr.times) if (x <= t) r = x; return r; };
    const lp = lastSet('player'), le = lastSet('enemy');
    for (const side of ['player', 'enemy'] as const) {
      const u = h.units.find((x) => x.side === side && evalStep(x.shown, t) === 1) ?? h.units.find((x) => x.side === side);
      const mine = side === 'player' ? lp : le, other = side === 'player' ? le : lp;
      const plate = mine >= 0 && mine >= other && t - mine < 4 ? evalStep(h.plates[side], t) : '';
      this.panels[side].apply(u, t, plate, top);
    }
  }
}
