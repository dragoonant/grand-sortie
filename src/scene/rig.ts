// Actor rigs: display height, pose boxes, pose fallbacks and sockets (docs/spec/20-scene.md sections 1-2).
// Pure: the placeholder geometry lives here so sockets are known without a canvas; placeholder.ts draws it.
import type { Manifest, PoseArt, UnitSet } from '../assets/manifest';
import type { MachineDef } from '../engine/types';
import { hash01, strSeed } from './timeline';
import type { ActorRig, Point, PoseBox } from './types';

export const POSES = ['idle', 'ready', 'strike', 'fire', 'hit', 'guard', 'special', 'down'] as const;
export type PoseName = (typeof POSES)[number];
const FALLBACK: Record<string, string[]> = {
  idle: ['idle'],
  ready: ['ready', 'idle'],
  strike: ['strike', 'ready', 'idle'],
  fire: ['fire', 'ready', 'idle'],
  special: ['special', 'strike', 'ready', 'idle'],
  hit: ['hit', 'idle'],
  guard: ['guard', 'ready', 'idle'],
  down: ['down', 'hit', 'idle'],
};
/** The pose actually drawn for a requested pose, following the spec's fallback chain. */
export function resolvePose(available: (p: string) => boolean, pose: string): string {
  const chain = FALLBACK[pose] ?? [pose, 'idle'];
  for (const p of chain) if (available(p)) return p;
  return 'idle';
}

/** Display height in px at zoom 1: 18 m is 300 px, 50 m about 460 px. */
export const heightPx = (heightM: number): number => 300 * Math.pow(Math.max(1, heightM) / 18, 0.42);
/** Carriers are staged as set pieces: long hulls, only part of them in frame. */
export const isSetPiece = (m: MachineDef): boolean => m.size === 'XL';
export const shipLength = (m: MachineDef): number => Math.min(3600, heightPx(m.heightM) * 2.6);

/** Default sockets from the pose box (spec section 2), in box-relative display px, drawn facing right. */
export function defaultSockets(box: { w: number; h: number; left: number; top: number }): Record<string, Point> {
  const at = (ax: number, up: number): Point => ({ x: box.left + box.w * ax, y: box.top + box.h * (1 - up) });
  return { muzzle: at(0.78, 0.48), core: at(0.5, 0.55), hand: at(0.7, 0.45), head: at(0.5, 0.88), back: at(0.22, 0.6), feet: { x: 0, y: 0 } };
}

/** Rig from a real unit set in the manifest. */
export function rigFromSet(m: MachineDef, set: UnitSet): ActorRig {
  const H = isSetPiece(m) ? shipLength(m) * 0.3 : heightPx(m.heightM);
  const idle = set.poses.idle ?? Object.values(set.poses)[0];
  const scale = idle ? H / idle.h : 1;
  const mirror = set.faces === 'left' ? -1 : 1;
  const poses: Record<string, PoseBox> = {};
  for (const [name, art] of Object.entries(set.poses)) {
    const box = boxFromArt(art, scale, mirror);
    // carriers: a gun line along the upper hull, bow (facing side) first, unless the art names its turrets
    if (isSetPiece(m)) {
      for (let i = 0; i < 6; i++) box.sockets[`turret${i}`] ??= { x: box.left + box.w * (0.8 - i * 0.12), y: box.top + box.h * 0.22 };
      // the keel gun sits under the bow
      box.sockets.keel ??= { x: box.left + box.w * 0.86, y: box.top + box.h * 0.8 };
    }
    poses[name] = box;
  }
  const w = idle ? idle.w * scale : H * 0.5;
  return { heightPx: H, widthPx: w, set: isSetPiece(m), poses };
}
function boxFromArt(art: PoseArt, scale: number, mirror: number): PoseBox {
  const w = art.w * scale, h = art.h * scale;
  const left = mirror === 1 ? -art.feet[0] * scale : -(art.w - art.feet[0]) * scale;
  const top = -art.feet[1] * scale;
  const box = { w, h, left, top };
  const sockets = defaultSockets(box);
  if (art.sockets) {
    for (const [k, [sx, sy]] of Object.entries(art.sockets)) {
      sockets[k] = { x: mirror * (sx - art.feet[0]) * scale, y: (sy - art.feet[1]) * scale };
    }
  }
  return { ...box, sockets };
}

// ---------- placeholder geometry ----------
export interface PoseParams { lean: number; front: number; back: number; stance: number; crouch: number; head: number }
export const POSE_PARAMS: Record<PoseName, PoseParams> = {
  idle: { lean: 0.03, front: 0.35, back: -0.12, stance: 0.14, crouch: 0.02, head: 0 },
  ready: { lean: 0.12, front: 1.15, back: 0.5, stance: 0.22, crouch: 0.08, head: 0.05 },
  strike: { lean: 0.26, front: 1.7, back: -0.7, stance: 0.34, crouch: 0.12, head: 0.08 },
  fire: { lean: 0.05, front: 1.57, back: 1.25, stance: 0.2, crouch: 0.05, head: 0.02 },
  hit: { lean: -0.3, front: 0.15, back: -0.95, stance: 0.16, crouch: 0.06, head: -0.35 },
  guard: { lean: 0.12, front: 2.35, back: 1.95, stance: 0.2, crouch: 0.13, head: 0.12 },
  special: { lean: -0.1, front: 2.85, back: -1.5, stance: 0.3, crouch: 0.06, head: -0.12 },
  down: { lean: 0.55, front: 0.05, back: -0.25, stance: 0.26, crouch: 0.34, head: 0.4 },
};

export type WeaponKind = 'rifle' | 'blade' | 'fist' | 'cannon';
export interface Proportions {
  H: number; head: number; torso: number; leg: number; arm: number; shoulder: number; bulk: number;
  weapon: WeaponKind; pods: boolean; wings: boolean; horns: number; seed: number;
}
export function proportions(m: MachineDef): Proportions {
  const seed = strSeed(m.id);
  const r = (i: number) => hash01(seed, i);
  const tags = new Set(m.weapons.flatMap((w) => w.tags));
  const kinds = m.weapons.map((w) => w.kind);
  const weapon: WeaponKind = tags.has('blade') ? 'blade' : m.weapons.some((w) => w.tier === 'heavy' && w.kind === 'ranged' && !w.tags.includes('missile')) && r(9) > 0.4
    ? 'cannon' : kinds.includes('ranged') ? 'rifle' : 'fist';
  const H = heightPx(m.heightM);
  const giant = m.heightM >= 35;
  return {
    H, seed, weapon,
    head: H * (0.1 + 0.03 * r(1)) * (giant ? 0.85 : 1),
    torso: H * (0.25 + 0.05 * r(2)),
    leg: H * (0.43 + 0.05 * r(3)),
    arm: H * (0.3 + 0.05 * r(4)),
    shoulder: H * (0.13 + 0.07 * r(5)) * (giant ? 1.25 : 1),
    bulk: 0.8 + 0.5 * r(6) + (giant ? 0.35 : 0),
    pods: tags.has('missile'),
    wings: m.flying || r(7) > 0.7,
    horns: Math.floor(r(8) * 3),
  };
}

export interface Layout {
  hip: Point; neck: Point; headC: Point;
  shF: Point; shB: Point; elF: Point; elB: Point; handF: Point; handB: Point;
  kneeF: Point; kneeB: Point; footF: Point; footB: Point;
  tip: Point; lean: number; front: number; back: number; head: number;
}
const rotv = (x: number, y: number, a: number): Point => ({ x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) });
const add = (a: Point, b: Point): Point => ({ x: a.x + b.x, y: a.y + b.y });
/** Direction of a limb angle: 0 straight down, PI/2 forward (facing), PI up. */
const limb = (a: number, len: number): Point => ({ x: Math.sin(a) * len, y: Math.cos(a) * len });

export function layout(p: Proportions, pose: PoseName): Layout {
  const q = POSE_PARAMS[pose];
  const legY = p.leg * (1 - q.crouch);
  const half = p.H * q.stance * 0.5;
  const footF = { x: half, y: 0 };
  const footB = { x: -half, y: 0 };
  const hip = { x: q.lean * p.H * 0.1, y: -legY };
  const kneeOut = p.leg * (0.08 + q.crouch * 0.6);
  const kneeF = { x: (hip.x + footF.x) / 2 + kneeOut, y: hip.y / 2 };
  const kneeB = { x: (hip.x + footB.x) / 2 + kneeOut * 0.7, y: hip.y / 2 };
  const neck = add(hip, rotv(0, -p.torso, q.lean));
  const headC = add(neck, rotv(0, -p.head * 0.85, q.lean + q.head));
  const shOff = rotv(p.shoulder * 0.45, p.torso * 0.08, q.lean);
  const shF = add(neck, shOff);
  const shB = add(neck, { x: -shOff.x * 0.6, y: shOff.y });
  const elF = add(shF, limb(q.front + q.lean * 0.5, p.arm * 0.5));
  const handF = add(elF, limb(q.front + q.lean * 0.5 + 0.25, p.arm * 0.52));
  const elB = add(shB, limb(q.back + q.lean * 0.5, p.arm * 0.5));
  const handB = add(elB, limb(q.back + q.lean * 0.5 + 0.2, p.arm * 0.5));
  const wl = p.weapon === 'blade' ? p.H * 0.55 : p.weapon === 'cannon' ? p.H * 0.48 : p.weapon === 'rifle' ? p.H * 0.36 : p.H * 0.04;
  const tip = add(handF, limb(q.front + q.lean * 0.5 + 0.25, wl));
  return { hip, neck, headC, shF, shB, elF, elB, handF, handB, kneeF, kneeB, footF, footB, tip, lean: q.lean, front: q.front, back: q.back, head: q.head };
}

/** Box (display px, feet-relative, facing right) of a placeholder pose, with a margin for strokes. */
export function layoutBox(p: Proportions, L: Layout): { left: number; top: number; w: number; h: number } {
  const pts = [L.hip, L.neck, L.headC, L.shF, L.shB, L.elF, L.elB, L.handF, L.handB, L.kneeF, L.kneeB, L.footF, L.footB, L.tip];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const q of pts) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
  const m = p.H * 0.16 * p.bulk;
  x0 -= m + (p.wings ? p.H * 0.12 : 0); x1 += m; y0 -= m + p.head * 0.8; y1 = Math.max(y1, 0) + p.H * 0.04;
  return { left: Math.floor(x0), top: Math.floor(y0), w: Math.ceil(x1 - x0), h: Math.ceil(y1 - y0) };
}

export function placeholderRig(m: MachineDef): ActorRig {
  if (isSetPiece(m)) {
    const L = shipLength(m);
    const H = L * 0.3;
    const box = { left: -L / 2, top: -H, w: L, h: H * 1.08 };
    const sockets: Record<string, Point> = {
      ...defaultSockets(box),
      muzzle: { x: L * 0.47, y: -H * 0.42 },
      core: { x: 0, y: -H * 0.5 },
      head: { x: -L * 0.2, y: -H * 0.95 },
      back: { x: -L * 0.45, y: -H * 0.45 },
      hand: { x: L * 0.3, y: -H * 0.55 },
    };
    for (let i = 0; i < 6; i++) sockets[`turret${i}`] = { x: L * (0.36 - i * 0.12), y: -H * 0.74 };
    sockets.keel = { x: L * 0.42, y: -H * 0.2 };
    const poses: Record<string, PoseBox> = {};
    for (const pose of POSES) poses[pose] = { ...box, sockets };
    return { heightPx: H, widthPx: L, set: true, poses };
  }
  const p = proportions(m);
  const poses: Record<string, PoseBox> = {};
  for (const pose of POSES) {
    const L = layout(p, pose);
    const box = layoutBox(p, L);
    const sockets: Record<string, Point> = {
      muzzle: L.tip,
      hand: L.handF,
      core: { x: (L.hip.x + L.neck.x) / 2, y: (L.hip.y + L.neck.y) / 2 },
      head: L.headC,
      back: { x: L.neck.x - p.shoulder * 0.55, y: L.neck.y + p.torso * 0.25 },
      feet: { x: 0, y: 0 },
      handB: L.handB,
      front: { x: L.neck.x + p.shoulder * 0.6, y: (L.hip.y + L.neck.y) / 2 },
    };
    poses[pose] = { ...box, sockets };
  }
  return { heightPx: p.H, widthPx: p.H * 0.5 * p.bulk, set: false, poses };
}

/** Rig for a machine: the manifest's unit set when present, else the placeholder geometry. */
export function rigFor(m: MachineDef, manifest: Manifest | null): ActorRig {
  const set = manifest?.units[m.art];
  return set && set.poses.idle ? rigFromSet(m, set) : placeholderRig(m);
}

/** Socket position (display px, feet-relative, facing right) for a pose, with fallbacks. */
export function socketLocal(rig: ActorRig, pose: string, name: string): Point {
  const p = resolvePose((k) => rig.poses[k] !== undefined, pose);
  const box = rig.poses[p] ?? rig.poses.idle;
  if (!box) return { x: 0, y: -rig.heightPx * 0.5 };
  return box.sockets[name] ?? box.sockets.core ?? { x: 0, y: -rig.heightPx * 0.5 };
}
