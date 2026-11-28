// full-burst (Grand-Goliath, signature). Idea: everything it is carrying, in the order it was loaded.
// docs/SEQUENCES.md section 6.
import type { SequenceDef } from './types';
import {
  consequence, destroy, fs, hitPoint, impact, isFull, killed, onActor, padTo, recoil, settle, signatureButton,
  signatureOpen, socket, title, twoShot,
  shortOpen,
} from './common';

export const fullBurst: SequenceDef = {
  id: 'full-burst', tier: 'signature', takes: 1,
  run(b, c) {
    const t0 = b.t;
    const a = c.att, d = c.def, dir = a.dir, full = isFull(c);
    const miss = c.outcome === 'miss';
    const muzzle = socket(a, 'muzzle'), back = socket(a, 'back', 0, -30);
    const shL = socket(a, 'back', 30, -10), shR = socket(a, 'head', 40, 30);
    const to = hitPoint(c);
    if (full) {
      signatureOpen(b, c, { dur: 2.0 });
      // the shield is planted, hatches open, the cannons spin up
      onActor(b, a, 1.4, 0, { dx: 90, dy: 50 });
      b.pose(a, 'guard');
      b.sfx('servo-heavy');
      b.tween(a, { scaleY: 0.94, scaleX: 1.04 }, 0.25, 'outCubic');
      b.fx('dust', { at: { x: a.restX, y: 0 }, dir: -dir, scale: 1.1 });
      b.shake(6, 0.3);
      b.pose(a, 'fire');
      b.sfx('hatch');
      b.fx('smoke', { at: back, dur: 1.4, scale: 0.3, color2: '#d0d0d8' });
      b.tween(a, { scaleY: 1, scaleX: 1 }, 0.8, 'outBack');
      b.wait(0.4);
      // lock: brackets settle on the target
      b.camOn(d, { zoom: 1.5 }, 0);
      b.focusLines(d, { dur: 0.6, strength: 0.7, color: '#ffd0a0' });
      b.sfx('lock-wide');
      b.wait(1.0);
    } else {
      shortOpen(b, c);
      b.letterbox(1, 0.3);
      b.pose(a, 'fire');
      onActor(b, a, 1.15, 0, { dx: 240 });
      b.focusLines(d, { dur: 0.5, strength: 0.6 });
      b.wait(0.5);
    }
    // ---- release, three inserts on action: the rifle; the rotary cannons; the missiles
    b.mark('release');
    b.pose(a, 'special');
    if (full) onActor(b, a, 1.6, 0, { dx: 180 });
    b.fx('muzzle', { at: muzzle, color: '#ffe6a8', scale: 1.4, angle: dir > 0 ? 0 : Math.PI });
    b.fx('tracer', { at: muzzle, to, count: 1, travel: 0.2, color: '#ffe6a8', color2: '#ff9a3a', width: 9, miss });
    b.sfx('rifle');
    recoil(b, a, 18);
    title(b, c, fs(c, 0.9, 0.5));
    b.wait(fs(c, 0.7, 0.2));
    if (full) onActor(b, a, 1.3, 0, { dx: 120, dy: -40 });
    const stream = fs(c, 2.2, 0.9);
    const n = Math.round(stream / 0.08);
    for (const s of [shL, shR]) {
      b.fx('tracer', { at: s, to, count: n, interval: 0.08, travel: 0.2, color: '#ffe6a8', color2: '#ff9a3a', width: 5, spread: 0.07, miss });
      for (let i = 0; i < n; i += 2) b.fork(b.t + i * 0.08).fx('muzzle', { at: s, color: '#ffd890', scale: 0.8, angle: dir > 0 ? 0 : Math.PI });
    }
    b.sfx('mg-loop');
    b.shake(4, stream, { decay: false, freq: 30 });
    b.wait(fs(c, 0.8, 0.25));
    if (full) onActor(b, a, 1.2, 0, { dx: 40, dy: -120 });
    b.fx('missile', { at: back, to, count: 10, interval: 0.06, travel: fs(c, 1.3, 0.7), color: '#fff0c0', color2: '#d8d8e0', miss, spread: 1, dir });
    for (let i = 0; i < 10; i += 2) b.fork(b.t + i * 0.06).sfx('missile-launch');
    // ---- travel: a side track along the stream toward the target
    const travel = fs(c, 1.4, 0.55);
    b.speedLines({ dir, dur: travel, strength: 0.6 });
    b.camOn([a, d], { zoom: 0.95 }, 0);
    b.camOn(d, { zoom: 1.15, dx: -dir * 160 }, travel, 'inOutCubic');
    b.wait(travel);
    // ---- impact: the stream chews across the target, then the missiles arrive in a rolling chain
    let tail = 0;
    if (miss) {
      for (let i = 0; i < 6; i++) b.fork(b.t + i * 0.14).fx('explosion', { at: { x: d.restX + dir * (120 + i * 70), y: -10 }, size: 'small', layer: 'back' });
      b.wait(0.4);
      b.mark('impact');
      tail = impact(b, c, { strength: 1.4, dodgeLead: 0.9 });
      b.wait(0.5);
    } else {
      if (c.outcome === 'guarded') b.fork(b.t - 0.3).pose(d, 'guard');
      for (let i = 0; i < 5; i++) impact(b.fork(b.t + i * 0.12), c, { strength: 0.4, final: false, chip: 0.06, frame: false, react: i === 0 });
      b.wait(0.6);
      for (let i = 0; i < 3; i++) {
        b.fork(b.t + i * 0.2).fx('explosion', { at: socket(d, 'core', (i - 1) * 60, (i - 1) * 40), size: 'medium', scale: 0.8 });
        b.fork(b.t + i * 0.2).sfx('explosion-s');
      }
      b.wait(0.6);
      b.mark('impact');
      tail = impact(b, c, { strength: 1.6 });
    }
    if (killed(c)) {
      // the last missile finds the wreck already burning
      destroy(b, c, { style: 'swallow' });
      b.fx('explosion', { at: { x: d.restX, y: -Math.min(d.heightPx, 500) * 0.4 }, size: 'medium' });
      b.pose(a, 'idle');
      settle(b, a);
      signatureButton(b, c, 1.0);
      return void padTo(b, c, t0, 'signature');
    }
    // ---- hold, then aftermath: barrels spin down, casings fall, hatches close
    b.fx('smoke', { at: socket(d, 'core'), dur: 3, scale: 0.8 });
    b.wait(fs(c, 1.6, 0.4));
    consequence(b, c, Math.max(0, tail - 1.0), { zoom: 0.95, hold: fs(c, 1.4, 0.4) });
    if (full) {
      onActor(b, a, 1.4, 0.6, { dx: 60 });
      b.sfx('mg-tail');
      b.fx('smoke', { at: shL, dur: 2, scale: 0.3, color2: '#c8c8d0' });
      b.fx('smoke', { at: muzzle, dur: 2, scale: 0.25, color2: '#c8c8d0' });
      b.set(a, { glow: 0.4 });
      b.tweenNoWait(a, { glow: 0 }, 1.6);
      b.wait(0.8);
      b.sfx('hatch-close'); b.sfx('vent');
      b.pose(a, 'idle');
      b.wait(0.8);
      twoShot(b, c, 0.6);
    } else b.pose(a, 'idle');
    signatureButton(b, c, fs(c, 1.8, 0.6));
    padTo(b, c, t0, 'signature');
  },
};
