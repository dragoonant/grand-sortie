// tpl-carrier-turrets: intent (a chain of command: captain orders, gunnery answers, helm braces; turrets
// track), release (a broadside that ripples bow to stern), consequence (a wall of shells arrives).
// Take 0: along the hull, then the target's side. Take 1: from the target, the hull filling the horizon.
import type { SequenceDef } from './types';
import {
  consequence, destroy, fs, hitPoint, impact, isFull, killed, onActor, padTo, socket, title, twoShot,
} from './common';
import type { ActorRef, SeqCtx, SocketRef } from '../types';

function guns(c: SeqCtx): SocketRef[] {
  const a: ActorRef = c.att;
  if (a.set) return [0, 1, 2, 3, 4, 5].map((i) => socket(a, `turret${i}`));
  return [socket(a, 'muzzle'), socket(a, 'back'), socket(a, 'hand'), socket(a, 'muzzle', -20, -30)];
}

export const tplCarrierTurrets: SequenceDef = {
  id: 'tpl-carrier-turrets', tier: 'heavy', takes: 2,
  run(b, c) {
    const t0 = b.t;
    const a = c.att, d = c.def;
    const full = isFull(c);
    const g = guns(c);
    if (full) {
      twoShot(b, c, 0, 0.8);
      b.wait(0.3);
      // the chain of command: three small panels in sequence
      b.sfx('klaxon');
      const crew = a.crew.length ? a.crew : [a.pilot];
      const pilots = [a.pilot, crew[0] ?? a.pilot, crew[1] ?? crew[0] ?? a.pilot];
      const texts = [c.line('attack'), null, null];
      onActor(b, a, a.set ? 0.75 : 1.3, 0, { dx: a.set ? a.widthPx * 0.18 : 80 });
      onActor(b, a, a.set ? 0.85 : 1.4, 2.0, { dx: a.set ? a.widthPx * 0.12 : 60 });
      pilots.forEach((p, i) => {
        const r = b.fork(b.t + i * 0.62);
        r.cutin(p, { side: a.side, text: texts[i] ?? null, dur: 0.9, expr: i === 2 ? 'neutral' : 'shout' });
        r.sfx('cutin', { rate: 1 + i * 0.1 });
      });
      b.voice(a.pilot, texts[0] ?? null);
      b.wait(1.9);
      // turrets track: servo whine, the camera runs along the guns
      b.sfx('turret-track');
      for (let i = 0; i < g.length; i++) b.fork(b.t + i * 0.08).fx('charge', { at: g[i] as SocketRef, dur: 0.6, scale: 0.35, color: c.color, count: 8 });
      b.focusLines(d, { dur: 0.6, strength: 0.4 });
      b.wait(0.7);
    } else {
      onActor(b, a, a.set ? 0.8 : 1.2, 0, { dx: a.set ? a.widthPx * 0.15 : 120 });
      b.wait(0.1);
    }
    // release: a broadside, bow to stern
    b.mark('release');
    title(b, c);
    const travel = fs(c, 0.9, 0.5);
    const ripple = fs(c, 0.14, 0.07);
    const rounds = fs(c, 2, 1);
    const miss = c.outcome === 'miss';
    g.forEach((s, i) => {
      const r = b.fork(b.t + i * ripple);
      r.fx('muzzle', { at: s, color: '#ffe0a0', scale: 1.8, angle: a.dir > 0 ? 0 : Math.PI });
      r.fx('tracer', { at: s, to: hitPoint(c), count: rounds, interval: 0.12, travel, color: '#ffe8b0', color2: '#ff8a3a', width: 9, scale: 1.4, miss, spread: 0.05 });
      r.sfx('cannon', { rate: 0.85 + i * 0.04, vol: 0.8 });
      r.shake(9, 0.25);
    });
    b.fork(b.t + g.length * ripple * 0.5).fx('smoke', { at: g[0] as SocketRef, dur: 3, scale: 0.6, color2: '#9a9aa0' });
    if (a.set) b.tweenNoWait(a, { x: a.restX - a.dir * 14 }, 0.4, 'outCubic');
    // travel: the wall of shells, seen from the target's side
    if (c.take === 0 || !full) b.fork(b.t + 0.3).camOn(d, { zoom: d.set ? 0.8 : 1.1, dx: -a.dir * 200 }, travel - 0.2, 'outCubic');
    else b.fork(b.t + 0.25).camOn(d, { zoom: 0.9, dx: -a.dir * 420, dy: -100 }, 0);
    b.speedLines({ dir: a.dir, dur: travel, strength: 0.5 });
    b.wait(travel);
    const span = (g.length - 1) * ripple + (rounds - 1) * 0.12;
    let tail = 0;
    if (miss) {
      b.wait(span * 0.5);
      b.mark('impact');
      tail = impact(b, c, { dodgeLead: span * 0.5 + 0.1, strength: 1.3 });
      for (let i = 0; i < 4; i++) b.fork(b.t + i * 0.12).fx('explosion', { at: { x: d.restX + a.dir * (200 + i * 160), y: -20 - i * 30 }, size: 'medium', scale: 0.7, layer: 'back' });
    } else {
      const chips = Math.min(4, g.length);
      for (let i = 0; i < chips; i++) impact(b.fork(b.t + (i * span) / chips), c, { strength: 0.6, final: false, chip: 0.5 / chips, frame: false, react: i === 0 });
      b.wait(span);
      b.mark('impact');
      tail = impact(b, c, { strength: 1.4 });
    }
    if (killed(c)) {
      destroy(b, c, { style: 'broadside' });
      if (full) { twoShot(b, c, 0.8, 0.8); b.wait(0.8); }
      if (a.set) b.tweenNoWait(a, { x: a.restX }, 1, 'inOutCubic');
      return void padTo(b, c, t0, 'heavy');
    }
    b.wait(fs(c, 0.5, 0.15));
    consequence(b, c, Math.max(0, tail - 0.5), { zoom: 0.85, hold: fs(c, 1.0, 0.3) });
    if (a.set) b.tweenNoWait(a, { x: a.restX }, 1, 'inOutCubic');
    if (full) {
      // button: smoke curls from the gun line
      onActor(b, a, a.set ? 0.85 : 1.3, 0.8, { dx: a.set ? a.widthPx * 0.1 : 60 });
      for (let i = 0; i < Math.min(3, g.length); i++) b.fx('smoke', { at: g[i] as SocketRef, dur: 2.4, scale: 0.35, color2: '#9a9aa0' });
      b.sfx('cooling');
      b.wait(1.2);
      twoShot(b, c, 0.8, 0.8);
      b.wait(0.4);
    }
    padTo(b, c, t0, 'heavy');
  },
};
