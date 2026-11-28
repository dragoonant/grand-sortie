// Layers, backdrop and ground (spec section 1). Layers back to front: sky, far, mid, (darken), ground,
// actors-back, fx-back, actors, fx-front, fore. All live in a world root rotated about the screen centre.
//
// Backdrop layers from the manifest: `y` is the world y of the image's BOTTOM edge for sky/far/mid
// (0 = the ground line) and of its TOP edge for ground and fore; `scale` multiplies the image size;
// `tileX` repeats it horizontally (alternate copies mirrored, so joins are seamless). Each parallax layer
// is offset so its y = 0 projects onto the ground line at the neutral camera; the ground colour fills
// below the mid strip so a tilted camera never shows a gap.
import { Assets, Container, Rectangle, Sprite, Texture, TilingSprite } from 'pixi.js';
import { assetUrl, type Backdrop, type Manifest } from '../assets/manifest';
import { CENTRE, LAYER_PARALLAX, VIEW_H, VIEW_W, layerTransform, type CamState } from './camera';
import { drawBackdrop, type BackdropArt } from './placeholder';
import { fxTextures } from './fx/textures';

export type LayerName = 'sky' | 'far' | 'mid' | 'ground' | 'actorsBack' | 'fxBack' | 'actors' | 'fxFront' | 'fore';
const PARALLAX: Record<LayerName, number> = {
  sky: LAYER_PARALLAX.sky, far: LAYER_PARALLAX.far, mid: LAYER_PARALLAX.mid, ground: 1, actorsBack: 1, fxBack: 1, actors: 1, fxFront: 1, fore: LAYER_PARALLAX.fore,
};
/** Camera y of the neutral two-shot; backdrop layers are offset so their y = 0 meets the ground line there. */
export const NEUTRAL_CAM_Y = -170;
const ORDER: LayerName[] = ['sky', 'far', 'mid', 'ground', 'actorsBack', 'fxBack', 'actors', 'fxFront', 'fore'];

export class Stage {
  /** Rotates about the screen centre (camera roll and shake). */
  readonly world = new Container();
  readonly layers = {} as Record<LayerName, Container>;
  /** Backdrop content per layer (cleared when the backdrop changes). */
  private readonly content = {} as Record<'sky' | 'far' | 'mid' | 'ground' | 'fore', Container>;
  readonly darken = new Sprite(Texture.WHITE);
  /** Eclipse blackout: above the actors, under the front effects. */
  readonly black = new Sprite(Texture.WHITE);
  private airDrop = 0;
  private space = false;
  private cache = new Map<string, BackdropArt>();
  private realCache = new Map<string, Texture>();
  private lt = { s: 1, ox: 0, oy: 0 };
  sun: Sprite;
  private areas = {} as Record<LayerName, Rectangle>;

  constructor(private manifest: Manifest) {
    this.world.pivot.set(CENTRE.x, CENTRE.y);
    this.world.position.set(CENTRE.x, CENTRE.y);
    for (const n of ORDER) {
      const c = new Container();
      c.label = n;
      this.layers[n] = c;
      this.areas[n] = new Rectangle(0, 0, VIEW_W, VIEW_H);
      c.filterArea = this.areas[n];
      this.world.addChild(c);
      if (n === 'mid') {
        this.darken.tint = 0x000000; this.darken.alpha = 0;
        this.darken.position.set(-400, -400); this.darken.width = VIEW_W + 800; this.darken.height = VIEW_H + 800;
        this.world.addChild(this.darken);
      }
      if (n === 'actors') {
        this.black.tint = 0x000000; this.black.alpha = 0;
        this.black.position.set(-400, -400); this.black.width = VIEW_W + 800; this.black.height = VIEW_H + 800;
        this.world.addChild(this.black);
      }
    }
    for (const n of ['sky', 'far', 'mid', 'ground', 'fore'] as const) {
      const c = new Container();
      c.position.y = NEUTRAL_CAM_Y * -(1 - PARALLAX[n]);
      this.content[n] = c;
      this.layers[n].addChild(c);
    }
    this.sun = new Sprite(fxTextures().glow);
    this.sun.anchor.set(0.5); this.sun.blendMode = 'add';
  }

  /** Loads every texture a backdrop can need (SCN-3). */
  async preload(ids: string[], space: boolean): Promise<void> {
    for (const id of ids) {
      const bd = this.manifest.backdrops[id];
      if (bd) {
        for (const l of bd.layers) {
          if (this.realCache.has(l.file)) continue;
          try { this.realCache.set(l.file, await Assets.load<Texture>(assetUrl(l.file))); }
          catch { console.error(`scene: backdrop file missing: ${l.file}`); }
        }
      } else {
        const key = `${id}|${space}`;
        if (!this.cache.has(key)) this.cache.set(key, drawBackdrop(id, space));
      }
    }
  }

  private current = '';
  /** Builds the backdrop display objects once per clip (never per frame). */
  setBackdrop(id: string, space: boolean, air: boolean): void {
    const key = `${id}|${space}|${air}`;
    if (key === this.current) return;
    this.current = key;
    this.space = space;
    this.airDrop = air ? 760 : 0;
    for (const c of Object.values(this.content)) for (const ch of c.removeChildren()) ch.destroy();
    const bd = this.manifest.backdrops[id];
    if (bd) this.buildReal(bd);
    else this.buildPlaceholder(id, space);
    this.layers.ground.visible = !space;
  }

  private buildReal(bd: Backdrop): void {
    let midBottom: number | null = null;
    for (const l of bd.layers) {
      const tex = this.realCache.get(l.file);
      if (!tex) continue;
      const parent = this.content[l.layer];
      const w = tex.width * l.scale, h = tex.height * l.scale;
      const bottomAnchored = l.layer === 'sky' || l.layer === 'far' || l.layer === 'mid';
      const top = bottomAnchored ? l.y - h : l.y;
      if (l.layer === 'mid') midBottom = l.y;
      // tileX: repeat with every other copy mirrored, so the joins are seamless without seamless art
      const n = l.tileX ? Math.min(12, Math.ceil(9000 / w)) : 0;
      for (let k = -n; k <= n; k++) {
        const s = new Sprite(tex);
        s.anchor.set(0.5, 0);
        s.scale.set(k % 2 === 0 ? l.scale : -l.scale, l.scale);
        s.position.set(k * w, top);
        parent.addChild(s);
      }
    }
    // the ground colour fills under the mid strip, so a tilted-up camera never shows a gap
    if (midBottom !== null) this.fill(this.content.mid, midBottom - 2, parseInt(bd.groundColor.replace('#', ''), 16) || 0x202020);
    if (!bd.layers.some((l) => l.layer === 'ground')) this.fill(this.content.ground, 0, parseInt(bd.groundColor.replace('#', ''), 16) || 0x202020);
  }

  private fill(parent: Container, y: number, color: number): void {
    const r = new Sprite(Texture.WHITE);
    r.tint = color;
    r.position.set(-12000, y);
    r.width = 24000; r.height = 4000;
    parent.addChildAt(r, 0);
  }

  private buildPlaceholder(id: string, space: boolean): void {
    const art = this.cache.get(`${id}|${space}`) ?? drawBackdrop(id, space);
    this.cache.set(`${id}|${space}`, art);
    if (space) {
      const sky = new TilingSprite({ texture: art.sky, width: 9000, height: 5000 });
      sky.position.set(-4500, -3000);
      this.content.sky.addChild(sky);
      if (art.far) { const f = new Sprite(art.far); f.anchor.set(0.5, 1); f.scale.set(1.6); f.position.set(-300, 700); this.content.far.addChild(f); }
      if (art.mid) { const m = new TilingSprite({ texture: art.mid, width: 12000, height: 500 }); m.position.set(-6000, -700); m.alpha = 0.9; this.content.mid.addChild(m); }
      this.sun.tint = art.sun; this.sun.scale.set(5); this.sun.alpha = 0.35; this.sun.position.set(900, -500);
      this.content.sky.addChild(this.sun);
      return;
    }
    const sky = new Sprite(art.sky);
    sky.width = 9000; sky.height = 2600; sky.position.set(-4500, -2000 + this.airDrop * 0.04);
    this.content.sky.addChild(sky);
    this.sun.tint = art.sun; this.sun.scale.set(6); this.sun.alpha = 0.55; this.sun.position.set(620, -380);
    this.content.sky.addChild(this.sun);
    const drop = this.airDrop;
    if (art.far) { const f = new TilingSprite({ texture: art.far, width: 14000, height: 420 }); f.position.set(-7000, 40 - 420 + drop * 0.22); this.content.far.addChild(f); }
    if (art.mid) { const m = new TilingSprite({ texture: art.mid, width: 14000, height: 440 }); m.position.set(-7000, 30 - 440 + drop * 0.55); this.content.mid.addChild(m); this.fill(this.content.mid, 26 + drop * 0.55, art.groundColor); }
    if (art.ground) {
      const g = new TilingSprite({ texture: art.ground, width: 16000 / 1.6, height: 448 });
      g.scale.set(1.6); g.position.set(-8000, drop);
      this.content.ground.addChild(g);
    }
    if (art.fore && !drop) {
      const o = new TilingSprite({ texture: art.fore, width: 14000 / 1.4, height: 260 });
      o.scale.set(1.4); o.position.set(-7000, 250);
      this.content.fore.addChild(o);
    }
  }

  /** Writes the camera into every layer: screen = centre + (world - cam * p) * (1 + (zoom - 1) * p). */
  applyCamera(cam: CamState, darken: number, black = 0): void {
    this.black.alpha = black;
    this.black.visible = black > 0.002;
    this.world.rotation = cam.rot + cam.srot;
    for (const n of ORDER) {
      layerTransform(cam, PARALLAX[n], this.lt);
      const c = this.layers[n];
      c.position.set(this.lt.ox, this.lt.oy);
      c.scale.set(this.lt.s);
      // filter areas live in layer space: keep them on the visible frame (plus a margin) as the camera moves
      const fa = this.areas[n];
      if (fa) {
        const m = 260;
        fa.x = (-m - this.lt.ox) / this.lt.s; fa.y = (-m - this.lt.oy) / this.lt.s;
        fa.width = (VIEW_W + 2 * m) / this.lt.s; fa.height = (VIEW_H + 2 * m) / this.lt.s;
      }
    }
    this.darken.alpha = darken * 0.85;
    void this.space;
  }
}
