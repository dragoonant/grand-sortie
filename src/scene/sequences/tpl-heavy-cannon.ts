// tpl-heavy-cannon: intent (brace, anchors down, the long charge), release (one round; the recoil moves
// the machine), travel (the projectile camera, ramped into slow motion), consequence (a big hit and a hold).
import { clamp } from '../timeline';
import type { SequenceDef } from './types';
import {
  anticipate, consequence, destroy, fs, ground, hitPoint, impact, intent, isFull, killed, onActor, padTo,
  settle, socket, title, twoShot,
} from './common';

export const tplHeavyCannon: SequenceDef = {
  id: 'tpl-heavy-cannon', tier: 'heavy', takes: 2,
  run(b, c) {
    const t0 = b.t;
    const a = c.att, d = c.def;
    const muzzle = socket(a, 'muzzle');
    const full = isFull(c);
    if (full) {
      twoShot(b, c, 0);
      b.wait(0.3);
      intent(b, c, { zoom: 1.3, dur: 1.5 });
      // brace: plant, anchors bite, the barrel comes level
      anticipate(b, a, { back: 34, lean: 0.12, dur: 0.4, pose: 'fire' });
      if (ground(a)) {
        b.fx('dust', { at: { x: b.get(a, 'x') - a.dir * 40, y: 0 }, dir: -a.dir, scale: 1.2 });
        b.fx('debris', { at: { x: b.get(a, 'x') - a.dir * 50, y: 0 }, count: 5, scale: 0.5 });
      }
      b.sfx('lock-heavy');
      b.shake(6, 0.3);
      b.tween(a, { rot: 0.03, scaleY: 0.96, scaleX: 1.02 }, 0.3, 'outBack');
      // the charge: low angle, slow push, the set dims
      onActor(b, a, 1.15, 0, { dx: 200, dy: 140 });
      onActor(b, a, 1.55, 1.8, { dx: 170, dy: 100 });
      b.fx('charge', { at: muzzle, dur: 1.7, scale: 1.3, color: c.color, count: 30 });
      b.darken(0.55, 0.9);
      b.focusLines(a, { dur: 1.6, strength: 0.8 });
      b.sfx('charge-heavy');
      b.fork(b.t + 0.6).shake(3, 1.2, { decay: false, freq: 34 });
      b.wait(1.7);
      b.music('silence', { dur: 0.25 });
      b.wait(0.25);
    } else {
      b.pose(a, 'fire');
      onActor(b, a, 1.25, 0, { dx: 260 });
      b.fx('charge', { at: muzzle, dur: 0.3, scale: 0.8, color: c.color, count: 14 });
      b.wait(0.3);
    }
    // release
    b.mark('release');
    title(b, c, fs(c, 1.0, 0.7));
    b.fx('muzzle', { at: muzzle, color: c.color, scale: 3, dur: 0.35, angle: a.dir > 0 ? 0 : Math.PI });
    b.fx('shockwave', { at: muzzle, scale: 1.1, dur: 0.6 });
    if (ground(a)) b.fx('dust', { at: { x: b.get(a, 'x'), y: 0 }, dir: -a.dir, scale: 1.6 });
    b.screenFlash(c.color, 0.12, 0.25);
    b.sfx('cannon', { vol: 1 });
    b.shake(24, 0.6);
    b.darken(0.2, 0.25);
    const x = b.get(a, 'x');
    b.tweenNoWait(a, { x: x - a.dir * 70, rot: -0.12 }, 0.09, 'outQuart');
    b.fork(b.t + 0.09).tweenNoWait(a, { x: x - a.dir * 55, rot: 0 }, 0.6, 'outBack');
    const travel = fs(c, clamp(c.dist / 900, 0.8, 1.1), 0.4);
    b.fx('tracer', { at: muzzle, to: hitPoint(c), count: 1, travel, color: c.color, color2: c.color2, width: 16, miss: c.outcome === 'miss', scale: 2 });
    if (full) {
      // the projectile camera, earned once: ride the round, ramp into the contact
      const p0 = b.socketPos(a, 'muzzle');
      const p1 = { x: b.get(d, 'x') - a.dir * 160, y: b.get(d, 'y') - Math.min(d.heightPx, 700) * 0.5 };
      b.cam({ x: p0.x + a.dir * 200, y: p0.y, zoom: 1.7 }, 0.1, 'outCubic');
      b.fork(b.t + 0.1).cam({ x: p1.x, y: p1.y, zoom: 1.45 }, travel - 0.1, 'inOutCubic');
      b.speedLines({ dir: a.dir, dur: travel, strength: 1 });
      b.fork(b.t + travel - 0.4).slowmo(0.25, 0.4);
      b.wait(travel);
    } else {
      b.fork(b.t + 0.12).camOn(d, { zoom: 1.4, dx: -a.dir * 80 }, 0);
      b.wait(travel);
    }
    b.mark('impact');
    const tail = impact(b, c, { strength: 1.5 });
    if (c.outcome !== 'miss' && c.outcome !== 'barrier') {
      b.fx('shockwave', { at: hitPoint(c), scale: 1.4 });
      b.fx('debris', { at: hitPoint(c), count: 10, scale: 0.9 });
    } else if (c.outcome === 'miss') {
      b.fork(b.t + 0.25).fx('explosion', { at: { x: d.restX + a.dir * 900, y: -10 }, size: 'large', scale: 0.8, layer: 'back' });
    }
    b.darken(0, 0.6);
    if (killed(c)) {
      destroy(b, c, { style: 'delayed' });
      if (full) {
        twoShot(b, c, 0.8, 1.0);
        b.fx('smoke', { at: socket(a, 'back'), dur: 2.4, scale: 0.4, color2: '#b0b0b8' });
        b.pose(a, 'idle');
        settle(b, a);
        b.wait(0.9);
      }
      return void padTo(b, c, t0, 'heavy');
    }
    // the hold after a big hit: nothing moves but smoke and light
    b.wait(fs(c, 0.55, 0.2));
    consequence(b, c, Math.max(0, tail - 0.55), { zoom: 1.0, hold: fs(c, 0.9, 0.3) });
    if (full) {
      // button: heat vents from the back, the barrel sinks
      onActor(b, a, 1.45, 0.6, { dx: 80 });
      b.fx('smoke', { at: socket(a, 'back'), dur: 2.4, scale: 0.4, color2: '#b0b0b8' });
      b.fx('smoke', { at: muzzle, dur: 2.0, scale: 0.3, color2: '#c8c8d0' });
      b.set(a, { glow: 0.5 });
      b.tweenNoWait(a, { glow: 0 }, 1.6, 'in');
      b.sfx('vent');
      b.pose(a, 'ready');
      b.tween(a, { x: a.restX }, 0.9, 'inOutCubic');
      b.pose(a, 'idle');
      settle(b, a);
      const line = c.outcome === 'hit' ? c.line('hit') : null;
      if (line) b.voice(a.pilot, line);
      twoShot(b, c, 0.8);
      b.wait(0.9);
    }
    padTo(b, c, t0, 'heavy');
  },
};
