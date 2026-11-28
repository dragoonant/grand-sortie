import type { CampaignState, GameData, GameState, Id, Pos, StageDef, TerrainDef, Unit } from './types';

/** Static context: enough to derive stats without a running stage. */
export interface SCtx { data: GameData; stage: StageDef; campaign: CampaignState }
export interface Ctx extends SCtx { state: GameState }

const stageCache = new WeakMap<GameData, Map<Id, StageDef>>();
export function stageOf(data: GameData, id: Id): StageDef {
  let m = stageCache.get(data);
  if (!m) { m = new Map(); for (const s of data.stages) m.set(s.id, s); stageCache.set(data, m); }
  const s = m.get(id);
  if (!s) throw new Error(`unknown stage ${id}`);
  return s;
}
export function mkCtx(data: GameData, state: GameState): Ctx {
  return { data, state, stage: stageOf(data, state.stage), campaign: state.campaign };
}

export const dist = (a: Pos, b: Pos): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const DIRS: Pos[] = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];
export const SIZE_INDEX = { S: 0, M: 1, L: 2, XL: 3 } as const;
/** ENG-7: after this many accepted actions in one phase only endPhase is legal. */
export const maxStall = 400;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const other = (s: 'player' | 'enemy'): 'player' | 'enemy' => (s === 'player' ? 'enemy' : 'player');

export function getUnit(state: GameState, id: Id | null | undefined): Unit | undefined {
  if (id === null || id === undefined) return undefined;
  for (const u of state.units) if (u.id === id) return u;
  return undefined;
}
/** On the map: alive and not inside a hangar. */
export const onMap = (u: Unit): boolean => u.gone === 'no' && u.dockedIn === null;
export const inBounds = (stage: StageDef, p: Pos): boolean => Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.y >= 0 && p.x < stage.width && p.y < stage.height;
export const tileIdx = (stage: StageDef, p: Pos): number => p.y * stage.width + p.x;

export function terrainAt(c: SCtx, p: Pos): TerrainDef {
  const row = c.stage.terrain[p.y];
  const id = row ? row[p.x] : undefined;
  return c.data.terrain[id ?? 'plain'];
}

export function occupancy(c: Ctx): Map<number, Unit> {
  const m = new Map<number, Unit>();
  for (const u of c.state.units) if (onMap(u)) m.set(tileIdx(c.stage, u.pos), u);
  return m;
}

export function cloneUnit(u: Unit): Unit {
  return {
    ...u,
    subPilots: [...u.subPilots],
    pos: { ...u.pos },
    ammo: { ...u.ammo },
    resolve: { ...u.resolve },
    upgrades: { ...u.upgrades },
    parts: [...u.parts],
    movedFrom: u.movedFrom ? { ...u.movedFrom } : null,
    effects: u.effects.map((e) => ({ ...e })),
  };
}
/** Copy-on-step draft. The campaign is read-only during a stage and is shared. */
export function draftOf(s: GameState): GameState {
  return {
    ...s,
    rng: [s.rng[0], s.rng[1], s.rng[2], s.rng[3]],
    units: s.units.map(cloneUnit),
    pending: s.pending ? { ...s.pending } : null,
    fired: [...s.fired],
    flags: { ...s.flags },
    partsEarned: [...s.partsEarned],
    joined: [...s.joined],
  };
}

export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a).filter((k) => (a as Record<string, unknown>)[k] !== undefined);
  const kb = Object.keys(b).filter((k) => (b as Record<string, unknown>)[k] !== undefined);
  if (ka.length !== kb.length) return false;
  for (const k of ka) if (!deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k])) return false;
  return true;
}
