// crucible-fall (Titan-Volcanic, signature). Idea: the hammer is poured, not swung. The ground answers.
// docs/SEQUENCES.md section 3.
import type { SequenceDef } from './types';
import {
  consequence, crater, destroy, fs, glint, impact, isFull, killed, onActor, padTo, settle, signatureButton,
  signatureOpen, socket, title, twoShot,
  shortOpen,
} from './common';

const FIRE = '#ffb040', FIRE2 = '#ff3000';

export const crucibleFall: SequenceDef = {
  id: 'crucible-fall', tier: 'signature', takes: 1,
  run(b, c) {
    const t0 = b.t;
    const a = c.att, d = c.def, dir = a.dir, full = isFull(c);
    const hand = socket(a, 'hand');
    const dx = b.get(d, 'x');
    const miss = c.outcome === 'miss', barrier = c.outcome === 'barrier', guarded = c.outcome === 'guarded';
    if (full) {
      signatureOpen(b, c, { dur: 2.2 });
      // low wide under the giant: it plants its feet
      onActor(b, a, 0.95, 0, { dx: 160, dy: 180 });
      b.pose(a, 'ready');
      b.sfx('stance');
      b.tween(a, { scaleY: 0.94, scaleX: 1.04 }, 0.25, 'outCubic');
      b.fx('dust', { at: { x: a.restX, y: 0 }, dir: 1, scale: 1.4 });
      b.fx('dust', { at: { x: a.restX, y: 0 }, dir: -1, scale: 1.4 });
      b.shake(10, 0.4);
      b.tween(a, { scaleY: 1, scaleX: 1 }, 0.6, 'outBack');
      b.wait(0.4);
      // wind-up: hammer overhead, the sky dims, heat gathers
      b.pose(a, 'special');
      onActor(b, a, 1.05, 0, { dx: 120, dy: 120 });
      onActor(b, a, 1.35, 2.8, { dx: 100, dy: 80 });
      b.darken(0.75, 1.2);
      b.fx('charge', { at: hand, dur: 2.7, scale: 1.4, color: '#ffb050', count: 30 });
      b.fx('thruster', { at: socket(a, 'back', 20, -30), angle: -Math.PI / 2, dur: 2.8, color: '#ff8a30', scale: 1.4, throttle: [[0, 0], [0.8, 0.7], [2.8, 1]] });
      b.fx('thruster', { at: socket(a, 'back', -30, -10), angle: -Math.PI / 2 - 0.2, dur: 2.8, color: '#ff6a20', scale: 1.1, throttle: [[0, 0], [1.2, 0.6], [2.8, 1]] });
      b.tweenNoWait(a, { glow: 0.85 }, 2.8, 'in');
      b.sfx('charge-heavy'); b.sfx('fire', { vol: 0.6 });
      b.fork(b.t + 1.0).shake(4, 1.8, { decay: false, freq: 30 });
      b.wait(2.8);
      // the name, then silence: everything holds
      title(b, c, 1.1);
      b.music('silence', { dur: 1.0 });
      b.wait(1.2);
      b.beatLock(0.5);
    } else {
      shortOpen(b, c);
      b.letterbox(1, 0.3);
      b.pose(a, 'special');
      onActor(b, a, 1.1, 0, { dx: 140, dy: 60 });
      b.set(a, { glow: 0.7 });
      b.fx('charge', { at: hand, dur: 0.6, scale: 1, color: '#ffb050', count: 18 });
      title(b, c, 0.5);
      b.wait(0.6);
    }
    // ---- release: the leap; it hangs at the apex, white-hot
    b.mark('release');
    const gap = Math.min(d.widthPx, 420) * 0.45 + Math.min(a.widthPx, 420) * 0.3;
    const tx = miss ? dx - dir * gap * 0.55 : dx - dir * gap;
    const apex = { x: (a.restX + tx) / 2, y: a.restY - fs(c, 360, 240) };
    const up = fs(c, 0.45, 0.25), down = fs(c, 0.22, 0.15);
    b.sfx('leap');
    b.fx('dust', { at: { x: a.restX, y: 0 }, dir: -dir, scale: 1.6 });
    b.set(a, { ghost: 0.7 });
    b.camOn({ x: apex.x, y: apex.y + 60 }, { zoom: 0.8 }, up, 'outCubic');
    b.tweenNoWait(a, { x: apex.x, rot: -0.2 }, up, 'outCubic');
    b.tween(a, { y: apex.y, glow: 1 }, up, 'outCubic');
    if (full) {
      b.slowmo(0.2, 1.3);
      glint(b, hand, '#fff0c0', 1.2);
      b.tween(a, { y: apex.y - 20, rot: -0.28 }, 1.3, 'linear');
    }
    // ---- fall and impact
    b.pose(a, 'strike');
    b.speedLines({ dir: 1, dur: down + 0.05, strength: 1.1 });
    b.camOn([a, d], { zoom: 1.0, dy: 40 }, down, 'inCubic');
    b.tweenNoWait(a, { x: tx, rot: 0.34 }, down, 'inCubic');
    b.tween(a, { y: a.restY }, down, 'inCubic');
    b.set(a, { ghost: 0 });
    b.mark('impact');
    const tail = impact(b, c, { strength: 2, at: socket(d, 'head', 0, 30), dodgeLead: 0.35 });
    // ---- the ground answers: a column of fire under the target, cracks racing outward
    const colX = miss ? dx + dir * 160 : dx;
    const colW = guarded ? 60 : 110;
    if (barrier) {
      // the eruption runs around the field's edge
      for (const s of [-1, 1]) b.fx('beam', { at: { x: dx - dir * 200, y: 10 }, to: { x: dx - dir * 200 + s * 60, y: -700 }, dur: 1.0, color: FIRE, color2: FIRE2, width: 50, clock: 'output' });
    } else {
      b.fx('beam', { at: { x: colX, y: 20 }, to: { x: colX + 10, y: -1100 }, dur: fs(c, 1.6, 0.9), color: FIRE, color2: FIRE2, width: colW * 1.5, curve: { width: [[0, 0.3], [0.15, 1.3], [0.6, 1], [1.4, 0.4]] } });
      b.fx('explosion', { at: { x: colX, y: -Math.min(d.heightPx, 500) * 0.5 }, size: guarded ? 'medium' : 'large', scale: 1 });
      // fireballs climbing the column
      for (let i = 0; i < 4; i++) b.fork(b.t + 0.08 + i * 0.12).fx('explosion', { at: { x: colX + (i % 2 ? 30 : -30), y: -180 - i * 200 }, size: 'medium', scale: 0.9 - i * 0.1, layer: 'front' });
    }
    crater(b, colX, guarded ? 1 : 1.5);
    b.shake(18, 1.4, { decay: true });
    b.sfx('eruption');
    if (guarded) b.tweenNoWait(d, { scaleY: 0.86, x: d.restX + dir * 80 }, 0.3, 'outCubic');
    if (killed(c)) {
      // the target is inside the column when it goes; nothing is left when the smoke clears
      b.tweenNoWait(d, { tint: 0x402010, glow: 1 }, 0.5, 'in');
      destroy(b, c, { style: 'core', cam: false });
      b.camOn([a, d], { zoom: 0.85 }, 0.6);
      b.darken(0, 1.0);
      b.fx('smoke', { at: { x: colX, y: 0 }, dur: 3, scale: 1.4 });
      b.pose(a, 'ready');
      b.tween(a, { x: a.restX, glow: 0, rot: 0 }, 0.9, 'inOutCubic');
      b.pose(a, 'idle');
      signatureButton(b, c, 1.0);
      return void padTo(b, c, t0, 'signature');
    }
    // ---- hold: nothing moves but smoke and embers
    b.fx('smoke', { at: { x: colX, y: 0 }, dur: 4, scale: 1.2 });
    b.wait(fs(c, 2.0, 0.6));
    b.darken(0, 1.2);
    if (guarded) b.tweenNoWait(d, { scaleY: 1 }, 0.5, 'outBack');
    // ---- aftermath: it steps back out of the smoke; the hammer head ticks as it cools
    b.pose(a, 'ready');
    b.tweenNoWait(a, { glow: 0 }, 2.0, 'in');
    b.tween(a, { x: a.restX, rot: 0 }, fs(c, 1.4, 0.6), 'inOutCubic');
    if (full) {
      onActor(b, a, 1.2, 0.6, { dx: 60 });
      b.sfx('cooling');
      b.fx('smoke', { at: hand, dur: 3, scale: 0.35, color2: '#9a9090' });
      for (let i = 0; i < 3; i++) b.fork(b.t + 0.5 + i * 0.4).sfx('tick', { rate: 1 - i * 0.05 });
      b.wait(1.5);
    }
    consequence(b, c, Math.max(0, tail - 1.5), { zoom: 0.95, hold: fs(c, 1.0, 0.2) });
    b.pose(a, 'idle');
    settle(b, a);
    if (full) twoShot(b, c, 0.6, 0.95);
    signatureButton(b, c, fs(c, 1.8, 0.8));
    padTo(b, c, t0, 'signature');
  },
};
