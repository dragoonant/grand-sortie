// The authoring API (docs/spec/20-scene.md section 4). A sequence is `(b: Builder, c: SeqCtx) => void`;
// it only schedules. Everything compiles to plain track data (types.ts); no PixiJS here.
//
// Time rules:
// - The cursor is output time. Only `wait`, `tween`, `hitstop` and `par` move it (plus `at`).
// - Actor keys and world fx are re-timed by the time-warp: a hit-stop freezes them (fx keep a little life),
//   a slow-motion window slows whatever is moving across it. Keys keep their authored output times as
//   landmarks, so a dash tweened from rest to contact across a slowmo window ramps down into the contact.
// - Camera moves, shake and the overlay run on output time.
import type { Id, PilotDef, Side } from '../engine/types';
import {
  compileNum, compileStep, compileWarp, evalNum, unwarpTime, warpTime,
  type NumOp, type StepOp, type WarpOp,
} from './timeline';
import {
  NUM_PROPS, PROP_DEFAULTS, isSocket,
  type ActorProps, type ActorRef, type ActorRig, type ActorTracks, type AudioCueT, type CamFollow, type ClipData, type Ease,
  type FlashEv, type FxName, type FxOpts, type FxInst, type HudUnit, type ImpactEv, type NumProp, type OverlayInst, type Point,
  type PulseEv, type ShakeEv, type SocketRef, type Where,
} from './types';
import { socketLocal } from './rig';

export type { Ease, FxName, FxOpts };

interface ActorStore {
  ref: ActorRef; rig: ActorRig; init: Record<NumProp, number>; initZ: 'back' | 'front'; initPose: string;
  num: Record<NumProp, NumOp[]>; pose: StepOp<string>[]; z: StepOp<'back' | 'front'>[];
}
interface HudStore {
  id: Id; side: Side; machine: string; pilot: string; maxHp: number; hp: number; fervor: number;
  bar: NumOp[]; lag: NumOp[]; num: StepOp<number>[]; fer: StepOp<number>[]; shown: StepOp<number>[]; initShown: number;
}
export interface BeatClock { bpm: number; firstDownbeat: number }

export class BuildStore {
  seq = 0;
  maxT = 0;
  endT: number | null = null;
  actors = new Map<Id, ActorStore>();
  cam = { x: [] as NumOp[], y: [] as NumOp[], zoom: [] as NumOp[], rot: [] as NumOp[] };
  camInit = { x: 0, y: -170, zoom: 1, rot: 0 };
  follows: CamFollow[] = [];
  shakes: ShakeEv[] = [];
  warp: WarpOp[] = [];
  fx: { name: FxName; t0: number; opts: FxOpts; seed: number; layer: 'back' | 'front' }[] = [];
  overlays: OverlayInst[] = [];
  letterbox: NumOp[] = [];
  darken: NumOp[] = [];
  black: NumOp[] = [];
  /** Theme bpm by music id, so a theme takeover sets the beat clock for beatLock. */
  themeBpm: (id: string) => number | undefined = () => undefined;
  fade: NumOp[] = [];
  letterboxInit = 0.45;
  flashes: FlashEv[] = [];
  impacts: ImpactEv[] = [];
  blur: PulseEv[] = [];
  hud = new Map<Id, HudStore>();
  hudAlpha: NumOp[] = [];
  plates = { player: [] as StepOp<string>[], enemy: [] as StepOp<string>[] };
  cues: AudioCueT[] = [];
  marks: Record<string, number> = {};
  overlaySeed = 1;
  hudStart = new Map<Id, { hp: number; fer: number }>();
  constructor(
    public rand: () => number,
    public opts: { reducedFlash: boolean; shake: number; stepped?: boolean },
    public stage: ClipData['stage'],
    public beatClock: BeatClock | null = null,
    public voiceKey: (pilot: Id, text: string) => string | null = () => null,
  ) {}

  addActor(ref: ActorRef, rig: ActorRig, init: Partial<ActorProps> & { pose?: string } = {}): void {
    const num = {} as Record<NumProp, NumOp[]>;
    const vals = {} as Record<NumProp, number>;
    for (const p of NUM_PROPS) {
      num[p] = [];
      const d = p === 'x' ? ref.restX : p === 'y' ? ref.restY : (PROP_DEFAULTS as Record<string, number>)[p] ?? 0;
      vals[p] = (init as Record<string, number | undefined>)[p] ?? d;
    }
    if (ref.hover && init.bob === undefined) vals.bob = 7;
    this.actors.set(ref.id, { ref, rig, init: vals, initZ: init.z ?? 'front', initPose: init.pose ?? 'idle', num, pose: [], z: [] });
  }
  addHud(u: { id: Id; side: Side; machine: string; pilot: string; maxHp: number; hp: number; fervor: number; shown: boolean }): void {
    this.hud.set(u.id, { ...u, bar: [], lag: [], num: [], fer: [], shown: [], initShown: u.shown ? 1 : 0 });
  }
  bump(t: number): void { if (t > this.maxT) this.maxT = t; }
  nextSeq(): number { return this.seq++; }
}

/** Default world duration of an effect. */
export function fxDuration(name: FxName, o: FxOpts): number {
  if (o.dur !== undefined) return o.dur;
  const n = o.count ?? 1;
  switch (name) {
    case 'muzzle': return 0.16;
    case 'tracer': return (n - 1) * (o.interval ?? 0.09) + (o.travel ?? 0.16) + 0.12;
    case 'beam': return 1.2;
    case 'missile': return (n - 1) * (o.interval ?? 0.07) + (o.travel ?? 0.9) + 0.9;
    case 'slash': return 0.5;
    case 'thrust': return 0.4;
    case 'explosion': return o.size === 'large' ? 2.4 : o.size === 'small' ? 1.0 : 1.6;
    case 'spark': return 0.65;
    case 'dust': return 1.1;
    case 'shockwave': return 0.8;
    case 'charge': return 1.0;
    case 'barrier': return 0.9;
    case 'thruster': return 1.0;
    case 'lightning': return 0.6;
    case 'ring': return 1.3;
    case 'cable': return 1.5;
    case 'ink': return 1.8;
    case 'smoke': return 3.2;
    case 'debris': return 1.8;
    case 'glitch': return 0.5;
    case 'crescent': return 2;
  }
}
const DEFAULT_LAYER: Partial<Record<FxName, 'back' | 'front'>> = { dust: 'back', smoke: 'back', shockwave: 'back', debris: 'front' };

export type ActorPropsIn = Partial<ActorProps>;
type CamProps = Partial<{ x: number; y: number; zoom: number; rot: number }>;

export class Builder {
  constructor(private readonly s: BuildStore, private cursor = 0, private prefix = '') {}

  get t(): number { return this.cursor; }
  /** The store (for the director and helpers). */
  get store(): BuildStore { return this.s; }
  get reducedFlash(): boolean { return this.s.opts.reducedFlash; }
  /** A builder sharing this one's store and mark prefix, with its own cursor. */
  fork(t = this.cursor, prefix = this.prefix): Builder { return new Builder(this.s, t, prefix); }
  withPrefix(prefix: string): Builder { return new Builder(this.s, this.cursor, prefix); }

  at(t: number): this { this.cursor = Math.max(0, t); this.s.bump(this.cursor); return this; }
  wait(dt: number): this { this.cursor += Math.max(0, dt); this.s.bump(this.cursor); return this; }
  mark(name: string): this { this.s.marks[this.prefix + name] = this.cursor; return this; }
  /** Branches start at the cursor; the cursor moves to the latest end. */
  par(...branches: ((b: Builder) => void)[]): this {
    const start = this.cursor;
    let end = start;
    for (const fn of branches) {
      const child = new Builder(this.s, start, this.prefix);
      fn(child);
      end = Math.max(end, child.t);
    }
    return this.at(end);
  }

  // ---------- actors ----------
  private actor(a: ActorRef | Id): ActorStore {
    const id = typeof a === 'string' ? a : a.id;
    const st = this.s.actors.get(id);
    if (!st) throw new Error(`scene: unknown actor ${id}`);
    return st;
  }
  pose(a: ActorRef, pose: string): this {
    this.actor(a).pose.push({ t: this.cursor, v: pose, seq: this.s.nextSeq() });
    return this;
  }
  set(a: ActorRef, props: ActorPropsIn): this { return this.tweenAt(a, props, 0, 'linear', this.cursor); }
  tween(a: ActorRef, props: ActorPropsIn, dur: number, ease: Ease = 'inOutCubic'): this {
    this.tweenAt(a, props, dur, ease, this.cursor);
    return this.wait(dur);
  }
  tweenNoWait(a: ActorRef, props: ActorPropsIn, dur: number, ease: Ease = 'inOutCubic'): this {
    this.tweenAt(a, props, dur, ease, this.cursor);
    this.s.bump(this.cursor + dur);
    return this;
  }
  private tweenAt(a: ActorRef, props: ActorPropsIn, dur: number, ease: Ease, t0: number): this {
    const st = this.actor(a);
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined) continue;
      if (k === 'z') { st.z.push({ t: t0, v: v as 'back' | 'front', seq: this.s.nextSeq() }); continue; }
      const ops = st.num[k as NumProp];
      if (!ops) continue;
      ops.push({ t0, t1: t0 + dur, to: v as number, ease, seq: this.s.nextSeq() });
    }
    return this;
  }
  /** Value an actor property has (as authored so far) at time t (default: the cursor). */
  get(a: ActorRef, prop: NumProp, t = this.cursor): number {
    const st = this.actor(a);
    return evalNum(compileNum(st.init[prop], st.num[prop], prop === 'tint'), t);
  }
  /** Current world position of an actor's socket as authored (pose at t, x/y at t). */
  socketPos(a: ActorRef, name: string, t = this.cursor): Point {
    const st = this.actor(a);
    const poseTr = compileStep(st.initPose, st.pose);
    let pose = poseTr.base;
    for (let i = 0; i < poseTr.times.length; i++) if ((poseTr.times[i] as number) <= t) pose = poseTr.values[i] as string;
    const loc = socketLocal(st.rig, pose, name);
    return { x: this.get(a, 'x', t) + loc.x * a.dir, y: this.get(a, 'y', t) + loc.y };
  }

  // ---------- camera ----------
  /** Camera value (as authored so far) at time t. */
  camValue(prop: 'x' | 'y' | 'zoom' | 'rot', t = this.cursor): number {
    return evalNum(compileNum(this.s.camInit[prop], this.s.cam[prop]), t);
  }
  cam(props: CamProps, dur: number, ease: Ease = 'inOutCubic'): this {
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined) continue;
      const ops = this.s.cam[k as keyof CamProps];
      ops.push({ t0: this.cursor, t1: this.cursor + dur, to: v, ease, seq: this.s.nextSeq() });
    }
    this.s.bump(this.cursor + dur);
    return this;
  }
  /** Frames one actor, several actors (fit to the frame) or a point. Cuts when dur is 0. */
  camOn(target: ActorRef | ActorRef[] | Point, opts: { zoom?: number; dx?: number; dy?: number } = {}, dur = 0.5, ease: Ease = 'inOutCubic'): this {
    const tEnd = this.cursor + dur;
    let x: number, y: number, zoom = opts.zoom;
    if (Array.isArray(target)) {
      let x0 = Infinity, x1 = -Infinity, ys = 0;
      for (const a of target) {
        const ax = this.get(a, 'x', tEnd);
        const hw = Math.min(a.widthPx, 700) * 0.5;
        x0 = Math.min(x0, ax - hw); x1 = Math.max(x1, ax + hw);
        ys += this.get(a, 'y', tEnd) - Math.min(a.heightPx, 700) * 0.5;
      }
      x = (x0 + x1) / 2;
      y = ys / Math.max(1, target.length);
      const fit = 1650 / Math.max(400, x1 - x0 + 260);
      zoom = Math.min(zoom ?? 1.6, fit);
    } else if ('id' in target) {
      x = this.get(target, 'x', tEnd);
      y = this.get(target, 'y', tEnd) - Math.min(target.heightPx, 760) * 0.52;
      zoom = zoom ?? 1.5;
    } else {
      x = target.x; y = target.y; zoom = zoom ?? 1.3;
    }
    return this.cam({ x: x + (opts.dx ?? 0), y: y + (opts.dy ?? 0), zoom }, dur, ease);
  }
  /** Keeps an actor in frame for dur (with lag); the camera track takes over again where it ends. */
  camFollow(a: ActorRef, dur: number, opts: { zoom?: number; lag?: number; dx?: number; dy?: number } = {}): this {
    const dx = opts.dx ?? 0, dy = opts.dy ?? -Math.min(a.heightPx, 700) * 0.5;
    const lag = opts.lag ?? 0.08;
    this.s.follows.push({ t0: this.cursor, t1: this.cursor + dur, actor: a.id, lag, dx, dy, zoom: opts.zoom ?? null });
    const tEnd = this.cursor + dur;
    const end = new Builder(this.s, tEnd, this.prefix);
    end.cam({ x: this.get(a, 'x', tEnd - lag) + dx, y: this.get(a, 'y', tEnd - lag) + dy, ...(opts.zoom !== undefined ? { zoom: opts.zoom } : {}) }, 0);
    this.s.bump(tEnd);
    return this;
  }
  shake(amp: number, dur: number, opts: { freq?: number; decay?: boolean } = {}): this {
    this.s.shakes.push({ t0: this.cursor, dur, amp, freq: opts.freq ?? 22, decay: opts.decay ?? true, seed: Math.floor(this.s.rand() * 1e6) });
    this.s.bump(this.cursor + dur);
    return this;
  }

  // ---------- time ----------
  /** Actors and world fx freeze; camera shake and overlays keep running. Moves the cursor by dur. */
  hitstop(dur: number): this {
    this.s.warp.push({ t0: this.cursor, t1: this.cursor + dur, rate: 0, kind: 'hitstop' });
    return this.wait(dur);
  }
  /** World runs at `rate` for the next dur output seconds. Does not move the cursor. */
  slowmo(rate: number, dur: number): this {
    this.s.warp.push({ t0: this.cursor, t1: this.cursor + dur, rate: Math.max(0.02, rate), kind: 'slowmo' });
    this.s.bump(this.cursor + dur);
    return this;
  }

  // ---------- world effects ----------
  fx(name: FxName, opts: FxOpts = {}): this {
    // bolts must read at speed: never shorter than 0.25 s
    if (name === 'lightning' && opts.dur !== undefined && opts.dur < 0.25) opts = { ...opts, dur: 0.25 };
    const seed = opts.seed ?? Math.floor(this.s.rand() * 1e9);
    this.s.fx.push({ name, t0: this.cursor, opts, seed, layer: opts.layer ?? DEFAULT_LAYER[name] ?? 'front' });
    this.s.bump(this.cursor + fxDuration(name, opts));
    return this;
  }

  // ---------- overlay ----------
  private overlay(o: Omit<OverlayInst, 'seed' | 't0'> & { t0?: number }): this {
    this.s.overlays.push({ ...o, t0: o.t0 ?? this.cursor, seed: this.s.overlaySeed++ });
    this.s.bump((o.t0 ?? this.cursor) + o.dur);
    return this;
  }
  cutin(pilot: PilotDef, opts: { expr?: string; from?: 'left' | 'right'; dur?: number; text?: string | null; big?: boolean; side?: Side } = {}): this {
    const side = opts.side ?? (opts.from === 'right' ? 'enemy' : 'player');
    const dur = opts.dur ?? 1.2;
    this.overlay({
      kind: 'cutin', dur,
      cutin: { pilot: pilot.id, name: pilot.name, series: pilot.series, side, expr: opts.expr ?? 'shout', from: opts.from ?? (side === 'player' ? 'left' : 'right'), text: opts.text ?? null, big: opts.big ?? false, slot: 0, slots: 1 },
    });
    return this;
  }
  splitCutin(pilots: PilotDef[], opts: { dur?: number; text?: (string | null)[]; sides?: Side[] } = {}): this {
    const n = Math.min(4, pilots.length);
    const dur = opts.dur ?? 1.6;
    pilots.slice(0, n).forEach((p, i) => {
      const side = opts.sides?.[i] ?? 'player';
      this.overlay({
        kind: 'cutin', dur, t0: this.cursor + i * 0.08,
        cutin: { pilot: p.id, name: p.name, series: p.series, side, expr: 'shout', from: i % 2 === 0 ? 'left' : 'right', text: opts.text?.[i] ?? null, big: false, slot: i, slots: n },
      });
    });
    return this;
  }
  titleCard(text: string, opts: { series: 'A' | 'B' | 'C' | 'D' | 'X'; dur?: number }): this {
    return this.overlay({ kind: 'title', dur: opts.dur ?? 1.4, title: { text, series: opts.series } });
  }
  /** A small weapon name plate under the acting side's HUD panel. */
  plate(side: Side, text: string): this {
    this.s.plates[side].push({ t: this.cursor, v: text, seq: this.s.nextSeq() });
    return this;
  }
  speedLines(opts: { dir: number; dur: number; strength?: number; color?: string }): this {
    return this.overlay({ kind: 'speed', dur: opts.dur, lines: { dir: opts.dir, strength: opts.strength ?? 1, color: opts.color ?? '#ffffff', target: null } });
  }
  focusLines(target: ActorRef | Point, opts: { dur: number; strength?: number; color?: string }): this {
    const where: Where = 'id' in target ? { actor: target.id, socket: 'core' } : target;
    return this.overlay({ kind: 'focus', dur: opts.dur, lines: { dir: 0, strength: opts.strength ?? 1, color: opts.color ?? '#ffffff', target: where } });
  }
  /** Letterbox bars, 0 (none) to 1 (closed in), reached over dur. */
  letterbox(amount: number, dur: number): this {
    this.s.letterbox.push({ t0: this.cursor, t1: this.cursor + dur, to: amount, ease: 'inOutCubic', seq: this.s.nextSeq() });
    return this;
  }
  /** Full-screen flash. Reduced flash caps the peak and softens the edges (SCN-6). */
  screenFlash(color: string, dur: number, peak = 0.8): this {
    const rf = this.s.opts.reducedFlash;
    this.s.flashes.push({ t0: this.cursor, dur: rf ? dur * 1.6 : dur, color, peak: rf ? Math.min(peak, 0.2) : peak });
    this.s.bump(this.cursor + dur);
    return this;
  }
  /** High-contrast still with one accent colour; reduced flash gets a held desaturated frame instead. */
  impactFrame(dur: number, opts: { accent?: string; invert?: boolean } = {}): this {
    const rf = this.s.opts.reducedFlash;
    this.s.impacts.push({ t0: this.cursor, dur: rf ? Math.max(0.3, dur * 3) : dur, accent: opts.accent ?? '#ff3020', invert: !rf && (opts.invert ?? false), desat: rf });
    this.s.bump(this.cursor + dur);
    return this;
  }
  /** Radial blur and RGB split pulse centred on a point (impacts). */
  blurPulse(at: Where, amount: number, dur: number): this {
    this.s.blur.push({ t0: this.cursor, dur, amount: this.s.opts.reducedFlash ? amount * 0.5 : amount, at });
    return this;
  }
  /** Dims sky, far and mid to `amount` (0..1) over dur. Call darken(0, d) to bring the light back. */
  darken(amount: number, dur: number): this {
    this.s.darken.push({ t0: this.cursor, t1: this.cursor + dur, to: amount, ease: 'inOut', seq: this.s.nextSeq() });
    this.s.bump(this.cursor + dur);
    return this;
  }
  /** Blacks out the world behind the front effects layer (an eclipse): fx-front stays visible over it. */
  blackout(amount: number, dur: number): this {
    this.s.black.push({ t0: this.cursor, t1: this.cursor + dur, to: amount, ease: 'linear', seq: this.s.nextSeq() });
    this.s.bump(this.cursor + dur);
    return this;
  }
  /** A hit counter in the overlay ("12 HITS"); each call sets the shown value. */
  counter(value: number, dur = 0.9, label = 'HITS'): this {
    return this.overlay({ kind: 'counter', dur, counter: { value, label } });
  }
  /** Fades the whole picture to black (1) or back (0). */
  fade(amount: number, dur: number): this {
    this.s.fade.push({ t0: this.cursor, t1: this.cursor + dur, to: amount, ease: 'inOut', seq: this.s.nextSeq() });
    this.s.bump(this.cursor + dur);
    return this;
  }
  hud(alpha: number, dur: number): this {
    this.s.hudAlpha.push({ t0: this.cursor, t1: this.cursor + dur, to: alpha, ease: 'inOut', seq: this.s.nextSeq() });
    return this;
  }
  bubble(a: ActorRef, text: string, dur = 1.6): this {
    return this.overlay({ kind: 'bubble', dur, bubble: { actor: a.id, text, speaker: a.pilot.name } });
  }
  card(lines: string[], dur: number): this { return this.overlay({ kind: 'card', dur, card: { lines } }); }

  /** Number pop and HUD bar drop. `value` must be the beat's number (SCN-7); label for MISS / GUARD / BARRIER. */
  damage(target: ActorRef, value: number, opts: { crit?: boolean; label?: string; hpAfter?: number } = {}): this {
    const t = this.cursor;
    const showNum = value > 0 || !opts.label;
    if (showNum) {
      this.overlay({ kind: 'number', dur: 1.5, number: { actor: target.id, text: String(Math.round(value)), crit: !!opts.crit, label: false, color: opts.crit ? '#ffd23a' : '#ffffff' } });
    }
    if (opts.label) {
      this.overlay({ kind: 'number', dur: 1.3, t0: t + (showNum ? 0.05 : 0), number: { actor: target.id, text: opts.label, crit: false, label: true, color: opts.label === 'MISS' ? '#bfe6ff' : '#9ff0ff' } });
    }
    if (value > 0) {
      const h = this.s.hud.get(target.id);
      if (h) {
        h.hp = opts.hpAfter ?? Math.max(0, h.hp - value);
        this.hpTo(h, t);
      }
    }
    return this;
  }
  /** Drops the HUD bar by a fraction of `value` with no number shown (multi-hit flurries before the total). */
  chip(target: ActorRef, value: number): this {
    const h = this.s.hud.get(target.id);
    if (!h || value <= 0) return this;
    const to = Math.max(0, h.hp - value) / h.maxHp;
    h.bar.push({ t0: this.cursor, t1: this.cursor + 0.12, to, ease: 'out', seq: this.s.nextSeq() });
    return this;
  }
  /** Sets the HUD to an engine number without animation (director sync between beats). */
  hpSync(target: Id, hp: number, fervor?: number): this {
    const h = this.s.hud.get(target);
    if (!h) return this;
    if (h.hp !== hp) { h.hp = hp; this.hpTo(h, this.cursor); }
    if (fervor !== undefined && fervor !== h.fervor) { h.fervor = fervor; h.fer.push({ t: this.cursor, v: fervor, seq: this.s.nextSeq() }); }
    return this;
  }
  showHud(target: Id): this {
    const h = this.s.hud.get(target);
    if (!h) return this;
    for (const o of this.s.hud.values()) {
      if (o.side === h.side) o.shown.push({ t: this.cursor, v: o === h ? 1 : 0, seq: this.s.nextSeq() });
    }
    return this;
  }
  private hpTo(h: HudStore, t: number): void {
    const f = h.hp / h.maxHp;
    h.num.push({ t, v: h.hp, seq: this.s.nextSeq() });
    h.bar.push({ t0: t + 0.03, t1: t + 0.33, to: f, ease: 'outCubic', seq: this.s.nextSeq() });
    h.lag.push({ t0: t + 0.6, t1: t + 1.1, to: f, ease: 'inOut', seq: this.s.nextSeq() });
  }

  // ---------- audio ----------
  sfx(name: string, opts: { vol?: number; rate?: number; pan?: number } = {}): this {
    this.s.cues.push({ t: this.cursor, kind: 'sfx', name, args: opts });
    return this;
  }
  /** Plays the voiced file if the manifest has one and always shows the caption. */
  voice(pilot: PilotDef, line: string | null): this {
    if (!line) return this;
    const key = this.s.voiceKey(pilot.id, line);
    if (key) this.s.cues.push({ t: this.cursor, kind: 'voice', name: key, args: { pilot: pilot.id } });
    return this.overlay({ kind: 'caption', dur: Math.min(3.2, 1.0 + line.length * 0.045), bubble: { actor: pilot.id, text: line, speaker: pilot.name } });
  }
  music(cue: 'theme' | 'duck' | 'restore' | 'silence', arg: { pilot?: PilotDef; dur?: number; to?: number } = {}): this {
    const t = this.cursor;
    if (cue === 'theme') {
      const id = arg.pilot?.theme ?? '';
      this.s.cues.push({ t, kind: 'music', name: 'theme', args: { id } });
      // the theme starts at its entry point, which sits on a downbeat: the clock runs from here
      const bpm = this.s.themeBpm(id);
      if (bpm) this.s.beatClock = { bpm, firstDownbeat: t };
    }
    else if (cue === 'duck') this.s.cues.push({ t, kind: 'music', name: 'duck', args: { to: arg.to ?? 0.3, dur: arg.dur ?? 0.2 } });
    else if (cue === 'restore') this.s.cues.push({ t, kind: 'music', name: 'restore', args: { dur: arg.dur ?? 0.6 } });
    else {
      const d = arg.dur ?? 0.25;
      this.s.cues.push({ t, kind: 'music', name: 'duck', args: { to: 0.04, dur: 0.05 } });
      this.s.cues.push({ t: t + d, kind: 'music', name: 'duck', args: { to: 1, dur: 0.08 } });
    }
    return this;
  }
  /** Extends a hold so the next action lands on the theme's next downbeat (no-op without bpm). */
  beatLock(maxWait: number): this {
    const bc = this.s.beatClock;
    if (!bc || bc.bpm <= 0) return this;
    const bar = (60 / bc.bpm) * 4;
    let d = bc.firstDownbeat;
    if (d < this.cursor) d += Math.ceil((this.cursor - d) / bar) * bar;
    const w = d - this.cursor;
    if (w > 1e-4 && w <= maxWait) this.wait(w);
    return this;
  }

  // ---------- compile ----------
  compile(): ClipData {
    const s = this.s;
    const warpA = compileWarp(s.warp, 0);
    const warpF = compileWarp(s.warp, 0.1);
    const mapA = (t: number) => warpTime(warpA, t);
    const actors: ActorTracks[] = [];
    for (const st of s.actors.values()) {
      const num = {} as ActorTracks['num'];
      for (const p of NUM_PROPS) num[p] = compileNum(st.init[p], st.num[p], p === 'tint', mapA);
      actors.push({ ref: st.ref, rig: st.rig, num, pose: compileStep(st.initPose, st.pose, mapA), z: compileStep(st.initZ, st.z, mapA) });
    }
    const fx: FxInst[] = s.fx.map((f, id) => {
      const dur = fxDuration(f.name, f.opts);
      const w0 = warpTime(warpF, f.t0);
      const t1 = f.opts.clock === 'output' ? f.t0 + dur : unwarpTime(warpF, w0 + dur);
      return { id, name: f.name, t0: f.t0, w0, dur, t1, opts: f.opts, seed: f.seed, layer: f.layer };
    });
    const hudUnits: HudUnit[] = [...s.hud.values()].map((h) => ({
      id: h.id, side: h.side, machine: h.machine, pilot: h.pilot, maxHp: h.maxHp,
      hpBar: compileNum(this.initHp(h), h.bar), hpLag: compileNum(this.initHp(h), h.lag),
      hpNum: compileStep(h.num.length ? this.firstHp(h) : h.hp, h.num), fervor: compileStep(h.fer.length ? this.firstFer(h) : h.fervor, h.fer),
      shown: compileStep(h.initShown, h.shown),
    }));
    const duration = s.endT ?? Math.max(s.maxT, ...fx.map((f) => f.t0 + 0.01));
    return {
      duration,
      marks: { ...s.marks },
      actors,
      cam: {
        x: compileNum(s.camInit.x, s.cam.x), y: compileNum(s.camInit.y, s.cam.y),
        zoom: compileNum(s.camInit.zoom, s.cam.zoom), rot: compileNum(s.camInit.rot, s.cam.rot),
      },
      follows: [...s.follows].sort((a, b) => a.t0 - b.t0),
      shakes: s.shakes,
      fx,
      overlays: this.titlesClear([...s.overlays].sort((a, b) => a.t0 - b.t0)),
      screen: {
        letterbox: compileNum(s.letterboxInit, s.letterbox), darken: compileNum(0, s.darken), fade: compileNum(0, s.fade), black: compileNum(0, s.black),
        flashes: s.flashes, impacts: s.impacts, blur: s.blur,
      },
      hud: { alpha: compileNum(0, s.hudAlpha), units: hudUnits, plates: { player: compileStep('', s.plates.player), enemy: compileStep('', s.plates.enemy) } },
      cues: [...s.cues].sort((a, b) => a.t - b.t),
      warpA, warpF,
      stage: s.stage,
      shakeScale: s.opts.shake,
      reducedFlash: s.opts.reducedFlash,
      stepped: !!s.opts.stepped,
    };
  }
  /** Titles must be gone before any impact frame: each card is cut short at the next impact. */
  private titlesClear(list: OverlayInst[]): OverlayInst[] {
    const imps = this.s.impacts.map((e) => e.t0).sort((a, b) => a - b);
    for (const o of list) {
      if (o.kind !== 'title') continue;
      const next = imps.find((t) => t > o.t0 + 1e-4);
      if (next !== undefined && o.t0 + o.dur > next - 0.04) o.dur = Math.max(0.05, next - 0.04 - o.t0);
    }
    return list;
  }
  // HUD tracks start from the HP the unit had before its first change.
  private initHp(h: HudStore): number { return this.firstHp(h) / h.maxHp; }
  private firstHp(h: HudStore): number { return this.s.hudStart.get(h.id)?.hp ?? h.hp; }
  private firstFer(h: HudStore): number { return this.s.hudStart.get(h.id)?.fer ?? h.fervor; }
  /** Records HUD starting values; call before any damage is authored. */
  snapshotHud(): void { for (const h of this.s.hud.values()) this.s.hudStart.set(h.id, { hp: h.hp, fer: h.fervor }); }
}

/** A socket reference helper. */
export const socketRef = (a: ActorRef, socket: string, dx = 0, dy = 0): SocketRef => ({ actor: a.id, socket, dx, dy });
export { isSocket };
