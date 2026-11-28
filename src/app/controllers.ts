// FLOW-5: the player side is human (or autoPlayer under ?auto); the enemy side is enemyPolicy.
// The AI never acts while the presenter is busy.
import { autoPlayer, enemyPolicy } from '../ai';
import type { Action, GameState } from '../engine/types';
import { dispatch } from './dispatch';
import { FLAGS } from './flags';
import { idle } from './presenter';
import { DATA, actorOf, board, legal, unitById } from './runtime';
import { S, useStore } from './store';

let running = false;
let again = false;

const sleep = (ms: number): Promise<void> => (FLAGS.fast || ms <= 0 ? new Promise((r) => setTimeout(r, 0)) : new Promise((r) => setTimeout(r, ms / S().settings.speed)));

function wantsAi(): boolean {
  const s = S();
  const g = s.game;
  if (s.screen !== 'stage' || !g || g.over || s.busy || s.overlay || s.sceneActive) return false;
  if (g.toAct === 'player' && !FLAGS.auto) return false;
  return true;
}

function fallback(g: GameState): Action | null {
  const l = legal(g);
  return l.find((a) => a.t === 'endPhase') ?? l.find((a) => a.t === 'respond' && a.kind === 'guard') ?? l[0] ?? null;
}

/** Ask the policy for the next action of whichever side is AI-controlled, and dispatch it. */
export function kick(): void {
  if (running) { again = true; return; }
  void loop();
}

async function loop(): Promise<void> {
  running = true;
  let bad = 0;
  try {
    do {
      again = false;
      while (wantsAi()) {
        const g = S().game!;
        const policy = g.toAct === 'enemy' ? enemyPolicy : autoPlayer;
        let action: Action | null | undefined;
        try { action = policy(DATA, g); } catch (e) { console.error('policy threw', e); action = null; }
        if (!action) action = fallback(g);
        if (!action) break;
        // Let the player see who is about to act.
        if (!FLAGS.fast) {
          const uid = actorOf(action);
          const u = uid ? unitById(g, uid) : undefined;
          if (u && g.phase === 'enemy') board().focus(u.pos, false, null);
          await sleep(g.toAct === 'enemy' ? 320 : 200);
          if (!wantsAi()) break;
        }
        if (!dispatch(action)) {
          bad++;
          const alt = fallback(S().game!);
          if (bad > 3 && alt && dispatch(alt)) { bad = 0; await idle(); continue; }
          if (bad > 8) { console.error('AI could not find an accepted action'); break; }
          await sleep(30);
          continue;
        }
        bad = 0;
        await idle();
        if (FLAGS.fast) await sleep(0);
      }
    } while (again);
  } finally {
    running = false;
  }
}

export function startControllers(): () => void {
  let lastKey: unknown[] = [];
  const unsub = useStore.subscribe((s) => {
    const k = [s.screen, s.game, s.busy, s.overlay, s.sceneActive];
    if (k.every((v, i) => v === lastKey[i])) return;
    lastKey = k;
    kick();
  });
  return unsub;
}
