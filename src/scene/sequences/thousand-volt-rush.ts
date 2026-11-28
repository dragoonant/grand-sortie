// thousand-volt-rush (Galvan-Rush, signature). Idea: too many hits to count, and she counts them anyway.
// docs/SEQUENCES.md section 4.
import type { Builder } from '../builder';
import type { SeqCtx } from '../types';
import type { SequenceDef } from './types';
import {
  approach, consequence, destroy, fs, impact, isFull, killed, onActor, padTo, reverseShot, settle,
  signatureButton, signatureOpen, socket, title, twoShot,
  shortOpen,
} from './common';

const VOLT = '#fff6a0', VOLT2 = '#5a9cff';
const ANGLES: ((b: Builder, c: SeqCtx) => void)[] = [
  (b, c) => onActor(b, c.att, 2.0, 0, { dx: 170, dy: -10 }),
  (b, c) => reverseShot(b, c, 0, 1.7),
  (b, c) => b.camOn([c.att, c.def], { zoom: 1.25, dy: 40 }, 0),
];

export const thousandVoltRush: SequenceDef = {
  id: 'thousand-volt-rush', tier: 'signature', takes: 1,
  run(b, c) {
    const t0 = b.t;
    const a = c.att, d = c.def, dir = a.dir, full = isFull(c);
    const miss = c.outcome === 'miss', barrier = c.outcome === 'barrier';
    const shF = socket(a, 'hand'), shB = socket(a, 'back', 0, -40);
    if (full) {
      signatureOpen(b, c, { dur: 2.0 });
      // the shoulders coil light; arcs jump between them and the fists
      onActor(b, a, 1.45, 0, { dx: 60 });
      onActor(b, a, 1.7, 1.8, { dx: 80 });
      b.pose(a, 'ready');
      b.fx('lightning', { at: shB, to: shF, dur: 1.8, count: 3, color: VOLT, scale: 1.2 });
      b.fx('lightning', { at: socket(a, 'head'), to: shF, dur: 1.8, count: 2, color: VOLT2, scale: 0.8 });
      b.fx('charge', { at: shF, dur: 1.8, scale: 0.8, color: '#7ac8ff', count: 24 });
      b.tweenNoWait(a, { glow: 0.4 }, 1.0, 'in');
      b.sfx('lightning'); b.sfx('beam-charge');
      b.wait(1.8);
    } else {
      shortOpen(b, c);
      b.letterbox(1, 0.3);
      b.pose(a, 'ready');
      onActor(b, a, 1.2, 0, { dx: 200 });
      b.fx('lightning', { at: shB, to: shF, dur: 0.5, count: 2, color: VOLT, scale: 1 });
      b.wait(0.5);
    }
    // ---- release: the sprint, lightning on the ground behind
    b.mark('release');
    b.pose(a, 'special');
    title(b, c, fs(c, 0.7, 0.5));
    const x0 = b.get(a, 'x');
    b.camFollow(a, fs(c, 0.6, 0.35), { zoom: 1.15, lag: 0.05 });
    approach(b, c, { dur: fs(c, 0.5, 0.28), anticipation: fs(c, 0.2, 0.08) });
    b.fx('lightning', { at: { x: x0, y: -6 }, to: { x: b.get(a, 'x'), y: -10 }, dur: 0.6, count: 2, color: VOLT, scale: 0.9 });
    b.tweenNoWait(a, { glow: 0 }, 0.3);
    // ---- the flurry: ten punches, three camera positions in rotation, a counter
    const n = fs(c, 12, 6);
    const step = fs(c, 0.24, 0.16);
    const ax = b.get(a, 'x');
    let tail = 0;
    if (miss) b.tweenNoWait(d, { x: d.restX + dir * 260, ghost: 0.6 }, step * n, 'linear');
    for (let i = 0; i < n; i++) {
      if (full && i % 2 === 0) (ANGLES[(i / 2) % 3] as (b: Builder, c: SeqCtx) => void)(b, c);
      const r = b.fork();
      b.pose(a, i % 2 ? 'ready' : 'strike');
      const reach = miss ? ax + dir * (40 + i * 26) : ax + dir * (i % 2 ? 6 : 18);
      b.tweenNoWait(a, { x: reach, rot: i % 2 ? 0.06 : 0.16 }, step * 0.4, 'outQuart');
      b.sfx('punch', { rate: 0.9 + i * 0.06 });
      if (!miss) {
        const p = socket(d, 'core', 30, (i % 3 - 1) * 50);
        r.fx('spark', { at: p, count: 6, color: VOLT, scale: 0.7, angle: dir > 0 ? Math.PI : 0 });
        r.fx('lightning', { at: socket(a, 'hand'), to: p, dur: 0.12, count: 1, color: VOLT, scale: 0.6 });
        if (barrier) r.fx('barrier', { at: socket(d, 'core'), to: p, color: '#9ff4ff', radius: Math.min(d.heightPx, 520) * 0.6, dir: -dir, dur: 0.4 });
        else { r.set(d, { flash: 0.35 }); r.tweenNoWait(d, { flash: 0, x: d.restX + dir * (6 + i * 3) }, 0.1); }
        b.shake(3 + i * 0.6, 0.1);
        if (!barrier) b.counter(i + 1, step + 0.05);
        b.hitstop(fs(c, 0.035, 0.03));
        b.wait(step - 0.035);
      } else b.wait(step);
    }
    // ---- wind-up for the last: fist back, coils screaming, a held half-second
    b.pose(a, 'ready');
    onActor(b, a, 1.55, 0, { dx: 140, dy: 30 });
    b.tween(a, { x: b.get(a, 'x') - dir * 40, rot: -0.2, scaleY: 0.94 }, 0.14, 'outCubic');
    if (full) {
      b.fx('charge', { at: socket(a, 'hand'), dur: 0.55, scale: 0.9, color: '#9ad8ff', count: 20 });
      b.focusLines(a, { dur: 0.5, strength: 0.9 });
      b.music('silence', { dur: 0.7 });
      b.wait(0.7);
      b.beatLock(0.5);
    }
    // ---- impact: the last punch, then the bolt from the top of frame
    b.pose(a, 'strike');
    b.tween(a, { x: b.get(a, 'x') + dir * (miss ? 200 : 60), rot: 0.24, scaleY: 1 }, 0.06, 'outQuart');
    b.mark('impact');
    if (!miss && !barrier) b.counter(n + 1, 1.6, 'HITS!');
    tail = impact(b, c, { strength: 1.8, at: socket(d, 'core', 20), dodgeLead: 0.1, ...(killed(c) ? { react: false } : {}) });
    const dp = { x: b.get(d, 'x'), y: b.get(d, 'y') - Math.min(d.heightPx, 600) * 0.5 };
    if (!miss) {
      b.fx('lightning', { at: { x: dp.x + dir * 40, y: -1300 }, to: barrier ? { x: dp.x - dir * 150, y: dp.y } : dp, dur: 0.6, count: 4, color: VOLT, scale: 3.2 });
      b.screenFlash('#e8f0ff', 0.2, 0.4);
      b.fx('shockwave', { at: dp, scale: 1.3 });
      b.sfx('thunder');
      b.shake(20, 0.7);
    }
    if (killed(c)) {
      // the bolt is what destroys it
      b.camOn(d, { zoom: 1.2 }, 0.2);
      destroy(b, c, { style: 'core', cam: false });
      b.tween(a, { x: a.restX }, 0.7, 'inOutCubic');
      b.pose(a, 'idle');
      signatureButton(b, c, 1.0);
      return void padTo(b, c, t0, 'signature');
    }
    // ---- aftermath: she skids past the contact point, then hops back; sparks crawl over the target
    const skid = b.get(a, 'x') + dir * 120;
    b.tween(a, { x: skid, rot: 0.1 }, 0.3, 'outCubic');
    b.fx('dust', { at: { x: skid, y: 0 }, dir, scale: 0.9 });
    if (!miss) for (let i = 0; i < 4; i++) b.fork(b.t + i * 0.25).fx('lightning', { at: socket(d, 'core', -60, -40), to: socket(d, 'core', 60, 50), dur: 0.2, count: 1, color: VOLT, scale: 0.5 });
    b.wait(fs(c, 1.4, 0.5));
    b.pose(a, 'idle');
    b.tweenNoWait(a, { y: a.restY - 60 }, 0.25, 'outCubic');
    b.fork(b.t + 0.25).tweenNoWait(a, { y: a.restY }, 0.25, 'inCubic');
    b.tween(a, { x: a.restX, rot: 0 }, 0.5, 'inOutCubic');
    settle(b, a);
    consequence(b, c, Math.max(0, tail - 1.4), { hold: fs(c, 1.8, 0.4) });
    if (full) twoShot(b, c, 0.5);
    signatureButton(b, c, fs(c, 1.8, 0.5));
    padTo(b, c, t0, 'signature');
  },
};
