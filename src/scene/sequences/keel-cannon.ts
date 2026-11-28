// keel-cannon (Longwake, carrier area line weapon). Idea: a chain of command, then one line of light.
// This is the firing part of an area exchange; the director cuts to the other struck units afterwards.
// docs/SEQUENCES.md section 8.
import type { SequenceDef } from './types';
import { destroy, fs, impact, isFull, killed, onActor, padTo, shortOpen, socket, title } from './common';

const LIGHT = '#e8fbff', LIGHT2 = '#3aa8ff';

export const keelCannon: SequenceDef = {
  id: 'keel-cannon', tier: 'carrier', takes: 1,
  run(b, c) {
    const t0 = b.t;
    const a = c.att, d = c.def, dir = a.dir, full = isFull(c);
    const keel = socket(a, 'keel');
    const dx = b.get(d, 'x');
    const miss = c.outcome === 'miss', barrier = c.outcome === 'barrier';
    const bow = a.set ? 0.75 : 1.3;
    if (full) {
      // alarm: the ship as a set piece, only part of it in frame
      b.letterbox(1, 0.4);
      b.sfx('klaxon');
      onActor(b, a, bow * 0.9, 0, { dx: a.widthPx * 0.25 });
      b.cam({ x: b.camValue('x') + dir * 60 }, 0.8, 'linear');
      b.wait(0.8);
      // bridge cut-ins: the captain, then helm and guns as two smaller panels
      b.music('theme', { pilot: a.pilot });
      const l0 = c.line('signature');
      b.sfx('cutin');
      b.cutin(a.pilot, { side: a.side, text: l0, dur: 1.3, expr: 'shout', big: true });
      b.voice(a.pilot, l0);
      b.wait(1.2);
      if (a.crew.length) {
        b.sfx('cutin', { rate: 1.1 });
        b.splitCutin(a.crew.slice(0, 2), { dur: 1.2, text: a.crew.slice(0, 2).map((p) => c.lineOf(p, 'attack')), sides: [a.side, a.side] });
        b.wait(1.2);
      } else b.wait(0.6);
      // on the bow: the keel gun charges; light is drawn in; the ground under the bow flattens
      onActor(b, a, bow, 0, { dx: a.widthPx * 0.36, dy: a.heightPx * 0.25 });
      b.cam({ zoom: b.camValue('zoom') * 1.12 }, 2.8, 'inOutCubic');
      b.fx('charge', { at: keel, dur: 2.8, scale: 2.2, color: '#9ad8ff', count: 32 });
      b.darken(0.65, 1.6);
      b.sfx('charge-heavy');
      const under = b.socketPos(a, 'keel');
      for (let i = 0; i < 4; i++) {
        const r = b.fork(b.t + 0.4 + i * 0.5);
        r.fx('dust', { at: { x: under.x, y: 0 }, dir: 1, scale: 1.2 + i * 0.2 });
        r.fx('dust', { at: { x: under.x, y: 0 }, dir: -1, scale: 1.2 + i * 0.2 });
        r.fx('shockwave', { at: { x: under.x, y: 0 }, ground: true, scale: 0.8 + i * 0.3 });
      }
      b.fork(b.t + 0.8).shake(5, 2.0, { decay: false, freq: 26 });
      b.wait(2.8);
      // silence: hold
      b.music('silence', { dur: 0.6 });
      b.wait(0.6);
      b.beatLock(0.5);
    } else {
      shortOpen(b, c);
      b.letterbox(1, 0.3);
      onActor(b, a, bow, 0, { dx: a.widthPx * 0.36 });
      b.fx('charge', { at: keel, dur: 0.5, scale: 1.4, color: '#9ad8ff', count: 18 });
      b.darken(0.5, 0.4);
      b.wait(0.8);
    }
    // ---- release: the beam, across the whole frame; the hull recoils backward
    b.mark('release');
    const far = { x: dx + dir * 1600, y: -Math.min(d.heightPx, 600) * 0.45 };
    const end = barrier ? socket(d, 'core', Math.min(d.widthPx, 500) * 0.5 + 40) : far;
    const beamDur = fs(c, 2.4, 1.3);
    b.fx('beam', { at: keel, to: end, dur: beamDur, color: LIGHT, color2: LIGHT2, width: fs(c, 150, 120), curve: { width: [[0, 0.4], [0.1, 1.15], [0.3, 1], [beamDur - 0.6, 0.9], [beamDur, 0.1]] } });
    b.fx('muzzle', { at: keel, color: LIGHT, scale: 4, dur: 0.4 });
    b.fx('shockwave', { at: keel, scale: 2 });
    if (c.reducedFlash) b.darken(0, 0.3); else b.screenFlash('#eaf6ff', 0.25, 0.5);
    b.sfx('keel-fire');
    b.shake(22, beamDur, { decay: true, freq: 20 });
    b.tweenNoWait(a, { x: a.restX - dir * 50 }, 0.25, 'outCubic');
    title(b, c, fs(c, 1.0, 0.6));
    b.camOn([a, d], { zoom: a.set ? 0.55 : 0.85 }, 0);
    b.cam({ x: dx - dir * 200, zoom: a.set ? 0.75 : 1.0 }, 0.5, 'outCubic');
    b.wait(0.5);
    // the line crosses the target
    b.mark('impact');
    const tail = impact(b, c, { strength: 1.6, at: miss ? { x: dx, y: far.y } : barrier ? end : socket(d, 'core'), dodgeLead: 0.4, react: !killed(c) });
    if (killed(c)) {
      b.wait(0.2);
      destroy(b, c, { style: 'core', cam: false });
    } else b.wait(Math.max(0.6, Math.min(tail, beamDur - 0.6)));
    // ---- hold: the beam thins and ends
    b.darken(0, 1.0);
    b.camOn(a, { zoom: bow * 0.85, dx: a.widthPx * 0.2 }, 0.6);
    b.wait(fs(c, 0.8, 0.2));
    // ---- aftermath: steam vents along the keel
    b.tween(a, { x: a.restX }, fs(c, 1.2, 0.4), 'inOutCubic');
    for (let i = 0; i < 3; i++) b.fx('smoke', { at: socket(a, 'keel', -i * a.widthPx * 0.15, -10), dur: 2.5, scale: 0.6, color2: '#d8e0e8' });
    b.sfx('vent'); b.sfx('cooling');
    b.wait(fs(c, 1.8, 0.6));
    b.letterbox(0.45, 0.5);
    padTo(b, c, t0, 'carrier');
  },
};
