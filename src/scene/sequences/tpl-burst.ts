// tpl-burst (rapid fire): intent (plant the feet), release (a long burst that walks onto the target),
// consequence (the target is peppered, then the gun runs dry and smokes).
// Take 0: a side track from shooter to target while firing. Take 1: low angle on the shooter, cut to the target.
import { clamp } from '../timeline';
import type { SequenceDef } from './types';
import {
  aim, anticipate, consequence, destroy, dodge, fs, ground, hitPoint, impact, intent, isFull, killed, onActor, padTo,
  settle, socket, title, twoShot,
} from './common';

export const tplBurst: SequenceDef = {
  id: 'tpl-burst', tier: 'standard', takes: 2,
  run(b, c) {
    const t0 = b.t;
    const a = c.att, d = c.def;
    const muzzle = socket(a, 'muzzle');
    const n = fs(c, 16, 9);
    const interval = 0.075;
    const travel = clamp(c.dist / 5000, 0.1, 0.24);
    const burst = (n - 1) * interval;
    if (isFull(c)) {
      intent(b, c, { zoom: 1.45, dur: 1.0, establish: 0.6 });
      if (c.take === 0) onActor(b, a, 1.5, 0.5, { dx: 120 });
      else onActor(b, a, 1.85, 0.5, { dx: 60, dy: 90 });
      anticipate(b, a, { back: 18, lean: 0.06, dur: 0.24, pose: 'ready' });
      if (ground(a)) b.fx('dust', { at: { x: b.get(a, 'x'), y: 0 }, dir: -a.dir, scale: 0.6 });
      b.sfx('stance');
      aim(b, a, 0.3);
    } else {
      b.pose(a, 'fire');
      onActor(b, a, 1.3, 0, { dx: 280 });
      b.wait(0.06);
    }
    b.mark('release');
    title(b, c);
    const miss = c.outcome === 'miss';
    b.fx('tracer', { at: muzzle, to: hitPoint(c), count: n, interval, travel, color: c.color, color2: c.color2, miss, spread: 0.06, width: 4 });
    b.sfx('mg-loop', { vol: 0.9 });
    for (let i = 0; i < n; i += 2) {
      const r = b.fork(b.t + i * interval);
      r.fx('muzzle', { at: muzzle, color: c.color, scale: 0.8 + (i % 4 === 0 ? 0.3 : 0), angle: a.dir > 0 ? 0 : Math.PI });
      const x = r.get(a, 'x');
      r.tweenNoWait(a, { x: x - a.dir * 7, rot: -0.025 }, 0.04, 'outQuart');
      r.fork(r.t + 0.05).tweenNoWait(a, { x, rot: 0 }, 0.09, 'out');
    }
    b.shake(4, burst + 0.2, { decay: false, freq: 30 });
    // the camera tells the travel
    if (c.take === 0) {
      b.cam({ x: (b.get(a, 'x') + b.get(d, 'x')) / 2 + a.dir * 120, zoom: 1.15 }, burst * 0.7, 'inOutCubic');
      b.speedLines({ dir: a.dir, dur: burst * 0.7, strength: 0.35 });
      b.fork(b.t + burst * 0.7).camOn(d, { zoom: 1.5, dx: -a.dir * 60 }, 0.3, 'outCubic');
    } else {
      b.fork(b.t + 0.3).camOn(d, { zoom: 1.65, dx: -a.dir * 30 }, 0);
    }
    b.wait(travel);
    // rounds land: chips and sparks; the final round carries the number
    const hits = Math.floor(n / 3);
    if (miss) {
      // rounds stitch the ground around the target as it boosts clear
      for (let i = 0; i < 5; i++) {
        b.fork(b.t + i * 0.16).fx('dust', { at: { x: d.restX + a.dir * (-60 + i * 70), y: 0 }, dir: a.dir, scale: 0.45 });
      }
      b.fork(b.t + 0.12).fx('spark', { at: { x: d.restX + a.dir * 120, y: -20 }, count: 8, angle: -Math.PI / 2, spread: 1.2 });
      b.wait(burst * 0.55);
      b.mark('impact');
      const tail = impact(b, c, { dodgeLead: burst * 0.5 });
      b.wait(Math.min(tail, 0.6));
    } else {
      if (c.outcome === 'guarded') b.fork(b.t - 0.15).pose(d, 'guard');
      for (let i = 0; i < hits - 1; i++) {
        impact(b.fork(b.t + i * interval * 3), c, { strength: 0.35, final: false, chip: 0.6 / hits, frame: false, react: i % 2 === 0 });
      }
      b.wait(interval * 3 * (hits - 1));
      b.mark('impact');
      const tail = impact(b, c, { strength: 0.9 });
      b.sfx('mg-tail');
      if (killed(c)) {
        // the gun keeps hammering into the fire, then stops
        destroy(b, c, { style: 'riddle' });
        b.pose(a, 'ready');
        b.fx('smoke', { at: muzzle, dur: 1.5, scale: 0.22, color2: '#c8c8d0' });
        settle(b, a);
        return void padTo(b, c, t0, 'standard');
      }
      b.wait(Math.min(tail, 0.4));
      consequence(b, c, Math.max(0, tail - 0.4));
    }
    if (isFull(c)) {
      // button: barrel glow and smoke; the shooter eases off
      onActor(b, a, 1.6, 0.5, { dx: 110 });
      b.fx('smoke', { at: muzzle, dur: 1.6, scale: 0.24, color2: '#c8c8d0' });
      b.set(a, { glow: 0.35 });
      b.tweenNoWait(a, { glow: 0 }, 1.2, 'in');
      b.pose(a, 'ready');
      b.wait(0.55);
      b.pose(a, 'idle');
      settle(b, a);
      twoShot(b, c, 0.5);
      b.wait(0.3);
    }
    void dodge;
    padTo(b, c, t0, 'standard');
  },
};
