// Helpers every sequence uses (docs/spec/20-scene.md section 4): approach, retreat, impact, reaction,
// destroy, socket. They only schedule onto the builder; all values come from the context and the beat.
import type { Builder } from '../builder';
import { clamp } from '../timeline';
import type { ActorRef, Point, SeqCtx, SeqTier, SocketRef, Where } from '../types';
import { TIER_BOUNDS } from '../types';

/** A socket on an actor; dx is measured in the actor's facing direction, dy is screen-down. */
export const socket = (a: ActorRef, name: string, dx = 0, dy = 0): SocketRef => ({ actor: a.id, socket: name, dx: dx * a.dir, dy });
export const isFull = (c: SeqCtx): boolean => c.length === 'full';
/** Picks the full-cut or short-cut value. */
export const fs = <T>(c: SeqCtx, full: T, short: T): T => (c.length === 'full' ? full : short);
export const ground = (a: ActorRef): boolean => !a.hover;
export const killed = (c: SeqCtx): boolean => c.kill && c.outcome !== 'miss' && c.outcome !== 'barrier';
/** The landing point of a projectile for this outcome. */
export function hitPoint(c: SeqCtx, outcome = c.outcome): Where {
  const d = c.def, dir = c.att.dir;
  switch (outcome) {
    case 'hit': return socket(d, 'core', 0, -6);
    case 'guarded': return socket(d, 'front', 6, 0);
    case 'barrier': return socket(d, 'core', Math.min(d.widthPx, 500) * 0.5 + 40, 0);
    case 'miss': return { x: d.restX + dir * 900, y: d.restY - Math.min(d.heightPx, 700) * 0.55 - 90 };
  }
}
/** Where an actor's body is now (feet x, a height fraction up). */
export function bodyPoint(b: Builder, a: ActorRef, up = 0.5, t = b.t): Point {
  return { x: b.get(a, 'x', t), y: b.get(a, 'y', t) - Math.min(a.heightPx, 700) * up };
}

/** Hit-stop scaled by damage against the target's health: 60 ms light, 160 ms finisher. */
export function hitstopFor(c: SeqCtx, strength = 1): number {
  if (killed(c)) return 0.16;
  const k = clamp(c.ratio * 2.4) * 0.75 + clamp(strength - 0.6) * 0.25 + (c.crit ? 0.15 : 0);
  return 0.06 + 0.1 * clamp(k);
}
export const heavyHit = (c: SeqCtx, strength = 1): boolean => killed(c) || c.crit || c.ratio >= 0.28 || strength >= 1.3;

export function weaponColors(c: Pick<SeqCtx, 'weapon' | 'att'>): [string, string] {
  const t = new Set(c.weapon.tags);
  const p = c.att.side === 'player';
  if (t.has('fire')) return ['#ffd890', '#ff5a1a'];
  if (t.has('lightning')) return ['#fff6a0', '#5a9cff'];
  if (t.has('glitch')) return ['#d8fff0', '#30f0b0'];
  if (t.has('beam')) return p ? ['#8af6ff', '#1f8fff'] : ['#ff8ad8', '#ff2a6a'];
  if (t.has('missile')) return ['#ffd890', '#ff7a2a'];
  if (t.has('blade') || t.has('fist')) return p ? ['#c8f8ff', '#46c8ff'] : ['#ffd0e6', '#ff4a8a'];
  return ['#ffe6a8', '#ff9a3a'];
}

// ---------- camera language ----------
export function twoShot(b: Builder, c: SeqCtx, dur = 0.5, zoom?: number): Builder {
  return b.camOn([c.att, c.def], zoom !== undefined ? { zoom } : {}, dur, 'inOutCubic');
}
export function onActor(b: Builder, a: ActorRef, zoom: number, dur = 0, opts: { dx?: number; dy?: number } = {}): Builder {
  return b.camOn(a, { zoom: a.set ? Math.min(zoom, 0.9) : zoom, dx: (opts.dx ?? 0) * a.dir, dy: opts.dy ?? 0 }, dur, dur > 0 ? 'inOutCubic' : 'linear');
}
/** Over the attacker's shoulder: attacker large in the foreground edge, the target framed. */
export function overShoulder(b: Builder, c: SeqCtx, dur = 0, zoom = 1.3): Builder {
  const ax = b.get(c.att, 'x', b.t + dur), dx = b.get(c.def, 'x', b.t + dur);
  return b.camOn({ x: ax + (dx - ax) * 0.68, y: -Math.min(c.def.heightPx, 600) * 0.5 + b.get(c.def, 'y', b.t + dur) }, { zoom }, dur, 'inOutCubic');
}
/** Over the defender's shoulder, looking back at the attacker. */
export function reverseShot(b: Builder, c: SeqCtx, dur = 0, zoom = 1.3): Builder {
  const ax = b.get(c.att, 'x', b.t + dur), dx = b.get(c.def, 'x', b.t + dur);
  return b.camOn({ x: dx + (ax - dx) * 0.68, y: -Math.min(c.att.heightPx, 600) * 0.5 + b.get(c.att, 'y', b.t + dur) }, { zoom }, dur, 'inOutCubic');
}

// ---------- body language ----------
/** Anticipation: pull back and squash before the move. Advances the cursor. */
export function anticipate(b: Builder, a: ActorRef, o: { back?: number; lean?: number; dur?: number; pose?: string } = {}): Builder {
  const x = b.get(a, 'x');
  if (o.pose) b.pose(a, o.pose);
  return b.tween(a, { x: x - a.dir * (o.back ?? 30), rot: -(o.lean ?? 0.07), scaleY: 0.95, scaleX: 1.03 }, o.dur ?? 0.22, 'outCubic');
}
/** Settle back from a squash/lean to neutral without moving. */
export function settle(b: Builder, a: ActorRef, dur = 0.25): Builder {
  return b.tweenNoWait(a, { rot: 0, scaleX: 1, scaleY: 1 }, dur, 'outBack');
}

/** Dash to striking distance with anticipation, speed lines, afterimages, blur and dust. Cursor ends at contact. */
export function approach(b: Builder, c: SeqCtx, o: { gap?: number; dur?: number; anticipation?: number; lines?: boolean; to?: number } = {}): Builder {
  const a = c.att;
  const gap = o.gap ?? Math.min(c.def.widthPx, 420) * 0.45 + Math.min(a.widthPx, 420) * 0.4 + 30;
  const to = o.to ?? b.get(c.def, 'x') - a.dir * gap;
  const dur = o.dur ?? fs(c, 0.42, 0.26);
  anticipate(b, a, { back: 40, lean: 0.09, dur: o.anticipation ?? fs(c, 0.24, 0.1), pose: 'ready' });
  b.sfx('dash', { pan: a.dir * -0.3 });
  b.fx('thruster', { at: socket(a, 'back'), angle: a.dir > 0 ? Math.PI : 0, dur: dur + 0.15, throttle: [[0, 0.2], [0.06, 1], [dur, 1], [dur + 0.15, 0]], color: '#9fe8ff' });
  if (ground(a)) b.fx('dust', { at: { x: b.get(a, 'x'), y: 0 }, dir: -a.dir, scale: 1.1 });
  if (o.lines ?? true) b.speedLines({ dir: a.dir, dur: dur + 0.12, strength: 0.9 });
  b.tweenNoWait(a, { ghost: 0.85, blurX: 22 }, 0.06, 'out');
  b.tween(a, { x: to, rot: 0.16, scaleY: 1, scaleX: 1 }, dur, 'inCubic');
  b.tweenNoWait(a, { ghost: 0, blurX: 0 }, 0.14, 'out');
  return b;
}
/** Back to the rest mark with a hop (ground) or a boost (hover). Advances the cursor. */
export function retreatToRest(b: Builder, c: SeqCtx, a: ActorRef = c.att, dur = 0.5): Builder {
  const x = b.get(a, 'x');
  if (Math.abs(x - a.restX) < 4) return b.tween(a, { rot: 0, scaleX: 1, scaleY: 1 }, Math.min(dur, 0.25), 'outCubic');
  b.pose(a, 'idle');
  b.tweenNoWait(a, { ghost: 0.35 }, 0.05);
  if (ground(a)) {
    b.tweenNoWait(a, { y: a.restY - 46 }, dur * 0.45, 'outCubic');
    b.fork(b.t + dur * 0.45).tweenNoWait(a, { y: a.restY }, dur * 0.55, 'inCubic');
    b.fork(b.t + dur).fx('dust', { at: { x: a.restX, y: 0 }, dir: a.dir, scale: 0.7 });
  }
  b.tween(a, { x: a.restX, rot: -0.04, scaleX: 1, scaleY: 1 }, dur, 'inOutCubic');
  b.tweenNoWait(a, { rot: 0, ghost: 0 }, 0.2, 'outBack');
  return b;
}
/** Raise the weapon to fire: anticipation lean then the fire pose with a small overshoot. */
export function aim(b: Builder, a: ActorRef, dur = 0.3): Builder {
  b.pose(a, 'ready');
  b.tween(a, { rot: -0.05, scaleY: 0.97 }, dur * 0.55, 'outCubic');
  b.pose(a, 'fire');
  b.tween(a, { rot: 0.025, scaleY: 1 }, dur * 0.45, 'outBack');
  return b;
}
/** Recoil from a shot: kick back past the rest pose, then settle. Does not move the cursor. */
export function recoil(b: Builder, a: ActorRef, amount = 16): Builder {
  const x = b.get(a, 'x');
  b.tweenNoWait(a, { x: x - a.dir * amount, rot: -0.05 * (amount / 16) }, 0.05, 'outQuart');
  b.fork(b.t + 0.05).tweenNoWait(a, { x, rot: 0 }, 0.28, 'outBack');
  return b;
}

// ---------- intent ----------
/** Full cut only: the pilot decides. Cut-in with the attack call, push in on the attacker. Advances ~1.1 s. */
export function intent(b: Builder, c: SeqCtx, o: { dur?: number; zoom?: number; pose?: string; line?: 'attack' | 'signature'; establish?: number } = {}): Builder {
  const dur = o.dur ?? 1.15;
  const a = c.att;
  if (o.establish) {
    // establishing: who, where, how big; a slow drift so the frame is never dead
    twoShot(b, c, 0);
    b.cam({ zoom: b.camValue('zoom') * 1.06 }, o.establish + 0.2, 'linear');
    b.wait(o.establish);
  }
  const line = c.line(o.line ?? 'attack');
  onActor(b, a, (o.zoom ?? 1.45) - 0.12, 0, { dx: 40 });
  onActor(b, a, o.zoom ?? 1.45, dur, { dx: 70 });
  b.sfx('cutin');
  b.cutin(a.pilot, { side: a.side, text: line, dur: dur - 0.1, expr: 'shout' });
  b.voice(a.pilot, line);
  b.pose(a, o.pose ?? 'ready');
  b.sfx('servo', { vol: 0.6 });
  b.tween(a, { rot: -0.04, scaleY: 0.98 }, dur * 0.5, 'inOutCubic');
  b.tween(a, { rot: 0, scaleY: 1 }, dur * 0.5, 'outBack');
  return b;
}
/** The attack's name, once, on the release. */
export function title(b: Builder, c: SeqCtx, dur?: number): Builder {
  return b.titleCard(c.weapon.name, { series: c.att.machine.series, dur: dur ?? fs(c, 0.95, 0.7) });
}

// ---------- the hit ----------
export interface ImpactOpts {
  /** 0.5 light .. 1.6 finisher; scales shake, sparks and the hit-stop. */
  strength?: number;
  at?: Where;
  /** Shows the beat's number and drops the bar to the engine value. Default true. */
  final?: boolean;
  /** Fraction of the beat's damage chipped off the bar when not final. */
  chip?: number;
  /** Force or suppress the impact frame. */
  frame?: boolean;
  /** Defender reaction starts automatically. Default true. */
  react?: boolean;
  /** Seconds before the cursor when a miss dodge starts. */
  dodgeLead?: number;
}
/**
 * The hit is three things at once: a picture (impact frame), a pause (hit-stop) and a sound.
 * Call at the moment of contact. Advances the cursor by the hit-stop. Returns the reaction's tail in seconds.
 */
export function impact(b: Builder, c: SeqCtx, o: ImpactOpts = {}): number {
  const s = o.strength ?? 1;
  const final = o.final ?? true;
  const d = c.def;
  const at = o.at ?? hitPoint(c);
  const dmg = c.beat.damage;
  if (c.outcome === 'miss') {
    if (final) b.damage(d, 0, { label: 'MISS' });
    if (o.react ?? true) return dodge(b, c, { lead: o.dodgeLead ?? 0.22, big: s > 1.1 });
    return 0;
  }
  if (c.outcome === 'barrier') {
    b.fx('barrier', { at: socket(d, 'core'), to: at, color: d.side === 'player' ? '#8ff0ff' : '#ffb0e0', dur: 0.9, radius: Math.min(d.heightPx, 520) * 0.62, dir: -c.att.dir });
    b.fx('spark', { at, count: Math.round(10 * s), angle: c.att.dir > 0 ? Math.PI : 0, spread: 1.4, color: '#bff6ff', scale: 0.8 + s * 0.3 });
    b.sfx('barrier', { vol: 0.7 + 0.2 * s });
    b.shake(5 * s, 0.25);
    b.hitstop(0.05);
    if (final) b.damage(d, 0, { label: 'BARRIER' });
    if (o.react ?? true) return reaction(b, c, s);
    return 0;
  }
  const kill = killed(c) && final;
  const heavy = o.frame ?? (final && heavyHit(c, s));
  const hs = final ? hitstopFor(c, s) : Math.min(0.07, hitstopFor(c, s) * 0.6);
  // picture
  if (heavy) b.impactFrame(kill ? 0.1 : 0.067, { accent: c.color2, invert: kill });
  b.blurPulse(at, (heavy ? 0.5 : 0.22) * s, heavy ? 0.4 : 0.22);
  b.fx('spark', { at, count: Math.round((c.outcome === 'guarded' ? 20 : 12) * s), angle: c.att.dir > 0 ? Math.PI : 0, spread: c.outcome === 'guarded' ? 1.6 : 2.4, color: c.outcome === 'guarded' ? '#fff2b0' : c.color, scale: 0.8 + 0.35 * s });
  b.fx('explosion', { at, size: heavy && s >= 1.2 ? 'medium' : 'small', scale: c.outcome === 'guarded' ? 0.55 : 0.6 + 0.25 * s, color: c.color2 });
  if (heavy && !c.reducedFlash) b.screenFlash('#ffffff', 0.12, 0.3);
  b.shake((heavy ? 16 : 8) * s, heavy ? 0.5 : 0.3);
  // flash on the defender, held through the stop
  b.set(d, { flash: c.outcome === 'guarded' ? 0.4 : 0.6 });
  if (c.outcome !== 'guarded') b.pose(d, 'hit'); else b.pose(d, 'guard');
  // sound: the report, then silence, then the tail
  b.sfx(heavy ? 'impact-heavy' : 'impact', { vol: 0.8 + 0.2 * s, pan: c.att.dir * 0.3 });
  if (final) b.damage(d, dmg, { crit: c.crit, ...(c.outcome === 'guarded' ? { label: 'GUARD' } : {}), hpAfter: c.beat.hpAfter });
  else if (o.chip) b.chip(d, dmg * o.chip);
  b.hitstop(hs);
  b.tweenNoWait(d, { flash: 0 }, 0.2, 'out');
  if (kill || !(o.react ?? true)) return 0;
  return reaction(b, c, s, final);
}

/** The defender's answer by outcome. Scheduled at the cursor; does not move it. Returns the tail length. */
export function reaction(b: Builder, c: SeqCtx, strength = 1, final = true): number {
  const d = c.def, push = c.att.dir;
  const r = b.fork();
  const x = r.get(d, 'x');
  switch (c.outcome) {
    case 'hit': {
      const kb = (36 + 48 * strength) * (final ? 1 : 0.5) * (d.set ? 0.15 : 1);
      r.tweenNoWait(d, { x: x + push * kb, rot: -0.14 * strength, scaleX: 0.97 }, 0.13, 'outQuart');
      if (ground(d) && final) r.fork(r.t + 0.05).fx('dust', { at: { x: x + push * kb * 0.5, y: 0 }, dir: push, scale: 0.7 + 0.3 * strength });
      if (!final) { r.fork(r.t + 0.13).tweenNoWait(d, { rot: -0.05 }, 0.12, 'outCubic'); return 0.25; }
      r.wait(0.13 + 0.28 * strength);
      if (strength >= 1) r.fx('smoke', { at: socket(d, 'core'), dur: 2.2, scale: 0.4, color2: '#505058' });
      r.pose(d, 'ready');
      r.tween(d, { x: d.restX, rot: 0.03, scaleX: 1 }, 0.5, 'inOutCubic');
      r.pose(d, 'idle');
      r.tweenNoWait(d, { rot: 0 }, 0.25, 'outBack');
      return r.t - b.t;
    }
    case 'guarded': {
      const sl = (26 + 34 * strength) * (final ? 1 : 0.4) * (d.set ? 0.1 : 1);
      r.tweenNoWait(d, { x: x + push * sl, scaleY: 0.95, scaleX: 1.03 }, 0.22, 'outCubic');
      if (ground(d)) r.fx('dust', { at: { x, y: 0 }, dir: push, scale: 0.6 });
      r.sfx('guard', { vol: 0.8 });
      if (!final) return 0.2;
      r.wait(0.45);
      r.tween(d, { x: d.restX, scaleX: 1, scaleY: 1 }, 0.4, 'inOutCubic');
      r.pose(d, 'idle');
      return r.t - b.t;
    }
    case 'barrier': {
      r.set(d, { glow: 0.6 });
      r.tweenNoWait(d, { glow: 0 }, 0.6, 'out');
      r.wait(0.6);
      return 0.6;
    }
    case 'miss':
      return dodge(b, c, { lead: 0 });
  }
}

/** A dodge with an afterimage, starting `lead` seconds before the cursor. Returns the tail after the cursor. */
export function dodge(b: Builder, c: SeqCtx, o: { lead?: number; big?: boolean } = {}): number {
  const d = c.def, push = c.att.dir;
  const t0 = Math.max(0, b.t - (o.lead ?? 0.22));
  const r = b.fork(t0);
  const up = d.hover || c.rand() < 0.45;
  const dx = push * (o.big ? 170 : 120) * (d.set ? 0.2 : 1);
  const dy = up ? -(o.big ? 150 : 110) : -12;
  const x = r.get(d, 'x'), y = r.get(d, 'y');
  r.pose(d, 'ready');
  r.set(d, { ghost: 0.95 });
  r.sfx('whoosh', { pan: push * 0.4 });
  r.tween(d, { x: x + dx, y: y + dy, rot: -0.12 }, 0.16, 'outExpo');
  r.tweenNoWait(d, { ghost: 0 }, 0.35, 'in');
  r.wait(0.4);
  const line = c.defLine('dodge');
  if (line) r.bubble(d, line, 1.3);
  r.tween(d, { x: d.restX, y: d.restY, rot: 0 }, 0.5, 'inOutCubic');
  r.pose(d, 'idle');
  if (ground(d)) r.fx('dust', { at: { x: d.restX, y: 0 }, dir: -push, scale: 0.5 });
  return Math.max(0, r.t - b.t);
}

// ---------- the kill ----------
export type DestroyStyle = 'chain' | 'core' | 'delayed' | 'swallow' | 'behind' | 'crush' | 'split' | 'broadside' | 'saturate' | 'riddle';
/**
 * A machine is destroyed: internal failure, chained bursts across the body, the last big blast with a
 * small flash sphere (no white-out), debris, the actor gone, smoke left standing. Advances the cursor.
 * Each style stages the end differently, so a kill never reads as the hit ending plus an explosion.
 */
export function destroy(b: Builder, c: SeqCtx, o: { style?: DestroyStyle; cam?: boolean } = {}): Builder {
  const d = c.def, style = o.style ?? 'chain';
  const full = isFull(c);
  const H = Math.min(d.heightPx, 700), W = Math.min(d.widthPx, 900);
  const core = socket(d, 'core');
  const rnd = (k: number) => (c.rand() - 0.5) * k;
  const line = c.line('kill');
  // the defender fails: a down pose, sparks spitting, an inner glow
  b.pose(d, style === 'crush' ? 'down' : 'hit');
  b.tweenNoWait(d, { glow: 0.85, tint: 0xb8a8a0 }, full ? 0.6 : 0.3, 'in');
  if (style === 'split') b.tweenNoWait(d, { cut: 6 }, 0.25, 'out');
  b.sfx('alarm', { vol: 0.5 });
  if (o.cam ?? true) {
    if (style === 'behind') overShoulder(b, c, 0, 1.15);
    else if (style === 'swallow') b.camOn(bodyPoint(b, d, 0.6), { zoom: 0.9 }, full ? 1.6 : 0.8, 'inOutCubic');
    else onActor(b, d, d.set ? 0.8 : 1.25, full ? 1.2 : 0.6);
  }
  const chainN = full ? (style === 'riddle' || style === 'broadside' || style === 'saturate' ? 6 : 4) : 2;
  const chainDur = full ? (style === 'delayed' ? 0.4 : 0.95) : 0.4;
  if (style === 'delayed' && full) {
    // a beat of silence: nothing moves, then it goes
    b.music('silence', { dur: 0.55 });
    b.tweenNoWait(d, { glow: 1 }, 0.55, 'in');
    b.wait(0.6);
  }
  if (style === 'crush') {
    b.tween(d, { scaleY: 0.82, scaleX: 1.08, rot: 0.08 }, full ? 0.3 : 0.15, 'inCubic');
    b.fx('shockwave', { at: { x: b.get(d, 'x'), y: 0 }, ground: true, scale: 1.4, dur: 0.9 });
    b.fx('debris', { at: { x: b.get(d, 'x'), y: 0 }, count: 12, scale: 1.1 });
  }
  for (let i = 0; i < chainN; i++) {
    const r = b.fork(b.t + (chainDur * i) / chainN);
    const p = style === 'split'
      ? socket(d, 'core', (i / Math.max(1, chainN - 1) - 0.5) * W * 0.8, (0.5 - i / Math.max(1, chainN - 1)) * H * 0.35)
      : socket(d, 'core', rnd(W * 0.6), rnd(H * 0.6));
    r.fx('explosion', { at: p, size: 'small', scale: 0.7 + c.rand() * 0.4 });
    r.fx('spark', { at: p, count: 8, color: '#ffd080', spread: Math.PI * 2 });
    r.sfx('explosion-s', { vol: 0.6, rate: 0.9 + c.rand() * 0.3 });
    r.shake(6, 0.2);
    r.set(d, { flash: 0.6 });
    r.tweenNoWait(d, { flash: 0 }, 0.12, 'out');
  }
  b.wait(chainDur);
  // the end: a small flash sphere inside a big dark-cored fireball, never a white-out
  b.fx('explosion', { at: core, size: 'large', scale: d.set ? 2.2 : 1 + H / 900 });
  b.fx('shockwave', { at: core, scale: 1.2 + H / 700, dur: 0.9 });
  b.fx('debris', { at: core, count: full ? 16 : 10, scale: 1 + H / 900 });
  if (!d.hover) b.fx('shockwave', { at: { x: b.get(d, 'x'), y: 0 }, ground: true, scale: 1.6 });
  b.impactFrame(0.1, { accent: '#ff5a20', invert: false });
  b.screenFlash('#fff4e0', 0.3, 0.3);
  b.blurPulse(core, 0.7, 0.6);
  b.sfx('explosion-l');
  b.shake(26, 0.9);
  b.wait(0.08);
  b.set(d, { alpha: 0, glow: 0, shadow: 0 });
  b.fx('smoke', { at: { x: b.get(d, 'x'), y: d.hover ? b.get(d, 'y') - H * 0.4 : 0 }, dur: 4, scale: 0.9 + H / 900, color2: '#3a3a40' });
  if (o.cam ?? true) b.cam({ zoom: (d.set ? 0.7 : 1.0) }, full ? 1.4 : 0.6, 'outCubic');
  // button: the winner's line over the smoke
  if (line && full) { b.wait(0.35); b.voice(c.att.pilot, line); }
  // debris settles, the smoke stands
  if (full) b.fork(b.t + 0.3).fx('debris', { at: { x: b.get(d, 'x'), y: -40 }, count: 6, scale: 0.6 });
  b.wait(full ? 1.4 : 0.45);
  return b;
}

/** Holds until the sequence reaches the tier's minimum length for this cut. */
export function padTo(b: Builder, c: SeqCtx, t0: number, tier: SeqTier, shortMin?: number): Builder {
  const lo = c.length === 'short' && shortMin !== undefined ? shortMin : TIER_BOUNDS[tier][c.length][0];
  const min = lo + 0.15;
  const short = min - (b.t - t0);
  if (short > 0) {
    // the remaining time is spent on the aftermath: a slow pull out to the two-shot, never a dead frame
    if (short > 0.25) twoShot(b, c, short, isFull(c) ? 0.95 : undefined);
    b.wait(short);
  }
  return b;
}

/** Consequence and button after a non-lethal hit: pull out wide, the defender's line, the attacker settles. */
export function consequence(b: Builder, c: SeqCtx, tail: number, o: { zoom?: number; hold?: number } = {}): Builder {
  if (isFull(c)) {
    twoShot(b, c, 0.8, o.zoom);
    const line = c.outcome === 'miss' ? null : c.defLine('damaged');
    if (line) b.fork(b.t + 0.2).voice(c.def.pilot, line);
  }
  b.wait(Math.max(tail, o.hold ?? 0));
  return b;
}

// ---------- signature kit ----------
/** A star glint at a point (heel, blade tip, a point of light). */
export function glint(b: Builder, at: Where, color = '#ffffff', scale = 0.8): Builder {
  b.fx('muzzle', { at, color, scale, dur: 0.3, angle: 0.4 });
  return b.sfx('glint');
}
/** The ground answers: a ring along the ground, chunks, dust both ways. */
export function crater(b: Builder, x: number, scale = 1): Builder {
  b.fx('shockwave', { at: { x, y: 0 }, ground: true, scale: 1.6 * scale, dur: 0.9 });
  b.fx('debris', { at: { x, y: 0 }, count: Math.round(10 * scale), scale });
  b.fx('dust', { at: { x, y: 0 }, dir: 1, scale: 1.3 * scale });
  b.fx('dust', { at: { x, y: 0 }, dir: -1, scale: 1.3 * scale });
  return b.sfx('crater');
}
/** Signature opening: letterbox in, theme takeover, the pilot's cut-in with the weapon line. Advances `dur`. */
export function signatureOpen(b: Builder, c: SeqCtx, o: { dur?: number; expr?: string; zoom?: number } = {}): Builder {
  const dur = o.dur ?? 1.6;
  const line = c.line('signature');
  b.letterbox(1, 0.4);
  b.music('theme', { pilot: c.att.pilot });
  twoShot(b, c, 0, o.zoom ?? 0.95);
  b.cam({ zoom: b.camValue('zoom') * 1.06 }, dur, 'linear');
  b.sfx('cutin');
  b.cutin(c.att.pilot, { side: c.att.side, text: line, dur: dur - 0.1, expr: o.expr ?? 'shout', big: true });
  b.voice(c.att.pilot, line);
  return b.wait(dur);
}
/** Short-cut opening for bespoke attacks: bars in and a quick cut-in with the call, so the short cut
 *  still says whose attack it is. Advances `dur`. */
export function shortOpen(b: Builder, c: SeqCtx, dur = 1.3): Builder {
  const line = c.line('signature');
  b.letterbox(1, 0.25);
  twoShot(b, c, 0, 1.0);
  b.sfx('cutin');
  b.cutin(c.att.pilot, { side: c.att.side, text: line, dur: dur - 0.05, expr: 'shout' });
  b.voice(c.att.pilot, line);
  return b.wait(dur);
}
/** Signature close: bars back to normal, the attacker's line for the result. */
export function signatureButton(b: Builder, c: SeqCtx, hold = 1.2): Builder {
  // a kill's line is spoken over the smoke by destroy(); this is the line for a hit
  const line = !killed(c) && c.outcome === 'hit' ? c.line('hit') : null;
  if (line) b.voice(c.att.pilot, line);
  if (isFull(c) && hold > 0.6) {
    // the button: a slow push on the attacker and one small settle, never a dead frame
    onActor(b, c.att, 1.3, hold, { dx: 60 });
    b.pose(c.att, 'ready');
    b.tweenNoWait(c.att, { rot: -0.05, scaleY: 0.98 }, hold * 0.3, 'inOutCubic');
    b.fork(b.t + hold * 0.35).pose(c.att, 'idle').tweenNoWait(c.att, { rot: 0, scaleY: 1 }, hold * 0.4, 'outBack');
  }
  b.letterbox(0.45, 0.6);
  return b.wait(hold);
}
/** Glitch tear for outsider weapons. */
export function tear(b: Builder, c: SeqCtx, strength = 1, dur = 0.3): Builder {
  if (c.weapon.tags.includes('glitch')) b.fx('glitch', { dur, strength });
  return b;
}
