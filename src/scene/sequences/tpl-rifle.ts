// tpl-rifle: intent (aim), release (a short burst of aimed rounds), consequence (the target staggers).
// Take 0: whip pan with the rounds. Take 1: reverse angle on the shooter, cut to the target on the shot.
import { clamp } from '../timeline';
import type { SequenceDef } from './types';
import {
  aim, consequence, destroy, fs, hitPoint, impact, intent, isFull, killed, onActor, overShoulder, padTo, recoil,
  reverseShot, settle, socket, title, twoShot,
} from './common';

export const tplRifle: SequenceDef = {
  id: 'tpl-rifle', tier: 'standard', takes: 2,
  run(b, c) {
    const t0 = b.t;
    const a = c.att, d = c.def;
    const muzzle = socket(a, 'muzzle');
    const rounds = fs(c, 3, 2);
    const interval = 0.14;
    const travel = clamp(c.dist / 4200, 0.12, 0.3);
    if (isFull(c)) {
      intent(b, c, { zoom: 1.5, establish: 0.6 });
      // wind-up: bring the rifle up, a glint at the muzzle
      if (c.take === 0) onActor(b, a, 1.75, 0.55, { dx: 150, dy: 20 });
      else reverseShot(b, c, 0.55, 1.4);
      aim(b, a, 0.36);
      b.focusLines(a, { dur: 0.45, strength: 0.5 });
      b.fx('charge', { at: muzzle, dur: 0.32, scale: 0.3, color: c.color, count: 10 });
      b.sfx('rifle-ready');
      b.wait(0.3);
    } else {
      b.pose(a, 'fire');
      onActor(b, a, 1.35, 0, { dx: 260 });
      b.wait(0.08);
    }
    b.mark('release');
    title(b, c);
    b.fx('tracer', { at: muzzle, to: hitPoint(c), count: rounds, interval, travel, color: c.color, color2: c.color2, miss: c.outcome === 'miss', spread: 0.025, width: 5 });
    for (let i = 0; i < rounds; i++) {
      const r = b.fork(b.t + i * interval);
      r.fx('muzzle', { at: muzzle, color: c.color, scale: 1, angle: a.dir > 0 ? 0 : Math.PI });
      r.sfx('rifle', { pan: a.dir * -0.4, rate: 0.95 + i * 0.04 });
      recoil(r, a, 14);
    }
    // cut on the shot
    if (c.take === 0) {
      b.speedLines({ dir: a.dir, dur: travel + 0.15, strength: 0.6 });
      onActor(b, d, 1.45, travel + 0.06, { dx: -90 });
      b.cam({ x: b.get(d, 'x') - d.dir * 90 }, travel + 0.06, 'inOutExpo');
    } else {
      b.fork(b.t + Math.min(0.08, travel * 0.5)).camOn(d, { zoom: 1.6, dx: -a.dir * 40 }, 0);
    }
    b.wait(travel);
    let tail = 0;
    for (let i = 0; i < rounds; i++) {
      const last = i === rounds - 1;
      if (last) b.mark('impact');
      tail = impact(b, c, last ? { strength: 0.95 } : { strength: 0.45, final: false, chip: 0.3, frame: false });
      if (!last) b.wait(Math.max(0.02, interval - 0.01));
    }
    if (killed(c)) {
      // the kill is seen from the shooter's side: the rifle comes down while the target goes up behind
      overShoulder(b, c, 0, 1.2);
      b.fork(b.t + 0.4).pose(a, 'ready');
      destroy(b, c, { style: 'chain', cam: false });
      b.pose(a, 'idle');
      settle(b, a);
      return void padTo(b, c, t0, 'standard');
    }
    b.wait(Math.min(tail, 0.35));
    consequence(b, c, Math.max(0, tail - 0.35), { hold: 0.2 });
    if (isFull(c)) {
      // button: the shooter lowers the rifle; a casing rings off the ground
      onActor(b, a, 1.4, 0.6, { dx: 60 });
      b.pose(a, 'ready');
      b.fx('smoke', { at: muzzle, dur: 1.4, scale: 0.18, color2: '#c0c4cc' });
      const line = c.outcome === 'hit' ? c.line('hit') : null;
      if (line) b.voice(a.pilot, line);
      b.wait(0.45);
      b.pose(a, 'idle');
      settle(b, a);
      b.wait(0.3);
      twoShot(b, c, 0.5);
    }
    padTo(b, c, t0, 'standard');
  },
};
