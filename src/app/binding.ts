// Keeps the board in step with the store: units follow the presented state, overlays follow the step.
import { EMPTY_OVERLAY, type BoardOverlay, type WashKind } from '../board/board';
import type { GameState, Pos, StageDef } from '../engine/types';
import { launchHintTile } from './hints';
import { areaChoices, legalMoves, legalOf, targetsFor } from './ui';
import { DATA, engine, machineOf, rt, samePos, stageOf, statsOf, unitById } from './runtime';
import { S, useStore } from './store';

function band(c: Pos, min: number, max: number, stage: StageDef, out: Map<string, Pos>): void {
  for (let dy = -max; dy <= max; dy++) {
    for (let dx = -max; dx <= max; dx++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d < min || d > max) continue;
      const x = c.x + dx, y = c.y + dy;
      if (x < 0 || y < 0 || x >= stage.width || y >= stage.height) continue;
      out.set(`${x},${y}`, { x, y });
    }
  }
}

const threatCache = new WeakMap<GameState, Pos[]>();
function threatOf(g: GameState): Pos[] {
  let t = threatCache.get(g);
  if (!t) { t = engine.query.threat(DATA, g, 'enemy'); threatCache.set(g, t); }
  return t;
}

export function computeOverlay(): BoardOverlay {
  const s = S();
  const g = s.presented;
  if (s.screen !== 'stage' || !g) return EMPTY_OVERLAY;
  const stage = stageOf(g);
  const washes: { pos: Pos; kind: WashKind }[] = [];
  const targets: Pos[] = [];
  let path: Pos[] = [];
  let selected: Pos | null = null;
  const live = !s.busy && !s.overlay && !s.sceneActive && s.game === g;

  if (s.threat) for (const p of threatOf(g)) washes.push({ pos: p, kind: 'threat' });

  if (live) {
    const st = s.step;
    const me = 'unit' in st ? unitById(g, st.unit) : undefined;
    if (me) selected = me.pos;
    switch (st.k) {
      case 'menu': {
        if (!me) break;
        if (!me.moved && !me.done) {
          const moves = legalMoves(me.id);
          for (const p of moves) washes.push({ pos: p, kind: 'move' });
          if (s.hover && moves.some((p) => samePos(p, s.hover))) path = engine.query.path(DATA, g, me.id, s.hover!);
        }
        break;
      }
      case 'inspect': {
        if (!me) break;
        const m = machineOf(me);
        if (me.side === 'enemy') {
          const moves = engine.query.moveRange(DATA, g, me.id).map((r) => r.pos);
          for (const p of moves) washes.push({ pos: p, kind: 'foeMove' });
          const best = [...m.weapons].sort((a, b) => b.power - a.power)[0];
          if (best) {
            const reach = new Map<string, Pos>();
            const origins = best.postMove ? [me.pos, ...moves] : [me.pos];
            for (const o of origins) band(o, best.range[0], best.range[1], stage, reach);
            for (const p of reach.values()) washes.push({ pos: p, kind: 'foeReach' });
          }
        }
        break;
      }
      case 'target': {
        if (!me) break;
        const def = machineOf(me).weapons.find((w) => w.id === st.weapon);
        const ids = targetsFor(st.unit, st.weapon);
        const tp = ids.map((id) => unitById(g, id)?.pos).filter((p): p is Pos => !!p);
        if (def) {
          const reach = new Map<string, Pos>();
          const far = Math.max(def.range[1], ...tp.map((p) => Math.abs(p.x - me.pos.x) + Math.abs(p.y - me.pos.y)));
          band(me.pos, def.range[0], far, stage, reach);
          for (const p of reach.values()) washes.push({ pos: p, kind: 'attack' });
        }
        targets.push(...tp);
        break;
      }
      case 'forecast': {
        if (!me) break;
        const t = unitById(g, st.target);
        if (t) targets.push(t.pos);
        break;
      }
      case 'aim': {
        if (!me) break;
        const choices = areaChoices(st.unit, st.weapon);
        for (const c of choices) {
          if (c.at) washes.push({ pos: c.at, kind: 'attack' });
          else if (c.dir !== undefined) for (const p of engine.query.areaTiles(DATA, g, st.unit, st.weapon, c.dir)) washes.push({ pos: p, kind: 'attack' });
        }
        if (st.dir !== null || st.at) for (const p of engine.query.areaTiles(DATA, g, st.unit, st.weapon, st.dir ?? undefined, st.at ?? undefined)) washes.push({ pos: p, kind: 'area' });
        break;
      }
      case 'cmdTarget':
        for (const id of st.targets) { const p = unitById(g, id)?.pos; if (p) targets.push(p); }
        break;
      case 'ability':
        for (const a of legalOf(st.kind, st.unit)) { const p = unitById(g, a.target)?.pos; if (p) targets.push(p); }
        break;
      case 'dock':
        for (const a of legalOf('dock', st.unit)) { const p = unitById(g, a.carrier)?.pos; if (p) targets.push(p); }
        break;
      case 'launchTile':
        for (const a of legalOf('launch', st.unit)) if (a.unit === st.docked) washes.push({ pos: a.to, kind: 'move' });
        break;
      default:
    }
    if (g.turn === 1 && g.phase === 'player' && g.actionCount === 0 && st.k === 'none') {
      for (const p of stage.deploy.tiles) washes.push({ pos: p, kind: 'deploy' });
    }
  }
  return { washes, targets, path, cursor: s.hover, selected, pulse: s.step.k === 'launch' || s.step.k === 'launchTile' ? null : launchHintTile(g) };
}

let lastPresented: GameState | null = null;
let lastKey: unknown[] = [];

export function resetBinding(): void { lastPresented = null; lastKey = []; }

export function bindBoard(): () => void {
  const apply = (): void => {
    const b = rt.board;
    if (!b) return;
    const s = S();
    const k = [s.screen, s.presented, s.game, s.step, s.hover, s.threat, s.busy, s.overlay, s.sceneActive, s.hint];
    if (k.length === lastKey.length && k.every((v, i) => v === lastKey[i])) return;
    lastKey = k;
    if (s.screen === 'stage' && !s.sceneActive) b.show(); else b.hide();
    if (s.screen === 'stage' && s.presented && s.presented !== lastPresented) {
      lastPresented = s.presented;
      const p = s.presented;
      b.sync(p, (u) => statsOf(p, u.id).maxHp);
    }
    b.setOverlay(computeOverlay());
  };
  const unsub = useStore.subscribe(apply);
  return () => unsub();
}
