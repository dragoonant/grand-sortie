// First-time hints: one lower-third line each, shown once per save, dismissible. Off under ?fast and ?auto, except the launch hint
// (episode 1 starts with units in the hangar and nothing else says so), which stays until the first launch.
import type { GameEvent, GameState } from '../engine/types';
import { FLAGS } from './flags';
import { DATA, machineOf, onMap } from './runtime';
import { S, set, useStore } from './store';

const KEY = 'gs-hints';
let seen: Set<string> | null = null;

function load(): Set<string> {
  if (seen) return seen;
  try {
    const raw = localStorage.getItem(KEY);
    const a = raw ? (JSON.parse(raw) as unknown) : [];
    seen = new Set(Array.isArray(a) ? a.filter((x): x is string => typeof x === 'string') : []);
  } catch { seen = new Set(); }
  return seen;
}
function persist(): void {
  try { localStorage.setItem(KEY, JSON.stringify([...load()])); } catch { /* storage refused: hints repeat next visit */ }
}

export const hintSeen = (id: string): boolean => load().has(id);

/** A new game starts the hints again. */
export function resetHints(): void {
  seen = new Set();
  persist();
  set({ hint: null });
}

let timer: ReturnType<typeof setTimeout> | undefined;

export function showHint(id: string, text: string, opts: { sticky?: boolean; always?: boolean } = {}): void {
  if (!opts.always && (FLAGS.fast || FLAGS.auto)) return;
  if (FLAGS.auto) return;
  if (hintSeen(id)) return;
  const cur = S().hint;
  if (cur && cur.sticky && cur.id !== id) return;
  clearTimeout(timer);
  set({ hint: { id, text, sticky: !!opts.sticky } });
  if (!opts.sticky) timer = setTimeout(() => { if (S().hint?.id === id) dismissHint(); }, 12000);
}

/** Close the hint; it does not come back. */
export function dismissHint(): void {
  const h = S().hint;
  if (!h) return;
  clearTimeout(timer);
  load().add(h.id);
  persist();
  set({ hint: null });
}

const isPlayerMachine = (g: GameState, id: string): boolean => g.units.some((u) => u.side === 'player' && onMap(u) && u.machine === id);

/** The launch hint: units start docked and nothing says so. Stays until the first launch. */
export function launchHintFor(g: GameState): void {
  if (hintSeen('launch') || g.turn !== 1) return;
  const carrier = g.units.find((c) => c.side === 'player' && onMap(c) && g.units.some((d) => d.dockedIn === c.id));
  if (!carrier) return;
  showHint('launch', `Select the ${machineOf(carrier).name} and choose Launch`, { sticky: true, always: true });
}

/** Where the carrier is while the launch hint is up, so the board can pulse its tile. */
export function launchHintTile(g: GameState): { x: number; y: number } | null {
  if (S().hint?.id !== 'launch') return null;
  const carrier = g.units.find((c) => c.side === 'player' && onMap(c) && g.units.some((d) => d.dockedIn === c.id));
  return carrier ? carrier.pos : null;
}

/** Called by the presenter for each event, with the state it ends in. */
export function hintsOnEvent(e: GameEvent, final: GameState): void {
  if (e.t === 'launched') {
    if (S().hint?.id === 'launch') dismissHint();
    else { load().add('launch'); persist(); }
    return;
  }
  if (e.t === 'moved') {
    const u = final.units.find((x) => x.id === e.unit);
    if (u?.side === 'player') showHint('moved', 'Attack with a post-move weapon, use a Command, or Wait');
  }
}

/** Called when the presented state changes: Fervor thresholds, combination partners, the first response prompt. */
export function hintsOnState(prev: GameState | null, next: GameState): void {
  if (FLAGS.fast || FLAGS.auto) return;
  if (next.pending && next.toAct === 'player') showHint('respond', 'Choose how to answer: Counter, Guard, Evade');
  if (!prev) return;
  for (const u of next.units) {
    if (u.side !== 'player' || !onMap(u)) continue;
    const before = prev.units.find((x) => x.id === u.id);
    if (!before) continue;
    for (const w of machineOf(u).weapons) {
      if (w.fervor <= 0 || !(before.fervor < w.fervor && u.fervor >= w.fervor)) continue;
      if (w.combo) {
        const partner = w.combo.partners.find((p) => isPlayerMachine(next, p));
        if (partner) showHint('combo', `${w.name} is ready: stand next to ${DATA.machines[partner]?.name ?? partner}`);
      } else showHint('fervor', `${w.name} is ready`);
    }
  }
}

let installed = false;
export function installHints(): void {
  if (installed) return;
  installed = true;
  let prev: GameState | null = null;
  let wasStage = false;
  useStore.subscribe((s) => {
    const onStage = s.screen === 'stage';
    if (!onStage) {
      if (wasStage && S().hint?.sticky) { clearTimeout(timer); set({ hint: null }); }
      wasStage = false;
      prev = null;
      return;
    }
    const p = s.presented;
    if (!p) return;
    if (!wasStage) { wasStage = true; prev = p; launchHintFor(p); return; }
    if (p === prev) return;
    const was = prev;
    prev = p;
    hintsOnState(was, p);
  });
}
