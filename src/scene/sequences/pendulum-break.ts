// pendulum-break (Halyard-07, signature). Idea: two anchors, one pivot, and everything else swings.
// docs/SEQUENCES.md section 2.
import type { SequenceDef } from './types';
import {
  consequence, crater, destroy, fs, glint, impact, isFull, killed, onActor, padTo, recoil, reverseShot, settle,
  signatureButton, signatureOpen, socket, title, twoShot,
  shortOpen,
} from './common';

export const pendulumBreak: SequenceDef = {
  id: 'pendulum-break', tier: 'signature', takes: 1,
  run(b, c) {
    const t0 = b.t;
    const a = c.att, d = c.def, dir = a.dir, full = isFull(c);
    const dx = b.get(d, 'x');
    const H = Math.min(d.heightPx, 600);
    const high = { x: dx + dir * 500, y: -700 };
    const low = { x: dx + dir * 260, y: 0 };
    const miss = c.outcome === 'miss', barrier = c.outcome === 'barrier';
    if (full) signatureOpen(b, c, { dur: 2.0 });
    else { shortOpen(b, c); onActor(b, a, 1.1, 0, { dx: 200 }); b.wait(0.1); }
    // ---- release: both launchers fire past the target, one high, one low
    b.mark('release');
    const T = b.t;
    // the whole cable life, scheduled as curves on output time from here
    const L = full
      ? { bite: 0.5, wind: 1.8, apex: 6.2, fall: 8.0, land: 8.6, droop: 9.8, home: 12.2 }
      : { bite: 0.3, wind: 0.6, apex: 1.6, fall: 2.0, land: 2.4, droop: 2.9, home: 3.9 };
    b.pose(a, 'strike');
    recoil(b, a, 20);
    b.camOn([a, d], { zoom: 0.85, dy: -90 }, 0);
    for (const [sock, to] of [['hand', high], ['muzzle', low]] as const) {
      b.fx('muzzle', { at: socket(a, sock), color: '#e8f8ff', scale: 1.1, angle: dir > 0 ? -0.4 : Math.PI + 0.4 });
      b.fx('cable', {
        at: socket(a, sock), to, travel: L.bite, dur: L.home, clock: 'output',
        curve: miss && to === high
          ? { retract: [[L.apex - 1.2, 0], [L.apex - 0.9, 1]], slack: [[L.apex - 1.3, 0], [L.apex - 1.1, 1]] }
          : { vib: [[L.bite, 24], [L.bite + 0.5, 4], [L.wind, 14], [L.land, 3], [L.land + 0.1, 30], [L.droop, 8]], slack: [[L.land, 0], [L.droop, 1]], retract: [[L.droop + 0.6, 0], [L.home - 0.1, 1]] },
      });
    }
    b.sfx('cable');
    b.fork(b.t + 0.12).sfx('cable', { rate: 1.1 });
    title(b, c, fs(c, 1.0, 0.6));
    b.wait(L.bite);
    // insert: both anchors bite
    b.fx('spark', { at: high, count: 14, angle: Math.PI / 2, spread: 2 });
    b.fx('debris', { at: high, count: 6, scale: 0.6 });
    b.fx('spark', { at: low, count: 12 });
    b.fx('debris', { at: low, count: 8, scale: 0.8 });
    b.sfx('impact'); b.fork(b.t + 0.1).sfx('impact', { rate: 0.85 });
    b.shake(6, 0.3);
    if (full) {
      b.cam({ x: high.x - dir * 200, y: high.y + 280, zoom: 1.0 }, 0.5, 'outCubic');
      b.wait(0.7);
      b.camOn({ x: low.x - dir * 120, y: -140 }, { zoom: 1.2 }, 0);
      b.wait(0.6);
    } else b.wait(L.wind - L.bite);
    // ---- wind-up, under the machine: winches lock, a crouch, then off the ground
    onActor(b, a, fs(c, 1.35, 1.1), 0, { dx: 60, dy: 150 });
    b.pose(a, 'guard');
    b.sfx('charge-heavy');
    b.focusLines(a, { dur: fs(c, 1.0, 0.3), strength: 0.8 });
    b.tween(a, { scaleY: 0.88, scaleX: 1.06 }, fs(c, 0.7, 0.2), 'outCubic');
    b.fx('dust', { at: { x: b.get(a, 'x'), y: 0 }, dir: 0, scale: 1.4 });
    b.fx('shockwave', { at: { x: b.get(a, 'x'), y: 0 }, ground: true, scale: 0.8 });
    b.wait(fs(c, 0.4, 0.1));
    // ---- travel: up and around in a rising arc on the high cable
    const apex = { x: dx - dir * 40, y: -620 };
    const travel = fs(c, 1.9, 0.6);
    b.pose(a, 'ready');
    b.set(a, { ghost: 0.9, blurX: 18, scaleY: 1, scaleX: 1 });
    b.camFollow(a, travel, { zoom: 0.8, lag: 0.1, dy: -60 });
    b.speedLines({ dir: -1, dur: travel, strength: 0.8 });
    b.tweenNoWait(a, { y: apex.y }, travel, 'outCubic');
    b.tweenNoWait(a, { rot: -1.2 }, travel * 0.6, 'inOutCubic');
    b.fork(b.t + travel * 0.6).tweenNoWait(a, { rot: 0.2 }, travel * 0.4, 'outCubic');
    b.tween(a, { x: apex.x }, travel, 'inOutCubic');
    b.set(a, { ghost: 0.3, blurX: 0 });
    // ---- reaction: the target turns, fires or braces; tracers pass under the arc
    if (full) {
      // cut to the target, looking up at the arc
      b.camOn(d, { zoom: 1.05, dx: -dir * 60, dy: -160 }, 0);
      b.cam({ zoom: 1.15 }, 1.3, 'linear');
      b.pose(d, 'ready');
      if (d.machine.weapons.some((w) => w.kind === 'ranged')) {
        b.pose(d, 'fire');
        b.fx('tracer', { at: socket(d, 'muzzle'), to: { x: apex.x - dir * 120, y: apex.y + 260 }, count: 6, interval: 0.09, travel: 0.25, color: '#ffe6a8', color2: '#ff9a3a', miss: true });
        b.sfx('rifle', { rate: 1.1 });
      }
      const ln = c.defLine(miss ? 'counter' : 'damaged');
      if (ln) b.voice(d.pilot, ln);
      if (miss) {
        // the target cuts the high cable: it snaps away
        b.fork(b.t + 0.5).fx('spark', { at: { x: (apex.x + high.x) / 2, y: (apex.y + high.y) / 2 }, count: 14, color: '#fff2b0' });
        b.fork(b.t + 0.5).sfx('cable-snap');
      }
      b.wait(1.3);
    }
    // ---- apex: the dive kick; a still silhouette high in frame; slow motion and silence
    b.pose(a, 'special');
    b.cam({ x: apex.x, y: apex.y + 120, zoom: 0.95 }, 0, 'linear');
    b.darken(0.6, 0.4);
    b.set(a, { ghost: 0, rot: 0.35 });
    if (full) {
      b.slowmo(0.2, 1.4);
      glint(b, socket(a, 'feet'), '#ffffff', 1);
      b.music('silence', { dur: 1.2 });
      b.tween(a, { y: apex.y - 30, rot: 0.42 }, 1.4, 'linear');
      b.beatLock(0.6);
    }
    // ---- the fall: the low cable reels and drags it onto the target
    const fall = fs(c, 0.5, 0.3);
    const landX = miss ? dx + dir * 120 : dx;
    b.speedLines({ dir: 1, dur: fall, strength: 1.1 });
    b.camOn(d, { zoom: 1.1, dy: -80 }, fall, 'inCubic');
    b.set(a, { ghost: 0.8, blurX: 10 });
    b.tweenNoWait(a, { x: landX - dir * 40, rot: 0.55 }, fall, 'inCubic');
    b.tween(a, { y: miss ? 0 : -H * 0.75 }, fall, 'inQuart');
    b.set(a, { ghost: 0, blurX: 0 });
    b.darken(0, 0.6);
    b.mark('impact');
    const tail = impact(b, c, { strength: 1.8, at: socket(d, 'head', 0, 30), dodgeLead: 0.4 });
    if (!barrier) crater(b, landX, 1.2);
    if (killed(c)) {
      // the heel goes through; Halyard lands with its back to the wreck
      b.tweenNoWait(a, { x: dx + dir * 260, y: 0, rot: 0 }, 0.35, 'outCubic');
      b.pose(a, 'guard');
      destroy(b, c, { style: 'crush' });
      b.pose(a, 'idle');
      b.tween(a, { x: a.restX, scaleX: 1, scaleY: 1 }, 0.8, 'inOutCubic');
      signatureButton(b, c, 0.9);
      return void padTo(b, c, t0, 'signature');
    }
    // ---- aftermath: lands in a crouch on its own side; both cables fall slack around the target
    const backX = barrier ? a.restX : dx - dir * (Math.min(d.widthPx, 400) * 0.5 + 200);
    b.pose(a, 'guard');
    b.tweenNoWait(a, { y: 0 }, 0.35, 'inCubic');
    b.tween(a, { x: backX, rot: 0, scaleY: 0.9, scaleX: 1.05 }, 0.45, 'outCubic');
    b.fx('dust', { at: { x: backX, y: 0 }, dir: -dir, scale: 1 });
    b.sfx('land');
    consequence(b, c, Math.max(0, tail - 0.5), { zoom: 0.95, hold: fs(c, 2.4, 0.6) });
    // ---- button: one cable snags and has to be tugged
    b.pose(a, 'idle');
    settle(b, a);
    if (full) {
      onActor(b, a, 1.4, 0.6, { dx: 60 });
      b.wait(1.0);
      const x = b.get(a, 'x');
      b.sfx('cable');
      b.tween(a, { x: x - dir * 22, rot: -0.1 }, 0.1, 'outQuart');
      b.tween(a, { x, rot: 0 }, 0.3, 'outBack');
      b.tween(a, { x: a.restX }, 0.7, 'inOutCubic');
    } else b.tween(a, { x: a.restX }, 0.4, 'inOutCubic');
    signatureButton(b, c, fs(c, 1.6, 0.5));
    padTo(b, c, t0, 'signature');
  },
};
