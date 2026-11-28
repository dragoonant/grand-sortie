// Placeholder art, drawn on canvases at startup when the manifest has no art (spec section 2):
// machine silhouettes per pose (seeded by machine id, tinted by side), pilot busts, layered backdrops.
// Geometry comes from rig.ts so sockets match the drawing exactly.
import { Texture } from 'pixi.js';
import type { MachineDef, PilotDef, Side } from '../engine/types';
import { POSES, isSetPiece, layout, layoutBox, proportions, shipLength, type Layout, type PoseName, type Proportions } from './rig';
import { hash01, strSeed } from './timeline';

export const RES = 1.6; // canvas pixels per display pixel (crisp in close-ups)

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.ceil(w)); c.height = Math.max(2, Math.ceil(h));
  const g = c.getContext('2d');
  if (!g) throw new Error('scene: no 2d context');
  return [c, g];
}
/** The same picture as a flat white silhouette (for hit flashes). */
export function silhouette(src: CanvasImageSource, w: number, h: number): HTMLCanvasElement {
  const [c, g] = canvas(w, h);
  g.drawImage(src, 0, 0, w, h);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, w, h);
  return c;
}

interface Pal { main: string; dark: string; light: string; trim: string; visor: string; metal: string; line: string }
function palette(side: Side, seed: number): Pal {
  const j = hash01(seed, 40);
  return side === 'player'
    ? { main: j > 0.5 ? '#2f9e9a' : '#3a8fa8', dark: '#1a4f58', light: '#9fe3d8', trim: j > 0.5 ? '#e8e2cf' : '#d9e6ee', visor: '#9ffcff', metal: '#4d5560', line: '#0d2a30' }
    : { main: j > 0.5 ? '#b23a34' : '#a8443c', dark: '#5a1a1c', light: '#f0a090', trim: j > 0.5 ? '#3a3a40' : '#d8c8b0', visor: '#ffd040', metal: '#4a4446', line: '#2a0a0c' };
}

function limb(g: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }, w0: number, w1: number, fill: string, line: string): void {
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l, ny = dx / l;
  g.beginPath();
  g.moveTo(a.x + nx * w0 / 2, a.y + ny * w0 / 2);
  g.lineTo(b.x + nx * w1 / 2, b.y + ny * w1 / 2);
  g.arc(b.x, b.y, w1 / 2, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI);
  g.lineTo(a.x - nx * w0 / 2, a.y - ny * w0 / 2);
  g.arc(a.x, a.y, w0 / 2, Math.atan2(-ny, -nx), Math.atan2(-ny, -nx) + Math.PI);
  g.closePath();
  g.fillStyle = fill; g.fill();
  g.lineWidth = Math.max(1.5, w1 * 0.06); g.strokeStyle = line; g.stroke();
}
function plate(g: CanvasRenderingContext2D, pts: [number, number][], fill: string | CanvasGradient, line: string, lw: number): void {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = fill; g.fill();
  g.lineWidth = lw; g.strokeStyle = line; g.stroke();
}

function drawHumanoid(g: CanvasRenderingContext2D, p: Proportions, L: Layout, pal: Pal, dim: boolean): void {
  const H = p.H, b = p.bulk;
  const lw = Math.max(1.5, H * 0.008);
  const shadeC = (c: string) => (dim ? pal.dark : c);
  // back leg and back arm, darker
  limb(g, L.hip, L.kneeB, H * 0.12 * b, H * 0.1 * b, pal.dark, pal.line);
  limb(g, L.kneeB, L.footB, H * 0.1 * b, H * 0.085 * b, pal.dark, pal.line);
  plate(g, [[L.footB.x - H * 0.07, 0], [L.footB.x + H * 0.08, 0], [L.footB.x + H * 0.05, -H * 0.05], [L.footB.x - H * 0.05, -H * 0.06]], pal.dark, pal.line, lw);
  limb(g, L.shB, L.elB, H * 0.075 * b, H * 0.07 * b, pal.dark, pal.line);
  limb(g, L.elB, L.handB, H * 0.08 * b, H * 0.07 * b, pal.dark, pal.line);
  // wings / back unit
  const bx = L.neck.x - p.shoulder * 0.45, by = L.neck.y + p.torso * 0.15;
  if (p.wings) {
    plate(g, [[bx, by], [bx - H * 0.3, by - H * 0.22], [bx - H * 0.34, by - H * 0.12], [bx - H * 0.08, by + H * 0.1]], pal.dark, pal.line, lw);
    plate(g, [[bx, by + H * 0.05], [bx - H * 0.26, by + H * 0.02], [bx - H * 0.24, by + H * 0.1], [bx - H * 0.04, by + H * 0.14]], shadeC(pal.main), pal.line, lw);
  } else {
    plate(g, [[bx + H * 0.02, by - H * 0.08], [bx - H * 0.1, by - H * 0.1], [bx - H * 0.12, by + H * 0.12], [bx + H * 0.02, by + H * 0.14]], pal.metal, pal.line, lw);
  }
  // torso: waist to chest
  const ax = L.neck.x - L.hip.x, ay = L.neck.y - L.hip.y, al = Math.hypot(ax, ay) || 1;
  const nx = -ay / al, ny = ax / al;
  const wHip = H * 0.1 * b, wChest = p.shoulder * 0.55 * b;
  const chestY = { x: L.hip.x + ax * 0.65, y: L.hip.y + ay * 0.65 };
  const grad = g.createLinearGradient(L.hip.x - nx * wChest, L.hip.y, L.hip.x + nx * wChest, L.hip.y);
  grad.addColorStop(0, pal.dark); grad.addColorStop(0.55, pal.main); grad.addColorStop(1, pal.light);
  // pelvis skirt
  plate(g, [[L.hip.x - wHip * 1.2, L.hip.y - H * 0.02], [L.hip.x + wHip * 1.3, L.hip.y - H * 0.02], [L.hip.x + wHip * 1.1, L.hip.y + H * 0.07], [L.hip.x - wHip, L.hip.y + H * 0.07]], pal.trim, pal.line, lw);
  plate(g, [
    [L.hip.x + nx * wHip, L.hip.y + ny * wHip], [chestY.x + nx * wChest, chestY.y + ny * wChest], [L.neck.x + nx * wChest * 0.8, L.neck.y + ny * wChest * 0.8],
    [L.neck.x - nx * wChest * 0.7, L.neck.y - ny * wChest * 0.7], [chestY.x - nx * wChest * 0.9, chestY.y - ny * wChest * 0.9], [L.hip.x - nx * wHip, L.hip.y - ny * wHip],
  ], grad, pal.line, lw);
  // chest vents and the core
  g.fillStyle = pal.trim;
  plate(g, [[chestY.x + nx * wChest * 0.2, chestY.y - H * 0.01], [chestY.x + nx * wChest * 0.9, chestY.y - H * 0.02], [chestY.x + nx * wChest * 0.7, chestY.y + H * 0.05], [chestY.x + nx * wChest * 0.15, chestY.y + H * 0.04]], pal.trim, pal.line, lw);
  g.beginPath(); g.arc(chestY.x + nx * wChest * 0.1, chestY.y + H * 0.06, H * 0.022, 0, Math.PI * 2); g.fillStyle = pal.visor; g.fill();
  // head
  const hs = p.head;
  g.save(); g.translate(L.headC.x, L.headC.y); g.rotate(L.lean + L.head);
  plate(g, [[-hs * 0.45, hs * 0.45], [-hs * 0.5, -hs * 0.2], [-hs * 0.2, -hs * 0.55], [hs * 0.35, -hs * 0.5], [hs * 0.55, -hs * 0.1], [hs * 0.5, hs * 0.45]], pal.trim, pal.line, lw);
  plate(g, [[hs * 0.05, -hs * 0.12], [hs * 0.58, -hs * 0.14], [hs * 0.55, hs * 0.06], [hs * 0.08, hs * 0.08]], pal.visor, pal.line, lw * 0.6);
  for (let i = 0; i < p.horns + 1; i++) {
    const hx = -hs * 0.1 + i * hs * 0.15;
    plate(g, [[hx, -hs * 0.5], [hx + hs * (0.4 + i * 0.1), -hs * (1.05 + i * 0.15)], [hx + hs * 0.12, -hs * 0.48]], pal.light, pal.line, lw * 0.6);
  }
  g.restore();
  // front leg
  limb(g, L.hip, L.kneeF, H * 0.13 * b, H * 0.11 * b, pal.main, pal.line);
  plate(g, [[L.kneeF.x - H * 0.04, L.kneeF.y - H * 0.04], [L.kneeF.x + H * 0.07, L.kneeF.y - H * 0.02], [L.kneeF.x + H * 0.05, L.kneeF.y + H * 0.05], [L.kneeF.x - H * 0.03, L.kneeF.y + H * 0.04]], pal.trim, pal.line, lw);
  limb(g, L.kneeF, L.footF, H * 0.11 * b, H * 0.095 * b, pal.main, pal.line);
  plate(g, [[L.footF.x - H * 0.07, 0], [L.footF.x + H * 0.1, 0], [L.footF.x + H * 0.06, -H * 0.055], [L.footF.x - H * 0.05, -H * 0.065]], pal.trim, pal.line, lw);
  // shoulder pod
  if (p.pods) {
    g.save(); g.translate(L.shB.x - H * 0.02, L.shB.y - H * 0.08);
    plate(g, [[-H * 0.08, -H * 0.05], [H * 0.06, -H * 0.06], [H * 0.07, H * 0.04], [-H * 0.08, H * 0.05]], pal.metal, pal.line, lw);
    g.fillStyle = pal.line;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { g.beginPath(); g.arc(-H * 0.045 + i * H * 0.04, -H * 0.025 + j * H * 0.035, H * 0.011, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
  // front arm and weapon
  const sh = p.shoulder * 0.42 * b;
  g.beginPath(); g.ellipse(L.shF.x, L.shF.y, sh, sh * 0.8, L.lean, 0, Math.PI * 2); g.fillStyle = pal.trim; g.fill(); g.lineWidth = lw; g.strokeStyle = pal.line; g.stroke();
  limb(g, L.shF, L.elF, H * 0.08 * b, H * 0.075 * b, pal.main, pal.line);
  limb(g, L.elF, L.handF, H * 0.095 * b, H * 0.08 * b, pal.light, pal.line);
  const wx = L.tip.x - L.handF.x, wy = L.tip.y - L.handF.y, wlen = Math.hypot(wx, wy) || 1;
  const wa = Math.atan2(wy, wx);
  g.save(); g.translate(L.handF.x, L.handF.y); g.rotate(wa);
  if (p.weapon === 'rifle') {
    plate(g, [[-H * 0.08, -H * 0.03], [wlen * 0.7, -H * 0.03], [wlen * 0.72, -H * 0.012], [wlen, -H * 0.012], [wlen, H * 0.012], [wlen * 0.55, H * 0.014], [wlen * 0.4, H * 0.05], [wlen * 0.3, H * 0.05], [wlen * 0.25, H * 0.02], [-H * 0.08, H * 0.03]], pal.metal, pal.line, lw);
    plate(g, [[wlen * 0.2, -H * 0.05], [wlen * 0.45, -H * 0.05], [wlen * 0.45, -H * 0.03], [wlen * 0.2, -H * 0.03]], pal.trim, pal.line, lw * 0.6);
  } else if (p.weapon === 'cannon') {
    plate(g, [[-H * 0.12, -H * 0.06], [wlen, -H * 0.035], [wlen, H * 0.035], [-H * 0.12, H * 0.06]], pal.metal, pal.line, lw);
    plate(g, [[wlen * 0.85, -H * 0.05], [wlen, -H * 0.05], [wlen, H * 0.05], [wlen * 0.85, H * 0.05]], pal.trim, pal.line, lw);
  } else if (p.weapon === 'blade') {
    const bg = g.createLinearGradient(0, -H * 0.03, 0, H * 0.03);
    bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.5, '#cfe8f0'); bg.addColorStop(1, '#7a98a8');
    plate(g, [[-H * 0.03, -H * 0.04], [H * 0.06, -H * 0.04], [H * 0.06, -H * 0.022], [wlen * 0.92, -H * 0.018], [wlen, 0], [wlen * 0.9, H * 0.024], [H * 0.06, H * 0.022], [H * 0.06, H * 0.04], [-H * 0.03, H * 0.04]], bg, pal.line, lw * 0.8);
  } else {
    g.beginPath(); g.arc(H * 0.02, 0, H * 0.065 * b, 0, Math.PI * 2); g.fillStyle = pal.trim; g.fill(); g.lineWidth = lw; g.strokeStyle = pal.line; g.stroke();
  }
  g.restore();
}

function drawShip(g: CanvasRenderingContext2D, L: number, H: number, pal: Pal, seed: number): void {
  const lw = Math.max(2, L * 0.002);
  const top = -H, keel = 0;
  const hull = g.createLinearGradient(0, top, 0, keel);
  hull.addColorStop(0, pal.light); hull.addColorStop(0.35, pal.main); hull.addColorStop(1, pal.dark);
  // hull: blunt stern on the left, a long prow to the right (facing right)
  plate(g, [
    [-L * 0.5, -H * 0.62], [-L * 0.44, -H * 0.7], [L * 0.2, -H * 0.66], [L * 0.42, -H * 0.55], [L * 0.5, -H * 0.42],
    [L * 0.38, -H * 0.26], [L * 0.1, -H * 0.12], [-L * 0.38, -H * 0.1], [-L * 0.5, -H * 0.22],
  ], hull, pal.line, lw);
  // lower keel and engines
  plate(g, [[-L * 0.36, -H * 0.1], [L * 0.08, -H * 0.12], [-L * 0.02, -H * 0.02], [-L * 0.3, -H * 0.01]], pal.dark, pal.line, lw);
  for (let i = 0; i < 3; i++) {
    const y = -H * (0.25 + i * 0.13);
    plate(g, [[-L * 0.52, y - H * 0.05], [-L * 0.46, y - H * 0.06], [-L * 0.46, y + H * 0.06], [-L * 0.52, y + H * 0.05]], pal.metal, pal.line, lw);
    const eg = g.createRadialGradient(-L * 0.53, y, 0, -L * 0.53, y, H * 0.08);
    eg.addColorStop(0, '#ffffff'); eg.addColorStop(0.4, pal.visor); eg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = eg; g.fillRect(-L * 0.62, y - H * 0.08, H * 0.16, H * 0.16);
  }
  // bridge tower
  plate(g, [[-L * 0.28, -H * 0.68], [-L * 0.24, -H * 0.96], [-L * 0.13, -H * 0.98], [-L * 0.1, -H * 0.67]], pal.trim, pal.line, lw);
  g.fillStyle = pal.visor;
  g.fillRect(-L * 0.235, -H * 0.93, L * 0.1, H * 0.025);
  // deck stripe, panel lines, windows
  g.strokeStyle = pal.line; g.lineWidth = lw * 0.6;
  for (let i = 0; i < 18; i++) { const x = -L * 0.45 + i * L * 0.05; g.beginPath(); g.moveTo(x, -H * 0.64); g.lineTo(x + L * 0.01, -H * 0.14); g.stroke(); }
  g.fillStyle = 'rgba(255,240,190,0.85)';
  for (let i = 0; i < 60; i++) {
    if (hash01(seed, i) < 0.45) continue;
    g.fillRect(-L * 0.42 + (i % 30) * L * 0.026, -H * (0.5 - Math.floor(i / 30) * 0.1), L * 0.008, H * 0.012);
  }
  plate(g, [[-L * 0.44, -H * 0.38], [L * 0.44, -H * 0.4], [L * 0.43, -H * 0.36], [-L * 0.44, -H * 0.34]], pal.trim, pal.line, lw * 0.5);
  // turrets along the deck (match rig sockets turret0..5)
  for (let i = 0; i < 6; i++) {
    const x = L * (0.36 - i * 0.12), y = -H * 0.74;
    g.beginPath(); g.ellipse(x, -H * 0.68, H * 0.06, H * 0.04, 0, Math.PI, 0); g.fillStyle = pal.metal; g.fill(); g.strokeStyle = pal.line; g.lineWidth = lw; g.stroke();
    plate(g, [[x, y - H * 0.012], [x + H * 0.16, y - H * 0.01], [x + H * 0.16, y + H * 0.01], [x, y + H * 0.014]], pal.metal, pal.line, lw * 0.6);
  }
}

export interface PlaceholderPose { tex: Texture; white: Texture; left: number; top: number; w: number; h: number }
/** Draws every pose for a machine on one side. Display px box is returned; textures are RES times larger. */
export function drawMachine(m: MachineDef, side: Side): Record<string, PlaceholderPose> {
  const seed = strSeed(m.id);
  const pal = palette(side, seed);
  const out: Record<string, PlaceholderPose> = {};
  if (isSetPiece(m)) {
    const L = shipLength(m), H = L * 0.3;
    const res = Math.min(1, 3000 / L);
    const [c, g] = canvas(L * res, H * 1.08 * res);
    g.scale(res, res); g.translate(L / 2, H);
    drawShip(g, L, H, pal, seed);
    const tex = Texture.from(c);
    const white = Texture.from(silhouette(c, c.width, c.height));
    for (const pose of POSES) out[pose] = { tex, white, left: -L / 2, top: -H, w: L, h: H * 1.08 };
    return out;
  }
  const p = proportions(m);
  for (const pose of POSES) {
    const L = layout(p, pose as PoseName);
    const box = layoutBox(p, L);
    const [c, g] = canvas(box.w * RES, box.h * RES);
    g.scale(RES, RES);
    g.translate(-box.left, -box.top);
    g.lineJoin = 'round';
    drawHumanoid(g, p, L, pal, false);
    out[pose] = { tex: Texture.from(c), white: Texture.from(silhouette(c, c.width, c.height)), ...box };
  }
  return out;
}

/** A bust portrait for a pilot without art: a lit silhouette on the series colour. */
export function drawPortrait(p: PilotDef, side: Side): Texture {
  const seed = strSeed(p.id);
  const [c, g] = canvas(320, 320);
  const series: Record<string, [string, string]> = { A: ['#2a3c4c', '#5a8aa8'], B: ['#4c2020', '#d86a3a'], C: ['#20283c', '#7a5ab8'], D: ['#101418', '#5af0c0'], X: ['#262a30', '#8890a0'] };
  const [bg0, bg1] = series[p.series] ?? ['#262a30', '#8890a0'];
  const gr = g.createLinearGradient(0, 0, 320, 320);
  gr.addColorStop(0, bg1); gr.addColorStop(1, bg0);
  g.fillStyle = gr; g.fillRect(0, 0, 320, 320);
  // cockpit light from the weapon side
  const lg = g.createRadialGradient(side === 'player' ? 300 : 20, 120, 10, side === 'player' ? 300 : 20, 120, 260);
  lg.addColorStop(0, 'rgba(255,255,255,0.35)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = lg; g.fillRect(0, 0, 320, 320);
  const skin = ['#e8c4a0', '#c8946a', '#8a5a3a', '#f0d8c0'][Math.floor(hash01(seed, 1) * 4)] as string;
  const hair = ['#1a1a20', '#6a3a1a', '#d8c070', '#a0a8b8', '#3a2a4a'][Math.floor(hash01(seed, 2) * 5)] as string;
  // shoulders (flight suit)
  g.fillStyle = side === 'player' ? '#1e3a44' : '#3a1e22';
  g.beginPath(); g.moveTo(30, 320); g.quadraticCurveTo(60, 220, 160, 215); g.quadraticCurveTo(260, 220, 290, 320); g.fill();
  g.fillStyle = side === 'player' ? '#e8e2cf' : '#d8c8b0';
  g.fillRect(140, 225, 40, 60);
  // neck and head
  g.fillStyle = skin; g.fillRect(140, 180, 40, 50);
  g.beginPath(); g.ellipse(160, 140, 56, 70, 0, 0, Math.PI * 2); g.fill();
  // shadow side
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath(); g.ellipse(side === 'player' ? 140 : 180, 145, 40, 66, 0, 0, Math.PI * 2); g.fill();
  // eyes
  g.fillStyle = '#1a1a1a';
  const ey = 138;
  g.fillRect(130, ey, 18, 5); g.fillRect(172, ey, 18, 5);
  g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(140, ey, 4, 2); g.fillRect(182, ey, 4, 2);
  // hair, seeded cut
  g.fillStyle = hair;
  g.beginPath(); g.ellipse(160, 100, 62, 40 + hash01(seed, 3) * 16, 0, Math.PI, 0); g.fill();
  const long = hash01(seed, 4);
  if (long > 0.5) { g.fillRect(96, 100, 18, 70 + long * 60); g.fillRect(206, 100, 18, 70 + long * 60); }
  g.beginPath(); g.moveTo(100, 105); g.lineTo(120 + hash01(seed, 5) * 40, 130); g.lineTo(150, 100); g.lineTo(190, 128); g.lineTo(222, 104); g.fill();
  // headset
  g.fillStyle = '#30343a'; g.fillRect(98, 132, 14, 34); g.fillRect(208, 132, 14, 34);
  return Texture.from(c);
}

// ---------- backdrops ----------
export interface BackdropArt {
  sky: Texture; far: Texture | null; mid: Texture | null; ground: Texture | null; fore: Texture | null;
  groundColor: number; ambient: number; space: boolean; sun: number;
}
interface BdPal { sky: [string, string, string]; far: string; mid: string; ground: [string, string]; fore: string; sun: string; kind: 'city' | 'forest' | 'sea' | 'hills' }
const BD: Record<string, BdPal> = {
  plains: { sky: ['#3a6ea8', '#8ab8d8', '#e8dcc0'], far: '#7a92a8', mid: '#55707a', ground: ['#7a7050', '#4a4434'], fore: '#1a1814', sun: '#fff0d0', kind: 'hills' },
  city: { sky: ['#4a5a70', '#9aa8b4', '#d8d0c0'], far: '#8a96a4', mid: '#4a5664', ground: ['#5c5a58', '#343230'], fore: '#141414', sun: '#fff4e0', kind: 'city' },
  forest: { sky: ['#3a6a90', '#90b8c8', '#dce4c8'], far: '#6a8a84', mid: '#2e4a36', ground: ['#4a5a30', '#2a3420'], fore: '#0e140c', sun: '#fff8d8', kind: 'forest' },
  sea: { sky: ['#2a5a90', '#7ab0d8', '#e0e8f0'], far: '#6a88a8', mid: '#2a4a6a', ground: ['#3a6888', '#1a3448'], fore: '#0a1418', sun: '#ffffff', kind: 'sea' },
  dusk: { sky: ['#2a2450', '#a04a5a', '#f0a060'], far: '#5a3a5a', mid: '#3a2438', ground: ['#4a3830', '#241a18'], fore: '#0e0a0a', sun: '#ffc080', kind: 'hills' },
  night: { sky: ['#06080e', '#141c30', '#2a3048'], far: '#1a2030', mid: '#10141e', ground: ['#22242a', '#101114'], fore: '#050506', sun: '#c0d0ff', kind: 'city' },
};
export function backdropPalette(id: string): BdPal {
  const key = Object.keys(BD).find((k) => id.includes(k));
  return BD[key ?? 'plains'] as BdPal;
}

/** A periodic height profile so strips tile seamlessly. */
function profile(seed: number, x: number, W: number, oct: number): number {
  let v = 0, amp = 1, f = 1;
  for (let o = 0; o < oct; o++) {
    v += amp * Math.sin((x / W) * Math.PI * 2 * f * (1 + Math.floor(hash01(seed, o) * 3)) + hash01(seed, o, 1) * 6.28);
    amp *= 0.5; f *= 2;
  }
  return v;
}

export function drawBackdrop(id: string, space: boolean): BackdropArt {
  const seed = strSeed(id);
  if (space) {
    const [sc, sg] = canvas(1024, 1024);
    const gr = sg.createLinearGradient(0, 0, 0, 1024);
    gr.addColorStop(0, '#02030a'); gr.addColorStop(0.6, '#070a1a'); gr.addColorStop(1, '#0e1028');
    sg.fillStyle = gr; sg.fillRect(0, 0, 1024, 1024);
    // nebula
    for (let i = 0; i < 6; i++) {
      const x = hash01(seed, i) * 1024, y = hash01(seed, i, 1) * 1024, r = 200 + hash01(seed, i, 2) * 300;
      const ng = sg.createRadialGradient(x, y, 0, x, y, r);
      ng.addColorStop(0, i % 2 ? 'rgba(90,60,160,0.18)' : 'rgba(40,110,160,0.15)'); ng.addColorStop(1, 'rgba(0,0,0,0)');
      sg.fillStyle = ng; sg.fillRect(0, 0, 1024, 1024);
    }
    for (let i = 0; i < 900; i++) {
      const x = hash01(seed, i, 3) * 1024, y = hash01(seed, i, 4) * 1024, b = hash01(seed, i, 5);
      sg.fillStyle = `rgba(255,255,255,${0.2 + b * 0.8})`;
      const s = b > 0.97 ? 2.4 : b > 0.85 ? 1.5 : 1;
      sg.fillRect(x, y, s, s);
    }
    // far: a planet limb
    const [fc, fg] = canvas(2048, 700);
    const pg = fg.createRadialGradient(1024, 1800, 1300, 1024, 1800, 1700);
    pg.addColorStop(0, '#3a6aa0'); pg.addColorStop(0.75, '#5a8ac0'); pg.addColorStop(0.9, '#a8d0f0'); pg.addColorStop(1, 'rgba(160,210,255,0)');
    fg.fillStyle = pg; fg.beginPath(); fg.arc(1024, 1800, 1700, 0, Math.PI * 2); fg.fill();
    // mid: debris chunks
    const [mc, mg] = canvas(2048, 500);
    for (let i = 0; i < 26; i++) {
      const x = hash01(seed, i, 6) * 2048, y = 120 + hash01(seed, i, 7) * 360, r = 8 + hash01(seed, i, 8) * 36;
      mg.fillStyle = '#2a2c34'; mg.beginPath();
      for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; const rr = r * (0.6 + 0.5 * hash01(seed, i * 7 + k, 9)); mg.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      mg.closePath(); mg.fill();
      mg.fillStyle = 'rgba(160,190,230,0.35)'; mg.fillRect(x - r * 0.3, y - r * 0.5, r * 0.5, r * 0.15);
    }
    return { sky: Texture.from(sc), far: Texture.from(fc), mid: Texture.from(mc), ground: null, fore: null, groundColor: 0x000000, ambient: 0xc8d4ff, space: true, sun: 0xd0e0ff };
  }
  const pal = backdropPalette(id);
  // sky: a tall gradient
  const [sc, sg] = canvas(8, 1024);
  const gr = sg.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, pal.sky[0]); gr.addColorStop(0.62, pal.sky[1]); gr.addColorStop(1, pal.sky[2]);
  sg.fillStyle = gr; sg.fillRect(0, 0, 8, 1024);
  // far: mountains in haze
  const W = 2048;
  const [fc, fg] = canvas(W, 420);
  for (let layer = 0; layer < 2; layer++) {
    fg.fillStyle = layer === 0 ? pal.far : pal.mid;
    fg.globalAlpha = layer === 0 ? 0.55 : 0.75;
    fg.beginPath(); fg.moveTo(0, 420);
    for (let x = 0; x <= W; x += 8) fg.lineTo(x, 300 - layer * 40 - (profile(seed + layer, x, W, 4) * 0.5 + 0.5) * (220 - layer * 90));
    fg.lineTo(W, 420); fg.closePath(); fg.fill();
  }
  fg.globalAlpha = 1;
  // mid: the object of known size (buildings, trees or a coastline)
  const [mc, mg] = canvas(W, 440);
  if (pal.kind === 'city') {
    let x = 0, i = 0;
    while (x < W) {
      const bw = 60 + hash01(seed, i) * 110, bh = 120 + hash01(seed, i, 1) * 280;
      mg.fillStyle = pal.mid; mg.fillRect(x, 440 - bh, bw - 6, bh);
      mg.fillStyle = 'rgba(255,230,160,0.55)';
      for (let wy = 440 - bh + 14; wy < 430; wy += 18) for (let wx = x + 8; wx < x + bw - 16; wx += 14) if (hash01(seed, Math.floor(wx), Math.floor(wy)) > 0.62) mg.fillRect(wx, wy, 6, 8);
      if (hash01(seed, i, 3) > 0.7) { mg.fillStyle = pal.mid; mg.fillRect(x + bw * 0.4, 440 - bh - 40, 4, 40); }
      x += bw; i++;
    }
  } else if (pal.kind === 'forest' || pal.kind === 'hills') {
    mg.fillStyle = pal.mid;
    mg.beginPath(); mg.moveTo(0, 440);
    for (let x = 0; x <= W; x += 8) mg.lineTo(x, 360 - (profile(seed + 5, x, W, 3) * 0.5 + 0.5) * 120);
    mg.lineTo(W, 440); mg.closePath(); mg.fill();
    // a tree line: known scale
    for (let i = 0; i < 160; i++) {
      const x = (i / 160) * W + hash01(seed, i) * 10, base = 362 - (profile(seed + 5, x, W, 3) * 0.5 + 0.5) * 120;
      const th = (pal.kind === 'forest' ? 50 : 26) + hash01(seed, i, 1) * 30;
      mg.beginPath(); mg.moveTo(x - th * 0.3, base + 4); mg.lineTo(x, base - th); mg.lineTo(x + th * 0.3, base + 4); mg.fill();
    }
    // pylons for scale on open plains
    if (pal.kind === 'hills') {
      mg.strokeStyle = pal.mid; mg.lineWidth = 3;
      for (let i = 0; i < 4; i++) { const x = 200 + i * 500; mg.beginPath(); mg.moveTo(x - 20, 300); mg.lineTo(x, 170); mg.lineTo(x + 20, 300); mg.moveTo(x - 26, 200); mg.lineTo(x + 26, 200); mg.stroke(); }
    }
  } else {
    mg.fillStyle = pal.mid; mg.fillRect(0, 380, W, 60);
    for (let i = 0; i < 40; i++) { mg.fillStyle = 'rgba(255,255,255,0.25)'; mg.fillRect(hash01(seed, i) * W, 384 + hash01(seed, i, 1) * 50, 30 + hash01(seed, i, 2) * 60, 2); }
  }
  // ground strip
  const [gc, gg] = canvas(1024, 448);
  const ggr = gg.createLinearGradient(0, 0, 0, 448);
  ggr.addColorStop(0, pal.ground[0]); ggr.addColorStop(1, pal.ground[1]);
  gg.fillStyle = ggr; gg.fillRect(0, 0, 1024, 448);
  for (let i = 0; i < 220; i++) {
    const y = Math.pow(hash01(seed, i, 4), 1.6) * 448, x = hash01(seed, i, 5) * 1024;
    gg.fillStyle = `rgba(0,0,0,${0.08 + hash01(seed, i, 6) * 0.12})`;
    gg.fillRect(x, y, 10 + (y / 448) * 90, 2 + (y / 448) * 5);
  }
  gg.fillStyle = 'rgba(255,255,255,0.12)'; gg.fillRect(0, 0, 1024, 3);
  // fore: dark rubble silhouettes, sparse
  const [oc, og] = canvas(W, 260);
  og.fillStyle = pal.fore;
  for (let i = 0; i < 7; i++) {
    const x = hash01(seed, i, 7) * W, w = 80 + hash01(seed, i, 8) * 180, h = 40 + hash01(seed, i, 9) * 120;
    og.beginPath(); og.moveTo(x - w / 2, 260);
    for (let k = 0; k <= 6; k++) og.lineTo(x - w / 2 + (k / 6) * w, 260 - h * Math.sin((k / 6) * Math.PI) * (0.6 + 0.4 * hash01(seed, i * 6 + k, 10)));
    og.lineTo(x + w / 2, 260); og.closePath(); og.fill();
  }
  const hexn = (s: string) => parseInt(s.replace('#', ''), 16);
  return {
    sky: Texture.from(sc), far: Texture.from(fc), mid: Texture.from(mc), ground: Texture.from(gc), fore: Texture.from(oc),
    groundColor: hexn(pal.ground[0]), ambient: 0xffffff, space: false, sun: hexn(pal.sun),
  };
}
