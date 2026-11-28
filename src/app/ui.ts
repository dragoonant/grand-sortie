// ACT-1..5: the player's turn as a small step machine. One function resolves a tap.
import type { Action, Id, Pos, Unit, WeaponStatus } from '../engine/types';
import { dispatch } from './dispatch';
import { FLAGS } from './flags';
import { DATA, actorOf, audio, board, engine, legal, machineOf, onMap, samePos, unitAt, unitById } from './runtime';
import { S, set, caption, type Step } from './store';

export const setStep = (step: Step): void => set({ step });
export const clearStep = (): void => set({ step: { k: 'none' } });

/** True when the human may issue actions right now. */
export function canAct(): boolean {
  const s = S();
  const g = s.game;
  return s.screen === 'stage' && !!g && !g.over && !s.busy && !s.overlay && !s.sceneActive && !s.confirm && !s.settingsOpen
    && g.phase === 'player' && !g.pending && !FLAGS.auto;
}

// ---------- queries over legal actions ----------

export function legalMoves(unit: Id): Pos[] {
  const g = S().game;
  if (!g) return [];
  const out: Pos[] = [];
  for (const a of legal(g)) if (a.t === 'move' && a.unit === unit) out.push(a.to);
  return out;
}

export function weaponStatuses(unit: Id): WeaponStatus[] {
  const g = S().game;
  return g ? engine.query.weapons(DATA, g, unit) : [];
}

/** The engine says only "partners not adjacent" for a combination weapon; say which partner lacks what. */
export function weaponReason(unit: Id, weapon: Id, reason: string): string {
  const g = S().game;
  const u = unitById(g, unit);
  const w = u ? machineOf(u).weapons.find((x) => x.id === weapon) : undefined;
  if (!g || !u || !w?.combo || reason !== 'partners not adjacent') return reason;
  for (const mid of w.combo.partners) {
    const name = DATA.machines[mid]?.name ?? mid;
    const p = g.units.find((x) => x.side === u.side && x.id !== u.id && onMap(x) && x.machine === mid);
    if (!p) return `${name} is not on the field`;
    if (Math.abs(p.pos.x - u.pos.x) + Math.abs(p.pos.y - u.pos.y) !== 1) return `Stand next to ${name}`;
    if (p.fervor < w.fervor) return `${name} needs Fervor ${w.fervor} (has ${Math.round(p.fervor)})`;
    if (p.en < w.en) return `${name} needs ${w.en} EN`;
  }
  return reason;
}

export function legalOf<T extends Action['t']>(t: T, unit?: Id): Extract<Action, { t: T }>[] {
  const g = S().game;
  if (!g) return [];
  return legal(g).filter((a): a is Extract<Action, { t: T }> => a.t === t && (unit === undefined || ('unit' in a && a.unit === unit) || ('carrier' in a && a.carrier === unit)));
}

export function canUndo(unit: Id): boolean {
  return legalOf('undoMove', unit).length > 0;
}

export function hasAbility(u: Unit, kind: 'repair' | 'resupply' | 'hangar'): boolean {
  return machineOf(u).abilities.some((a) => a.kind === kind);
}

// ---------- selection ----------

export function selectUnit(id: Id): void {
  const g = S().game;
  const u = unitById(g, id);
  if (!g || !u || !onMap(u)) return;
  audio.sfx('ui-select');
  if (canAct() && u.side === 'player' && !u.done) setStep({ k: 'menu', unit: id });
  else setStep({ k: 'inspect', unit: id });
}

export function back(): void {
  const s = S();
  if (s.confirm) { set({ confirm: null }); return; }
  const st = s.step;
  audio.sfx('ui-back');
  switch (st.k) {
    case 'none': return;
    case 'inspect': case 'menu': clearStep(); return;
    case 'weapons': case 'commands': case 'ability': case 'dock': case 'launch': setStep({ k: 'menu', unit: st.unit }); return;
    case 'target': case 'aim': setStep({ k: 'weapons', unit: st.unit }); return;
    case 'forecast': {
      const def = machineOf(unitById(s.game!, st.unit)!).weapons.find((w) => w.id === st.weapon);
      setStep(def?.area ? { k: 'aim', unit: st.unit, weapon: st.weapon, dir: null, at: null } : { k: 'target', unit: st.unit, weapon: st.weapon });
      return;
    }
    case 'cmdTarget': setStep({ k: 'commands', unit: st.unit }); return;
    case 'launchTile': setStep({ k: 'launch', unit: st.unit }); return;
  }
}

/** After an accepted action: back to the unit's menu if it can still act, else deselect. */
function after(a: Action): void {
  const g = S().game;
  if (!g) return;
  if (a.t === 'attack' || a.t === 'areaAttack' || a.t === 'respond' || a.t === 'endPhase') { clearStep(); return; }
  const id = actorOf(a);
  const u = id ? unitById(g, id) : undefined;
  if (u && u.side === 'player' && !u.done && onMap(u) && g.phase === 'player' && !g.over && !g.pending) setStep({ k: 'menu', unit: u.id });
  else clearStep();
}

export function act(a: Action): boolean {
  const ok = dispatch(a);
  if (ok) after(a);
  return ok;
}

// ---------- attacks ----------

export function chooseWeapon(unit: Id, weapon: Id): void {
  const g = S().game;
  const u = unitById(g, unit);
  if (!g || !u) return;
  const def = machineOf(u).weapons.find((w) => w.id === weapon);
  audio.sfx('ui-confirm');
  if (def?.area) setStep({ k: 'aim', unit, weapon, dir: null, at: null });
  else setStep({ k: 'target', unit, weapon });
}

export function targetsFor(unit: Id, weapon: Id): Id[] {
  return weaponStatuses(unit).find((w) => w.weapon === weapon)?.targets ?? [];
}

export function areaTilesFor(unit: Id, weapon: Id, dir: 0 | 1 | 2 | 3 | null, at: Pos | null): Pos[] {
  const g = S().game;
  if (!g) return [];
  if (dir === null && at === null) return [];
  return engine.query.areaTiles(DATA, g, unit, weapon, dir ?? undefined, at ?? undefined);
}

/** The legal area actions for a weapon: line directions, or burst centres. */
export function areaChoices(unit: Id, weapon: Id): Extract<Action, { t: 'areaAttack' }>[] {
  return legalOf('areaAttack', unit).filter((a) => a.weapon === weapon);
}

export function pickTarget(unit: Id, weapon: Id, target: Id): void {
  audio.sfx('ui-confirm');
  setStep({ k: 'forecast', unit, weapon, target, support: null });
}

export function confirmForecast(): boolean {
  const st = S().step;
  const g = S().game;
  if (st.k !== 'forecast' || !g) return false;
  const a = legal(g).find((x): x is Extract<Action, { t: 'attack' }> => x.t === 'attack' && x.unit === st.unit && x.weapon === st.weapon && x.target === st.target && (x.support ?? null) === st.support);
  const action: Action = a ?? { t: 'attack', unit: st.unit, weapon: st.weapon, target: st.target, support: st.support };
  audio.sfx('ui-confirm');
  return act(action);
}

export function fireArea(): boolean {
  const st = S().step;
  const g = S().game;
  if (st.k !== 'aim' || !g) return false;
  const a = areaChoices(st.unit, st.weapon).find((x) => (st.dir !== null && x.dir === st.dir) || (st.at && x.at && samePos(x.at, st.at)));
  if (!a) { caption('Choose where to fire first.', 'error'); audio.sfx('ui-error'); return false; }
  audio.sfx('ui-confirm');
  return act(a);
}

// ---------- the tap ----------

/** The one place a tap on the board is resolved (ACT-1): a legal action for the current step, else select the unit, else clear. */
export function tapTile(pos: Pos | null): void {
  const s = S();
  const g = s.game;
  if (s.screen !== 'stage' || !g || s.busy || s.overlay || s.sceneActive || s.confirm) return;
  if (!pos) { if (s.step.k !== 'none') clearStep(); return; }
  const u = unitAt(g, pos);
  const st = s.step;
  if (canAct()) {
    switch (st.k) {
      case 'menu': {
        const mv = legal(g).find((a) => a.t === 'move' && a.unit === st.unit && samePos(a.to, pos));
        if (mv) { audio.sfx('ui-confirm'); act(mv); return; }
        break;
      }
      case 'target': {
        if (u && targetsFor(st.unit, st.weapon).includes(u.id)) { pickTarget(st.unit, st.weapon, u.id); return; }
        break;
      }
      case 'forecast': {
        if (u && u.id !== st.target && targetsFor(st.unit, st.weapon).includes(u.id)) { pickTarget(st.unit, st.weapon, u.id); return; }
        break;
      }
      case 'aim': {
        const choices = areaChoices(st.unit, st.weapon);
        const me = unitById(g, st.unit);
        if (!me) break;
        const lines = choices.filter((c) => c.dir !== undefined);
        if (lines.length > 0) {
          // a line weapon: the direction whose strip holds the tapped tile, else the nearest side
          let dir: 0 | 1 | 2 | 3 | null = null;
          for (const c of lines) {
            if (c.dir !== undefined && engine.query.areaTiles(DATA, g, st.unit, st.weapon, c.dir).some((t) => samePos(t, pos))) { dir = c.dir; break; }
          }
          if (dir === null) {
            const dx = pos.x - me.pos.x, dy = pos.y - me.pos.y;
            const want: 0 | 1 | 2 | 3 = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
            if (lines.some((c) => c.dir === want)) dir = want;
          }
          if (dir !== null) { audio.sfx('ui-select'); setStep({ ...st, dir, at: null }); return; }
        } else {
          const hit = choices.find((c) => c.at && samePos(c.at, pos));
          if (hit?.at) { audio.sfx('ui-select'); setStep({ ...st, at: hit.at, dir: null }); return; }
        }
        break;
      }
      case 'cmdTarget': {
        if (u && st.targets.includes(u.id)) {
          audio.sfx('ui-confirm');
          act({ t: 'command', unit: st.unit, pilot: st.pilot, command: st.command, target: u.id });
          return;
        }
        break;
      }
      case 'ability': {
        const a = legalOf(st.kind, st.unit).find((x) => u && x.target === u.id);
        if (a) { audio.sfx('ui-confirm'); act(a); return; }
        break;
      }
      case 'dock': {
        const a = legalOf('dock', st.unit).find((x) => u && x.carrier === u.id);
        if (a) { audio.sfx('ui-confirm'); act(a); return; }
        break;
      }
      case 'launchTile': {
        const a = legalOf('launch', st.unit).find((x) => x.unit === st.docked && samePos(x.to, pos));
        if (a) { audio.sfx('ui-confirm'); act(a); return; }
        break;
      }
      default:
    }
  }
  if (u) { if (!(st.k === 'menu' && st.unit === u.id)) selectUnit(u.id); return; }
  if (st.k !== 'none') clearStep();
}

// ---------- menu actions ----------

export function doWait(unit: Id): void { audio.sfx('ui-confirm'); act({ t: 'wait', unit }); }
export function doUndo(unit: Id): void { audio.sfx('ui-back'); act({ t: 'undoMove', unit }); }

export function openCommands(unit: Id): void { audio.sfx('ui-confirm'); setStep({ k: 'commands', unit }); }

export function useCommand(unit: Id, e: { pilot: Id; command: import('../engine/types').CommandId; target: 'self' | 'ally' | 'enemy'; targets: Id[] }): void {
  audio.sfx('ui-confirm');
  if (e.target === 'self') act({ t: 'command', unit, pilot: e.pilot, command: e.command });
  else setStep({ k: 'cmdTarget', unit, pilot: e.pilot, command: e.command, targets: e.targets });
}

export function useCommandOn(unit: Id, pilot: Id, command: import('../engine/types').CommandId, target: Id): void {
  audio.sfx('ui-confirm');
  act({ t: 'command', unit, pilot, command, target });
}

// ---------- end phase, cycling, centring ----------

export function readyUnits(): Unit[] {
  const g = S().game;
  if (!g) return [];
  return g.units.filter((u) => u.side === 'player' && onMap(u) && !u.done);
}

export function endPhaseFlow(): void {
  if (!canAct()) return;
  const n = readyUnits().length;
  const go = (): void => { audio.sfx('ui-confirm'); clearStep(); act({ t: 'endPhase' }); };
  if (n > 0) {
    audio.sfx('ui-select');
    set({ confirm: { title: 'End the phase?', body: `${n} unit${n === 1 ? ' has' : 's have'} not acted yet.`, yes: 'End phase', no: 'Keep playing', onYes: () => { set({ confirm: null }); go(); } } });
  } else go();
}

export function cycleReady(dir: 1 | -1 = 1): void {
  if (!canAct()) return;
  const r = readyUnits();
  if (r.length === 0) return;
  const st = S().step;
  const cur = 'unit' in st ? r.findIndex((u) => u.id === st.unit) : -1;
  const next = r[(cur + dir + r.length * 2) % r.length];
  if (!next) return;
  selectUnit(next.id);
  board().focus(next.pos);
}

export function centreOnSelection(): void {
  const s = S();
  const g = s.presented;
  if (!g) return;
  const id = 'unit' in s.step ? s.step.unit : null;
  const u = id ? unitById(g, id) : undefined;
  if (u) board().focus(u.pos);
  else if (s.hover) board().focus(s.hover);
  else board().fitCamera(false);
}

export function toggleThreat(): void {
  set({ threat: !S().threat });
  audio.sfx('ui-select');
}
