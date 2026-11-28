// tpl-blade-dash: intent (draw, a low still stance, a glint), release (one crossing cut, faster than the
// eye), consequence (back to back; a held breath; then the result arrives late). Crosses the axis on purpose.
import type { SequenceDef } from './types';
import {
  consequence, destroy, fs, ground, impact, intent, isFull, killed, onActor, padTo, settle, socket, tear, title, twoShot,
} from './common';

export const tplBladeDash: SequenceDef = {
  id: 'tpl-blade-dash', tier: 'standard', takes: 2, crossesAxis: true,
  run(b, c) {
    const t0 = b.t;
    const a = c.att, d = c.def;
    const full = isFull(c);
    if (full) {
      intent(b, c, { zoom: 1.5, dur: 1.0, establish: 0.6 });
      // draw and settle into a low, still stance; the world holds its breath
      onActor(b, a, 1.7, 0, { dx: 90, dy: 50 });
      b.pose(a, 'ready');
      b.sfx('draw');
      b.tween(a, { scaleY: 0.9, scaleX: 1.05, rot: -0.1, x: a.restX - a.dir * 26 }, 0.35, 'outCubic');
      b.music('duck', { to: 0.2, dur: 0.3 });
      b.focusLines(a, { dur: 0.7, strength: 0.6 });
      b.cam({ zoom: 1.85 }, 0.7, 'inOutCubic');
      b.wait(0.45);
      b.fx('muzzle', { at: socket(a, 'muzzle'), color: '#ffffff', scale: 0.7, dur: 0.22 });
      b.sfx('glint');
      b.wait(0.25);
    } else {
      b.pose(a, 'ready');
      onActor(b, a, 1.35, 0, { dx: 200 });
      b.tween(a, { scaleY: 0.92, rot: -0.1 }, 0.1, 'outCubic');
    }
    // release: across in two frames
    b.mark('release');
    tear(b, c, 1, 0.25);
    const barrier = c.outcome === 'barrier';
    const far = barrier ? b.get(d, 'x') - a.dir * (Math.min(d.widthPx, 500) * 0.5 + 90)
      : b.get(d, 'x') + a.dir * (Math.min(d.widthPx, 400) * 0.5 + Math.min(a.widthPx, 400) * 0.5 + 120);
    twoShot(b, c, 0, 1.15);
    b.set(a, { ghost: 1, blurX: 40 });
    b.pose(a, 'strike');
    b.sfx('slash-big');
    b.speedLines({ dir: a.dir, dur: 0.3, strength: 1.2 });
    if (c.outcome === 'miss') {
      // the target was already moving: only its afterimage is cut
      b.set(d, { ghost: 1 });
      b.tweenNoWait(d, { x: d.restX - a.dir * 40, y: d.restY - 140, rot: -0.1 }, 0.1, 'outExpo');
    }
    b.fx('slash', { at: socket(d, 'core'), radius: Math.min(d.heightPx, 520) * 0.7, angle: -0.5, spread: 1.2, dir: a.dir, color: c.color, color2: c.color2, dur: 0.4, count: 1, width: 1.4 });
    b.tween(a, { x: far, rot: 0.14, scaleY: 1, scaleX: 1 }, 0.09, 'outExpo');
    b.tweenNoWait(a, { ghost: 0, blurX: 0 }, 0.3, 'out');
    if (ground(a)) b.fx('dust', { at: { x: far, y: 0 }, dir: a.dir, scale: 1.0 });
    title(b, c, fs(c, 1.2, 0.8));
    if (c.outcome === 'guarded') {
      b.fx('spark', { at: socket(d, 'front'), count: 18, color: '#fff2b0', spread: 1.6, angle: a.dir > 0 ? 0 : Math.PI });
      b.pose(d, 'guard');
    }
    if (barrier) {
      b.fx('barrier', { at: socket(d, 'core'), to: socket(d, 'core', Math.min(d.widthPx, 500) * 0.5 + 40), color: '#9ff4ff', radius: Math.min(d.heightPx, 520) * 0.62, dir: -a.dir });
      const x = b.get(a, 'x');
      b.tween(a, { x: x - a.dir * 90, rot: -0.15 }, 0.18, 'outQuart');
    }
    // back to back: the held breath
    b.cam({ zoom: 1.28 }, fs(c, 0.9, 0.35), 'linear');
    b.wait(fs(c, 0.75, 0.25));
    if (full && c.outcome !== 'miss') b.music('silence', { dur: 0.15 });
    b.mark('impact');
    tear(b, c, 1.2, 0.35);
    let tail = 0;
    if (c.outcome === 'hit' || killed(c)) {
      // the cut line appears, then everything it cut
      b.fx('slash', { at: socket(d, 'core'), radius: Math.min(d.heightPx, 520) * 0.7, angle: -0.5, spread: 1.2, dir: a.dir, color: '#ffffff', color2: c.color2, dur: 0.3, width: 0.5 });
      tail = impact(b, c, { strength: 1.2 });
    } else {
      tail = impact(b, c, { strength: 0.9, dodgeLead: 0 });
    }
    if (killed(c)) {
      onActor(b, d, 1.35, 0);
      destroy(b, c, { style: 'split' });
      b.pose(a, 'idle');
      settle(b, a);
      // returning across: a leap back over
      b.tweenNoWait(a, { y: a.restY - 120 }, 0.25, 'outCubic');
      b.fork(b.t + 0.25).tweenNoWait(a, { y: a.restY }, 0.25, 'inCubic');
      b.tween(a, { x: a.restX }, 0.5, 'inOutCubic');
      return void padTo(b, c, t0, 'standard');
    }
    b.wait(Math.min(tail, 0.5));
    b.pose(a, 'idle');
    settle(b, a);
    // the attacker sheathes and returns across in one leap
    b.tweenNoWait(a, { y: a.restY - 120, ghost: 0.4 }, 0.25, 'outCubic');
    b.fork(b.t + 0.25).tweenNoWait(a, { y: a.restY, ghost: 0 }, 0.25, 'inCubic');
    b.tween(a, { x: a.restX }, 0.5, 'inOutCubic');
    if (ground(a)) b.fx('dust', { at: { x: a.restX, y: 0 }, dir: -a.dir, scale: 0.6 });
    consequence(b, c, Math.max(0, tail - 1.0), { hold: fs(c, 0.3, 0.1) });
    if (full) {
      onActor(b, a, 1.6, 0.5, { dx: 80 });
      b.sfx('sheathe');
      const line = c.outcome === 'hit' ? c.line('hit') : null;
      if (line) b.voice(a.pilot, line);
      b.wait(0.6);
      twoShot(b, c, 0.5);
      b.wait(0.2);
    }
    padTo(b, c, t0, 'standard');
  },
};
