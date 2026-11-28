// tpl-area-barrage: intent (rise above the field), release (a salvo fired high), consequence (the rain
// falls on the whole area; the director then cuts to every other struck unit).
// Take 0: tilt up with the salvo, then a wide on the field. Take 1: from the ground among the targets.
import type { SequenceDef } from './types';
import {
  anticipate, consequence, destroy, fs, ground, hitPoint, impact, intent, isFull, killed, onActor, padTo,
  retreatToRest, settle, socket, title, twoShot,
} from './common';

export const tplAreaBarrage: SequenceDef = {
  id: 'tpl-area-barrage', tier: 'heavy', takes: 2,
  run(b, c) {
    const t0 = b.t;
    const a = c.att, d = c.def;
    const full = isFull(c);
    const back = socket(a, 'back', 0, -30);
    const lift = fs(c, 170, 110);
    if (full) {
      twoShot(b, c, 0, 0.95);
      b.wait(0.3);
      intent(b, c, { zoom: 1.3, dur: 1.3 });
      // rise above the field
      anticipate(b, a, { back: 10, lean: 0.05, dur: 0.25, pose: 'special' });
      b.fx('thruster', { at: socket(a, 'back'), angle: Math.PI / 2, dur: 0.9, throttle: [[0, 0.3], [0.2, 1], [0.9, 0.6]], color: '#ffd0a0' });
      if (ground(a)) b.fx('dust', { at: { x: b.get(a, 'x'), y: 0 }, dir: 0, scale: 1.4 });
      b.sfx('thruster-ignite');
      b.tween(a, { y: a.restY - lift, rot: 0, scaleY: 1, scaleX: 1 }, 0.8, 'outCubic');
      b.focusLines(d, { dur: 0.7, strength: 0.5, color: '#ffc080' });
      b.sfx('lock-wide');
      b.wait(0.6);
    } else {
      b.pose(a, 'special');
      b.tween(a, { y: a.restY - lift }, 0.2, 'outCubic');
    }
    b.mark('release');
    title(b, c);
    const n = fs(c, 18, 10);
    const interval = fs(c, 0.06, 0.04);
    const travel = fs(c, 1.7, 0.85);
    b.fx('missile', { at: back, to: hitPoint(c), count: n, interval, travel, color: '#fff0c0', color2: '#cfcfd8', miss: c.outcome === 'miss', spread: 2.6, seed: 3, dir: a.dir, angle: -Math.PI / 2 });
    for (let i = 0; i < n; i += 3) b.fork(b.t + i * interval).sfx('missile-launch', { rate: 0.9 + (i % 4) * 0.06 });
    b.shake(4, n * interval, { decay: false });
    if (c.take === 0 || !full) {
      b.cam({ y: b.get(a, 'y') - 640, zoom: 0.95 }, fs(c, 0.7, 0.35), 'outCubic');
      b.fork(b.t + fs(c, 0.75, 0.35)).camOn(d, { zoom: d.set ? 0.65 : 0.85, dy: -60 }, fs(c, 0.7, 0.4), 'inOutCubic');
    } else {
      b.fork(b.t + 0.4).camOn(d, { zoom: 1.0, dx: a.dir * 120, dy: 40 }, 0);
      b.fork(b.t + 0.45).cam({ zoom: 0.85 }, travel, 'inOutCubic');
    }
    b.darken(0.35, 0.8);
    b.wait(travel);
    // the rain: detonations across the whole area
    const span = (n - 1) * interval;
    const area = 520;
    for (let i = 0; i < (full ? 10 : 6); i++) {
      const x = d.restX + (c.rand() - 0.5) * area * 2;
      const r = b.fork(b.t + (i / (full ? 10 : 6)) * span);
      r.fx('explosion', { at: { x, y: -10 - c.rand() * 30 }, size: c.rand() < 0.3 ? 'medium' : 'small', scale: 0.8, layer: c.rand() < 0.5 ? 'back' : 'front' });
      r.fx('dust', { at: { x, y: 0 }, dir: Math.sign(x - d.restX) || 1, scale: 0.7 });
      r.sfx('explosion-s', { vol: 0.5 });
    }
    b.shake(10, span + 0.3, { decay: false, freq: 18 });
    let tail = 0;
    if (c.outcome === 'miss') {
      b.wait(span * 0.5);
      b.mark('impact');
      tail = impact(b, c, { dodgeLead: span * 0.5, strength: 1.4 });
    } else {
      if (c.outcome === 'guarded') b.fork(b.t - 0.3).pose(d, 'guard');
      impact(b.fork(b.t + span * 0.2), c, { strength: 0.6, final: false, chip: 0.25, frame: false });
      impact(b.fork(b.t + span * 0.55), c, { strength: 0.6, final: false, chip: 0.25, frame: false, react: false });
      b.wait(span * 0.85);
      b.mark('impact');
      tail = impact(b, c, { strength: 1.35 });
    }
    b.darken(0, 1.0);
    if (killed(c)) {
      destroy(b, c, { style: 'saturate' });
      settle(b, a);
      retreatToRest(b, c, a, 0.6);
      return void padTo(b, c, t0, 'heavy');
    }
    b.wait(fs(c, 0.5, 0.15));
    consequence(b, c, Math.max(0, tail - 0.5), { zoom: 0.9, hold: fs(c, 0.9, 0.25) });
    // descend back to the mark
    b.pose(a, 'idle');
    b.tween(a, { y: a.restY }, fs(c, 0.7, 0.35), 'inOutCubic');
    if (ground(a)) b.fx('dust', { at: { x: a.restX, y: 0 }, dir: 0, scale: 0.8 });
    if (full) {
      onActor(b, a, 1.3, 0.6, { dx: 60 });
      b.fx('smoke', { at: back, dur: 2, scale: 0.35, color2: '#c8c8d0' });
      const line = c.outcome === 'hit' ? c.line('hit') : null;
      if (line) b.voice(a.pilot, line);
      b.wait(0.9);
      twoShot(b, c, 0.7, 0.95);
      b.wait(0.4);
    }
    padTo(b, c, t0, 'heavy');
  },
};
