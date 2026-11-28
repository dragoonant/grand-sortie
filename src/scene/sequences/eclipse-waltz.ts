// eclipse-waltz (Astral-Phantom, enemy signature). Idea: two blades, two moons, and no light between
// them. Crosses the axis on purpose. docs/SEQUENCES.md section 9.
import type { Point } from '../types';
import type { SequenceDef } from './types';
import {
  consequence, destroy, fs, glint, impact, isFull, killed, padTo, settle, signatureButton, signatureOpen,
  socket, title, twoShot,
  shortOpen,
} from './common';

const MAG = '#ff5ad0', MAG2 = '#a020ff';

export const eclipseWaltz: SequenceDef = {
  id: 'eclipse-waltz', tier: 'signature', takes: 1, crossesAxis: true,
  run(b, c) {
    const t0 = b.t;
    const a = c.att, d = c.def, dir = a.dir, full = isFull(c);
    const miss = c.outcome === 'miss', barrier = c.outcome === 'barrier';
    const H = Math.min(d.heightPx, 600);
    const dx = b.get(d, 'x');
    const centre: Point = { x: dx - (barrier ? dir * (Math.min(d.widthPx, 500) * 0.5 + 40) : 0), y: b.get(d, 'y') - H * 0.5 };
    const R = Math.max(220, H * 0.85);
    if (full) {
      signatureOpen(b, c, { dur: 2.2, expr: 'smile' });
      // a small bow: a forward rotation and back
      twoShot(b, c, 0, 1.0);
      b.sfx('draw');
      b.pose(a, 'ready');
      b.tween(a, { rot: 0.22 }, 0.6, 'inOutCubic');
      b.wait(0.3);
      b.tween(a, { rot: 0 }, 0.6, 'outBack');
    } else {
      shortOpen(b, c);
      b.letterbox(1, 0.3);
      twoShot(b, c, 0, 1.0);
      b.pose(a, 'ready');
    }
    // ---- the moons: two crescents take station either side of the target; the sky goes violet-dark
    const moonsT = b.t;
    const closeAt = fs(c, 5.2, 2.2); // from moonsT: the eclipse
    const moonDur = closeAt + 0.4;
    for (const [ang, spd] of [[-Math.PI / 2, 0.5], [Math.PI / 2, 0.5]] as const) {
      b.fx('crescent', {
        at: centre, radius: R, angle: ang, spread: spd, dur: moonDur, color: MAG, clock: 'output', scale: H / 420,
        curve: { rad: [[0, 1.4], [0.6, 1], [closeAt - 0.25, 1], [closeAt, 0.05]], alpha: [[closeAt, 1], [moonDur, 0]] },
      });
    }
    b.darken(0.8, 0.8);
    b.sfx('moon');
    if (full) { b.camOn({ x: centre.x, y: centre.y }, { zoom: 0.85 }, 1.8, 'inOutCubic'); b.wait(2.2); } else b.wait(0.6);
    // ---- release: it vanishes; four crossing cuts, each from the opposite side to the last
    b.mark('release');
    b.set(a, { ghost: 0.9 });
    b.tweenNoWait(a, { alpha: 0 }, 0.08);
    const cuts = [-0.6, 0.5, -1.1, 1.0];
    const step = fs(c, 0.6, 0.3);
    cuts.forEach((ang, i) => {
      const r = b.fork(b.t + 0.15 + i * step);
      const side = i % 2 === 0 ? -dir : dir; // alternate sides of the target
      const x = dx + side * (Math.min(d.widthPx, 400) * 0.5 + 180);
      // visible for two frames in `strike` at each end, mirrored to face the target
      r.set(a, { x, y: d.restY, alpha: 1, scaleX: side === -dir ? 1 : -1, ghost: 0.9 });
      r.pose(a, 'strike');
      r.fx('slash', { at: centre, radius: R * 0.9, angle: ang, spread: 2.6, dir: side === -dir ? dir : -dir, color: '#ffd8f4', color2: MAG, dur: 0.38, width: 1.5 });
      glint(r, socket(a, 'muzzle'), '#ffd8f4', 0.6);
      r.sfx('slash-big', { rate: 0.95 + i * 0.05 });
      r.shake(5, 0.15);
      if (i === 0) title(r, c, fs(c, 0.9, 0.4));
      r.wait(0.07);
      r.set(a, { alpha: 0 });
    });
    if (miss) b.fork(b.t + 0.2).set(d, { ghost: 0.9 }).tweenNoWait(d, { x: dx + dir * 340, y: d.restY - 80 }, 0.2, 'outExpo');
    // wait for the eclipse
    b.wait(Math.max(0, moonsT + closeAt - b.t));
    // ---- the eclipse: the rings close over the target; black with a thin magenta ring
    b.blackout(1, 0);
    b.fx('ring', { at: centre, count: 1, radius: R * 0.9, color: MAG, dur: 0.5, scale: 1, layer: 'front' });
    b.wait(0.12);
    b.blackout(0, 0.1);
    // ---- reappear: back on its own side, back half turned, blades lowered; slow motion
    b.pose(a, 'idle');
    b.set(a, { x: a.restX, y: a.restY, alpha: 1, ghost: 0, scaleX: -1, rot: 0 });
    b.camOn(a, { zoom: 1.35, dx: 60 }, 0);
    if (full) {
      b.slowmo(0.3, 1.4);
      b.music('silence', { dur: 1.2 });
      b.cam({ zoom: 1.45 }, 1.5, 'linear');
      b.wait(1.5);
      b.beatLock(0.5);
    } else b.wait(0.25);
    // ---- the click, and the cuts open in order, the last on the click
    b.sfx('sheathe');
    b.camOn([a, d], { zoom: 1.0 }, 0);
    b.wait(0.1);
    for (let i = 0; i < 3; i++) {
      const r = b.fork(b.t + i * 0.09);
      r.fx('slash', { at: centre, radius: R * 0.9, angle: cuts[i] as number, spread: 2.6, dir: i % 2 ? -dir : dir, color: '#ffffff', color2: MAG, dur: 0.3, width: 0.6 });
      if (!miss) r.fx('spark', { at: centre, count: 10, color: barrier ? '#bff6ff' : '#ffd8f4', spread: Math.PI * 2 });
      r.shake(6, 0.12);
    }
    b.wait(0.27);
    b.mark('impact');
    b.fx('slash', { at: centre, radius: R * 0.9, angle: cuts[3] as number, spread: 2.6, dir: -dir, color: '#ffffff', color2: MAG, dur: 0.35, width: 0.7 });
    if (barrier) b.fx('barrier', { at: socket(d, 'core'), color: '#ffb0e0', radius: Math.min(d.heightPx, 520) * 0.62, dir: -dir, dur: 1.2 });
    const tail = impact(b, c, { strength: 1.7, at: centre, dodgeLead: 0 });
    b.darken(0, 1.2);
    b.set(a, { scaleX: 1 });
    if (killed(c)) {
      // it falls apart along the cuts after the click
      destroy(b, c, { style: 'split' });
      b.pose(a, 'idle');
      signatureButton(b, c, 0.9);
      return void padTo(b, c, t0, 'signature');
    }
    // ---- aftermath and button
    settle(b, a);
    consequence(b, c, Math.max(0, tail - 0.4), { hold: fs(c, 2.2, 0.4) });
    signatureButton(b, c, fs(c, 2.0, 0.5));
    void MAG2;
    padTo(b, c, t0, 'signature');
  },
};
