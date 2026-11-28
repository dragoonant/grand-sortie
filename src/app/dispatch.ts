// FLOW-3: the live state changes only through dispatch(action).
import type { Action } from '../engine/types';
import { autosave } from './persist';
import { enqueue } from './presenter';
import { DATA, audio, board, engine, unitById } from './runtime';
import { caption, S, set } from './store';

/** Run one action through the engine. Accepted: log, autosave, queue the events. Rejected: caption the reason, change nothing. */
export function dispatch(action: Action): boolean {
  const s = S();
  const game = s.game;
  if (!game || s.busy) return false;
  const r = engine.step(DATA, game, action);
  if (!r.ok) {
    caption(r.reason || 'That action is not allowed.', 'error');
    audio.sfx('ui-error');
    return false;
  }
  set({ game: r.state, log: [...s.log, action] });
  autosave();
  const pend = r.state.pending;
  if (pend && r.state.toAct === 'player') {
    const a = unitById(r.state, pend.attacker), d = unitById(r.state, pend.target);
    if (a && d) board().focusBetween(a.pos, d.pos);
  }
  enqueue({ events: r.events, final: r.state });
  return true;
}
