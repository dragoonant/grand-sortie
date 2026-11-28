// tpl-melee-rush: intent (crouch, thrusters light), release (the dash and a three-hit flurry seen from
// three angles), consequence (pass through, a back-to-back hold, the result behind the attacker).
// Take 0 and take 1 use different angles for the three hits.
import type { Builder } from '../builder';
import type { SeqCtx } from '../types';
import type { SequenceDef } from './types';
import {
  approach, consequence, destroy, fs, ground, impact, intent, isFull, killed, onActor, padTo, retreatToRest,
  reverseShot, settle, socket, title, twoShot,
} from './common';

type Angle = (b: Builder, c: SeqCtx) => void;
const ANGLES: Angle[][] = [
  [
    (b, c) => onActor(b, c.att, 2.0, 0, { dx: 170, dy: 10 }),
    (b, c) => reverseShot(b, c, 0, 1.8),
    (b, c) => b.camOn([c.att, c.def], { zoom: 1.35, dy: 70 }, 0),
  ],
  [
    (b, c) => b.camOn([c.att, c.def], { zoom: 1.5, dy: -40 }, 0),
    (b, c) => onActor(b, c.def, 2.1, 0, { dx: -60, dy: -30 }),
    (b, c) => onActor(b, c.att, 1.7, 0, { dx: 210, dy: 90 }),
  ],
];

function strike(b: Builder, c: SeqCtx, i: number): void {
  const a = c.att, d = c.def;
  const hand = socket(a, 'hand');
  // anticipation: wind back ~20%, then the strike overshoots ~10% and settles
  const x = b.get(a, 'x');
  b.pose(a, 'ready');
  b.tween(a, { x: x - a.dir * 22, rot: -0.12 + i * 0.03 }, fs(c, 0.09, 0.06), 'outCubic');
  b.pose(a, 'strike');
  b.sfx(i === 2 ? 'thrust' : 'slash', { rate: 1 + i * 0.08 });
  if (i < 2) {
    b.fx('slash', { at: socket(a, 'core', 40, -10), radius: Math.min(a.heightPx, 520) * 0.55, angle: i === 0 ? -0.3 : 0.4, spread: 2.2, dir: a.dir * (i === 0 ? 1 : -1), color: c.color, color2: c.color2, dur: 0.32 });
  } else {
    b.fx('thrust', { at: hand, to: socket(d, 'core'), color: c.color, color2: c.color2, dur: 0.35 });
  }
  b.tween(a, { x: x + a.dir * 14, rot: 0.2 }, 0.06, 'outQuart');
  b.tweenNoWait(a, { x: x + a.dir * 4, rot: 0.12 }, 0.12, 'outBack');
}

export const tplMeleeRush: SequenceDef = {
  id: 'tpl-melee-rush', tier: 'standard', takes: 2,
  run(b, c) {
    const t0 = b.t;
    const a = c.att, d = c.def;
    const full = isFull(c);
    if (full) {
      intent(b, c, { zoom: 1.5, dur: 1.0, establish: 0.6 });
      // crouch, thrusters light
      onActor(b, a, 1.3, 0, { dx: 120, dy: 80 });
      b.pose(a, 'ready');
      b.tween(a, { scaleY: 0.9, scaleX: 1.06, rot: -0.08 }, 0.3, 'outCubic');
      b.fx('thruster', { at: socket(a, 'back'), angle: a.dir > 0 ? Math.PI : 0, dur: 0.5, throttle: [[0, 0], [0.2, 0.5], [0.5, 0.8]], color: '#9fe8ff' });
      if (ground(a)) b.fx('dust', { at: { x: b.get(a, 'x'), y: 0 }, dir: -a.dir, scale: 0.8 });
      b.sfx('thruster-ignite');
      b.wait(0.25);
    }
    title(b, c, fs(c, 1.0, 0.7));
    // travel: the dash, chased by the camera
    b.mark('release');
    b.camFollow(a, fs(c, 0.55, 0.35), { zoom: 1.25, lag: 0.05 });
    approach(b, c, { dur: fs(c, 0.4, 0.26) });
    const angles = ANGLES[c.take % 2] as Angle[];
    let tail = 0;
    const blows = fs(c, 3, 2);
    for (let i = 0; i < blows; i++) {
      const k = full ? i : i + 1;
      const last = i === blows - 1;
      (angles[k] as Angle)(b, c);
      strike(b, c, k);
      if (last) b.mark('impact');
      if (c.outcome === 'miss') {
        // the target slips each blow with an afterimage
        if (last) tail = impact(b, c, { dodgeLead: 0.12 });
        else {
          const r = b.fork(b.t - 0.1);
          r.set(d, { ghost: 0.9 });
          r.tweenNoWait(d, { x: b.get(d, 'x') + a.dir * 60, y: d.restY - (i % 2 ? 0 : 40) }, 0.12, 'outExpo');
        }
      } else {
        tail = impact(b, c, last ? { strength: 1.15, at: socket(d, 'core', 30) } : { strength: 0.6, final: false, chip: 0.3, at: socket(d, 'core', 30, i ? -40 : 30), frame: false });
      }
      b.wait(last ? 0.06 : fs(c, 0.12, 0.08));
    }
    if (c.outcome === 'hit' || killed(c)) {
      // pass through: out the far side, back to back, the result lands behind
      const far = b.get(d, 'x') + a.dir * (Math.min(d.widthPx, 400) * 0.5 + 260);
      b.set(a, { ghost: 0.9, blurX: 26 });
      b.speedLines({ dir: a.dir, dur: 0.25, strength: 1 });
      b.sfx('whoosh');
      b.tween(a, { x: far, rot: 0.08 }, 0.14, 'outExpo');
      b.tweenNoWait(a, { ghost: 0, blurX: 0 }, 0.2, 'out');
      if (ground(a)) b.fx('dust', { at: { x: far, y: 0 }, dir: a.dir, scale: 0.9 });
      b.pose(a, 'strike');
      b.camOn([a, d], { zoom: 1.2 }, 0);
      b.cam({ zoom: 1.3 }, 0.8, 'linear');
      b.wait(fs(c, 0.5, 0.25));
      if (killed(c)) {
        destroy(b, c, { style: 'behind' });
        settle(b, a);
        b.pose(a, 'idle');
        if (full) retreatToRest(b, c, a, 0.6);
        return void padTo(b, c, t0, 'standard');
      }
      b.wait(Math.max(0, Math.min(tail, 0.6) - 0.3));
      b.pose(a, 'idle');
      settle(b, a);
      retreatToRest(b, c, a, fs(c, 0.6, 0.4));
      consequence(b, c, 0, { hold: fs(c, 0.4, 0.1) });
    } else {
      if (c.outcome === 'miss') {
        // overshoot and skid
        const x = b.get(a, 'x');
        b.tween(a, { x: x + a.dir * 70, rot: 0.18 }, 0.18, 'outCubic');
        if (ground(a)) b.fx('dust', { at: { x: x + a.dir * 70, y: 0 }, dir: a.dir, scale: 0.8 });
        b.wait(0.2);
      } else {
        // guarded or barrier: the last blow is turned and the attacker is thrown back
        const x = b.get(a, 'x');
        b.tween(a, { x: x - a.dir * 80, rot: -0.15 }, 0.16, 'outQuart');
        b.wait(0.2);
      }
      settle(b, a);
      retreatToRest(b, c, a, fs(c, 0.55, 0.35));
      consequence(b, c, Math.max(0, tail - 0.8), { hold: fs(c, 0.3, 0.1) });
    }
    if (full) {
      onActor(b, a, 1.5, 0.5, { dx: 60 });
      b.fx('smoke', { at: socket(a, 'hand'), dur: 1.4, scale: 0.18, color2: '#c0c4d0' });
      const line = c.outcome === 'hit' ? c.line('hit') : null;
      if (line) b.voice(a.pilot, line);
      b.wait(0.5);
      twoShot(b, c, 0.5);
      b.wait(0.2);
    }
    padTo(b, c, t0, 'standard');
  },
};
