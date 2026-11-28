// Shared plain-data types for the battle scene. No PixiJS here: the builder, director, timeline and
// sequences compile to these structures and run under Vitest in Node (docs/spec/20-scene.md SCN-2).
import type { Beat, BeatKind, Env, Id, MachineDef, PilotDef, Side, WeaponDef } from '../engine/types';
import type { LineKind } from '../data/lines';

export type Ease =
  | 'linear' | 'in' | 'out' | 'inOut'
  | 'inCubic' | 'outCubic' | 'inOutCubic'
  | 'inQuart' | 'outQuart' | 'inOutQuart'
  | 'inExpo' | 'outExpo' | 'inOutExpo'
  | 'inBack' | 'outBack' | 'outElastic' | 'step';

export interface Point { x: number; y: number }
/** A named attach point on an actor, resolved every frame against the actor's current transform. */
export interface SocketRef { actor: Id; socket: string; dx?: number; dy?: number }
export type Where = Point | SocketRef;
export const isSocket = (w: Where): w is SocketRef => (w as SocketRef).actor !== undefined;

/** Pose box of one pose, in display pixels at zoom 1, relative to the feet, drawn facing right. */
export interface PoseBox { w: number; h: number; /** left/top of the box relative to the feet point */ left: number; top: number; sockets: Record<string, Point> }
export interface ActorRig { heightPx: number; widthPx: number; set: boolean; poses: Record<string, PoseBox> }

export interface ActorRef {
  id: Id;
  machine: MachineDef;
  pilot: PilotDef;
  side: Side;
  /** 1 faces and attacks to the right (player side), -1 to the left. */
  dir: 1 | -1;
  restX: number;
  restY: number;
  heightPx: number;
  widthPx: number;
  env: Env;
  /** Hovers (air or space): slow bob, no dust at the feet. */
  hover: boolean;
  /** Carrier-class set piece: only part of it is ever in frame. */
  set: boolean;
  /** Sub-pilots aboard (bridge crew for carriers), for chain-of-command cut-ins. */
  crew: PilotDef[];
}

export const NUM_PROPS = ['x', 'y', 'scaleX', 'scaleY', 'rot', 'alpha', 'flash', 'tint', 'blurX', 'ghost', 'shadow', 'bob', 'cut', 'glow'] as const;
export type NumProp = (typeof NUM_PROPS)[number];
export interface ActorProps {
  x: number; y: number; scaleX: number; scaleY: number; rot: number; alpha: number;
  /** 0..1 white flash. */ flash: number;
  /** 0xRRGGBB multiply tint. */ tint: number;
  /** Horizontal motion blur strength in px. */ blurX: number;
  /** 0..1 afterimage trail. */ ghost: number;
  /** 0..1 ground shadow strength. */ shadow: number;
  /** Hover bob amplitude in px. */ bob: number;
  /** Separation of the two halves of a cut-through kill, in px. */ cut: number;
  /** 0..1 inner glow (charge, core ignition). */ glow: number;
  z: 'back' | 'front';
}
export const PROP_DEFAULTS: Omit<ActorProps, 'x' | 'y' | 'z'> = {
  scaleX: 1, scaleY: 1, rot: 0, alpha: 1, flash: 0, tint: 0xffffff, blurX: 0, ghost: 0, shadow: 1, bob: 0, cut: 0, glow: 0,
};

export type FxName =
  | 'muzzle' | 'tracer' | 'beam' | 'missile' | 'slash' | 'thrust' | 'explosion' | 'spark' | 'dust'
  | 'shockwave' | 'charge' | 'barrier' | 'thruster' | 'lightning' | 'ring' | 'cable' | 'ink' | 'smoke'
  | 'debris' | 'glitch' | 'crescent';
export const FX_NAMES: FxName[] = ['muzzle', 'tracer', 'beam', 'missile', 'slash', 'thrust', 'explosion', 'spark', 'dust', 'shockwave',
  'charge', 'barrier', 'thruster', 'lightning', 'ring', 'cable', 'ink', 'smoke', 'debris', 'glitch', 'crescent'];

export interface FxOpts {
  at?: Where;
  to?: Where;
  /** World seconds. Defaults per effect. */
  dur?: number;
  color?: string;
  /** Secondary colour (sheath, edge, smoke). */
  color2?: string;
  scale?: number;
  layer?: 'back' | 'front';
  seed?: number;
  /** Rounds, missiles, arcs, rings, chunks. */
  count?: number;
  size?: 'small' | 'medium' | 'large';
  /** Projectiles fly past the target instead of ending on it. */
  miss?: boolean;
  /** Barrier shatters. */
  break?: boolean;
  /** Direction in radians (slash arc centre, spark spray, thruster nozzle). */
  angle?: number;
  /** Horizontal direction +1 / -1. */
  dir?: number;
  /** Angular sweep (slash) or spread (tracer, spark). */
  spread?: number;
  /** Radius (slash arc, barrier, ring). */
  radius?: number;
  /** Beam or ribbon width. */
  width?: number;
  /** Seconds between rounds or launches. */
  interval?: number;
  /** Travel time of a projectile, seconds. */
  travel?: number;
  /** Thruster throttle keys [tLocal, value 0..1]. */
  throttle?: [number, number][];
  /** Ink path points (world, relative to `at`). */
  path?: Point[];
  /** Ground effect (squashed ring, puffs). */
  ground?: boolean;
  /** Strength 0..1 for screen-space or distortion effects. */
  strength?: number;
  /** Values over the effect's local time, as [tLocal, value] keys (linear between keys):
   *  cable: slack 0..1 (droop), vib px (vibration amplitude), retract 0..1 (reeled back to the source);
   *  crescent: rad (radius multiplier), alpha; beam: width multiplier. */
  curve?: Record<string, [number, number][]>;
  /** Run on output time instead of world time (hit-stop and slow motion do not touch it). */
  clock?: 'output';
  /** Ink: world seconds the stroke hangs before it bursts. */
  hang?: number;
}

export interface NumKey { t0: number; t1: number; from: number; to: number; ease: Ease }
export interface NumTrack { base: number; keys: NumKey[]; color: boolean }
export interface StepTrack<T> { base: T; times: number[]; values: T[] }

export interface ActorTracks {
  ref: ActorRef;
  rig: ActorRig;
  num: Record<NumProp, NumTrack>;
  pose: StepTrack<string>;
  z: StepTrack<'back' | 'front'>;
}

export interface CamFollow { t0: number; t1: number; actor: Id; lag: number; dx: number; dy: number; zoom: number | null }
export interface ShakeEv { t0: number; dur: number; amp: number; freq: number; decay: boolean; seed: number }
export interface FxInst { id: number; name: FxName; t0: number; /** fx-world time of t0 */ w0: number; dur: number; /** output time when it ends */ t1: number; opts: FxOpts; seed: number; layer: 'back' | 'front' }

export type OverlayKind = 'cutin' | 'title' | 'speed' | 'focus' | 'bubble' | 'caption' | 'number' | 'card' | 'plate' | 'counter';
export interface CutinData { pilot: Id; name: string; series: string; side: Side; expr: string; from: 'left' | 'right'; text: string | null; big: boolean; slot: number; slots: number }
export interface OverlayInst {
  kind: OverlayKind; t0: number; dur: number; seed: number;
  cutin?: CutinData;
  title?: { text: string; series: 'A' | 'B' | 'C' | 'D' | 'X' };
  lines?: { dir: number; strength: number; color: string; target: Where | null };
  bubble?: { actor: Id; text: string; speaker: string };
  number?: { actor: Id; text: string; crit: boolean; label: boolean; color: string };
  card?: { lines: string[] };
  plate?: { side: Side; text: string };
  counter?: { value: number; label: string };
}

export interface FlashEv { t0: number; dur: number; color: string; peak: number }
export interface ImpactEv { t0: number; dur: number; accent: string; invert: boolean; /** reduced-flash: a held desaturated frame */ desat: boolean }
export interface PulseEv { t0: number; dur: number; amount: number; at: Where }

export interface HudUnit {
  id: Id; side: Side; machine: string; pilot: string; maxHp: number;
  /** 0..1, drains smoothly */ hpBar: NumTrack;
  /** 0..1, the trailing chunk */ hpLag: NumTrack;
  /** Only engine numbers (SCN-7). */ hpNum: StepTrack<number>;
  fervor: StepTrack<number>;
  /** 1 while this unit is the one shown for its side. */ shown: StepTrack<number>;
}
export interface HudTracks { alpha: NumTrack; units: HudUnit[]; plates: { player: StepTrack<string>; enemy: StepTrack<string> } }

export interface WarpData { ts: number[]; ws: number[]; rates: number[] }

export interface AudioCueT { t: number; kind: 'sfx' | 'voice' | 'music'; name: string; args?: Record<string, unknown> }

export interface ClipData {
  duration: number;
  marks: Record<string, number>;
  actors: ActorTracks[];
  cam: { x: NumTrack; y: NumTrack; zoom: NumTrack; rot: NumTrack };
  follows: CamFollow[];
  shakes: ShakeEv[];
  fx: FxInst[];
  overlays: OverlayInst[];
  screen: { letterbox: NumTrack; darken: NumTrack; fade: NumTrack; black: NumTrack; flashes: FlashEv[]; impacts: ImpactEv[]; blur: PulseEv[] };
  hud: HudTracks;
  cues: AudioCueT[];
  /** Actors (hit-stop freezes them completely). */
  warpA: WarpData;
  /** World effects (hit-stop leaves them a little life). */
  warpF: WarpData;
  stage: { env: 'earth' | 'space'; air: boolean; backdrop: string };
  shakeScale: number;
  reducedFlash: boolean;
  /** Pose playback stepped at 12 fps (the drawn, held look). */
  stepped: boolean;
}

// ---------- sequence context ----------
export type Outcome = 'hit' | 'miss' | 'guarded' | 'barrier';
export interface SeqCtx {
  att: ActorRef; def: ActorRef; partners: ActorRef[];
  weapon: WeaponDef; beat: Beat; kind: BeatKind;
  outcome: Outcome; kill: boolean; crit: boolean;
  length: 'full' | 'short'; reducedFlash: boolean; env: Env; dist: number;
  rand(): number;
  line(kind: LineKind): string | null;
  defLine(kind: LineKind): string | null;
  /** A line for any pilot in the scene (partners, crew), with this weapon and matchup. */
  lineOf(pilot: PilotDef, kind: LineKind): string | null;
  /** beat.damage / beat.maxHp, 0..1 */
  ratio: number;
  /** Alternate camera take chosen for this run (0-based). */
  take: number;
  /** Weapon colour from its tags and the attacker's side. */
  color: string;
  color2: string;
  /** Extra struck units of an area attack (the director stages their cuts after the sequence). */
  area: ActorRef[];
}
export type SeqTier = 'standard' | 'heavy' | 'signature' | 'partner' | 'combination' | 'carrier';
export const TIER_BOUNDS: Record<SeqTier, { full: [number, number]; short: [number, number] }> = {
  standard: { full: [5, 8], short: [1.5, 3] },
  heavy: { full: [9, 14], short: [2.2, 4.2] },
  signature: { full: [16, 26], short: [4, 6.5] },
  partner: { full: [14, 20], short: [4, 6.5] },
  combination: { full: [24, 40], short: [6, 9] },
  /** The firing part of a carrier area weapon, before the director's cuts to struck units. */
  carrier: { full: [12, 17], short: [3, 6.5] },
};
