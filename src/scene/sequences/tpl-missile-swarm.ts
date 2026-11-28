// tpl-missile-swarm: intent (hatches open, locks tone in), release (a staggered launch that blooms upward),
// travel (the camera threads the trails), consequence (a ripple of detonations; or the target twists
// through most of them).
// Take 0: chase the swarm from behind the launcher. Take 1: from the target's side, the swarm coming in.
import { clamp } from '../timeline';
import type { SequenceDef } from './types';
import {
  anticipate, consequence, destroy, dodge, fs, hitPoint, impact, intent, isFull, killed, onActor, padTo,
  settle, socket, title, twoShot,
} from './common';

export const tplMissileSwarm: SequenceDef = {
  id: 'tpl-missile-swarm', tier: 'heavy', takes: 2,
  run(b, c) {
    const t0 = b.t;
    const a = c.att, d = c.def;
    const full = isFull(c);
    const back = socket(a, 'back', 0, -20);
    const n = fs(c, 14, 8);
    const interval = fs(c, 0.085, 0.05);
    const travel = fs(c, clamp(c.dist / 650, 1.3, 1.7), 0.75);
    if (full) {
      twoShot(b, c, 0);
      b.wait(0.25);
      intent(b, c, { zoom: 1.35, dur: 1.4 });
      // hatches open; lock tones on the target
      anticipate(b, a, { back: 20, lean: 0.06, dur: 0.3, pose: 'special' });
      b.sfx('hatch');
      b.fx('smoke', { at: back, dur: 1.2, scale: 0.25, color2: '#d0d0d8' });
      b.camOn(d, { zoom: 1.6 }, 0);
      b.focusLines(d, { dur: 0.9, strength: 0.6, color: '#ffd0a0' });
      for (let i = 0; i < 3; i++) b.fork(b.t + i * 0.25).sfx('lock', { rate: 1 + i * 0.12 });
      b.wait(0.95);
      onActor(b, a, 1.25, 0, { dx: 60, dy: -40 });
      b.wait(0.1);
    } else {
      b.pose(a, 'special');
      onActor(b, a, 1.1, 0, { dx: 220, dy: -60 });
      b.wait(0.1);
    }
    b.mark('release');
    title(b, c);
    const miss = c.outcome === 'miss';
    b.fx('missile', { at: back, to: hitPoint(c), count: n, interval, travel, color: '#fff0c0', color2: '#d8d8e0', miss, spread: 1, seed: 7, dir: a.dir });
    for (let i = 0; i < n; i += 2) {
      const r = b.fork(b.t + i * interval);
      r.sfx('missile-launch', { pan: a.dir * -0.4, rate: 0.9 + (i % 5) * 0.05 });
      r.fx('muzzle', { at: back, color: '#ffd8a0', scale: 0.7, angle: -Math.PI / 2 });
    }
    b.shake(5, n * interval + 0.2, { decay: false, freq: 18 });
    // travel: thread the trails
    if (full) {
      if (c.take === 0) {
        b.cam({ y: b.get(a, 'y') - 520, zoom: 1.0 }, 0.6, 'outCubic');
        // thread the camera between the trails once
        b.fork(b.t + 0.5).camOn({ x: (b.get(a, 'x') + b.get(d, 'x')) / 2, y: -420 }, { zoom: 1.45 }, 0.35, 'inOutCubic');
        b.fork(b.t + 0.9).camOn([a, d], { zoom: 0.85, dy: -220 }, 0.4, 'inOutCubic');
        b.fork(b.t + 1.1).camOn(d, { zoom: 1.2, dx: -a.dir * 220, dy: -60 }, travel - 0.9, 'inOutCubic');
      } else {
        b.fork(b.t + 0.35).camOn(d, { zoom: 0.95, dx: -a.dir * 380, dy: -120 }, 0);
        b.fork(b.t + 0.4).cam({ zoom: 1.2 }, travel, 'inOutCubic');
      }
      b.speedLines({ dir: a.dir, dur: travel * 0.6, strength: 0.5 });
    } else {
      b.fork(b.t + 0.2).camOn(d, { zoom: 1.1, dx: -a.dir * 160 }, travel - 0.1, 'inOutCubic');
    }
    const firstArrive = travel;
    b.wait(firstArrive);
    const span = (n - 1) * interval;
    let tail = 0;
    if (miss) {
      // the target twists through: three cuts of movement against the stream
      const d0 = b.fork(b.t - 0.2);
      for (let i = 0; i < 2; i++) {
        const r = d0.fork(d0.t + i * span * 0.4);
        r.set(d, { ghost: 0.9 });
        r.tweenNoWait(d, { x: d.restX + a.dir * (i % 2 ? 40 : 110), y: d.restY - 60 - i * 40, rot: i % 2 ? 0.12 : -0.14 }, 0.16, 'outExpo');
      }
      b.wait(span * 0.8);
      b.mark('impact');
      tail = impact(b, c, { dodgeLead: 0.1, strength: 1.2 });
    } else {
      if (c.outcome === 'guarded') b.fork(b.t - 0.3).pose(d, 'guard');
      const chips = Math.min(5, n - 1);
      for (let i = 0; i < chips; i++) {
        impact(b.fork(b.t + (i * span) / chips), c, { strength: 0.4, final: false, chip: 0.5 / chips, frame: false, react: i === 0 || i === 3 });
      }
      b.wait(span);
      b.mark('impact');
      tail = impact(b, c, { strength: 1.35 });
    }
    if (killed(c)) {
      // swallowed: the last missiles keep landing into the fireball, the camera rises away
      destroy(b, c, { style: 'swallow' });
      if (full) {
        b.pose(a, 'idle');
        settle(b, a);
        twoShot(b, c, 0.8, 0.95);
        b.wait(0.8);
      }
      return void padTo(b, c, t0, 'heavy');
    }
    b.wait(fs(c, 0.45, 0.15));
    consequence(b, c, Math.max(0, tail - 0.45), { zoom: 1.0, hold: fs(c, 1.0, 0.3) });
    if (full) {
      // button: hatches close; a last trail drifts across the frame
      onActor(b, a, 1.35, 0.7, { dx: 60 });
      b.sfx('hatch-close');
      b.fx('smoke', { at: back, dur: 2, scale: 0.3, color2: '#d0d0d8' });
      b.pose(a, 'ready');
      b.wait(0.6);
      b.pose(a, 'idle');
      settle(b, a);
      const line = c.outcome === 'hit' ? c.line('hit') : c.outcome === 'miss' ? null : c.line('hit');
      if (line) b.voice(a.pilot, line);
      twoShot(b, c, 0.8);
      b.wait(0.8);
    }
    void dodge;
    padTo(b, c, t0, 'heavy');
  },
};
