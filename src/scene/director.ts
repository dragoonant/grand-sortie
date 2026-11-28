// The exchange director (docs/spec/20-scene.md section 6). Builds one clip for a whole exchange from
// the engine's ExchangeResult, the game data and unit snapshots taken before it. It never computes an
// outcome (SCN-1) and every number it shows comes from the beats (SCN-7). Pure: no PixiJS.
import type { Manifest } from '../assets/manifest';
import type { Beat, Env, ExchangeResult, GameData, Id, MachineDef, PilotDef, Side, TerrainId, WeaponDef } from '../engine/types';
import type { LineKind } from '../data/lines';
import { Builder, BuildStore, type BeatClock } from './builder';
import { keyOfLine, pickLine } from './lines';
import { rigFor } from './rig';
import { getSequence } from './sequences/index';
import { weaponColors } from './sequences/common';
import { rng } from './timeline';
import type { ActorRef, ActorRig, ClipData, Outcome, SeqCtx } from './types';

export interface SceneUnit {
  id: Id; side: Side; machine: Id; pilot: Id; subPilots: Id[]; hp: number; maxHp: number;
  en: number; maxEn: number; fervor: number; level: number; env: Env; terrain: TerrainId;
}
export interface PlayOptions { length: 'full' | 'short'; reducedFlash: boolean; shake: number; speed?: number }
export interface SceneRequest {
  data: GameData; exchange: ExchangeResult; units: Record<Id, SceneUnit>;
  backdrop: string; env: 'earth' | 'space'; seed: number; options: PlayOptions;
}
export interface DirectorEnv {
  manifest: Manifest | null;
  /** Music clock at build time, for beatLock. */
  beatClock?: BeatClock | null;
  /** Poses update at 12 fps (the held, drawn look). */
  stepped?: boolean;
  /** Cutting room: force a sequence id and/or a take. */
  seqOverride?: string;
  take?: number;
}

const SLOT_X = 430;
const lastTake = new Map<string, number>();

const PLACEHOLDER_PILOT = (id: Id): PilotDef => ({
  id, name: id, callsign: id, series: 'X', base: { melee: 0, ranged: 0, defense: 0, skill: 0, evade: 0, hit: 0 },
  growth: { melee: 0, ranged: 0, defense: 0, skill: 0, evade: 0, hit: 0 }, resolveBase: 0, resolveGrowth: 0, commands: [], skills: [],
  temper: { hit: 0, miss: 0, damaged: 0, evade: 0, allyDown: 0, kill: 0 }, startFervor: 0, ace: { text: '', effect: { kind: 'crit', add: 0 } },
  portrait: '', theme: '', voice: '', blurb: '',
});

export function findWeapon(data: GameData, machine: MachineDef | undefined, id: Id): WeaponDef | undefined {
  return machine?.weapons.find((w) => w.id === id) ?? Object.values(data.machines).flatMap((m) => m.weapons).find((w) => w.id === id);
}

export function buildClip(req: SceneRequest, env: DirectorEnv): ClipData {
  const { data, exchange: ex, units, options } = req;
  const rand = rng(req.seed >>> 0 || 1);
  const short = options.length === 'short';
  const space = req.env === 'space';
  const u0 = units[ex.attacker], u1 = units[ex.defender];
  if (!u0 || !u1) throw new Error('scene: exchange units missing from the snapshot');
  const airStage = !space && [u0, u1].every((u) => u.env === 'air');
  const store = new BuildStore(rand, { reducedFlash: options.reducedFlash, shake: options.shake, stepped: env.stepped ?? false },
    { env: req.env, air: airStage, backdrop: req.backdrop }, env.beatClock ?? null, (p, text) => keyOfLine(p, text));
  store.themeBpm = (id) => env.manifest?.audio.music[id]?.bpm;
  const b = new Builder(store, 0);

  // ---------- staging ----------
  const sideOf = (u: SceneUnit): Side => u.side;
  // SCN-4: the player's side stands left. If both primaries share a side (friendly fire) the defender takes the other mark.
  const primarySide = new Map<Id, Side>([[u0.id, sideOf(u0)], [u1.id, sideOf(u0) === sideOf(u1) ? (sideOf(u0) === 'player' ? 'enemy' : 'player') : sideOf(u1)]]);
  const refs = new Map<Id, ActorRef>();
  const rigs = new Map<Id, ActorRig>();
  const slot = (side: Side): { x: number; dir: 1 | -1 } => (side === 'player' ? { x: -SLOT_X, dir: 1 } : { x: SLOT_X, dir: -1 });
  const mk = (u: SceneUnit, stageSide: Side, restX?: number): ActorRef => {
    const m = data.machines[u.machine];
    if (!m) throw new Error(`scene: unknown machine ${u.machine}`);
    const rig = rigFor(m, env.manifest);
    const s = slot(stageSide);
    const hover = space || u.env === 'air' || u.env === 'space';
    let x = restX ?? s.x;
    let y = hover && !rig.set ? -120 : 0;
    if (rig.set) { x = (restX ?? s.x) + (s.dir === 1 ? -1 : 1) * (rig.widthPx * 0.5 - 60); y = -40; }
    const ref: ActorRef = {
      id: u.id, machine: m, pilot: data.pilots[u.pilot] ?? PLACEHOLDER_PILOT(u.pilot), side: stageSide, dir: s.dir,
      restX: x, restY: y, heightPx: rig.heightPx, widthPx: rig.widthPx, env: u.env, hover: hover || rig.set, set: rig.set,
      crew: u.subPilots.map((p) => data.pilots[p]).filter((p): p is PilotDef => !!p),
    };
    rigs.set(u.id, rig);
    return ref;
  };
  const P = mk(u0, primarySide.get(u0.id) as Side);
  const E = mk(u1, primarySide.get(u1.id) as Side);
  refs.set(P.id, P); refs.set(E.id, E);
  store.addActor(P, rigs.get(P.id) as ActorRig);
  store.addActor(E, rigs.get(E.id) as ActorRig);
  const primaryOf = (side: Side): ActorRef => (P.side === side ? P : E);

  // everyone else in the exchange: supporters, coverers, partners, extra area targets
  const extraIds = new Set<Id>();
  for (const bt of ex.beats) { for (const id of [bt.actor, bt.target, ...(bt.coverFor ? [bt.coverFor] : []), ...bt.partners]) if (!refs.has(id)) extraIds.add(id); }
  let partnerIdx = 0;
  for (const id of extraIds) {
    const u = units[id];
    if (!u) continue;
    const isAreaTarget = ex.area && ex.beats.some((bt) => bt.target === id);
    const isPartner = ex.beats.some((bt) => bt.partners.includes(id));
    const stageSide = u.side === P.side && !isAreaTarget ? P.side : u.side === E.side ? E.side : P.side;
    const prim = primaryOf(stageSide);
    let restX = prim.restX;
    if (isPartner) restX = prim.restX - prim.dir * (210 + 170 * partnerIdx++);
    const ref = mk(u, stageSide, prim.set ? undefined : restX);
    refs.set(id, ref);
    const off = ref.restX - ref.dir * 1400;
    store.addActor(ref, rigs.get(id) as ActorRig, isAreaTarget ? { alpha: 0, x: ref.restX } : { x: off, z: 'back' });
  }
  for (const [id, ref] of refs) {
    const u = units[id] as SceneUnit;
    store.addHud({ id, side: ref.side, machine: ref.machine.name, pilot: ref.pilot.name, maxHp: u.maxHp, hp: u.hp, fervor: u.fervor, shown: id === P.id || id === E.id });
  }
  b.snapshotHud();

  // ---------- dive-in ----------
  const neutral = (): void => { b.camOn([P, E], {}, 0.35, 'inOutCubic'); };
  const dive = short ? 0.3 : 0.7;
  b.camOn([P, E], {}, 0);
  const nz = store.cam.zoom[store.cam.zoom.length - 1]?.to ?? 1;
  store.camInit = { x: store.cam.x[0]?.to ?? 0, y: store.cam.y[0]?.to ?? -170, zoom: nz * 1.25, rot: 0 };
  store.cam = { x: [], y: [], zoom: [], rot: [] };
  b.cam({ zoom: nz }, dive, 'outCubic');
  b.screenFlash('#ffffff', dive, 1);
  b.hud(1, 0.35);
  b.sfx('dive-in');
  b.wait(dive);

  // ---------- beats ----------
  let themeStarted = false;
  let prevKilled = false;
  const dead = new Set<Id>();
  const beats = ex.area ? ex.beats.slice(0, 1) : ex.beats;
  beats.forEach((beat, i) => {
    const att = refs.get(beat.actor), def = refs.get(beat.target);
    const au = units[beat.actor];
    if (!att || !def || !au || dead.has(att.id)) return;
    const weapon = findWeapon(data, att.machine, beat.weapon) ?? att.machine.weapons[0];
    if (!weapon) return;
    b.mark(`beat${i}`);
    const bb = b.withPrefix(`beat${i}.`);
    const kind = beat.kind;
    const seq = getSequence(weapon, env.seqOverride);
    const takes = Math.max(1, seq.takes);
    let take = env.take ?? Math.floor(rand() * takes);
    if (env.take === undefined && takes > 1 && lastTake.get(seq.id) === take) take = (take + 1) % takes;
    lastTake.set(seq.id, take);
    const length: 'full' | 'short' = short || kind === 'support' ? 'short' : 'full';
    let outcome: Outcome = beat.outcome;
    if (beat.coverFor && outcome === 'hit') outcome = 'guarded';
    const [color, color2] = weaponColors({ weapon, att });
    const ctx: SeqCtx = {
      att, def, partners: beat.partners.map((p) => refs.get(p)).filter((r): r is ActorRef => !!r),
      weapon, beat, kind, outcome, kill: beat.destroyed, crit: beat.crit, length, reducedFlash: options.reducedFlash,
      env: au.env, dist: Math.abs(def.restX - att.restX), rand,
      line: (k: LineKind) => pickLine(att.pilot.id, k, rand, { weapon: weapon.id, vs: def.pilot.id })?.text ?? null,
      defLine: (k: LineKind) => pickLine(def.pilot.id, k, rand, { vs: att.pilot.id })?.text ?? null,
      lineOf: (p: PilotDef, k: LineKind) => pickLine(p.id, k, rand, { weapon: weapon.id, vs: def.pilot.id })?.text ?? null,
      ratio: beat.maxHp > 0 ? Math.min(1, beat.damage / beat.maxHp) : 0, take, color, color2,
      area: ex.area ? ex.beats.slice(1).map((x) => refs.get(x.target)).filter((r): r is ActorRef => !!r) : [],
    };
    // HUD: who is acting, on whom
    bb.showHud(att.id).showHud(def.id).plate(att.side, weapon.name);
    bb.hpSync(def.id, beat.hpBefore);
    for (const f of beat.fervor) bb.hpSync(f.unit, store.hud.get(f.unit)?.hp ?? 0, f.before);
    if (!prevKilled && i > 0) { /* reset already done */ }
    const bespoke = seq.tier === 'signature' || seq.tier === 'combination' || seq.tier === 'carrier' || seq.tier === 'partner';
    if (bespoke && length === 'full') themeStarted = true;
    if (!bespoke && kind === 'attack' && !themeStarted && att.pilot.theme && length === 'full') { bb.music('theme', { pilot: att.pilot }); themeStarted = true; }
    // a supporter slides in from behind its ally and takes its mark
    const ally = primaryOf(att.side);
    const supporting = kind === 'support' && att.id !== ally.id;
    if (supporting) {
      bb.sfx('support-in');
      bb.set(att, { z: 'front', ghost: 0.7 });
      bb.tweenNoWait(ally, { x: ally.restX - ally.dir * 260, z: 'back' }, 0.45, 'inOutCubic');
      bb.camOn(ally, { zoom: 1.2 }, 0.4);
      bb.tween(att, { x: att.restX }, 0.5, 'outCubic');
      bb.tweenNoWait(att, { ghost: 0 }, 0.2);
      const line = pickLine(att.pilot.id, 'support', rand)?.text ?? null;
      if (line) bb.voice(att.pilot, line);
    }
    // combination partners take their places behind the attacker
    ctx.partners.forEach((p, k) => {
      bb.fork(bb.t + k * 0.1).set(p, { z: 'back', ghost: 0.6 }).tweenNoWait(p, { x: p.restX, ghost: 0 }, 0.5, 'outCubic');
    });
    // a guardian dashes in front of the original target during the wind-up
    const covered = beat.coverFor ? refs.get(beat.coverFor) : undefined;
    if (covered) {
      const r = bb.fork(bb.t + (length === 'full' ? 0.9 : 0.05));
      r.set(def, { z: 'front', ghost: 0.9, x: def.restX - def.dir * 900 });
      r.sfx('cover-in');
      r.tweenNoWait(covered, { x: covered.restX - covered.dir * 240, z: 'back' }, 0.3, 'outCubic');
      r.tween(def, { x: def.restX }, 0.28, 'outExpo');
      r.tweenNoWait(def, { ghost: 0 }, 0.2);
      r.pose(def, 'guard');
      const line = pickLine(def.pilot.id, 'cover', rand)?.text ?? null;
      if (line) r.voice(def.pilot, line);
    }
    seq.run(bb, ctx);
    b.at(bb.t);
    b.mark(`beat${i}.end`);
    if (store.marks[`beat${i}.impact`] === undefined) store.marks[`beat${i}.impact`] = bb.t;
    // the engine's numbers, whatever the sequence did
    b.hpSync(def.id, beat.hpAfter);
    for (const f of beat.fervor) b.hpSync(f.unit, store.hud.get(f.unit)?.hp ?? 0, f.after);
    if (beat.destroyed) { b.set(def, { alpha: 0, shadow: 0 }); dead.add(def.id); }
    else if (beat.retreated) {
      b.pose(def, 'ready').set(def, { ghost: 0.6 }).tween(def, { x: def.restX + def.dir * -1500, y: def.restY - 200 }, 0.6, 'inCubic');
      dead.add(def.id);
    }
    if (supporting) {
      b.tweenNoWait(att, { x: att.restX - att.dir * 1400, z: 'back' }, 0.45, 'inCubic');
      b.tweenNoWait(ally, { x: ally.restX, z: 'front' }, 0.45, 'inOutCubic');
    }
    for (const p of ctx.partners) b.tweenNoWait(p, { x: p.restX - p.dir * 1400 }, 0.5, 'inCubic');
    if (covered) {
      b.tweenNoWait(def, { x: def.restX - def.dir * 1400, z: 'back' }, 0.45, 'inCubic');
      b.tweenNoWait(covered, { x: covered.restX, z: 'front' }, 0.45, 'inOutCubic');
    }
    prevKilled = beat.destroyed;
    // reset to the neutral two-shot between beats unless the beat killed
    if (!prevKilled) {
      for (const a of [P, E]) if (!dead.has(a.id)) b.tweenNoWait(a, { x: a.restX, y: a.restY, rot: 0, scaleX: 1, scaleY: 1, ghost: 0, blurX: 0, flash: 0, glow: 0 }, 0.35, 'inOutCubic');
      neutral();
      b.wait(0.35);
    }
  });

  // ---------- area exchanges: quick cuts to the other struck units ----------
  if (ex.area && ex.beats.length > 1) {
    const rest = ex.beats.slice(1);
    const shown = rest.slice(0, 4);
    const first = ex.beats[0] as Beat;
    const primDef = refs.get(first.target);
    shown.forEach((bt, k) => {
      const r = refs.get(bt.target);
      if (!r) return;
      b.mark(`area${k}`);
      if (primDef && primDef.id !== r.id) b.set(primDef, { alpha: 0 });
      for (const other of shown) { const o = refs.get(other.target); if (o && o.id !== r.id) b.set(o, { alpha: 0 }); }
      b.set(r, { alpha: 1, x: r.restX });
      b.showHud(r.id).hpSync(r.id, bt.hpBefore);
      b.camOn(r, { zoom: r.set ? 0.8 : 1.35 }, 0);
      b.wait(0.12);
      if (bt.outcome === 'miss') {
        b.set(r, { ghost: 0.8 }).tweenNoWait(r, { x: r.restX + r.dir * -120, y: r.restY - 90 }, 0.15, 'outExpo');
        b.damage(r, 0, { label: 'MISS' });
      } else if (bt.outcome === 'barrier') {
        b.fx('barrier', { at: { actor: r.id, socket: 'core' }, color: '#9ff4ff', radius: Math.min(r.heightPx, 520) * 0.6, dir: r.dir });
        b.damage(r, 0, { label: 'BARRIER' });
      } else {
        b.fx('explosion', { at: { actor: r.id, socket: 'core' }, size: bt.destroyed ? 'large' : 'medium', scale: 0.9 });
        b.fx('spark', { at: { actor: r.id, socket: 'core' }, count: 12 });
        b.set(r, { flash: 0.9 }).pose(r, bt.outcome === 'guarded' ? 'guard' : 'hit');
        b.shake(12, 0.3);
        b.sfx('explosion-s');
        b.damage(r, bt.damage, { crit: bt.crit, hpAfter: bt.hpAfter, ...(bt.outcome === 'guarded' ? { label: 'GUARD' } : {}) });
        b.hitstop(0.06);
        b.tweenNoWait(r, { flash: 0 }, 0.2);
      }
      b.wait(0.32);
      if (bt.destroyed) { b.set(r, { alpha: 0 }); b.fx('smoke', { at: { x: r.restX, y: 0 }, dur: 2 }); dead.add(r.id); }
      b.hpSync(r.id, bt.hpAfter);
      b.mark(`area${k}.end`);
    });
    const more = rest.slice(4);
    if (more.length) {
      b.camOn([P, E], { zoom: 0.8 }, 0);
      b.card(more.map((bt) => `${refs.get(bt.target)?.machine.name ?? bt.target}   ${bt.outcome === 'miss' ? 'MISS' : bt.outcome === 'barrier' ? 'BARRIER' : bt.damage}${bt.destroyed ? '   DESTROYED' : ''}`), 1.2);
      b.wait(1.2);
    }
    for (const bt of shown) { const r = refs.get(bt.target); if (r) b.set(r, { alpha: 0 }); }
    if (primDef && !dead.has(primDef.id)) { b.set(primDef, { alpha: 1 }); b.showHud(primDef.id); }
    neutral();
    b.wait(0.35);
  }

  // ---------- aftermath ----------
  b.mark('aftermath');
  const aft = short ? 0.8 : 1.2;
  const alive = [P, E].filter((a) => !dead.has(a.id));
  if (alive.length) b.camOn(alive.length === 2 ? alive : (alive[0] as ActorRef), { zoom: alive.length === 2 ? undefined : 1.2 }, aft * 0.8, 'inOutCubic');
  const lastBeat = ex.beats[ex.beats.length - 1];
  if (!short && lastBeat) {
    const killer = ex.beats.find((x) => x.destroyed);
    let speaker: ActorRef | undefined, kindL: LineKind = 'win';
    if (killer) { speaker = refs.get(killer.actor); kindL = 'win'; }
    else { speaker = refs.get(lastBeat.target); kindL = lastBeat.outcome === 'miss' ? 'dodge' : (lastBeat.hpAfter / Math.max(1, lastBeat.maxHp) < 0.3 ? 'low' : 'damaged'); }
    if (speaker && !dead.has(speaker.id)) {
      const line = pickLine(speaker.pilot.id, kindL, rand)?.text ?? null;
      if (line) b.voice(speaker.pilot, line);
    }
  }
  if (themeStarted) b.music('restore', { dur: 1 });
  b.wait(aft - 0.4);
  b.fade(1, 0.4);
  b.hud(0, 0.4);
  b.wait(0.4);
  b.mark('end');
  store.endT = b.t;
  return b.compile();
}
