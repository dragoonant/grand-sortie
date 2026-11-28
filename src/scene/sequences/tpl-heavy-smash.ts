// tpl-heavy-smash: intent (the arm goes up, the whole body coils back, the sky dims), release (a leap
// that hangs at its apex in slow motion), consequence (one blow that cracks the ground; a long hold).
// Take 0: low wide angle under the leap. Take 1: tight on the target as the shadow falls on it.
import type { SequenceDef } from './types';
import {
  consequence, destroy, fs, ground, impact, intent, isFull, killed, onActor, padTo, retreatToRest,
  settle, socket, title, twoShot,
} from './common';

export const tplHeavySmash: SequenceDef = {
  id: 'tpl-heavy-smash', tier: 'heavy', takes: 2,
  run(b, c) {
    const t0 = b.t;
    const a = c.att, d = c.def;
    const full = isFull(c);
    const hand = socket(a, 'hand');
    if (full) {
      twoShot(b, c, 0);
      b.wait(0.3);
      intent(b, c, { zoom: 1.35, dur: 1.4 });
      // the wind-up: arm up, a big coil back (anticipation ~25%), energy gathering at the fist
      onActor(b, a, 1.15, 0, { dx: 120, dy: 150 });
      onActor(b, a, 1.5, 2.0, { dx: 100, dy: 110 });
      b.pose(a, 'special');
      b.sfx('servo-heavy');
      b.tween(a, { x: a.restX - a.dir * 70, rot: -0.22, scaleY: 0.92, scaleX: 1.05 }, 0.7, 'outCubic');
      b.fx('charge', { at: hand, dur: 1.4, scale: 1.1, color: c.color, count: 28 });
      b.darken(0.6, 1.0);
      b.focusLines(a, { dur: 1.3, strength: 0.9 });
      if (ground(a)) {
        b.fx('dust', { at: { x: b.get(a, 'x'), y: 0 }, dir: a.dir, scale: 1.0 });
        b.fork(b.t + 0.6).fx('dust', { at: { x: b.get(a, 'x'), y: 0 }, dir: -a.dir, scale: 1.0 });
      }
      b.sfx('charge-heavy');
      b.fork(b.t + 0.3).shake(4, 1.1, { decay: false, freq: 30 });
      b.wait(1.3);
      b.music('silence', { dur: 0.3 });
      b.wait(0.1);
    } else {
      b.pose(a, 'special');
      onActor(b, a, 1.2, 0, { dx: 160, dy: 60 });
      b.tween(a, { rot: -0.2, scaleY: 0.93 }, 0.16, 'outCubic');
    }
    // release: the leap
    b.mark('release');
    title(b, c, fs(c, 1.0, 0.7));
    const gap = Math.min(d.widthPx, 420) * 0.45 + Math.min(a.widthPx, 420) * 0.3 + 20;
    const tx = c.outcome === 'miss' ? d.restX - a.dir * gap * 0.6 : d.restX - a.dir * gap;
    const apexX = (b.get(a, 'x') + tx) / 2, apexY = a.restY - fs(c, 300, 200);
    const up = fs(c, 0.42, 0.24), down = fs(c, 0.2, 0.14);
    b.sfx('leap');
    if (ground(a)) b.fx('dust', { at: { x: b.get(a, 'x'), y: 0 }, dir: -a.dir, scale: 1.3 });
    b.fx('thruster', { at: socket(a, 'back'), angle: Math.PI / 2, dur: up + down, throttle: [[0, 1], [up, 0.4], [up + down, 1]], color: '#ffd0a0' });
    b.set(a, { ghost: 0.6 });
    if (c.take === 0) b.camOn({ x: apexX, y: apexY + 40 }, { zoom: 0.95 }, up, 'outCubic');
    else b.fork(b.t + up * 0.6).camOn(d, { zoom: 1.45, dy: -90 }, 0);
    b.tweenNoWait(a, { x: apexX, rot: -0.1, scaleY: 1, scaleX: 1 }, up, 'outCubic');
    b.tween(a, { y: apexY }, up, 'outCubic');
    if (full) b.slowmo(0.22, 0.45);
    if (full) b.wait(0.45);
    b.pose(a, 'strike');
    // the fall, overshooting the contact pose
    b.speedLines({ dir: a.dir, dur: down + 0.05, strength: 1 });
    if (c.take === 0) b.camOn([a, d], { zoom: 1.25, dy: 40 }, down, 'inCubic');
    b.tweenNoWait(a, { x: tx, rot: 0.32 }, down, 'inCubic');
    b.tween(a, { y: a.restY }, down, 'inCubic');
    b.set(a, { ghost: 0 });
    b.mark('impact');
    const contact = c.outcome === 'miss' || c.outcome === 'barrier' ? undefined : socket(d, 'head', 0, 20);
    const tail = impact(b, c, { strength: 1.6, ...(contact ? { at: contact } : {}) });
    // the ground answers
    const gx = c.outcome === 'miss' ? tx + a.dir * gap * 0.5 : d.restX;
    if (c.outcome !== 'barrier' && ground(d)) {
      b.fx('shockwave', { at: { x: gx, y: 0 }, ground: true, scale: 1.8, dur: 0.9 });
      b.fx('debris', { at: { x: gx, y: 0 }, count: 12, scale: 1.0 });
      b.fx('dust', { at: { x: gx, y: 0 }, dir: a.dir, scale: 1.6 });
      b.fx('dust', { at: { x: gx, y: 0 }, dir: -a.dir, scale: 1.6 });
      b.sfx('crater');
    }
    b.tweenNoWait(a, { rot: 0.24 }, 0.2, 'outBack');
    b.darken(0, 0.8);
    if (killed(c)) {
      destroy(b, c, { style: 'crush' });
      settle(b, a);
      retreatToRest(b, c, a, fs(c, 0.7, 0.4));
      if (full) { twoShot(b, c, 0.6, 1.0); b.wait(0.6); }
      return void padTo(b, c, t0, 'heavy');
    }
    // hold after the big hit
    b.wait(fs(c, 0.6, 0.25));
    if (c.outcome === 'barrier') {
      const x = b.get(a, 'x');
      b.tween(a, { x: x - a.dir * 120, y: a.restY - 60, rot: -0.2 }, 0.3, 'outCubic');
    }
    settle(b, a);
    b.pose(a, 'ready');
    retreatToRest(b, c, a, fs(c, 0.7, 0.4));
    consequence(b, c, Math.max(0, tail - 1.2), { zoom: 1.0, hold: fs(c, 0.8, 0.2) });
    if (full) {
      onActor(b, a, 1.4, 0.6, { dx: 60 });
      b.fx('smoke', { at: hand, dur: 1.8, scale: 0.3, color2: '#b8b0a8' });
      b.set(a, { glow: 0.4 });
      b.tweenNoWait(a, { glow: 0 }, 1.2, 'in');
      b.pose(a, 'idle');
      const line = c.outcome === 'hit' ? c.line('hit') : null;
      if (line) b.voice(a.pilot, line);
      b.wait(0.9);
      twoShot(b, c, 0.7);
      b.wait(0.5);
    }
    padTo(b, c, t0, 'heavy');
  },
};
