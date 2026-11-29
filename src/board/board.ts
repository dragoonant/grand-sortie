// BRD-1..7: the isometric board. Draws the presented state; never decides anything.
import { Application, Assets, Container, Graphics, Sprite, Texture } from 'pixi.js';
import { assetUrl, type Manifest } from '../assets/manifest';
import type { GameData, GameState, Id, MachineDef, Pos, StageDef, TerrainId, Unit } from '../engine/types';
import { Effects } from './effects';
import { ELEV, HH, HW, diamond, posKey, sx, sy } from './iso';
import { buildTerrain, shimmerWater } from './terrain';
import { CREAM, ENEMY_COL, PLAYER_COL, UnitView } from './units';

export type WashKind = 'move' | 'attack' | 'area' | 'threat' | 'deploy' | 'foeMove' | 'foeReach';
export interface BoardOverlay {
  washes: { pos: Pos; kind: WashKind }[];
  targets: Pos[];
  path: Pos[];
  cursor: Pos | null;
  selected: Pos | null;
  /** A tile that asks for attention (the carrier while the launch hint is up). */
  pulse: Pos | null;
}
export const EMPTY_OVERLAY: BoardOverlay = { washes: [], targets: [], path: [], cursor: null, selected: null, pulse: null };

const WASH: Record<WashKind, { color: number; alpha: number; ring?: boolean }> = {
  move: { color: PLAYER_COL, alpha: 0.26 },
  attack: { color: ENEMY_COL, alpha: 0.3 },
  area: { color: 0xff7a2e, alpha: 0.45 },
  threat: { color: ENEMY_COL, alpha: 0.13, ring: true },
  deploy: { color: 0xffc23d, alpha: 0.3 },
  foeMove: { color: ENEMY_COL, alpha: 0.18 },
  foeReach: { color: ENEMY_COL, alpha: 0.3, ring: true },
};

interface Tween { t: number; dur: number; step(k: number): void; resolve(): void }
interface TexArt { tex: Texture; feet: [number, number] }

export class Board {
  readonly root = new Container();
  private readonly world = new Container();
  private ground = new Container();
  private readonly entities = new Container();
  private readonly topG = new Graphics();
  readonly fx = new Effects();
  private views = new Map<Id, UnitView>();
  private washes = new Map<string, Graphics>();
  private washSig = '';
  private overlay: BoardOverlay = EMPTY_OVERLAY;
  private tweens: Tween[] = [];
  private animating = new Set<Id>();
  private texArt = new Map<string, TexArt | null>();
  private terrainTex = new Map<TerrainId, Texture | null>();
  private stage: StageDef | null = null;
  private bounds = { x0: 0, y0: 0, x1: 1, y1: 1 };
  private cam = { x: 0, y: 0, zoom: 0.8 };
  private target = { x: 0, y: 0, zoom: 0.8 };
  private follow: Id | null = null;
  /** Screen pixels the HUD takes from each edge; the camera centres on what is left (eased). */
  private inset = { t: 0, b: 0, l: 0, r: 0 };
  private insetTo = { t: 0, b: 0, l: 0, r: 0 };
  private vignette: Sprite | null = null;
  private water: { x: number; y: number; e: number }[] = [];
  private waterG = new Graphics();
  private time = 0;
  private panKeys = { x: 0, y: 0 };
  private maxHp = new Map<Id, number>();
  fast = false;

  constructor(private app: Application, private manifest: Manifest, private data: GameData) {
    this.entities.sortableChildren = true;
    this.entities.eventMode = 'none';
    this.topG.eventMode = 'none';
    this.root.eventMode = 'none';
    this.root.interactiveChildren = false;
    this.world.eventMode = 'none';
    this.world.addChild(this.ground, this.entities, this.topG, this.fx.layer);
    this.root.addChild(this.world);
    this.vignette = makeVignette();
    this.vignette.eventMode = 'none';
    this.root.addChild(this.vignette);
    this.root.visible = false;
    app.stage.addChild(this.root);
    app.ticker.add((t) => this.update(t.deltaMS));
  }

  // ---------- loading ----------

  /** Machines the stage can show: placements, spawns, the deployed roster and their machines. */
  async preload(machines: MachineDef[], terrains: TerrainId[], onProgress: (done: number, total: number) => void): Promise<void> {
    const arts = [...new Map(machines.map((m) => [m.art, m])).values()];
    const total = arts.length + terrains.length;
    let done = 0;
    onProgress(0, total);
    for (const m of arts) {
      await this.loadArt(m);
      onProgress(++done, total);
    }
    for (const t of terrains) {
      if (!this.terrainTex.has(t)) {
        const f = this.manifest.tiles[t];
        let tex: Texture | null = null;
        if (f) {
          try { tex = (await Assets.load(assetUrl(f))) as Texture; } catch (e) { console.error(`tile texture ${f} failed to load`, e); }
        }
        this.terrainTex.set(t, tex);
      }
      onProgress(++done, total);
    }
  }

  private async loadArt(m: MachineDef): Promise<void> {
    if (this.texArt.has(m.art)) return;
    const set = this.manifest.units[m.art];
    if (!set) { this.texArt.set(m.art, null); return; }
    const pose = set.poses['idle'];
    const file = set.icon || pose?.file;
    if (!file) { this.texArt.set(m.art, null); return; }
    try {
      const tex = (await Assets.load(assetUrl(file))) as Texture;
      const feet: [number, number] = !set.icon && pose ? [pose.feet[0] / pose.w, pose.feet[1] / pose.h] : [0.5, 0.92];
      this.texArt.set(m.art, { tex, feet });
    } catch (e) {
      console.error(`unit art ${file} failed to load`, e);
      this.texArt.set(m.art, null);
    }
  }

  loadStage(stage: StageDef): void {
    this.clearUnits();
    this.fx.clear();
    this.stage = stage;
    this.ground.destroy({ children: true });
    this.entities.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.washes.clear();
    this.washSig = '';
    const b = buildTerrain(stage, (t) => this.terrainTex.get(t) ?? null);
    this.ground = b.ground;
    this.world.addChildAt(this.ground, 0);
    // The stage's time of day tints the ground and its props (not the units): dusk for the city, ember-dark for the caldera.
    const mood = ({ city: 0xd6c2e8, caldera: 0x9a7466 } as Record<string, number>)[stage.backdrop] ?? 0xffffff;
    this.ground.tint = mood;
    for (const s of b.sorted) { s.obj.zIndex = s.z; s.obj.tint = mood; this.entities.addChild(s.obj); }
    this.bounds = b.bounds;
    this.water = b.water;
    this.waterG = new Graphics();
    this.ground.addChild(this.waterG);
    this.fitCamera(true);
  }

  private clearUnits(): void {
    for (const v of this.views.values()) v.destroy();
    this.views.clear();
    this.animating.clear();
  }

  // ---------- state sync ----------

  elevAt(x: number, y: number): number {
    const st = this.stage;
    if (!st) return 0;
    return st.elevation[Math.round(y)]?.[Math.round(x)] ?? 0;
  }

  private makeView(u: Unit, maxHp: number): UnitView {
    const m = this.data.machines[u.machine];
    if (!m) throw new Error(`unknown machine ${u.machine}`);
    const art = this.texArt.get(m.art) ?? null;
    const set = this.manifest.units[m.art];
    const v = new UnitView({
      id: u.id, side: u.side, machine: m, name: m.name, boss: u.boss,
      tex: art?.tex ?? null, faces: set?.faces ?? 'right', maxHp, hp: u.hp, feet: art?.feet ?? [0.5, 0.92],
    });
    v.fx = u.pos.x; v.fy = u.pos.y; v.fe = this.elevAt(u.pos.x, u.pos.y);
    v.setFacing(u.side === 'player' ? 1 : -1);
    this.entities.addChild(v.root);
    this.views.set(u.id, v);
    return v;
  }

  /** Make the views match a state. Views that are mid-animation keep their own position. */
  sync(state: GameState, maxHpOf: (u: Unit) => number): void {
    const seen = new Set<Id>();
    for (const u of state.units) {
      const onMap = u.gone === 'no' && u.dockedIn === null;
      if (!onMap) continue;
      seen.add(u.id);
      const mh = maxHpOf(u);
      this.maxHp.set(u.id, mh);
      let v = this.views.get(u.id);
      if (!v) v = this.makeView(u, mh);
      v.setHp(u.hp, mh);
      v.setDone(u.done && u.side === state.phase);
      if (!this.animating.has(u.id)) {
        v.fx = u.pos.x; v.fy = u.pos.y; v.fe = this.elevAt(u.pos.x, u.pos.y);
        v.alpha = 1; v.scaleK = 1; v.ox = 0; v.oy = 0;
      }
    }
    for (const [id, v] of this.views) {
      if (!seen.has(id) && !this.animating.has(id)) { v.destroy(); this.views.delete(id); }
    }
  }

  hasView(id: Id): boolean { return this.views.has(id); }

  // ---------- overlays ----------

  setOverlay(o: BoardOverlay): void {
    this.overlay = o;
    const sig = o.washes.map((w) => `${w.kind}${w.pos.x},${w.pos.y}`).join('|');
    if (sig === this.washSig) return;
    this.washSig = sig;
    for (const g of this.washes.values()) g.destroy();
    this.washes.clear();
    const by = new Map<string, WashKind[]>();
    for (const w of o.washes) {
      const k = posKey(w.pos.x, w.pos.y);
      const l = by.get(k);
      if (l) l.push(w.kind); else by.set(k, [w.kind]);
    }
    for (const [k, kinds] of by) {
      const [xs, ys] = k.split(',');
      const x = Number(xs), y = Number(ys);
      const cx = sx(x, y), cy = sy(x, y, this.elevAt(x, y));
      const g = new Graphics();
      for (const kind of kinds) {
        const w = WASH[kind];
        g.poly(diamond(cx, cy)).fill({ color: w.color, alpha: w.alpha });
        g.poly(diamond(cx, cy, 0.94)).stroke({ width: 1.5, color: w.color, alpha: Math.min(1, w.alpha + 0.3) });
        if (w.ring) g.poly(diamond(cx, cy, 0.66)).stroke({ width: 2, color: w.color, alpha: 0.55 });
      }
      g.zIndex = (x + y) * 100 + 20;
      this.entities.addChild(g);
      this.washes.set(k, g);
    }
  }

  private drawTop(): void {
    const g = this.topG;
    g.clear();
    const o = this.overlay;
    const pulse = 0.55 + 0.45 * Math.sin(this.time * 6);
    const center = (p: Pos): [number, number] => [sx(p.x, p.y), sy(p.x, p.y, this.elevAt(p.x, p.y))];
    if (o.path.length > 1) {
      const pts = o.path.map(center);
      g.moveTo(pts[0]![0], pts[0]![1]);
      for (const p of pts.slice(1)) g.lineTo(p[0], p[1]);
      g.stroke({ width: 7, color: 0x0b0c10, alpha: 0.5, join: 'round', cap: 'round' });
      g.moveTo(pts[0]![0], pts[0]![1]);
      for (const p of pts.slice(1)) g.lineTo(p[0], p[1]);
      g.stroke({ width: 4, color: PLAYER_COL, alpha: 0.95, join: 'round', cap: 'round' });
      const a = pts[pts.length - 2]!, b = pts[pts.length - 1]!;
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const L = 16;
      g.poly([b[0], b[1], b[0] - Math.cos(ang - 0.45) * L, b[1] - Math.sin(ang - 0.45) * L, b[0] - Math.cos(ang + 0.45) * L, b[1] - Math.sin(ang + 0.45) * L]).fill(PLAYER_COL);
    }
    for (const t of o.targets) {
      const [cx, cy] = center(t);
      const k = 0.9 + 0.06 * Math.sin(this.time * 6);
      const pts = diamond(cx, cy, k);
      for (let i = 0; i < 4; i++) {
        const ax = pts[i * 2]!, ay = pts[i * 2 + 1]!;
        const bx = pts[((i + 1) % 4) * 2]!, by = pts[((i + 1) % 4) * 2 + 1]!;
        const px = pts[((i + 3) % 4) * 2]!, py = pts[((i + 3) % 4) * 2 + 1]!;
        g.moveTo(ax + (px - ax) * 0.36, ay + (py - ay) * 0.36).lineTo(ax, ay).lineTo(ax + (bx - ax) * 0.36, ay + (by - ay) * 0.36);
      }
      g.stroke({ width: 4, color: ENEMY_COL, alpha: pulse });
    }
    if (o.pulse) {
      const [cx, cy] = center(o.pulse);
      const ph = (this.time * 1.6) % 1;
      g.poly(diamond(cx, cy, 0.8 + ph * 0.5)).stroke({ width: 4, color: 0xffc23d, alpha: 1 - ph });
      g.poly(diamond(cx, cy, 0.8)).stroke({ width: 3, color: 0xffc23d, alpha: 0.6 + 0.4 * Math.sin(this.time * 7) });
    }
    if (o.selected) {
      // The selected unit: a breathing set of teal corner brackets with a gold inner ring and a soft wash.
      const [cx, cy] = center(o.selected);
      const k = 1.06 + 0.06 * Math.sin(this.time * 5);
      g.poly(diamond(cx, cy, 0.96)).fill({ color: PLAYER_COL, alpha: 0.12 + 0.06 * Math.sin(this.time * 5) });
      const pts = diamond(cx, cy, k);
      for (let i = 0; i < 4; i++) {
        const ax = pts[i * 2]!, ay = pts[i * 2 + 1]!;
        const bx = pts[((i + 1) % 4) * 2]!, by = pts[((i + 1) % 4) * 2 + 1]!;
        const px = pts[((i + 3) % 4) * 2]!, py = pts[((i + 3) % 4) * 2 + 1]!;
        g.moveTo(ax + (px - ax) * 0.42, ay + (py - ay) * 0.42).lineTo(ax, ay).lineTo(ax + (bx - ax) * 0.42, ay + (by - ay) * 0.42);
      }
      g.stroke({ width: 5, color: PLAYER_COL, alpha: 0.95, join: 'miter' });
      g.poly(diamond(cx, cy, 0.84)).stroke({ width: 1.5, color: 0xffc23d, alpha: 0.75 });
    }
    if (o.cursor) {
      const [cx, cy] = center(o.cursor);
      g.poly(diamond(cx, cy, 0.98)).stroke({ width: 2.5, color: CREAM, alpha: 0.9 });
    }
  }

  // ---------- camera ----------

  get size(): { w: number; h: number } { return { w: this.app.screen.width, h: this.app.screen.height }; }

  /** The part of the screen the HUD leaves free. */
  get freeArea(): { w: number; h: number } {
    const { w, h } = this.size;
    const i = this.insetTo;
    return { w: Math.max(100, w - i.l - i.r), h: Math.max(100, h - i.t - i.b) };
  }

  /** Reserve screen edges for the HUD (eased). The camera centres on the free area. */
  setInset(i: Partial<{ t: number; b: number; l: number; r: number }>): void {
    this.insetTo = { ...this.insetTo, ...i };
    if (this.fast) this.inset = { ...this.insetTo };
  }

  /** Fit the whole map to the free area at a pleasant zoom. */
  fitCamera(snap: boolean): void {
    const { w, h } = this.freeArea;
    const bw = this.bounds.x1 - this.bounds.x0, bh = this.bounds.y1 - this.bounds.y0;
    const fit = Math.max(0.55, Math.min(1.35, Math.min(w / (bw + 170), h / (bh + 190))));
    const cx = (this.bounds.x0 + this.bounds.x1) / 2, cy = (this.bounds.y0 + this.bounds.y1) / 2;
    // Units stand inside one tile each, so the stage opens close on the player's own machines (about eight tiles
    // across) instead of showing the whole map; the wheel zooms out to the full view.
    const mine = [...this.views.values()].filter((v) => v.side === 'player' && v.root.visible);
    if (mine.length) {
      const mx = mine.reduce((t, v) => t + v.root.x, 0) / mine.length, my = mine.reduce((t, v) => t + v.root.y, 0) / mine.length;
      this.target.zoom = Math.max(fit, Math.min(1.25, w / (128 * 8.5)));
      this.target.x = mx + (cx - mx) * 0.3;
      this.target.y = my + (cy - my) * 0.3;
    } else {
      this.target.zoom = fit;
      this.target.x = cx;
      this.target.y = cy;
    }
    if (snap) { this.inset = { ...this.insetTo }; this.cam = { ...this.target }; this.applyCam(); }
  }

  /** Bring two tiles (and the machines standing on them) into the free area, zooming out only when they do not fit. */
  frame(a: Pos, b: Pos): void {
    const { w, h } = this.freeArea;
    const ax = sx(a.x, a.y), ay = sy(a.x, a.y, this.elevAt(a.x, a.y));
    const bx = sx(b.x, b.y), by = sy(b.x, b.y, this.elevAt(b.x, b.y));
    const x0 = Math.min(ax, bx) - 110, x1 = Math.max(ax, bx) + 110;
    const y0 = Math.min(ay, by) - 190, y1 = Math.max(ay, by) + 60;
    const need = Math.min(w / (x1 - x0), h / (y1 - y0));
    this.follow = null;
    this.target.zoom = Math.max(0.45, Math.min(this.target.zoom, need));
    this.target.x = (x0 + x1) / 2;
    this.target.y = (y0 + y1) / 2;
    this.clampTarget();
    if (this.fast) { this.cam.x = this.target.x; this.cam.y = this.target.y; this.cam.zoom = this.target.zoom; this.applyCam(); }
  }

  private clampTarget(): void {
    const b = this.bounds;
    this.target.x = Math.max(b.x0 - 80, Math.min(b.x1 + 80, this.target.x));
    this.target.y = Math.max(b.y0 - 80, Math.min(b.y1 + 80, this.target.y));
    this.target.zoom = Math.max(0.45, Math.min(2.2, this.target.zoom));
  }

  private applyCam(): void {
    const { w, h } = this.size;
    const i = this.inset;
    this.world.scale.set(this.cam.zoom);
    this.world.position.set((w + i.l - i.r) / 2 - this.cam.x * this.cam.zoom, (h + i.t - i.b) / 2 - this.cam.y * this.cam.zoom);
  }

  /** Ease the camera to a tile; snap jumps. */
  focus(p: Pos, snap = false, followId: Id | null = null): void {
    this.target.x = sx(p.x, p.y);
    this.target.y = sy(p.x, p.y, this.elevAt(p.x, p.y)) - 30;
    this.follow = followId;
    this.clampTarget();
    if (snap || this.fast) { this.cam.x = this.target.x; this.cam.y = this.target.y; this.applyCam(); }
  }

  /** Centre between two tiles (attacker and defender). */
  focusBetween(a: Pos, b: Pos): void { this.frame(a, b); }

  panByScreen(dx: number, dy: number): void {
    this.follow = null;
    this.target.x -= dx / this.cam.zoom;
    this.target.y -= dy / this.cam.zoom;
    this.clampTarget();
    this.cam.x = this.target.x; this.cam.y = this.target.y;
    this.applyCam();
  }

  setPanKeys(x: number, y: number): void { this.panKeys = { x, y }; if (x || y) this.follow = null; }

  zoomAt(clientX: number, clientY: number, factor: number): void {
    const r = this.app.canvas.getBoundingClientRect();
    const px = clientX - r.left, py = clientY - r.top;
    const { w, h } = this.size;
    const ox = (w + this.inset.l - this.inset.r) / 2, oy = (h + this.inset.t - this.inset.b) / 2;
    const z0 = this.cam.zoom;
    const z1 = Math.max(0.45, Math.min(2.2, z0 * factor));
    // keep the world point under the cursor fixed
    const wx = this.cam.x + (px - ox) / z0, wy = this.cam.y + (py - oy) / z0;
    this.cam.zoom = this.target.zoom = z1;
    this.cam.x = this.target.x = wx - (px - ox) / z1;
    this.cam.y = this.target.y = wy - (py - oy) / z1;
    this.follow = null;
    this.clampTarget();
    this.applyCam();
  }

  get zoom(): number { return this.cam.zoom; }

  // ---------- picking (BRD-4): by tile only ----------

  /** The topmost tile whose diamond contains the point. Unit sprites never take pointer events. */
  pick(clientX: number, clientY: number): Pos | null {
    const st = this.stage;
    if (!st) return null;
    const r = this.app.canvas.getBoundingClientRect();
    const wx = (clientX - r.left - this.world.x) / this.cam.zoom;
    const wy = (clientY - r.top - this.world.y) / this.cam.zoom;
    let best: Pos | null = null;
    let bestDepth = -Infinity;
    for (let e = 3; e >= 0; e--) {
      const u = wx / HW, v = (wy + e * ELEV) / HH;
      const tx = Math.round((u + v) / 2), ty = Math.round((v - u) / 2);
      if (tx < 0 || ty < 0 || tx >= st.width || ty >= st.height) continue;
      if ((st.elevation[ty]?.[tx] ?? 0) !== e) continue;
      const d = (tx + ty) * 10 + e;
      if (d > bestDepth) { bestDepth = d; best = { x: tx, y: ty }; }
    }
    return best;
  }

  tileToClient(x: number, y: number): { x: number; y: number } {
    const r = this.app.canvas.getBoundingClientRect();
    const wx = sx(x, y), wy = sy(x, y, this.elevAt(x, y));
    return { x: r.left + this.world.x + wx * this.cam.zoom, y: r.top + this.world.y + wy * this.cam.zoom };
  }

  /** Client position of a unit's feet and the pixel height of its body, for menus. */
  unitClient(id: Id): { x: number; y: number; h: number } | null {
    const v = this.views.get(id);
    if (!v) return null;
    const r = this.app.canvas.getBoundingClientRect();
    const wx = sx(v.fx, v.fy) + v.ox, wy = sy(v.fx, v.fy, v.fe) + v.oy;
    return { x: r.left + this.world.x + wx * this.cam.zoom, y: r.top + this.world.y + wy * this.cam.zoom, h: v.height * this.cam.zoom };
  }

  // ---------- animation ----------

  private tween(dur: number, step: (k: number) => void): Promise<void> {
    if (this.fast || dur <= 0) { step(1); return Promise.resolve(); }
    return new Promise((resolve) => this.tweens.push({ t: 0, dur, step, resolve }));
  }

  /** Walk along the path (BRD-7): about 80 ms a tile. */
  async animMove(id: Id, path: Pos[], msPerTile = 80, onStep?: () => void): Promise<void> {
    const v = this.views.get(id);
    if (!v || path.length === 0) return;
    this.animating.add(id);
    this.follow = id;
    try {
      for (const p of path) {
        const x0 = v.fx, y0 = v.fy, e0 = v.fe;
        if (Math.abs(p.x - x0) < 1e-6 && Math.abs(p.y - y0) < 1e-6) continue;
        const dxs = (p.x - x0) - (p.y - y0);
        if (Math.abs(dxs) > 1e-6) v.setFacing(dxs > 0 ? 1 : -1);
        const e1 = this.elevAt(p.x, p.y);
        onStep?.();
        await this.tween(msPerTile, (k) => { v.fx = x0 + (p.x - x0) * k; v.fy = y0 + (p.y - y0) * k; v.fe = e0 + (e1 - e0) * k; });
      }
    } finally {
      this.animating.delete(id);
      if (this.follow === id) this.follow = null;
    }
  }

  faceToward(id: Id, to: Pos): void {
    const v = this.views.get(id);
    if (!v) return;
    const dxs = (to.x - v.fx) - (to.y - v.fy);
    if (Math.abs(dxs) > 1e-6) v.setFacing(dxs > 0 ? 1 : -1);
  }

  /** A short lunge toward a target and back. */
  async lunge(id: Id, to: Pos, ms = 260): Promise<void> {
    const v = this.views.get(id);
    if (!v) return;
    this.faceToward(id, to);
    const dx = sx(to.x, to.y) - sx(v.fx, v.fy), dy = sy(to.x, to.y, 0) - sy(v.fx, v.fy, 0);
    const len = Math.max(1, Math.hypot(dx, dy));
    this.animating.add(id);
    await this.tween(ms, (k) => { const s = Math.sin(k * Math.PI) * 26; v.ox = (dx / len) * s; v.oy = (dy / len) * s * 0.6; });
    v.ox = 0; v.oy = 0;
    this.animating.delete(id);
  }

  async shake(id: Id, ms = 240): Promise<void> {
    const v = this.views.get(id);
    if (!v) return;
    this.animating.add(id);
    await this.tween(ms, (k) => { v.ox = Math.sin(k * 40) * 7 * (1 - k); });
    v.ox = 0;
    this.animating.delete(id);
  }

  /** Slide a view to a tile and optionally fade it (dock) or from a tile (launch). */
  async slide(id: Id, from: Pos, to: Pos, fadeOut: boolean, fadeIn: boolean, ms = 360): Promise<void> {
    const v = this.views.get(id);
    if (!v) return;
    this.animating.add(id);
    const e0 = this.elevAt(from.x, from.y), e1 = this.elevAt(to.x, to.y);
    await this.tween(ms, (k) => {
      v.fx = from.x + (to.x - from.x) * k; v.fy = from.y + (to.y - from.y) * k; v.fe = e0 + (e1 - e0) * k;
      v.alpha = fadeOut ? 1 - k : fadeIn ? k : 1;
      v.scaleK = fadeOut ? 1 - 0.25 * k : fadeIn ? 0.75 + 0.25 * k : 1;
    });
    this.animating.delete(id);
  }

  /** Drop a freshly spawned unit from above with a dust ring. */
  async spawnDrop(id: Id, ms = 520): Promise<void> {
    const v = this.views.get(id);
    if (!v) return;
    this.animating.add(id);
    const p = this.unitWorld(id);
    await this.tween(ms, (k) => { v.oy = -(1 - k) * (1 - k) * 260; v.alpha = Math.min(1, k * 3); });
    v.oy = 0; v.alpha = 1;
    if (p) void this.fx.ring(p.x, p.y, CREAM, 520, 80);
    this.animating.delete(id);
  }

  async fadeOut(id: Id, ms = 400): Promise<void> {
    const v = this.views.get(id);
    if (!v) return;
    this.animating.add(id);
    await this.tween(ms, (k) => { v.alpha = 1 - k; });
    this.animating.delete(id);
  }

  /** World position of a unit's feet. */
  unitWorld(id: Id): { x: number; y: number; h: number } | null {
    const v = this.views.get(id);
    if (!v) return null;
    return { x: sx(v.fx, v.fy) + v.ox, y: sy(v.fx, v.fy, v.fe) + v.oy, h: v.height };
  }

  tileWorld(p: Pos): { x: number; y: number } { return { x: sx(p.x, p.y), y: sy(p.x, p.y, this.elevAt(p.x, p.y)) }; }

  // ---------- frame ----------

  private update(dtMs: number): void {
    const dt = Math.min(dtMs, 100);
    this.time += dt / 1000;
    if (!this.root.visible) return;
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i]!;
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur);
      tw.step(k);
      if (k >= 1) { this.tweens.splice(i, 1); tw.resolve(); }
    }
    if (this.panKeys.x || this.panKeys.y) {
      const sp = (620 * dt) / 1000 / this.cam.zoom;
      this.target.x += this.panKeys.x * sp; this.target.y += this.panKeys.y * sp;
      this.clampTarget();
    }
    if (this.follow) {
      const p = this.unitWorld(this.follow);
      if (p) { this.target.x = p.x; this.target.y = p.y - 40; this.clampTarget(); }
    }
    const a = 1 - Math.exp(-dt / 110);
    for (const k of ['t', 'b', 'l', 'r'] as const) this.inset[k] += (this.insetTo[k] - this.inset[k]) * a;
    if (this.vignette) { const { w, h } = this.size; this.vignette.width = w; this.vignette.height = h; }
    this.cam.x += (this.target.x - this.cam.x) * a;
    this.cam.y += (this.target.y - this.cam.y) * a;
    this.cam.zoom += (this.target.zoom - this.cam.zoom) * a;
    this.applyCam();
    for (const v of this.views.values()) {
      const px = sx(v.fx, v.fy), py = sy(v.fx, v.fy, v.fe);
      v.update(dt, this.time, px, py);
      v.root.zIndex = (v.fx + v.fy) * 100 + 50;
    }
    this.fx.update(dt);
    this.drawTop();
    this.waterG.clear();
    shimmerWater(this.waterG, this.water, this.time);
  }

  show(): void { this.root.visible = true; }
  hide(): void { this.root.visible = false; }
  get visible(): boolean { return this.root.visible; }
}

/** A soft dark rim over the whole screen, drawn once into a canvas. */
function makeVignette(): Sprite {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  if (g) {
    const r = g.createRadialGradient(128, 128, 70, 128, 128, 190);
    r.addColorStop(0, 'rgba(8,9,13,0)');
    r.addColorStop(1, 'rgba(8,9,13,0.55)');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
  }
  return new Sprite(Texture.from(c));
}
