// FLOW-4: the presenter plays queued events one at a time and advances the presented state after each.
// Input is disabled while it is busy. Any single step is abandoned after 60 s and the state snaps forward.
import { STORY } from '../data/story';
import type { ExchangeResult, GameEvent, GameState, Id, StageDef } from '../engine/types';
import type { SceneRequest, SceneUnit } from '../scene';
import { FLAGS } from './flags';
import { hintsOnEvent } from './hints';
import { applyBeat, applyEvent } from './patch';
import { DATA, audio, board, machineOf, rt, stageOf, statsOf, unitById } from './runtime';
import { caption, S, set, type Overlay } from './store';

const WATCHDOG_MS = 60_000;

export interface Batch { events: GameEvent[]; final: GameState }

const queue: Batch[] = [];
let running = false;
let waiters: (() => void)[] = [];
let overOnce: ((final: GameState) => void) | null = null;
let overlayResolve: (() => void) | null = null;

export function setOverHandler(f: (final: GameState) => void): void { overOnce = f; }

const fast = (): boolean => FLAGS.fast;
const speed = (): number => S().settings.speed;
const sleep = (ms: number): Promise<void> => (fast() || ms <= 0 ? Promise.resolve() : new Promise((r) => setTimeout(r, ms / speed())));

export function showOverlay(o: Overlay): Promise<void> {
  return new Promise((res) => { overlayResolve = res; set({ overlay: o }); });
}
export function closeOverlay(): void {
  const r = overlayResolve;
  overlayResolve = null;
  set({ overlay: null });
  r?.();
}

export function idle(): Promise<void> {
  if (!running && queue.length === 0) return Promise.resolve();
  return new Promise((res) => waiters.push(res));
}

export function enqueue(b: Batch): void {
  queue.push(b);
  set({ busy: true });
  if (!running) void pump();
}

/** Drop everything queued (leaving the stage). */
export function resetPresenter(): void {
  queue.length = 0;
  closeOverlay();
  rt.scene?.skip();
  set({ busy: false, sceneActive: false });
}

async function pump(): Promise<void> {
  running = true;
  try {
    while (queue.length > 0) {
      const b = queue.shift()!;
      await playBatch(b);
    }
  } finally {
    running = false;
    set({ busy: false });
    const w = waiters;
    waiters = [];
    for (const f of w) f();
  }
}

async function guard(p: Promise<void>): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<'timeout'>((res) => { timer = setTimeout(() => res('timeout'), WATCHDOG_MS); });
  try {
    const r = await Promise.race([p.then(() => 'ok' as const), timeout]);
    if (r === 'timeout') {
      console.error('presenter: a step took over 60 s and was abandoned');
      rt.scene?.skip();
      closeOverlay();
      set({ sceneActive: false });
      board().show();
      return false;
    }
    return true;
  } catch (e) {
    console.error('presenter step failed', e);
    set({ sceneActive: false });
    board().show();
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function playBatch(b: Batch): Promise<void> {
  for (const e of b.events) {
    const cur = S().presented;
    if (!cur) break;
    const early = e.t === 'spawned' || e.t === 'launched' || e.t === 'phase';
    if (early) set({ presented: applyEvent(cur, e, b.final) });
    await guard(present(e, b.final));
    hintsOnEvent(e, b.final);
    if (!early) {
      const p2 = S().presented;
      if (p2) set({ presented: applyEvent(p2, e, b.final) });
    }
  }
  set({ presented: b.final });
  if (b.final.over) {
    await sleep(700);
    overOnce?.(b.final);
  }
}

// ---------- names ----------

const mName = (state: GameState, id: Id): string => {
  const u = unitById(state, id);
  return u ? machineOf(u).name : id;
};
const pName = (id: Id): string => DATA.pilots[id]?.name ?? id;

// ---------- one event ----------

async function present(e: GameEvent, final: GameState): Promise<void> {
  const st = S();
  const cur = st.presented;
  if (!cur) return;
  const stage = stageOf(cur);
  const b = board();
  switch (e.t) {
    case 'moved': {
      const u = unitById(cur, e.unit);
      if (!u) return;
      b.focus(u.pos, false, e.unit);
      await b.animMove(e.unit, e.path, 80 / speed(), () => { if (!fast()) audio.sfx('move-step'); });
      return;
    }
    case 'moveUndone': {
      const v = unitById(cur, e.unit);
      if (v) { await b.slide(e.unit, v.pos, e.to, false, false, 200); }
      return;
    }
    case 'exchange':
      await playExchange(e.result, cur, stage);
      return;
    case 'command': {
      const def = DATA.commands[e.command];
      const u = unitById(cur, e.unit);
      caption(`${pName(e.pilot)}: ${def?.name ?? e.command}`, 'gold');
      if (!fast()) {
        audio.sfx('command');
        const w = u ? b.unitWorld(u.id) : null;
        if (w) { void b.fx.glyph(w.x, w.y - w.h * 0.5, 0xffc23d); await sleep(450); }
      }
      return;
    }
    case 'healed': {
      const u = unitById(cur, e.unit);
      const gain = u ? e.hp - u.hp : 0;
      if (!fast() && u && (gain > 0 || e.cause === 'repair' || e.cause === 'resupply')) {
        const w = b.unitWorld(u.id);
        if (w) {
          void b.fx.sparkle(w.x, w.y - w.h * 0.4, 0x7be05a);
          if (gain > 0) void b.fx.text(w.x, w.y - w.h, `+${gain}`, 0x7be05a, 30);
          audio.sfx('heal');
        }
        if (e.cause === 'repair' || e.cause === 'resupply' || e.cause === 'command') await sleep(420);
        else await sleep(60);
      }
      return;
    }
    case 'docked': {
      const u = unitById(cur, e.unit), c = unitById(cur, e.carrier);
      caption(`${mName(cur, e.unit)} docks with ${mName(cur, e.carrier)}`, 'info');
      if (u && c && !fast()) { audio.sfx('dock'); await b.slide(e.unit, u.pos, c.pos, true, false); }
      return;
    }
    case 'launched': {
      const c = unitById(final, e.carrier);
      caption(`${mName(final, e.unit)} launches`, 'info');
      if (c && !fast()) { audio.sfx('launch'); await b.slide(e.unit, c.pos, e.to, false, true); }
      return;
    }
    case 'phase': {
      if (!fast()) audio.sfx(e.side === 'player' ? 'phase-player' : 'phase-enemy');
      audio.music(e.side === 'player' ? stage.music.player : stage.music.enemy);
      if (!fast() && !FLAGS.auto) { await showOverlay({ kind: 'eyecatch', side: e.side, turn: e.turn }); }
      else if (!fast()) await sleep(500);
      if (e.side === 'player') {
        const first = final.units.find((u) => u.side === 'player' && u.gone === 'no' && u.dockedIn === null);
        if (e.turn <= 1) b.fitCamera(false);
        else if (first) b.focus(first.pos);
      }
      return;
    }
    case 'story': {
      const scene = STORY[e.scene];
      if (!scene) { console.warn(`story scene ${e.scene} is not written`); return; }
      if (fast() || FLAGS.auto) return;
      await showOverlay({ kind: 'story', scene });
      audio.music(cur.phase === 'player' ? stage.music.player : stage.music.enemy);
      return;
    }
    case 'spawned': {
      caption('Reinforcements', 'bad');
      if (!fast()) {
        audio.sfx('spawn');
        await Promise.all(e.units.map((id) => b.spawnDrop(id)));
      }
      return;
    }
    case 'removed': {
      const u = unitById(cur, e.unit);
      if (u) caption(`${mName(cur, e.unit)} withdraws`, 'info');
      if (!fast()) await b.fadeOut(e.unit);
      return;
    }
    case 'objective':
      caption(e.text, 'gold');
      if (!fast()) await sleep(500);
      return;
    case 'levelUp': {
      const learned = e.learned.map((c) => DATA.commands[c]?.name ?? c);
      caption(`${pName(e.pilot)} reaches level ${e.level}${learned.length ? `: learns ${learned.join(', ')}` : ''}`, 'good');
      if (!fast()) audio.sfx('level-up');
      return;
    }
    case 'ace':
      caption(`${pName(e.pilot)} is now an ACE`, 'gold');
      return;
    case 'granted':
      if (e.credits) caption(`+${e.credits} credits`, 'gold');
      if (e.part) caption(`Part found: ${DATA.parts[e.part]?.name ?? e.part}`, 'gold');
      return;
    case 'joined':
      caption(`${mName(final, e.unit)} joins the roster`, 'good');
      return;
    case 'over':
      caption(e.result === 'win' ? 'Mission complete' : 'Mission failed', e.result === 'win' ? 'gold' : 'bad');
      return;
    default:
  }
}

// ---------- exchanges (BSC-1, BRD-7) ----------

function seenKey(): string { return `gs-seen-${S().campaign?.seed ?? 0}`; }
function loadSeen(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(seenKey()) ?? '[]') as string[]); } catch { return new Set(); }
}
function saveSeen(s: Set<string>): void {
  try { localStorage.setItem(seenKey(), JSON.stringify([...s])); } catch { /* storage refused */ }
}

async function playExchange(result: ExchangeResult, before: GameState, stage: StageDef): Promise<void> {
  const settings = S().settings;
  const b = board();
  const sceneOk = !fast() && settings.scenes !== 'off' && rt.scene !== null;
  if (sceneOk && rt.scene) {
    const ids = new Set<Id>([result.attacker, result.defender]);
    for (const bt of result.beats) {
      ids.add(bt.actor); ids.add(bt.target);
      if (bt.coverFor) ids.add(bt.coverFor);
      for (const p of bt.partners) ids.add(p);
    }
    const units: Record<Id, SceneUnit> = {};
    for (const id of ids) {
      const u = unitById(before, id);
      if (!u) continue;
      const s = statsOf(before, id);
      units[id] = {
        id, side: u.side, machine: u.machine, pilot: u.pilot, subPilots: u.subPilots,
        hp: u.hp, maxHp: s.maxHp, en: u.en, maxEn: s.maxEn, fervor: u.fervor, level: s.level, env: s.env,
        terrain: stage.terrain[u.pos.y]?.[u.pos.x] ?? 'plain',
      };
    }
    const seen = loadSeen();
    const seqs = result.beats.map((bt) => {
      const a = unitById(before, bt.actor);
      return a ? machineOf(a).weapons.find((w) => w.id === bt.weapon)?.seq : undefined;
    });
    const allSeen = seqs.every((q) => q !== undefined && seen.has(q));
    const length: 'full' | 'short' = settings.scenes === 'short' || (settings.shortAfterFirst && allSeen) ? 'short' : 'full';
    const req: SceneRequest = {
      data: DATA, exchange: result, units, backdrop: stage.backdrop, env: stage.env, seed: before.actionCount,
      options: { length, reducedFlash: settings.reducedFlash, shake: settings.shake, speed: settings.speed },
    };
    set({ sceneActive: true });
    b.hide();
    try {
      await rt.scene.play(req);
    } catch (err) {
      console.error('battle scene failed', err);
    } finally {
      b.show();
      set({ sceneActive: false });
    }
    for (const q of seqs) if (q) seen.add(q);
    saveSeen(seen);
    for (const bt of result.beats) {
      if (bt.destroyed || bt.retreated) { if (bt.destroyed) audio.sfx('destroyed'); await b.fadeOut(bt.target, 250); }
    }
    return;
  }

  // Map-level hit animation with floating numbers.
  let cur = before;
  for (const bt of result.beats) {
    const a = unitById(cur, bt.actor), t = unitById(cur, bt.target);
    if (!a || !t) { cur = applyBeat(cur, bt); continue; }
    if (!fast()) {
      b.focusBetween(a.pos, t.pos);
      await b.lunge(a.id, t.pos, 240 / speed());
    }
    const w = b.unitWorld(t.id);
    if (w && !fast()) {
      const top = w.y - w.h * 0.8;
      const gold = 0xffc23d, cream = 0xf1e9d2;
      if (bt.outcome === 'miss') void b.fx.text(w.x, top, 'MISS', cream, 30);
      else if (bt.outcome === 'barrier') void b.fx.text(w.x, top, 'BARRIER', 0x5aa9ff, 30);
      else if (bt.outcome === 'guarded') void b.fx.text(w.x, top, `GUARD -${bt.damage}`, 0x5aa9ff, 32);
      else void b.fx.text(w.x, top, bt.crit ? `CRIT -${bt.damage}` : `-${bt.damage}`, bt.crit ? gold : cream, bt.crit ? 44 : 36);
      if (bt.outcome === 'hit' || bt.outcome === 'guarded') void b.shake(t.id, 220);
    }
    const next = applyBeat(cur, bt);
    if (bt.destroyed || bt.retreated) {
      // keep the view alive for the effect: only the bar drops first
      set({ presented: { ...cur, units: cur.units.map((u) => (u.id === t.id ? { ...u, hp: bt.hpAfter } : u)) } });
      if (!fast()) {
        await sleep(380);
        if (bt.destroyed) {
          audio.sfx('destroyed');
          const w2 = b.unitWorld(t.id);
          if (w2) void b.fx.explosion(w2.x, w2.y - w2.h * 0.4);
        }
        await b.fadeOut(t.id, 500);
      }
    } else {
      set({ presented: next });
      if (!fast()) await sleep(380);
    }
    cur = next;
    set({ presented: cur });
  }
}
