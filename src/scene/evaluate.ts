// Evaluates a compiled clip at any time t, into a reused frame state. Pure and stateless across calls:
// sample(a); sample(b); sample(a) gives the same values as sample(a) (SCN-2).
import type { CamState } from './camera';
import { evalShake } from './camera';
import { socketLocal, resolvePose } from './rig';
import { clamp, ease, evalNum, evalStep, warpTime } from './timeline';
import {
  NUM_PROPS, isSocket,
  type ActorRef, type ActorRig, type ActorTracks, type ClipData, type NumProp, type Point, type Where,
} from './types';

export interface ActorFrame {
  id: string; ref: ActorRef; rig: ActorRig; tracks: ActorTracks;
  v: Record<NumProp, number>;
  pose: string; drawPose: string; z: 'back' | 'front';
  /** world time this actor was evaluated at */ wt: number;
  /** final y including hover bob */ yb: number;
}
export interface FrameState {
  t: number; wa: number; wf: number;
  cam: CamState;
  actors: ActorFrame[];
  letterbox: number; darken: number; fade: number; black: number;
  flash: number; flashColor: string;
  impact: number; impactAccent: string; impactInvert: boolean; impactDesat: boolean;
  blur: number; blurAt: Point;
  hudAlpha: number;
}

export class Evaluator {
  readonly frame: FrameState;
  private byId = new Map<string, ActorFrame>();
  private tmp: Record<NumProp, number> = {} as Record<NumProp, number>;
  constructor(readonly data: ClipData) {
    const actors = data.actors.map((tr): ActorFrame => {
      const v = {} as Record<NumProp, number>;
      for (const p of NUM_PROPS) v[p] = 0;
      return { id: tr.ref.id, ref: tr.ref, rig: tr.rig, tracks: tr, v, pose: 'idle', drawPose: 'idle', z: 'front', wt: 0, yb: 0 };
    });
    for (const a of actors) this.byId.set(a.id, a);
    for (const p of NUM_PROPS) this.tmp[p] = 0;
    this.frame = {
      t: 0, wa: 0, wf: 0,
      cam: { x: 0, y: 0, zoom: 1, rot: 0, sx: 0, sy: 0, srot: 0 },
      actors,
      letterbox: 0, darken: 0, fade: 0, black: 0, flash: 0, flashColor: '#ffffff',
      impact: 0, impactAccent: '#ff3020', impactInvert: false, impactDesat: false,
      blur: 0, blurAt: { x: 0, y: 0 }, hudAlpha: 1,
    };
  }

  actor(id: string): ActorFrame | undefined { return this.byId.get(id); }

  /** Evaluates every actor property at world time wt into out. */
  static actorAt(tr: ActorTracks, wt: number, out: Record<NumProp, number>): void {
    for (const p of NUM_PROPS) out[p] = evalNum(tr.num[p], wt);
  }

  sample(tIn: number): FrameState {
    const d = this.data;
    const f = this.frame;
    const t = Math.max(0, Math.min(d.duration, tIn));
    f.t = t;
    f.wa = warpTime(d.warpA, t);
    f.wf = warpTime(d.warpF, t);
    const wa = d.stepped ? Math.floor(f.wa * 12) / 12 : f.wa;
    for (const a of f.actors) {
      a.wt = wa;
      Evaluator.actorAt(a.tracks, wa, a.v);
      a.pose = evalStep(a.tracks.pose, wa);
      a.drawPose = resolvePose((k) => a.rig.poses[k] !== undefined, a.pose);
      a.z = evalStep(a.tracks.z, wa);
      a.yb = a.v.y + (a.v.bob !== 0 ? a.v.bob * Math.sin(f.wa * 1.7 + (a.ref.dir > 0 ? 0 : 2.1)) : 0);
    }
    // camera
    const c = f.cam;
    c.x = evalNum(d.cam.x, t);
    c.y = evalNum(d.cam.y, t);
    c.zoom = evalNum(d.cam.zoom, t);
    c.rot = evalNum(d.cam.rot, t);
    for (const fo of d.follows) {
      if (t < fo.t0 || t > fo.t1) continue;
      const a = this.byId.get(fo.actor);
      if (!a) continue;
      const wl = warpTime(d.warpA, Math.max(0, t - fo.lag));
      const fx = evalNum(a.tracks.num.x, wl) + fo.dx;
      const fy = evalNum(a.tracks.num.y, wl) + fo.dy;
      const k = ease('outCubic', clamp((t - fo.t0) / 0.22));
      c.x += (fx - c.x) * k;
      c.y += (fy - c.y) * k;
      if (fo.zoom !== null) c.zoom += (fo.zoom - c.zoom) * k;
    }
    evalShake(d.shakes, t, d.shakeScale, c);
    // screen
    f.letterbox = evalNum(d.screen.letterbox, t);
    f.darken = evalNum(d.screen.darken, t);
    f.fade = evalNum(d.screen.fade, t);
    f.black = evalNum(d.screen.black, t);
    let fl = 0, flc = '#ffffff';
    for (const e of d.screen.flashes) {
      const u = t - e.t0;
      if (u < 0 || u > e.dur) continue;
      const v = e.peak * Math.min(1, u / 0.025) * (1 - u / e.dur) ** 1.6;
      if (v > fl) { fl = v; flc = e.color; }
    }
    f.flash = fl; f.flashColor = flc;
    f.impact = 0; f.impactDesat = false; f.impactInvert = false;
    for (const e of d.screen.impacts) {
      const u = t - e.t0;
      if (u < 0 || u >= e.dur) continue;
      f.impact = e.desat ? Math.min(1, u / 0.05, (e.dur - u) / (e.dur * 0.35)) : 1;
      f.impactAccent = e.accent;
      // invert on the second frame of a held impact frame, like a hand-cut negative
      f.impactInvert = e.invert && u > e.dur * 0.5;
      f.impactDesat = e.desat;
    }
    f.blur = 0;
    for (const e of d.screen.blur) {
      const u = t - e.t0;
      if (u < 0 || u > e.dur) continue;
      const v = e.amount * (1 - u / e.dur) ** 2;
      if (v > f.blur) { f.blur = v; this.resolve(e.at, f.blurAt); }
    }
    f.hudAlpha = evalNum(d.hud.alpha, t);
    return f;
  }

  /** World position of a point or socket at the current frame. */
  resolve(w: Where, out: Point): Point {
    if (!isSocket(w)) { out.x = w.x; out.y = w.y; return out; }
    const a = this.byId.get(w.actor);
    if (!a) { out.x = 0; out.y = -150; return out; }
    const loc = socketLocal(a.rig, a.drawPose, w.socket);
    const v = a.v;
    const lx = loc.x * v.scaleX * a.ref.dir, ly = loc.y * v.scaleY;
    const cr = Math.cos(v.rot * a.ref.dir), sr = Math.sin(v.rot * a.ref.dir);
    out.x = v.x + lx * cr - ly * sr + (w.dx ?? 0);
    out.y = a.yb + lx * sr + ly * cr + (w.dy ?? 0);
    return out;
  }
}
