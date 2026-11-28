// halyard-lash (Halyard-07, Anchor Lash, heavy). Idea: it does not go to the target; it brings itself to
// the target, on a cable. docs/SEQUENCES.md section 1.
import type { SequenceDef } from './types';
import {
  bodyPoint, consequence, destroy, fs, ground, impact, isFull, killed, onActor, padTo, recoil, retreatToRest, settle,
  socket, title, twoShot,
  shortOpen,
} from './common';

export const halyardLash: SequenceDef = {
  id: 'halyard-lash', tier: 'heavy', takes: 1,
  run(b, c) {
    const t0 = b.t;
    const a = c.att, d = c.def, dir = a.dir, full = isFull(c);
    const hand = socket(a, 'hand');
    const dx = b.get(d, 'x');
    const gap = Math.min(d.widthPx, 420) * 0.4 + Math.min(a.widthPx, 420) * 0.35 + 20;
    if (full) {
      // intent: the forearm comes up, the winch spins
      twoShot(b, c, 0);
      b.cam({ zoom: b.camValue('zoom') * 1.05 }, 0.8, 'linear');
      b.wait(0.7);
      onActor(b, a, 1.5, 1.1, { dx: 110 });
      b.pose(a, 'ready');
      b.sfx('servo');
      b.focusLines(a, { dur: 0.8, strength: 0.5 });
      b.tween(a, { rot: -0.06, scaleY: 0.97 }, 0.5, 'outCubic');
      b.fx('charge', { at: hand, dur: 0.5, scale: 0.35, color: '#c8f0ff', count: 10 });
      b.wait(1.0);
    } else {
      shortOpen(b, c);
      onActor(b, a, 1.2, 0, { dx: 220 });
      b.pose(a, 'ready');
      b.wait(0.08);
    }
    // release: the anchor fires on its cable
    b.mark('release');
    const cableT0 = b.t;
    const travel = fs(c, 0.35, 0.22);
    const miss = c.outcome === 'miss', barrier = c.outcome === 'barrier';
    const to = miss ? { x: dx + dir * 520, y: -Math.min(d.heightPx, 600) * 0.5 } : barrier ? socket(d, 'core', Math.min(d.widthPx, 500) * 0.5 + 40) : socket(d, 'core');
    // the reel and the release, written as cable curves on output time
    const reelAt = fs(c, 1.4, 0.9), arrive = reelAt + fs(c, 0.7, 0.45);
    const cableDur = arrive + fs(c, 1.6, 0.8);
    b.pose(a, 'strike');
    recoil(b, a, 16);
    b.fx('muzzle', { at: hand, color: '#e8f8ff', scale: 1.2, angle: dir > 0 ? 0 : Math.PI });
    b.fx('cable', {
      at: hand, to, travel, dur: cableDur, clock: 'output', scale: 1,
      curve: miss
        ? { retract: [[travel + 0.25, 0], [travel + 0.9, 1]], slack: [[travel, 0.1], [travel + 0.4, 0.6]] }
        : { vib: [[travel, 26], [travel + 0.4, 6], [reelAt, 14], [arrive, 2], [arrive + 0.2, 10]], slack: [[arrive + 0.15, 0], [arrive + 0.5, 0.8]], retract: [[arrive + 0.5, 0], [cableDur - 0.1, 1]] },
    });
    b.sfx('cable');
    title(b, c);
    if (full) b.camOn([a, d], { zoom: 1.0, dy: 60 }, 0);
    b.wait(travel);
    // insert: the anchor bites, the target jolts toward camera
    if (miss) {
      b.fork(b.t - 0.15).set(d, { ghost: 0.8 }).tweenNoWait(d, { y: d.restY - 90, x: dx + dir * 60 }, 0.16, 'outExpo');
      b.mark('impact');
      b.damage(d, 0, { label: 'MISS' });
      const dl = c.defLine('dodge');
      if (dl) b.bubble(d, dl, 1.6);
      // the cable reels home empty
      if (full) b.camOn([a, d], { zoom: 0.95 }, 1.2, 'inOutCubic');
      b.wait(fs(c, 1.4, 0.5));
      b.tweenNoWait(d, { y: d.restY, x: d.restX, ghost: 0 }, 0.5, 'inOutCubic');
      // the cable reels home empty; a half step to recover
      const x = b.get(a, 'x');
      b.tween(a, { x: x + dir * 30, rot: 0.1 }, 0.2, 'outCubic');
      b.pose(a, 'idle');
      b.tween(a, { x: a.restX, rot: 0 }, 0.4, 'inOutCubic');
      if (full) { onActor(b, a, 1.4, 0.6, { dx: 60 }); b.sfx('lock'); b.wait(1.2); }
      consequence(b, c, 0, { hold: fs(c, 1.6, 0.4) });
      return void padTo(b, c, t0, 'heavy', 4.85);
    }
    if (full) { onActor(b, d, 1.5, 0, { dx: -60 }); b.cam({ zoom: 1.7 }, reelAt - travel, 'outCubic'); }
    b.fx('spark', { at: to, count: 12, color: '#e8f8ff', angle: dir > 0 ? Math.PI : 0 });
    b.sfx(barrier ? 'barrier' : 'impact', { vol: 0.7 });
    b.shake(6, 0.25);
    if (barrier) b.fx('barrier', { at: socket(d, 'core'), to, color: '#9ff4ff', radius: Math.min(d.heightPx, 520) * 0.62, dir: -dir, dur: arrive - travel + 0.8 });
    else { b.set(d, { flash: 0.4 }); b.tweenNoWait(d, { x: dx - dir * 24, flash: 0, rot: 0.06 }, 0.2, 'outCubic'); }
    b.wait(reelAt - travel);
    // the winch reels: Halyard is yanked across the gap, feet off the ground
    const stopX = barrier ? dx - dir * (gap + Math.min(d.widthPx, 500) * 0.35) : (killed(c) ? (a.restX + dx) / 2 : dx - dir * gap);
    const flight = arrive - reelAt;
    if (ground(a)) b.fx('dust', { at: { x: b.get(a, 'x'), y: 0 }, dir: -dir, scale: 1.1 });
    b.sfx('winch');
    b.camOn([a, d], { zoom: 1.15 }, flight, 'inOutCubic');
    b.speedLines({ dir, dur: flight + 0.1, strength: 1 });
    b.set(a, { ghost: 0.9, blurX: 24 });
    b.pose(a, 'special');
    if (killed(c)) {
      // the reel pulls the target off its feet too: they meet in the middle
      b.tweenNoWait(d, { x: stopX + dir * gap * 0.5, y: d.restY - 60, rot: -0.3 }, flight, 'inCubic');
    }
    b.tweenNoWait(a, { y: a.restY - 120 }, flight * 0.5, 'outCubic');
    b.fork(b.t + flight * 0.5).tweenNoWait(a, { y: a.restY - 40 }, flight * 0.5, 'inCubic');
    b.tween(a, { x: stopX, rot: 0.22 }, flight, 'inCubic');
    b.set(a, { ghost: 0, blurX: 0 });
    // impact: the flying heel lands as the cable runs out
    b.mark('impact');
    const tail = impact(b, c, { strength: 1.3, at: killed(c) ? bodyPoint(b, d, 0.6) : socket(d, 'core', 10, -20) });
    if (c.outcome === 'guarded') {
      // the heel skids off the shield; both slide apart
      b.tweenNoWait(a, { x: stopX - dir * 90, rot: -0.1 }, 0.3, 'outCubic');
    }
    if (killed(c)) {
      b.tweenNoWait(a, { y: a.restY, rot: 0 }, 0.3, 'inCubic');
      destroy(b, c, { style: 'chain' });
      retreatToRest(b, c, a, 0.6);
      b.pose(a, 'idle');
      return void padTo(b, c, t0, 'heavy', 4.85);
    }
    // consequence: the anchor releases and reels home; Halyard hops back to its mark
    b.wait(fs(c, 0.45, 0.15));
    b.pose(a, 'ready');
    retreatToRest(b, c, a, fs(c, 0.65, 0.4));
    settle(b, a);
    // the defender answers while Halyard lands
    const dl = c.outcome === 'hit' || c.outcome === 'guarded' ? c.defLine('damaged') : null;
    if (dl && full) b.voice(d.pilot, dl);
    b.wait(Math.min(Math.max(0, tail - 1.1), fs(c, 0.9, 0.5)));
    if (full) {
      // button: the winch clicks home, a glint on the forearm, the line
      onActor(b, a, 1.5, 0.3, { dx: 80 });
      b.cam({ zoom: 1.65 }, 1.6, 'linear');
      b.pose(a, 'ready');
      b.fx('muzzle', { at: socket(a, 'hand'), color: '#e8f8ff', scale: 0.6, dur: 0.25 });
      b.sfx('lock');
      b.tweenNoWait(a, { rot: -0.06 }, 0.2, 'outCubic');
      b.fork(b.t + 0.25).pose(a, 'idle').tweenNoWait(a, { rot: 0 }, 0.4, 'outBack');
      const line = c.outcome === 'hit' ? c.line('hit') : null;
      if (line) b.fork(b.t + 0.3).voice(a.pilot, line);
      b.wait(2.2);
    } else {
      b.pose(a, 'idle');
      b.sfx('lock');
      b.wait(0.6);
    }
    padTo(b, c, t0, 'heavy', 4.85);
  },
};
