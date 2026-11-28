// Actor view: pose sprites mirrored by facing, anchored at the feet, plus flash, light, glow, afterimages,
// a ground shadow, a motion-blur filter and a two-half cut for blade kills. One per actor, reused.
import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import { MotionBlurFilter } from 'pixi-filters';
import type { ActorFrame } from './evaluate';
import { Evaluator } from './evaluate';
import { fxTextures } from './fx/textures';
import { NUM_PROPS, type ActorRig, type NumProp } from './types';

export interface PoseTex { tex: Texture; white: Texture; left: number; top: number; w: number; h: number }
export type PoseSet = Record<string, PoseTex>;

const GHOSTS = 3;
const GHOST_GAP = 0.045;

export class ActorView {
  readonly root = new Container();
  private readonly main = new Sprite();
  private readonly white = new Sprite();
  private readonly light = new Sprite();
  private readonly glowS = new Sprite();
  private readonly halves: { c: Container; s: Sprite; m: Graphics }[] = [];
  readonly ghosts: Sprite[] = [];
  readonly shadow: Sprite;
  private readonly blur = new MotionBlurFilter({ velocity: { x: 0, y: 0 }, kernelSize: 9 });
  private readonly blurOn = [this.blur];
  private poses: PoseSet = {};
  private curPose = '';
  private faces = 1;
  private tmp: Record<NumProp, number> = {} as Record<NumProp, number>;
  lightColor = 0xffffff;
  lightAmount = 0;
  id = '';
  private frame: ActorFrame | null = null;

  constructor() {
    for (const s of [this.main, this.white, this.light, this.glowS]) this.root.addChild(s);
    this.light.blendMode = 'add';
    this.glowS.blendMode = 'add';
    for (let i = 0; i < 2; i++) {
      const c = new Container(), s = new Sprite(), m = new Graphics();
      c.addChild(s, m); c.mask = m; c.visible = false;
      this.root.addChild(c);
      this.halves.push({ c, s, m });
    }
    for (let i = 0; i < GHOSTS; i++) { const g = new Sprite(); g.visible = false; this.ghosts.push(g); }
    this.shadow = new Sprite(fxTextures().soft);
    this.shadow.anchor.set(0.5);
    this.shadow.tint = 0x000000;
    for (const p of NUM_PROPS) this.tmp[p] = 0;
    this.blur.enabled = false;
    this.root.filters = this.blurOn;
  }

  /** Binds this view to an actor: its pose textures and its facing. */
  bind(id: string, poses: PoseSet, rig: ActorRig, faces: 1 | -1): void {
    this.id = id;
    this.poses = poses;
    this.faces = faces;
    this.curPose = '';
    // cut-through masks: halves above and below a line through the core
    const idle = rig.poses.idle;
    const w = (idle?.w ?? rig.widthPx) * 2, h = (idle?.h ?? rig.heightPx) * 2;
    const cy = -rig.heightPx * 0.55, slope = Math.tan(-0.35);
    const top = this.halves[0] as { m: Graphics }, bot = this.halves[1] as { m: Graphics };
    top.m.clear().poly([-w, cy - w * slope - h, w, cy + w * slope - h, w, cy + w * slope, -w, cy - w * slope]).fill(0xffffff);
    bot.m.clear().poly([-w, cy - w * slope, w, cy + w * slope, w, cy + w * slope + h, -w, cy - w * slope + h]).fill(0xffffff);
    this.root.visible = true;
  }

  private setPose(pose: string): void {
    if (pose === this.curPose) return;
    const p = this.poses[pose] ?? this.poses.idle;
    if (!p) return;
    this.curPose = pose;
    const ax = -p.left / p.w, ay = -p.top / p.h;
    const sc = p.w / p.tex.width;
    for (const s of [this.main, this.light, this.glowS]) { s.texture = s === this.main ? p.tex : p.white; s.anchor.set(ax, ay); s.scale.set(sc); }
    this.white.texture = p.white; this.white.anchor.set(ax, ay); this.white.scale.set(sc);
    for (const hv of this.halves) { hv.s.texture = p.tex; hv.s.anchor.set(ax, ay); hv.s.scale.set(sc); }
    for (const g of this.ghosts) { g.texture = p.white; g.anchor.set(ax, ay); }
  }

  apply(f: ActorFrame, sideTint: number, wa: number): void {
    this.frame = f;
    const v = f.v;
    const vis = v.alpha > 0.003;
    this.root.visible = vis;
    this.shadow.visible = vis && v.shadow > 0.01;
    if (!vis) { for (const g of this.ghosts) g.visible = false; return; }
    this.setPose(f.drawPose);
    const dir = f.ref.dir;
    this.root.position.set(v.x, f.yb);
    this.root.rotation = v.rot * dir;
    this.root.scale.set(v.scaleX * dir * this.faces, v.scaleY);
    this.root.alpha = v.alpha;
    this.main.tint = v.tint;
    this.white.alpha = Math.min(1, v.flash);
    this.white.visible = v.flash > 0.01;
    this.glowS.visible = v.glow > 0.01;
    if (this.glowS.visible) { this.glowS.tint = 0xff7a30; this.glowS.alpha = v.glow * (0.45 + 0.15 * Math.sin(wa * 22)); }
    // blade kill: two halves sliding apart along the cut
    const cut = v.cut > 0.5;
    this.main.visible = !cut;
    this.halves.forEach((hv, i) => {
      hv.c.visible = cut;
      if (cut) hv.c.position.set((i === 0 ? 1 : -1) * v.cut * 0.94, (i === 0 ? -1 : 1) * v.cut * 0.34);
    });
    // motion blur on fast actors
    const bx = Math.abs(v.blurX);
    this.blur.enabled = bx > 1;
    if (this.blur.enabled) { this.blur.velocity.x = bx * 0.8; this.blur.velocity.y = 0; }
    // shadow on the ground, fading with height
    const height = Math.max(0, -f.yb);
    const k = Math.max(0, 1 - height / 700);
    this.shadow.position.set(v.x, 2);
    this.shadow.scale.set((f.ref.widthPx * 1.1 * (0.6 + 0.4 * k)) / 128, (f.ref.widthPx * 0.16) / 128);
    this.shadow.alpha = 0.45 * v.shadow * k * v.alpha;
    // afterimages: the same actor sampled a little earlier in world time (pure)
    const gOn = v.ghost > 0.02;
    for (let i = 0; i < GHOSTS; i++) {
      const g = this.ghosts[i] as Sprite;
      g.visible = gOn;
      if (!gOn) continue;
      const t = this.tmp;
      Evaluator.actorAt(f.tracks, wa - (i + 1) * GHOST_GAP, t);
      const p = this.poses[f.drawPose] ?? this.poses.idle;
      if (!p) { g.visible = false; continue; }
      g.position.set(t.x, t.y + (f.yb - v.y));
      g.rotation = t.rot * dir;
      const sc = p.w / p.tex.width;
      g.scale.set(sc * t.scaleX * dir * this.faces, sc * t.scaleY);
      g.tint = sideTint;
      g.alpha = v.ghost * (0.42 - i * 0.12) * v.alpha;
    }
  }
  /** Additive light cast by effects this frame (muzzle flashes, beams). */
  applyLight(): void {
    const on = this.lightAmount > 0.01 && this.root.visible;
    this.light.visible = on;
    if (on) { this.light.tint = this.lightColor; this.light.alpha = Math.min(0.35, this.lightAmount * 0.7); }
    this.lightAmount = 0;
  }
  get bound(): ActorFrame | null { return this.frame; }
  hide(): void { this.root.visible = false; this.shadow.visible = false; for (const g of this.ghosts) g.visible = false; }
}
