// Procedural effect textures, made once at startup so no image files are needed.
import { Texture } from 'pixi.js';
import { hash01 } from '../timeline';

export interface FxTextures {
  soft: Texture; glow: Texture; streak: Texture; beam: Texture; ring: Texture; ringSoft: Texture; smoke: Texture;
  star: Texture; shard: Texture; chip: Texture; ribbon: Texture; edge: Texture; flame: Texture; barrier: Texture;
  ink: Texture; white: Texture; line: Texture; fire: Texture;
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (!g) throw new Error('scene: no 2d context');
  return [c, g];
}
const tex = (c: HTMLCanvasElement): Texture => Texture.from(c);

function radial(size: number, stops: [number, string][]): Texture {
  const [c, g] = canvas(size, size);
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return tex(c);
}

let cached: FxTextures | null = null;
export function fxTextures(): FxTextures {
  if (cached) return cached;
  const soft = radial(128, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]);
  const glow = radial(128, [[0, 'rgba(255,255,255,0.9)'], [0.2, 'rgba(255,255,255,0.35)'], [0.55, 'rgba(255,255,255,0.08)'], [1, 'rgba(255,255,255,0)']]);
  const fire = radial(128, [[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,0.85)'], [0.8, 'rgba(255,255,255,0.3)'], [1, 'rgba(255,255,255,0)']]);
  // streak: head at the right edge, tail fading to the left, soft top and bottom
  const streak = (() => {
    const [c, g] = canvas(256, 24);
    const img = g.createImageData(256, 24);
    for (let y = 0; y < 24; y++) for (let x = 0; x < 256; x++) {
      const u = x / 255, v = (y - 11.5) / 12;
      const a = Math.pow(u, 1.6) * Math.exp(-v * v * 5) * (u > 0.96 ? 1 - (u - 0.96) * 10 : 1);
      const i = (y * 256 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.max(0, Math.min(255, a * 255));
    }
    g.putImageData(img, 0, 0);
    return tex(c);
  })();
  // beam: uniform along x, gaussian across (white core into soft falloff)
  const beam = (() => {
    const [c, g] = canvas(16, 128);
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.25)');
    gr.addColorStop(0.46, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)');
    gr.addColorStop(0.54, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 16, 128);
    return tex(c);
  })();
  const ringT = (width: number, soft: boolean): Texture => {
    const [c, g] = canvas(256, 256);
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    const r0 = 1 - width;
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(Math.max(0, r0 - (soft ? 0.25 : 0.05)), 'rgba(255,255,255,0)');
    gr.addColorStop(r0 + width * 0.5, 'rgba(255,255,255,1)');
    gr.addColorStop(0.98, 'rgba(255,255,255,0)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    return tex(c);
  };
  const ring = ringT(0.08, false);
  const ringSoft = ringT(0.3, true);
  // smoke: a lumpy puff made of seeded blobs
  const smoke = (() => {
    const [c, g] = canvas(128, 128);
    for (let i = 0; i < 18; i++) {
      const a = hash01(91, i) * Math.PI * 2, r = hash01(92, i) * 30;
      const x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, s = 18 + hash01(93, i) * 26;
      const gr = g.createRadialGradient(x, y, 0, x, y, s);
      const sh = 200 + Math.floor(hash01(94, i) * 55);
      gr.addColorStop(0, `rgba(${sh},${sh},${sh},0.5)`); gr.addColorStop(1, `rgba(${sh},${sh},${sh},0)`);
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    }
    return tex(c);
  })();
  const star = (() => {
    const [c, g] = canvas(256, 256);
    g.translate(128, 128);
    const core = g.createRadialGradient(0, 0, 0, 0, 0, 60);
    core.addColorStop(0, 'rgba(255,255,255,1)'); core.addColorStop(0.3, 'rgba(255,255,255,0.6)'); core.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = core; g.fillRect(-128, -128, 256, 256);
    for (let k = 0; k < 6; k++) {
      g.save(); g.rotate((k * Math.PI) / 3 + (k % 2 ? 0.2 : 0));
      const len = k % 2 ? 80 : 126;
      const gr = g.createLinearGradient(0, 0, len, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(0, -7); g.lineTo(len, 0); g.lineTo(0, 7); g.closePath(); g.fill();
      g.restore();
    }
    return tex(c);
  })();
  const shard = (() => {
    const [c, g] = canvas(32, 32);
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(2, 30); g.lineTo(16, 1); g.lineTo(30, 24); g.closePath(); g.fill();
    return tex(c);
  })();
  const chip = (() => {
    const [c, g] = canvas(16, 16);
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(1, 4); g.lineTo(10, 1); g.lineTo(15, 9); g.lineTo(6, 15); g.closePath(); g.fill();
    return tex(c);
  })();
  // ribbon: u along the trail (tail 0 -> head 1), v across with soft edges
  const ribbonT = (edge: boolean): Texture => {
    const [c, g] = canvas(128, 32);
    const img = g.createImageData(128, 32);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 128; x++) {
      const u = x / 127, v = y / 31;
      const across = edge ? Math.pow(v, 2.2) * (v > 0.92 ? 1 : 0.85) + (v > 0.86 ? 0.6 : 0) : Math.exp(-((v - 0.5) ** 2) * 14);
      const a = Math.min(1, across) * Math.pow(u, 0.8);
      const i = (y * 128 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.max(0, Math.min(255, a * 255));
    }
    g.putImageData(img, 0, 0);
    return tex(c);
  };
  const ribbon = ribbonT(false);
  const edge = ribbonT(true);
  const flame = (() => {
    const [c, g] = canvas(128, 48);
    const img = g.createImageData(128, 48);
    for (let y = 0; y < 48; y++) for (let x = 0; x < 128; x++) {
      const u = x / 127, v = (y - 23.5) / 24;
      const width = 1 - u * 0.85;
      const a = Math.exp(-(v * v) / (width * width * 0.25)) * Math.pow(1 - u, 1.3);
      const i = (y * 128 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.max(0, Math.min(255, a * 255));
    }
    g.putImageData(img, 0, 0);
    return tex(c);
  })();
  // barrier: a tall crescent with a hexagon lattice
  const barrier = (() => {
    const [c, g] = canvas(128, 384);
    const gr = g.createLinearGradient(0, 0, 128, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.18)'); gr.addColorStop(0.85, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(20, 192, 100, 190, 0, -Math.PI / 2, Math.PI / 2); g.ellipse(0, 192, 70, 170, 0, Math.PI / 2, -Math.PI / 2, true); g.fill();
    g.globalCompositeOperation = 'source-atop';
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.5;
    const r = 14;
    for (let y = 0; y < 400; y += r * 1.5) for (let x = 0; x < 140; x += r * Math.sqrt(3)) {
      const ox = (Math.round(y / (r * 1.5)) % 2) * r * Math.sqrt(3) * 0.5;
      g.beginPath();
      for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; g.lineTo(x + ox + Math.cos(a) * r, y + Math.sin(a) * r); }
      g.closePath(); g.stroke();
    }
    return tex(c);
  })();
  const ink = (() => {
    const [c, g] = canvas(128, 32);
    const img = g.createImageData(128, 32);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 128; x++) {
      const v = (y - 15.5) / 16, u = x / 127;
      const n = hash01(5, x >> 1, y >> 1) * 0.35;
      const a = (Math.abs(v) < 0.75 - n * 0.6 ? 1 : 0) * Math.min(1, u * 6);
      const i = (y * 128 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = a * 255;
    }
    g.putImageData(img, 0, 0);
    return tex(c);
  })();
  const line = (() => {
    const [c, g] = canvas(64, 8);
    const gr = g.createLinearGradient(0, 0, 0, 8);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 8);
    return tex(c);
  })();
  cached = { soft, glow, streak, beam, ring, ringSoft, smoke, star, shard, chip, ribbon, edge, flame, barrier, ink, white: Texture.WHITE, line, fire };
  return cached;
}

const colorCache = new Map<string, number>();
export function col(s: string | undefined, fallback = 0xffffff): number {
  if (!s) return fallback;
  let v = colorCache.get(s);
  if (v === undefined) {
    const h = s.replace('#', '');
    const full = h.length === 3 ? h.split('').map((x) => x + x).join('') : h;
    v = parseInt(full, 16);
    if (!Number.isFinite(v)) v = fallback;
    colorCache.set(s, v);
  }
  return v;
}
/** Mix towards white (k > 0) or black (k < 0). */
export function shade(c: number, k: number): number {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  const f = (x: number) => Math.round(k >= 0 ? x + (255 - x) * k : x * (1 + k));
  return (f(r) << 16) | (f(g) << 8) | f(b);
}
