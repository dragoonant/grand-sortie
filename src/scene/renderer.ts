// Binds compiled track data to PixiJS display objects. One persistent set of objects per scene: actor
// views, effect pools, overlay views, HUD, letterbox and flash. `apply(t)` only writes values.
import { Assets, Container, Rectangle, Texture } from 'pixi.js';
import { assetUrl, type Manifest, type UnitSet } from '../assets/manifest';
import type { MachineDef, PilotDef, Side } from '../engine/types';
import { ActorView, type PoseSet } from './actor';
import { VIEW_H, VIEW_W, worldToScreen } from './camera';
import { Evaluator } from './evaluate';
import { FX_CLASSES, FX_PREWARM, type Fx, type FxCtx, type PostRequest } from './fx/index';
import { fxTextures } from './fx/textures';
import { CutinLayer } from './overlay/cutin';
import { TitleLayer } from './overlay/title';
import { LinesLayer } from './overlay/lines';
import { NumbersLayer } from './overlay/numbers';
import { TextLayer } from './overlay/bubble';
import { CounterLayer } from './overlay/counter';
import { FlashLayer, LetterboxLayer } from './overlay/screen';
import { PostFx } from './overlay/impact';
import type { OverlayCtx } from './overlay/ctx';
import { Hud } from './hud';
import { drawMachine, drawPortrait, silhouette } from './placeholder';
import { socketLocal } from './rig';
import { Stage } from './stage';
import { FX_NAMES, type ClipData, type FxInst, type FxName, type OverlayInst, type Point } from './types';

export interface LayerToggles { fx: boolean; overlay: boolean; hud: boolean }

export class SceneRenderer {
  readonly view = new Container();
  readonly stage: Stage;
  private overlay = new Container();
  private cutins = new CutinLayer();
  private titles = new TitleLayer();
  private lines = new LinesLayer();
  private numbers = new NumbersLayer();
  private texts = new TextLayer();
  private counterL = new CounterLayer();
  private letterbox = new LetterboxLayer();
  private flash = new FlashLayer();
  private hud = new Hud();
  private post: PostFx;
  private actors: ActorView[] = [];
  private actorById = new Map<string, ActorView>();
  private pools = new Map<FxName, Fx[]>();
  private slots: { fx: Fx; list: FxInst[] }[] = [];
  private data: ClipData | null = null;
  private ev: Evaluator | null = null;
  private poseCache = new Map<string, PoseSet>();
  private portraits = new Map<string, Texture>();
  private realTex = new Map<string, { tex: Texture; white: Texture }>();
  private overlayBy: Record<string, OverlayInst[]> = {};
  private active: Record<string, OverlayInst[]> = { cutin: [], title: [], number: [] };
  private postReq: PostRequest = { shockX: 0, shockY: 0, shockT: 0, shockAmp: 0, glitch: 0, glitchSeed: 0 };
  private tmp: Point = { x: 0, y: 0 };
  private postState = { impact: 0, accent: '#ffffff', invert: false, desat: false, blur: 0, bx: 0, by: 0, shockAmp: 0, shockT: 0, sx: 0, sy: 0, glitch: 0, glitchSeed: 0 };
  private tmp2: Point = { x: 0, y: 0 };
  toggles: LayerToggles = { fx: true, overlay: true, hud: true };

  constructor(private manifest: Manifest) {
    fxTextures();
    this.stage = new Stage(manifest);
    this.view.addChild(this.stage.world);
    this.overlay.addChild(this.lines.root, this.texts.root, this.cutins.root, this.titles.root, this.numbers.root, this.counterL.root);
    this.view.addChild(this.overlay, this.flash.root, this.hud.root, this.letterbox.root);
    const L = this.stage.layers;
    const area = new Rectangle(-200, -200, VIEW_W + 400, VIEW_H + 400);
    this.post = new PostFx([L.sky, L.far, L.mid, L.ground, L.actorsBack, L.actors, L.fore], [L.fxBack, L.fxFront], this.stage.world, area);
    for (let i = 0; i < 8; i++) this.addActorView();
    for (const n of FX_NAMES) for (let i = 0; i < FX_PREWARM[n]; i++) this.addFx(n);
  }

  private addActorView(): ActorView {
    const v = new ActorView();
    v.hide();
    this.actors.push(v);
    return v;
  }
  private addFx(name: FxName): Fx {
    const fx = new FX_CLASSES[name]();
    const list = this.pools.get(name) ?? [];
    list.push(fx);
    this.pools.set(name, list);
    return fx;
  }

  // ---------- assets ----------
  async preloadUnits(arts: string[]): Promise<void> {
    for (const art of arts) {
      const set = this.manifest.units[art];
      if (!set) continue;
      for (const [pose, pa] of Object.entries(set.poses)) {
        if (this.realTex.has(pa.file)) continue;
        try {
          const tex = await Assets.load<Texture>(assetUrl(pa.file));
          const src = tex.source.resource as CanvasImageSource;
          const white = Texture.from(silhouette(src, tex.width, tex.height));
          this.realTex.set(pa.file, { tex, white });
        } catch {
          console.error(`scene: unit art missing: ${art}/${pose} (${pa.file})`);
        }
      }
    }
  }
  async preloadPilots(pilots: string[]): Promise<void> {
    for (const id of pilots) {
      const art = this.manifest.pilots[id];
      if (!art) continue;
      for (const file of [...Object.values(art.exprs), ...(art.cutin ? [art.cutin] : [])]) {
        if (this.portraits.has(file)) continue;
        try { this.portraits.set(file, await Assets.load<Texture>(assetUrl(file))); }
        catch { console.error(`scene: pilot art missing: ${id} (${file})`); }
      }
    }
  }
  private posesFor(m: MachineDef, side: Side): { poses: PoseSet; faces: 1 | -1 } {
    const set: UnitSet | undefined = this.manifest.units[m.art];
    if (set && set.poses.idle) {
      const key = `real|${m.art}`;
      let ps = this.poseCache.get(key);
      if (!ps) {
        ps = {};
        const scale = (m.size === 'XL' ? Math.min(3600, 300 * Math.pow(m.heightM / 18, 0.42) * 2.6) * 0.3 : 300 * Math.pow(Math.max(1, m.heightM) / 18, 0.42)) / set.poses.idle.h;
        for (const [pose, pa] of Object.entries(set.poses)) {
          const t = this.realTex.get(pa.file);
          if (!t) continue;
          ps[pose] = { tex: t.tex, white: t.white, left: -pa.feet[0] * scale, top: -pa.feet[1] * scale, w: pa.w * scale, h: pa.h * scale };
        }
        this.poseCache.set(key, ps);
      }
      if (ps.idle) return { poses: ps, faces: set.faces === 'right' ? 1 : -1 };
    }
    const key = `ph|${m.id}|${side}`;
    let ps = this.poseCache.get(key);
    if (!ps) { ps = drawMachine(m, side); this.poseCache.set(key, ps); }
    return { poses: ps, faces: 1 };
  }
  /** Draws placeholder art ahead of time (machines on both sides). */
  warmMachines(ms: MachineDef[]): void { for (const m of ms) { this.posesFor(m, 'player'); this.posesFor(m, 'enemy'); } }
  portrait(pilot: PilotDef | { id: string }, side: Side, expr: string): Texture {
    const art = this.manifest.pilots[pilot.id];
    const file = art?.exprs[expr] ?? art?.exprs.neutral ?? art?.cutin;
    if (file) { const t = this.portraits.get(file); if (t) return t; }
    const key = `${pilot.id}|${side}`;
    let t = this.portraits.get(key);
    if (!t) { t = drawPortrait(pilot as PilotDef, side); this.portraits.set(key, t); }
    return t;
  }

  // ---------- binding ----------
  bind(data: ClipData): void {
    this.data = data;
    this.ev = new Evaluator(data);
    this.stage.setBackdrop(data.stage.backdrop, data.stage.env === 'space', data.stage.air);
    // actors
    for (const v of this.actors) { v.hide(); v.root.parent?.removeChild(v.root); v.shadow.parent?.removeChild(v.shadow); for (const g of v.ghosts) g.parent?.removeChild(g); }
    this.actorById.clear();
    while (this.actors.length < data.actors.length) this.addActorView();
    data.actors.forEach((tr, i) => {
      const v = this.actors[i] as ActorView;
      const { poses, faces } = this.posesFor(tr.ref.machine, tr.ref.side);
      v.bind(tr.ref.id, poses, tr.rig, faces);
      this.actorById.set(tr.ref.id, v);
      this.stage.layers.ground.addChild(v.shadow);
    });
    // effects: interval-colour instances onto pool slots (pools grow here, never during playback)
    for (const list of this.pools.values()) for (const fx of list) { fx.show(false); fx.root.parent?.removeChild(fx.root); }
    this.slots = [];
    const byName = new Map<FxName, FxInst[]>();
    for (const f of data.fx) { const l = byName.get(f.name) ?? []; l.push(f); byName.set(f.name, l); }
    for (const [name, list] of byName) {
      list.sort((a, b) => a.t0 - b.t0);
      const ends: number[] = [];
      const lanes: FxInst[][] = [];
      for (const inst of list) {
        let k = ends.findIndex((e) => e <= inst.t0);
        if (k < 0) { k = ends.length; ends.push(0); lanes.push([]); }
        ends[k] = inst.t1 + 0.02;
        (lanes[k] as FxInst[]).push(inst);
      }
      const pool = this.pools.get(name) ?? [];
      while (pool.length < lanes.length) pool.push(this.addFx(name));
      lanes.forEach((lane, k) => this.slots.push({ fx: (this.pools.get(name) as Fx[])[k] as Fx, list: lane }));
    }
    // overlay lists by kind
    this.overlayBy = {};
    for (const o of data.overlays) (this.overlayBy[o.kind] ??= []).push(o);
  }

  private placeActor(v: ActorView, z: 'back' | 'front'): void {
    const want = z === 'back' ? this.stage.layers.actorsBack : this.stage.layers.actors;
    if (v.root.parent !== want) {
      want.addChild(v.root);
      for (const g of v.ghosts) want.addChildAt(g, 0);
    }
  }
  private placeFx(fx: Fx, layer: 'back' | 'front'): void {
    const want = layer === 'back' ? this.stage.layers.fxBack : this.stage.layers.fxFront;
    if (fx.root.parent !== want) want.addChild(fx.root);
  }

  private fxCtx: FxCtx = {
    ev: null as unknown as Evaluator, tex: fxTextures(), post: this.postReq, wf: 0,
    light: (id, color, amount) => { const v = this.actorById.get(id); if (v && amount > v.lightAmount) { v.lightAmount = amount; v.lightColor = color; } },
  };
  private collect(kind: string, out: OverlayInst[], t: number): OverlayInst[] {
    out.length = 0;
    for (const o of this.overlayBy[kind] ?? []) if (t >= o.t0 && t < o.t0 + o.dur) out.push(o);
    return out;
  }
  private octx: OverlayCtx = {
    ev: null as unknown as Evaluator,
    toScreen: (w, out) => { const ev = this.ev as Evaluator; ev.resolve(w, this.tmp2); worldToScreen(ev.frame.cam, 1, this.tmp2.x, this.tmp2.y, out); return out; },
    headScreen: (actor, out) => {
      const ev = this.ev as Evaluator;
      const a = ev.actor(actor);
      if (!a) { out.x = 960; out.y = 400; return out; }
      const loc = socketLocal(a.rig, a.drawPose, 'head');
      const y = a.yb + Math.max(loc.y, -Math.min(a.ref.heightPx, 620)) - 50;
      worldToScreen(ev.frame.cam, 1, a.v.x, y, out);
      return out;
    },
    portrait: (pilot, side, expr) => this.portrait({ id: pilot }, side, expr),
    reducedFlash: false,
  };

  apply(t: number): void {
    const data = this.data, ev = this.ev;
    if (!data || !ev) return;
    const f = ev.sample(t);
    this.stage.applyCamera(f.cam, f.darken, f.black);
    // actors
    for (const a of f.actors) {
      const v = this.actorById.get(a.id);
      if (!v) continue;
      this.placeActor(v, a.z);
      v.apply(a, a.ref.side === 'player' ? 0x8af6ff : 0xff9ab8, f.wa);
    }
    // effects
    const post = this.postReq;
    post.shockAmp = 0; post.glitch = 0;
    const ctx = this.fxCtx;
    ctx.ev = ev; ctx.wf = f.wf;
    for (const s of this.slots) {
      let inst: FxInst | null = null;
      if (this.toggles.fx) for (const i of s.list) { if (t >= i.t0 && t <= i.t1) { inst = i; break; } }
      if (!inst) { s.fx.show(false); continue; }
      this.placeFx(s.fx, inst.layer);
      s.fx.show(true);
      s.fx.apply(inst, Math.max(0, inst.opts.clock === 'output' ? t - inst.t0 : f.wf - inst.w0), ctx);
    }
    for (const v of this.actorById.values()) v.applyLight();
    // overlay
    this.overlay.visible = this.toggles.overlay;
    this.octx.ev = ev;
    this.octx.reducedFlash = data.reducedFlash;
    if (this.toggles.overlay) {
      this.cutins.apply(this.collect('cutin', this.active.cutin as OverlayInst[], t), t, this.octx);
      this.titles.apply(this.collect('title', this.active.title as OverlayInst[], t), t, this.octx);
      this.numbers.apply(this.collect('number', this.active.number as OverlayInst[], t), t, this.octx);
      this.lines.apply(this.last('speed', t), this.last('focus', t), t, this.octx);
      this.texts.apply(this.last('caption', t), this.last('bubble', t), this.last('card', t), t, this.octx, f.letterbox);
      this.counterL.apply(this.last('counter', t), t);
    }
    this.hud.root.visible = this.toggles.hud;
    if (this.toggles.hud) this.hud.apply(data.hud, t, f.letterbox);
    this.letterbox.apply(f.letterbox);
    this.flash.apply(f.flash, f.flashColor, f.fade);
    // post
    worldToScreen(f.cam, 1, f.blurAt.x, f.blurAt.y, this.tmp);
    const bx = this.tmp.x, by = this.tmp.y;
    worldToScreen(f.cam, 1, post.shockX, post.shockY, this.tmp);
    const ps = this.postState;
    ps.impact = f.impact; ps.accent = f.impactAccent; ps.invert = f.impactInvert; ps.desat = f.impactDesat;
    ps.blur = f.blur; ps.bx = bx; ps.by = by; ps.shockAmp = post.shockAmp; ps.shockT = post.shockT; ps.sx = this.tmp.x; ps.sy = this.tmp.y;
    ps.glitch = post.glitch; ps.glitchSeed = post.glitchSeed;
    this.post.apply(ps);
  }
  private last(kind: string, t: number): OverlayInst | undefined {
    let r: OverlayInst | undefined;
    for (const o of this.overlayBy[kind] ?? []) if (t >= o.t0 && t < o.t0 + o.dur) r = o;
    return r;
  }

  /** Fits the 1920x1080 logical frame to the canvas: cover the width, bars above and below. */
  resize(w: number, h: number): void {
    const s = w / VIEW_W;
    this.view.scale.set(s);
    this.view.position.set(0, (h - VIEW_H * s) / 2);
  }
}
