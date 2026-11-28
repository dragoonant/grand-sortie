// constellation-rend (Astral-Chimera, signature). Idea: she draws a figure in the sky with the target at
// its centre, and then it happens. docs/SEQUENCES.md section 5.
import type { Point } from '../types';
import type { SequenceDef } from './types';
import {
  consequence, destroy, fs, glint, impact, isFull, killed, onActor, padTo, settle, signatureButton,
  signatureOpen, title, twoShot,
} from './common';

const STAR = '#d8e8ff', STAR2 = '#f4f0ff';

export const constellationRend: SequenceDef = {
  id: 'constellation-rend', tier: 'signature', takes: 1,
  run(b, c) {
    const t0 = b.t;
    const a = c.att, d = c.def, dir = a.dir, full = isFull(c);
    const miss = c.outcome === 'miss', barrier = c.outcome === 'barrier';
    const H = Math.min(d.heightPx, 600);
    const centre: Point = { x: b.get(d, 'x') - (barrier ? dir * (Math.min(d.widthPx, 500) * 0.5 + 40) : 0), y: b.get(d, 'y') - H * 0.5 };
    // seven points on a rough circle around the target, a seven-pointed star drawn through it
    const R = Math.max(240, H * 0.75);
    const pts: Point[] = Array.from({ length: 7 }, (_, i) => {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / 7 + (c.rand() - 0.5) * 0.25;
      const r = R * (0.85 + c.rand() * 0.3);
      return { x: centre.x + Math.cos(ang) * r, y: Math.min(-30, centre.y + Math.sin(ang) * r * 0.8) };
    });
    const order = [0, 3, 6, 2, 5, 1, 4];
    if (full) {
      signatureOpen(b, c, { dur: 2.2, expr: 'neutral' });
      // wide, slow rise: wings spread, spear overhead; the sky dims
      b.camOn([a, d], { zoom: 0.8, dy: -140 }, 0);
      b.cam({ zoom: 0.75 }, 2.0, 'linear');
      b.pose(a, 'special');
      b.darken(0.7, 1.0);
      b.sfx('charge-heavy', { vol: 0.5 });
      b.tween(a, { y: a.restY - 160 }, 2.0, 'inOutCubic');
      // the points, one by one, at rising pitch
      for (let i = 0; i < 7; i++) {
        const p = pts[order[i] as number] as Point;
        b.fx('muzzle', { at: p, color: STAR, scale: 0.9, dur: 2.4 - i * 0.32, angle: 0.3, clock: 'output' });
        b.fx('charge', { at: p, dur: 0.35, scale: 0.25, color: STAR, count: 6 });
        b.sfx('glint', { rate: 0.9 + i * 0.08 });
        b.wait(0.32);
      }
    } else {
      b.letterbox(1, 0.3);
      b.pose(a, 'special');
      b.darken(0.6, 0.3);
      b.camOn([a, d], { zoom: 0.8, dy: -100 }, 0);
      for (let i = 0; i < 7; i++) b.fx('muzzle', { at: pts[i] as Point, color: STAR, scale: 0.7, dur: 0.9, angle: 0.3 });
      b.wait(0.6);
    }
    // ---- release: she vanishes; seven strokes draw themselves point to point through the target
    b.mark('release');
    const relT = b.t;
    b.set(a, { ghost: 0.9 });
    b.tweenNoWait(a, { alpha: 0 }, 0.12, 'out');
    if (full) b.camOn({ x: centre.x, y: centre.y }, { zoom: 0.9 }, 0.3, 'outCubic');
    const strokeGap = fs(c, 0.34, 0.16);
    const hangEnd = fs(c, 4.0, 1.9); // burst time measured from the release
    const burstGap = fs(c, 0.1, 0.05);
    for (let i = 0; i < 7; i++) {
      const p = pts[order[i] as number] as Point, q = pts[order[(i + 1) % 7] as number] as Point;
      const at: Point = { x: p.x, y: p.y };
      const start = i * strokeGap;
      // a straight stroke, bowing slightly through the centre
      const path = [{ x: 0, y: 0 }, { x: (centre.x - p.x) * 0.95 + (q.x - p.x) * 0.05, y: (centre.y - p.y) * 0.95 + (q.y - p.y) * 0.05 }, { x: q.x - p.x, y: q.y - p.y }];
      const r = b.fork(b.t + start);
      r.fx('ink', { at, path, travel: 0.14, clock: 'output', hang: hangEnd - start + i * burstGap, dur: hangEnd - start + i * burstGap + 0.7, color: '#a8c8ff', color2: STAR2, width: 22, layer: 'front' });
      r.sfx('slash', { rate: 1 + i * 0.05 });
      r.shake(3, 0.12);
      if (i === 0) title(r, c, fs(c, 0.9, 0.5));
    }
    b.wait(7 * strokeGap + 0.1);
    // ---- reappear at her mark, turned a little away; time slows
    b.pose(a, 'ready');
    b.set(a, { y: a.restY, x: a.restX, rot: -0.08, scaleX: -1 });
    b.tween(a, { alpha: 1, ghost: 0 }, 0.15, 'out');
    if (full) {
      b.camOn([a, d], { zoom: 0.8, dy: -120 }, 0);
      b.cam({ zoom: 0.86 }, 1.2, 'linear');
      b.slowmo(0.3, 0.8);
      b.music('silence', { dur: 0.6 });
    }
    b.wait(Math.max(0, relT + hangEnd - 0.02 - b.t));
    if (miss) b.fork(b.t - 0.5).set(d, { ghost: 0.9 }).tweenNoWait(d, { x: d.restX + dir * 300, y: d.restY - 60 }, 0.25, 'outExpo');
    // ---- impact: the strokes burst in the order they were drawn; the last is the hit
    b.camOn({ x: centre.x, y: centre.y }, { zoom: 1.05 }, 0);
    for (let i = 0; i < 6; i++) b.fork(b.t + i * burstGap).sfx('ink-burst', { rate: 1 + i * 0.05 }).shake(4, 0.1);
    b.wait(6 * burstGap);
    b.mark('impact');
    const tail = impact(b, c, { strength: 1.7, at: { x: centre.x, y: centre.y }, dodgeLead: 0 });
    if (barrier) b.fx('barrier', { at: { actor: d.id, socket: 'core' }, color: STAR, radius: Math.min(d.heightPx, 520) * 0.62, dir: -dir, dur: 1.2 });
    b.set(a, { scaleX: 1 });
    if (killed(c)) {
      // the target comes apart along the strokes
      destroy(b, c, { style: 'split' });
      b.darken(0, 1.0);
      b.pose(a, 'idle');
      signatureButton(b, c, 0.9);
      return void padTo(b, c, t0, 'signature');
    }
    // ---- aftermath: the figure fades as falling light
    for (let i = 0; i < 7; i++) b.fx('spark', { at: pts[i] as Point, count: 5, color: STAR, angle: Math.PI / 2, spread: 0.8, scale: 0.6 });
    b.darken(0, 1.2);
    b.pose(a, 'idle');
    settle(b, a);
    consequence(b, c, Math.max(0, tail - 0.4), { zoom: 0.95, hold: fs(c, 2.2, 0.5) });
    if (full) { twoShot(b, c, 0.6); glint(b, { actor: a.id, socket: 'muzzle' }, STAR, 0.6); }
    signatureButton(b, c, fs(c, 1.8, 0.5));
    padTo(b, c, t0, 'signature');
  },
};
