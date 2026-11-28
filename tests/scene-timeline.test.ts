// Scene timeline maths: easing, tracks, time-warp, shake (docs/spec/20-scene.md section 10). No canvas.
import { describe, expect, it } from 'vitest';
import {
  compileNum, compileStep, compileWarp, ease, evalNum, evalStep, hash01, noise1, unwarpTime, warpTime,
} from '../src/scene/timeline';
import { evalShake, layerTransform, worldToScreen, type CamState } from '../src/scene/camera';
import { Builder, BuildStore } from '../src/scene/builder';
import { Evaluator } from '../src/scene/evaluate';
import { placeholderRig, resolvePose, heightPx } from '../src/scene/rig';
import { DEV_DATA } from '../src/cutting/devdata';
import type { ActorRef } from '../src/scene/types';
import type { MachineDef, PilotDef } from '../src/engine/types';

describe('easing', () => {
  it('every ease maps 0 to 0 and 1 to 1', () => {
    for (const e of ['linear', 'in', 'out', 'inOut', 'inCubic', 'outCubic', 'inOutCubic', 'inQuart', 'outQuart', 'inOutQuart', 'inExpo', 'outExpo', 'inOutExpo', 'inBack', 'outBack', 'outElastic'] as const) {
      expect(ease(e, 0)).toBe(0);
      expect(ease(e, 1)).toBe(1);
      expect(Number.isFinite(ease(e, 0.37))).toBe(true);
    }
  });
  it('outBack overshoots, inBack anticipates', () => {
    expect(ease('outBack', 0.7)).toBeGreaterThan(1);
    expect(ease('inBack', 0.2)).toBeLessThan(0);
  });
});

describe('numeric tracks', () => {
  it('interpolates between keys and holds outside them', () => {
    const tr = compileNum(0, [{ t0: 1, t1: 2, to: 10, ease: 'linear', seq: 0 }]);
    expect(evalNum(tr, 0)).toBe(0);
    expect(evalNum(tr, 1.5)).toBeCloseTo(5);
    expect(evalNum(tr, 3)).toBe(10);
  });
  it('a later tween starts from the value the earlier one had at its start (no jump)', () => {
    const tr = compileNum(0, [
      { t0: 0, t1: 2, to: 10, ease: 'linear', seq: 0 },
      { t0: 1, t1: 2, to: 0, ease: 'linear', seq: 1 },
    ]);
    expect(evalNum(tr, 1)).toBeCloseTo(5);
    expect(evalNum(tr, 1.5)).toBeCloseTo(2.5);
    expect(evalNum(tr, 2)).toBe(0);
  });
  it('ops authored out of order compile the same as in order', () => {
    const a = compileNum(0, [{ t0: 2, t1: 3, to: 4, ease: 'linear', seq: 0 }, { t0: 0, t1: 1, to: 2, ease: 'linear', seq: 1 }]);
    const b = compileNum(0, [{ t0: 0, t1: 1, to: 2, ease: 'linear', seq: 0 }, { t0: 2, t1: 3, to: 4, ease: 'linear', seq: 1 }]);
    for (const t of [0, 0.5, 1, 1.5, 2.5, 3, 4]) expect(evalNum(a, t)).toBeCloseTo(evalNum(b, t));
  });
  it('colour tracks interpolate per channel', () => {
    const tr = compileNum(0x000000, [{ t0: 0, t1: 1, to: 0xff0000, ease: 'linear', seq: 0 }], true);
    expect(evalNum(tr, 0.5)).toBe(0x800000);
  });
  it('step tracks pick the last value at or before t', () => {
    const tr = compileStep('idle', [{ t: 1, v: 'ready', seq: 0 }, { t: 2, v: 'strike', seq: 1 }]);
    expect(evalStep(tr, 0.5)).toBe('idle');
    expect(evalStep(tr, 1)).toBe('ready');
    expect(evalStep(tr, 9)).toBe('strike');
  });
});

describe('time-warp', () => {
  it('is the identity without windows', () => {
    const w = compileWarp([]);
    expect(warpTime(w, 3.3)).toBe(3.3);
  });
  it('a hit-stop freezes world time and then resumes behind by its length', () => {
    const w = compileWarp([{ t0: 1, t1: 1.1, rate: 0, kind: 'hitstop' }]);
    expect(warpTime(w, 0.5)).toBeCloseTo(0.5);
    expect(warpTime(w, 1.05)).toBeCloseTo(1);
    expect(warpTime(w, 1.1)).toBeCloseTo(1);
    expect(warpTime(w, 2)).toBeCloseTo(1.9);
  });
  it('effects keep a little life in a hit-stop', () => {
    const w = compileWarp([{ t0: 1, t1: 1.1, rate: 0, kind: 'hitstop' }], 0.1);
    expect(warpTime(w, 1.1)).toBeCloseTo(1.01);
  });
  it('slow motion scales the rate; overlapping windows take the slowest', () => {
    const w = compileWarp([{ t0: 0, t1: 1, rate: 0.5, kind: 'slowmo' }, { t0: 0.5, t1: 1, rate: 0.25, kind: 'slowmo' }]);
    expect(warpTime(w, 0.5)).toBeCloseTo(0.25);
    expect(warpTime(w, 1)).toBeCloseTo(0.375);
    expect(warpTime(w, 2)).toBeCloseTo(1.375);
  });
  it('is monotonic and unwarp inverts it outside frozen windows', () => {
    const w = compileWarp([{ t0: 1, t1: 1.2, rate: 0, kind: 'hitstop' }, { t0: 2, t1: 2.5, rate: 0.3, kind: 'slowmo' }]);
    let prev = -1;
    for (let t = 0; t < 4; t += 0.05) { const v = warpTime(w, t); expect(v).toBeGreaterThanOrEqual(prev - 1e-9); prev = v; }
    for (const t of [0.5, 1.5, 2.2, 3.5]) expect(unwarpTime(w, warpTime(w, t))).toBeCloseTo(t);
  });
});

describe('seeded noise and shake', () => {
  it('hash and noise are deterministic', () => {
    expect(hash01(5, 2, 1)).toBe(hash01(5, 2, 1));
    expect(noise1(3, 1.25)).toBe(noise1(3, 1.25));
    expect(Math.abs(noise1(3, 1.25))).toBeLessThanOrEqual(1);
  });
  it('shake is zero outside its window and scaled by the option', () => {
    const cam: CamState = { x: 0, y: 0, zoom: 1, rot: 0, sx: 0, sy: 0, srot: 0 };
    const sh = [{ t0: 1, dur: 0.5, amp: 20, freq: 20, decay: true, seed: 4 }];
    evalShake(sh, 0.5, 1, cam);
    expect(cam.sx).toBe(0);
    evalShake(sh, 1.1, 1, cam);
    const full = cam.sx;
    evalShake(sh, 1.1, 0.5, cam);
    expect(cam.sx).toBeCloseTo(full * 0.5);
    evalShake(sh, 1.1, 0, cam);
    expect(Math.abs(cam.sx)).toBe(0);
  });
});

describe('camera parallax', () => {
  it('follows screen = centre + (world - cam * p) * (1 + (zoom - 1) * p)', () => {
    const cam: CamState = { x: 100, y: -50, zoom: 1.5, rot: 0, sx: 0, sy: 0, srot: 0 };
    const out = { x: 0, y: 0 };
    worldToScreen(cam, 0.55, 300, -200, out);
    const s = 1 + 0.5 * 0.55;
    expect(out.x).toBeCloseTo(960 + (300 - 100 * 0.55) * s);
    expect(out.y).toBeCloseTo(540 + (-200 + 50 * 0.55) * s);
    const lt = { s: 0, ox: 0, oy: 0 };
    layerTransform(cam, 0.55, lt);
    expect(lt.ox + 300 * lt.s).toBeCloseTo(out.x);
  });
});

describe('rig', () => {
  it('display height: 18 m is 300 px, 50 m about 460 px', () => {
    expect(heightPx(18)).toBeCloseTo(300);
    expect(heightPx(50)).toBeGreaterThan(440);
    expect(heightPx(50)).toBeLessThan(480);
  });
  it('pose fallbacks follow the spec chain', () => {
    const has = (s: string[]) => (p: string) => s.includes(p);
    expect(resolvePose(has(['idle']), 'strike')).toBe('idle');
    expect(resolvePose(has(['idle', 'ready']), 'strike')).toBe('ready');
    expect(resolvePose(has(['idle', 'strike']), 'special')).toBe('strike');
    expect(resolvePose(has(['idle', 'hit']), 'down')).toBe('hit');
  });
});

describe('apply(t) is a pure function of time', () => {
  it('sample(a); sample(b); sample(a) equals sample(a)', () => {
    const m = DEV_DATA.machines['dev-tensor'] as MachineDef;
    const rig = placeholderRig(m);
    const ref: ActorRef = { id: 'a', machine: m, pilot: { id: 'p', name: 'P' } as PilotDef, side: 'player', dir: 1, restX: -430, restY: 0, heightPx: rig.heightPx, widthPx: rig.widthPx, env: 'ground', hover: false, set: false, crew: [] };
    const store = new BuildStore(() => 0.5, { reducedFlash: false, shake: 1 }, { env: 'earth', air: false, backdrop: 'plains' });
    store.addActor(ref, rig);
    const b = new Builder(store);
    b.tween(ref, { x: 0, rot: 0.2 }, 1, 'outBack').hitstop(0.1).tween(ref, { x: 200, y: -80 }, 0.5).slowmo(0.3, 0.4).tween(ref, { x: -430, y: 0 }, 0.6);
    b.shake(10, 1);
    const ev = new Evaluator(b.compile());
    const snap = () => { const a = ev.frame.actors[0]; return a ? { ...a.v, cx: ev.frame.cam.sx } : null; };
    ev.sample(0.73); const first = snap();
    ev.sample(2.1); ev.sample(0.1);
    ev.sample(0.73); expect(snap()).toEqual(first);
  });
});
