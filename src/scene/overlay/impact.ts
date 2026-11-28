// Post look: impact frames (high-contrast black and white with one accent colour; reduced flash gets a
// held desaturated frame), radial blur and RGB split on impacts, shockwave distortion, glitch, and bloom
// on the effect layers. Filter instances are made once and toggled with `enabled`.
import { ColorMatrixFilter, Rectangle, type Container } from 'pixi.js';
import { AdvancedBloomFilter, GlitchFilter, RGBSplitFilter, ShockwaveFilter, ZoomBlurFilter } from 'pixi-filters';
import { col } from '../fx/textures';

export class PostFx {
  private bw = new ColorMatrixFilter();
  private accent = new ColorMatrixFilter();
  private zoom = new ZoomBlurFilter({ strength: 0, center: { x: 960, y: 540 }, innerRadius: 220 });
  private rgb = new RGBSplitFilter({ red: { x: 0, y: 0 }, green: { x: 0, y: 0 }, blue: { x: 0, y: 0 } });
  private shock = new ShockwaveFilter({ center: { x: 960, y: 540 }, amplitude: 20, wavelength: 140, speed: 900, brightness: 1.05, radius: -1 });
  private glitch = new GlitchFilter({ slices: 8, offset: 40, fillMode: 2 });
  private blooms: AdvancedBloomFilter[] = [];
  private lastImpact = '';

  constructor(sceneLayers: Container[], fxLayers: Container[], world: Container, view: Rectangle) {
    for (const f of [this.bw, this.accent, this.zoom, this.rgb, this.shock, this.glitch]) f.enabled = false;
    for (const l of sceneLayers) l.filters = [this.bw];
    for (const l of fxLayers) {
      const bloom = new AdvancedBloomFilter({ threshold: 0.5, bloomScale: 0.75, brightness: 1, blur: 6, quality: 5 });
      this.blooms.push(bloom);
      l.filters = [bloom, this.accent];
    }
    world.filters = [this.shock, this.zoom, this.rgb, this.glitch];
    world.filterArea = view;
  }

  setBloom(on: boolean): void { for (const b of this.blooms) b.enabled = on; }

  apply(s: {
    impact: number; accent: string; invert: boolean; desat: boolean;
    blur: number; bx: number; by: number;
    shockAmp: number; shockT: number; sx: number; sy: number;
    glitch: number; glitchSeed: number;
  }): void {
    // impact frame
    const on = s.impact > 0.001;
    this.bw.enabled = on;
    this.accent.enabled = on && !s.desat;
    if (on) {
      const key = `${s.desat}|${s.invert}|${s.accent}|${s.desat ? s.impact.toFixed(2) : ''}`;
      if (key !== this.lastImpact) {
        this.lastImpact = key;
        if (s.desat) {
          // reduced flash: a held, desaturated, slightly darker frame
          const k = s.impact * 0.85;
          const l = (1 - k) , r = 0.3 * k, g = 0.59 * k, b = 0.11 * k;
          const d = 1 - 0.18 * s.impact;
          this.bw.matrix = [
            (l + r) * d, g * d, b * d, 0, 0,
            r * d, (l + g) * d, b * d, 0, 0,
            r * d, g * d, (l + b) * d, 0, 0,
            0, 0, 0, 1, 0,
          ];
        } else {
          // flat black and white: luminance pushed hard through a steep contrast curve
          const c = 3.2, o = -0.55 * c + 0.5;
          const sgn = s.invert ? -1 : 1, off = s.invert ? 1 - o : o;
          const r = 0.3 * c * sgn, g = 0.59 * c * sgn, b = 0.11 * c * sgn;
          this.bw.matrix = [r, g, b, 0, off, r, g, b, 0, off, r, g, b, 0, off, 0, 0, 0, 1, 0];
          // the effects carry the one accent colour
          const a = col(s.accent);
          const ar = ((a >> 16) & 255) / 255, ag = ((a >> 8) & 255) / 255, ab = (a & 255) / 255;
          this.accent.matrix = [0.3 * ar * 1.6, 0.59 * ar * 1.6, 0.11 * ar * 1.6, 0, 0, 0.3 * ag * 1.6, 0.59 * ag * 1.6, 0.11 * ag * 1.6, 0, 0, 0.3 * ab * 1.6, 0.59 * ab * 1.6, 0.11 * ab * 1.6, 0, 0, 0, 0, 0, 1, 0];
        }
      }
    }
    // radial blur and channel split on hits
    // impacts are sharp edge to edge: the blur only runs after the impact frame
    const b = on ? 0 : s.blur;
    this.zoom.enabled = b > 0.01;
    this.rgb.enabled = b > 0.04;
    if (this.zoom.enabled) {
      this.zoom.strength = Math.min(0.1, b * 0.12);
      this.zoom.center = { x: s.bx, y: s.by };
    }
    if (this.rgb.enabled) {
      const o = Math.min(5, b * 7);
      this.rgb.red = { x: -o, y: 0 }; this.rgb.green = { x: 0, y: 0 }; this.rgb.blue = { x: o, y: o * 0.3 };
    }
    // shockwave distortion
    this.shock.enabled = s.shockAmp > 0.5;
    if (this.shock.enabled) {
      this.shock.centerX = s.sx; this.shock.centerY = s.sy;
      this.shock.time = s.shockT; this.shock.amplitude = s.shockAmp;
    }
    this.glitch.enabled = s.glitch > 0.02;
    if (this.glitch.enabled) {
      this.glitch.seed = s.glitchSeed;
      this.glitch.offset = 60 * s.glitch;
      this.glitch.red = { x: -10 * s.glitch, y: 0 }; this.glitch.blue = { x: 10 * s.glitch, y: 0 };
    }
  }
}
