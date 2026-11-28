// anvil-cross (Halyard-07 with Titan-Volcanic, combination). Idea: the rigger makes the anvil; the forge
// brings the hammer. Either machine may be the user; the other is in c.partners. docs/SEQUENCES.md section 7.
import type { ActorRef, Point } from '../types';
import type { SequenceDef } from './types';
import {
  crater, destroy, fs, impact, isFull, killed, onActor, padTo, settle, signatureButton, socket, title, twoShot,
  shortOpen,
} from './common';

export const anvilCross: SequenceDef = {
  id: 'anvil-cross', tier: 'combination', takes: 1,
  run(b, c) {
    const t0 = b.t;
    const a = c.att, d = c.def, dir = a.dir, full = isFull(c);
    const all: ActorRef[] = [a, ...c.partners];
    const rig = all.find((x) => x.machine.id === 'halyard') ?? a;
    const forge = all.find((x) => x.machine.id === 'volcanic') ?? (c.partners[0] ?? a);
    const partner = rig === a ? forge : rig;
    const miss = c.outcome === 'miss', barrier = c.outcome === 'barrier';
    const dx = b.get(d, 'x');
    const H = Math.min(d.heightPx, 600);
    const core = { actor: d.id, socket: 'core' };
    const reach = barrier ? Math.min(d.widthPx, 500) * 0.5 + 60 : 0;
    const anchors: Point[] = [
      { x: dx - dir * (380 + reach), y: -H - 380 }, { x: dx + dir * 420, y: -H - 420 },
      { x: dx - dir * (300 + reach), y: 0 }, { x: dx + dir * 340, y: 0 },
    ];
    // staging: the forge on the mark, the rigger behind it ready to run
    const slotX = a.restX;
    const forgeX = slotX - dir * 60, rigStart = slotX - dir * 420;
    if (forge !== rig) { b.set(forge, { x: forgeX, z: 'back' }); b.set(rig, { x: rigStart, z: 'front' }); }
    if (full) {
      // split cut-in: both pilots, each with their line for this weapon
      b.letterbox(1, 0.4);
      b.music('theme', { pilot: a.pilot });
      b.camOn([forge, d], { zoom: 0.85 }, 0);
      b.sfx('cutin');
      const lines = [c.line('signature'), partner !== a ? c.lineOf(partner.pilot, 'signature') : null];
      b.splitCutin([a.pilot, partner.pilot], { dur: 2.0, text: lines, sides: [a.side, a.side] });
      b.voice(a.pilot, lines[0] ?? null);
      b.fork(b.t + 1.0).voice(partner.pilot, lines[1] ?? null);
      b.wait(2.2);
      // scale shot, ground level: the rigger sprints past the forge's feet
      b.camOn({ x: forgeX + dir * 100, y: -160 }, { zoom: 1.1 }, 0);
      b.cam({ x: forgeX + dir * 260 }, 1.0, 'linear');
      b.pose(rig, 'ready');
      b.set(rig, { ghost: 0.7 });
      b.speedLines({ dir, dur: 1.0, strength: 0.7 });
      b.fx('dust', { at: { x: rigStart, y: 0 }, dir: -dir, scale: 0.9 });
      for (let i = 0; i < 2; i++) b.fork(b.t + 0.2 + i * 0.5).shake(8, 0.2).sfx('step-heavy');
      b.tween(rig, { x: slotX + dir * 120, rot: 0.1 }, 1.0, 'inOutCubic');
      b.set(rig, { ghost: 0, rot: 0 });
      b.wait(0.3);
    } else {
      shortOpen(b, c);
      b.letterbox(1, 0.3);
      b.set(rig, { x: slotX + dir * 120 });
      b.camOn([rig, d], { zoom: 0.8, dy: -120 }, 0);
      b.wait(0.1);
    }
    // ---- release one: four anchors in a cross around the target, two high, two low
    b.mark('release');
    b.pose(rig, 'strike');
    if (full) b.camOn([rig, d], { zoom: 0.72, dy: -200 }, 0.4, 'outCubic');
    const gap = fs(c, 0.28, 0.1);
    const cableEnd = fs(c, 14.6, 5.2);
    const L = full ? { pin: 1.6, strain: 3.0, hit1: 9.6, wave: 10.2, hit2: 11.6, slack: 12.2 } : { pin: 0.6, strain: 0.8, hit1: 2.0, wave: 2.2, hit2: 2.8, slack: 3.3 };
    anchors.forEach((p, i) => {
      const r = b.fork(b.t + i * gap);
      r.fx('muzzle', { at: socket(rig, 'hand'), color: '#e8f8ff', scale: 1, angle: dir > 0 ? 0 : Math.PI });
      r.fx('tracer', { at: socket(rig, 'hand'), to: p, count: 1, travel: 0.18, color: '#e8f8ff', color2: '#8aa0b8', width: 6 });
      r.sfx('cable', { rate: 0.9 + i * 0.07 });
      const torn = miss && i === 1;
      const t1 = L.hit1 - i * gap;
      r.fx('cable', {
        at: p, to: core, travel: 0.22, dur: cableEnd - i * gap, clock: 'output', scale: 1.1,
        curve: torn
          ? { retract: [[L.strain - i * gap + 0.4, 0], [L.strain - i * gap + 0.7, 1]] }
          : { vib: [[0.22, 22], [0.8, 4], [L.strain - i * gap, 4], [L.strain - i * gap + 0.4, 16], [t1 - 0.1, 3], [t1, 40], [L.hit2 - i * gap, 26], [L.hit2 - i * gap + 0.2, 6]],
              slack: [[L.slack - i * gap, 0], [L.slack - i * gap + 0.8, 1]], retract: [[L.slack - i * gap + 1.4, 0], [cableEnd - i * gap - 0.1, 1]] },
      });
      r.wait(0.2);
      r.fx('spark', { at: p, count: 10, color: '#e8f8ff' });
      r.fx('debris', { at: p, count: 4, scale: 0.5 });
    });
    title(b, c, fs(c, 1.0, 0.5));
    b.wait(fs(c, 1.6, 0.6));
    // ---- insert: they bite; the cables snap taut; the target is pinned at the crossing
    if (full) b.camOn(d, { zoom: 1.2 }, 0);
    b.pose(d, 'hit');
    for (let i = 0; i < 6; i++) b.fork(b.t + i * 0.12).tweenNoWait(d, { rot: (i % 2 ? 1 : -1) * 0.05 }, 0.1, 'inOut');
    b.sfx('cable-taut');
    b.shake(5, 0.3);
    b.wait(fs(c, 1.4, 0.2));
    if (full) {
      // the target strains; one cable sings
      const ln = c.defLine('damaged');
      if (ln) b.voice(d.pilot, ln);
      b.tween(d, { rot: -0.12, scaleX: 1.03 }, 1.8, 'inOut');
      if (miss) { b.fx('spark', { at: anchors[1] as Point, count: 16 }); b.sfx('cable-snap'); b.tween(d, { x: dx + dir * 280, rot: 0.1 }, 0.3, 'outExpo'); }
      b.wait(0.3);
    } else if (miss) b.tween(d, { x: dx + dir * 280 }, 0.2, 'outExpo');
    // ---- wind-up: the forge plants and raises the hammer; the sky dims
    const fx = dx - dir * (Math.min(d.widthPx, 420) * 0.45 + Math.min(forge.widthPx, 420) * 0.35 + reach);
    b.pose(forge, 'special');
    b.set(forge, { z: 'front' });
    b.set(rig, { z: 'back' });
    if (full) {
      onActor(b, forge, 0.95, 0, { dx: 120, dy: 170 });
      onActor(b, forge, 1.15, 3.2, { dx: 100, dy: 120 });
      b.darken(0.7, 1.4);
      b.fx('charge', { at: socket(forge, 'hand'), dur: 2.6, scale: 1.3, color: '#ffb050', count: 28 });
      b.fx('thruster', { at: socket(forge, 'back', 20, -30), angle: -Math.PI / 2, dur: 2.6, color: '#ff8a30', scale: 1.2, throttle: [[0, 0], [1, 0.8], [2.6, 1]] });
      b.tweenNoWait(forge, { glow: 0.8 }, 2.4, 'in');
      b.sfx('charge-heavy');
      b.tween(forge, { x: fx - dir * 120, rot: -0.15 }, 1.2, 'inOutCubic');
      b.wait(2.0);
      // title, then silence
      b.music('silence', { dur: 0.8 });
      b.wait(0.7);
      b.beatLock(0.6);
    } else {
      b.set(forge, { x: fx - dir * 120 });
      b.camOn([forge, d], { zoom: 0.9 }, 0);
      b.fx('charge', { at: socket(forge, 'hand'), dur: 0.6, scale: 1, color: '#ffb050', count: 16 });
      b.wait(0.6);
    }
    // ---- impact one: the hammer comes down on the pinned target
    b.pose(forge, 'strike');
    b.camOn([forge, d], { zoom: 1.05, dy: 20 }, 0.12, 'inCubic');
    b.tween(forge, { x: miss ? fx + dir * 60 : fx, rot: 0.3 }, 0.12, 'inCubic');
    const hit1 = { x: miss ? dx : b.get(d, 'x'), y: -H * 0.6 };
    if (miss) {
      // the hammer strikes the empty crossing
      b.impactFrame(0.067, { accent: '#ffb050' });
      b.fx('explosion', { at: hit1, size: 'medium' });
      crater(b, dx, 1.2);
      b.shake(18, 0.6);
      b.hitstop(0.12);
      b.fx('ring', { at: hit1, count: 4, radius: 700, color: '#ffe0a0', dur: 1.4 });
      b.mark('impact');
      impact(b, c, { strength: 1.6, dodgeLead: 0 });
    } else {
      impact(b, c, { strength: 2, final: false, chip: 0.45, frame: true, react: false, at: hit1 });
      b.fx('ring', { at: hit1, count: 5, radius: 800, color: '#ffe0a0', dur: 1.5 });
      b.sfx('toll');
    }
    // ---- travel: the blow runs out along the four cables as standing waves
    if (!miss) {
      if (full) b.camOn({ x: dx, y: -H * 0.6 }, { zoom: 0.72 }, 0.5, 'outCubic');
      anchors.forEach((p, i) => b.fork(b.t + 0.1 + i * 0.05).fx('lightning', { at: core, to: p, dur: fs(c, 1.1, 0.45), count: 1, color: '#fff0b0', scale: 0.7 }));
      b.wait(fs(c, 1.4, 0.55));
      // ---- impact two: the anchor points burst; the target at the centre goes with them
      anchors.forEach((p, i) => b.fork(b.t + i * 0.08).fx('explosion', { at: p, size: 'medium', scale: 0.9 }).sfx('explosion-s'));
      b.wait(0.35);
      b.mark('impact');
      if (c.reducedFlash) { b.set(d, { flash: 0.5 }); b.damage(d, c.beat.damage, { crit: c.crit, hpAfter: c.beat.hpAfter, ...(c.outcome === 'guarded' ? { label: 'GUARD' } : {}) }); b.hitstop(0.12); b.tweenNoWait(d, { flash: 0 }, 0.2); }
      else impact(b, c, { strength: 2, at: { x: dx, y: -H * 0.5 }, react: !killed(c) });
      b.fx('explosion', { at: { x: dx, y: -H * 0.5 }, size: 'large', scale: 1.2 });
      b.fx('shockwave', { at: { x: dx, y: -H * 0.5 }, scale: 1.6 });
      b.shake(24, 0.9);
    }
    b.darken(0, 1.2);
    b.tweenNoWait(forge, { glow: 0 }, 1.5);
    if (killed(c)) {
      // the centre burst leaves nothing
      destroy(b, c, { style: 'core' });
    } else {
      b.wait(fs(c, 1.0, 0.3));
      if (!miss && c.outcome !== 'barrier') b.tweenNoWait(d, { x: d.restX, rot: 0, scaleX: 1 }, 0.6, 'inOutCubic');
    }
    // ---- aftermath: four cables fall slack; the rigger stands in front of the forge
    b.pose(forge, 'idle'); b.pose(rig, 'idle');
    b.set(rig, { z: 'front' }); b.set(forge, { z: 'back' });
    b.tweenNoWait(forge, { x: forgeX, rot: 0 }, fs(c, 1.0, 0.5), 'inOutCubic');
    b.tween(rig, { x: slotX + dir * 120, rot: 0 }, fs(c, 1.0, 0.5), 'inOutCubic');
    if (full) b.camOn([rig, forge, d], { zoom: 0.8 }, 0.8, 'inOutCubic');
    settle(b, rig); settle(b, forge);
    b.wait(fs(c, 3.2, 0.8));
    // ---- button: the user's line, then the partner's
    const l1 = killed(c) ? c.line('kill') : c.outcome === 'hit' ? c.line('hit') : null;
    if (full && l1) { b.voice(a.pilot, l1); b.wait(1.6); }
    const l2 = partner !== a && (killed(c) || c.outcome === 'hit') ? c.lineOf(partner.pilot, killed(c) ? 'kill' : 'hit') : null;
    if (full && l2) { b.voice(partner.pilot, l2); b.wait(1.4); }
    b.letterbox(0.45, 0.6);
    b.wait(fs(c, 1.0, 0.2));
    // the partner returns to its own staging spot (the director slides it out afterwards)
    if (forge !== rig) b.tweenNoWait(partner, { x: partner.restX }, 0.4, 'inOutCubic');
    padTo(b, c, t0, 'combination');
  },
};
