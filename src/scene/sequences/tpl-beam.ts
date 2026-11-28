// tpl-beam: intent (the charge: particles drawn in, the set dims), release (the beam snaps out and holds),
// consequence (burned, shoved back, or punched straight through on a kill).
// Take 0: locked wide profile, the widest pose. Take 1: from behind the shooter.
import { clamp } from '../timeline';
import type { SequenceDef } from './types';
import {
  aim, consequence, destroy, fs, hitPoint, impact, intent, isFull, killed, onActor, overShoulder, padTo, recoil,
  settle, socket, tear, title, twoShot,
} from './common';

export const tplBeam: SequenceDef = {
  id: 'tpl-beam', tier: 'standard', takes: 2,
  run(b, c) {
    const t0 = b.t;
    const a = c.att, d = c.def;
    const muzzle = socket(a, 'muzzle');
    const full = isFull(c);
    if (full) {
      intent(b, c, { zoom: 1.45, dur: 1.05, establish: 0.6 });
      // wind-up: low angle, slow push, particles drawn in, the world dims
      onActor(b, a, 1.55, 0, { dx: 110, dy: 70 });
      onActor(b, a, 1.8, 0.95, { dx: 130, dy: 60 });
      aim(b.fork(), a, 0.3);
      b.fx('charge', { at: muzzle, dur: 0.95, scale: 0.9, color: c.color, count: 26 });
      b.darken(0.45, 0.5);
      b.focusLines(a, { dur: 0.9, strength: 0.7 });
      b.sfx('beam-charge');
      b.wait(0.85);
      b.music('silence', { dur: 0.12 });
      b.wait(0.12);
    } else {
      b.pose(a, 'fire');
      onActor(b, a, 1.3, 0, { dx: 250 });
      b.fx('charge', { at: muzzle, dur: 0.22, scale: 0.5, color: c.color, count: 12 });
      b.wait(0.2);
    }
    // release
    b.mark('release');
    tear(b, c, 1, 0.3);
    const kill = killed(c);
    const grow = clamp(c.dist / 9000, 0.08, 0.16);
    const hold = fs(c, 0.75, 0.4);
    const beamDur = grow + hold + 0.45;
    const through = { x: d.restX + a.dir * 1100, y: d.restY - Math.min(d.heightPx, 700) * 0.5 };
    b.fx('beam', { at: muzzle, to: hitPoint(c), dur: beamDur, color: c.color, color2: c.color2, width: fs(c, 38, 30), seed: 11 });
    b.fx('muzzle', { at: muzzle, color: c.color, scale: 2, dur: 0.3, angle: a.dir > 0 ? 0 : Math.PI });
    b.sfx('beam', { pan: a.dir * -0.3 });
    recoil(b, a, 24);
    b.shake(5, beamDur, { decay: false, freq: 26 });
    b.darken(0.25, 0.3);
    title(b, c);
    if (c.take === 0) twoShot(b, c, 0.0, 1.05);
    else overShoulder(b, c, 0, 1.25);
    b.wait(grow);
    let tail = 0;
    if (c.outcome === 'miss') {
      // the target slides out of the line; the beam scorches the ground far behind
      b.mark('impact');
      tail = impact(b, c, { dodgeLead: grow + 0.05, strength: 1.2 });
      b.fork(b.t + 0.15).fx('explosion', { at: { x: d.restX + a.dir * 900, y: -20 }, size: 'medium', scale: 0.8, layer: 'back' });
      b.wait(hold);
    } else {
      // the beam bites and holds: sparks spray, the target is pushed
      const hp = hitPoint(c);
      for (let i = 0; i < 3; i++) b.fork(b.t + i * hold / 3).fx('spark', { at: hp, count: 10, angle: a.dir > 0 ? Math.PI : 0, spread: 1.8, color: c.color });
      if (c.outcome === 'barrier') {
        b.fx('barrier', { at: socket(d, 'core'), to: hp, dur: hold + 0.6, color: '#9ff4ff', radius: Math.min(d.heightPx, 520) * 0.62, dir: -a.dir });
      } else if (!d.set) {
        b.pose(d, c.outcome === 'guarded' ? 'guard' : 'hit');
        b.tweenNoWait(d, { x: d.restX + a.dir * (c.outcome === 'guarded' ? 70 : 40), flash: 0.4 }, hold, 'outCubic');
      }
      b.fx('lightning', { at: muzzle, to: hp, dur: hold, count: 2, color: c.color, scale: 0.6 });
      if (full) b.camOn(d, { zoom: 1.5, dx: -a.dir * 70 }, hold * 0.8, 'inOutCubic');
      b.wait(hold);
      b.mark('impact');
      tear(b, c, 1.2, 0.35);
      tail = impact(b, c, { strength: 1.1 });
    }
    b.darken(0, 0.5);
    if (kill) {
      // punched through: the beam exits the far side, the core lights from inside, then it goes
      b.fx('beam', { at: muzzle, to: through, dur: 0.55, color: c.color, color2: c.color2, width: 46, seed: 12 });
      b.fx('explosion', { at: { x: d.restX + a.dir * 300, y: through.y }, size: 'small', scale: 0.8 });
      onActor(b, d, 1.4, 0);
      b.tweenNoWait(d, { glow: 1, scaleX: 1.04 }, 0.4, 'in');
      b.wait(0.4);
      b.pose(a, 'ready');
      destroy(b, c, { style: 'core' });
      b.pose(a, 'idle');
      settle(b, a);
      return void padTo(b, c, t0, 'standard');
    }
    b.wait(Math.min(tail, 0.3));
    consequence(b, c, Math.max(0, tail - 0.3), { hold: 0.2 });
    if (full) {
      // button: the emitter vents and cools
      onActor(b, a, 1.55, 0.5, { dx: 90 });
      b.fx('smoke', { at: muzzle, dur: 1.6, scale: 0.22, color2: '#a8c8d8' });
      b.set(a, { glow: 0.4 });
      b.tweenNoWait(a, { glow: 0 }, 1.0, 'in');
      b.pose(a, 'ready');
      b.wait(0.5);
      b.pose(a, 'idle');
      settle(b, a);
      twoShot(b, c, 0.5);
      b.wait(0.3);
    }
    padTo(b, c, t0, 'standard');
  },
};
