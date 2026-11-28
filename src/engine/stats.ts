// STAT-1, STAT-2: derived machine and pilot stats. Everything reads through these so forecast and resolution agree.
import type { AceEffect, AbilityDef, CommandId, DerivedStats, Env, Id, PilotStats, Rank, SkillId, Unit, WeaponDef, MachineDef } from './types';
import { SCtx, terrainAt } from './core';

export const STAT_KEYS = ['melee', 'ranged', 'defense', 'skill', 'evade', 'hit'] as const;

type Mods = Partial<Record<'hp' | 'en' | 'armor' | 'mobility' | 'targeting' | 'move' | 'range', number>>;

export function machineOf(c: SCtx, u: Unit): MachineDef {
  const m = c.data.machines[u.machine];
  if (!m) throw new Error(`unknown machine ${u.machine}`);
  return m;
}
export function partMods(c: SCtx, u: Unit): Mods {
  const out: Mods = {};
  for (const pid of u.parts) {
    const p = c.data.parts[pid];
    if (!p) continue;
    for (const [k, v] of Object.entries(p.mods)) {
      const key = k as keyof Mods;
      out[key] = (out[key] ?? 0) + (v ?? 0);
    }
  }
  return out;
}

/** MOVE-2 */
export function envOf(c: SCtx, u: Unit): Env {
  if (c.stage.env === 'space') return 'space';
  if (machineOf(c, u).flying) return 'air';
  return terrainAt(c, u.pos).id === 'water' ? 'water' : 'ground';
}

export function recordOf(c: SCtx, u: Unit, pid: Id) {
  return u.side === 'player' ? c.campaign.pilots[pid] : undefined;
}
export function levelOf(c: SCtx, u: Unit, pid: Id): number {
  if (pid === u.pilot) return u.level;
  return recordOf(c, u, pid)?.level ?? u.level;
}
export function pilotStatsOf(c: SCtx, u: Unit, pid: Id): PilotStats {
  const def = c.data.pilots[pid];
  if (!def) throw new Error(`unknown pilot ${pid}`);
  const lv = levelOf(c, u, pid);
  const rec = recordOf(c, u, pid);
  const out = {} as PilotStats;
  for (const k of STAT_KEYS) out[k] = def.base[k] + def.growth[k] * (lv - 1) + (rec?.bonus[k] ?? 0);
  return out;
}
export function skillRank(c: SCtx, u: Unit, pid: Id, skill: SkillId): number {
  const def = c.data.pilots[pid];
  let r = 0;
  if (def) for (const s of def.skills) if (s.id === skill) r += Math.max(1, s.rank);
  const rec = recordOf(c, u, pid);
  if (rec) for (const s of rec.bought) if (s.id === skill) r += Math.max(1, s.rank);
  return r;
}
export const mainSkill = (c: SCtx, u: Unit, skill: SkillId): number => skillRank(c, u, u.pilot, skill);
export function maxResolveOf(c: SCtx, u: Unit, pid: Id): number {
  const def = c.data.pilots[pid];
  if (!def) return 0;
  return Math.max(0, def.resolveBase + def.resolveGrowth * (levelOf(c, u, pid) - 1));
}
export function knownCommands(c: SCtx, u: Unit, pid: Id): CommandId[] {
  const def = c.data.pilots[pid];
  if (!def) return [];
  const lv = levelOf(c, u, pid);
  return def.commands.filter((x) => x.level <= lv).map((x) => x.id);
}
export const pilotsAboard = (u: Unit): Id[] => [u.pilot, ...u.subPilots];

/** XP-3: aces exist on the player side only (RULING). */
export function aceEffect(c: SCtx, u: Unit): AceEffect | null {
  if (u.side !== 'player') return null;
  const rec = recordOf(c, u, u.pilot);
  if (!rec) return null;
  if (rec.kills + u.killsThisStage < c.data.tuning.aceKills) return null;
  return c.data.pilots[u.pilot]?.ace.effect ?? null;
}

export function ability<K extends AbilityDef['kind']>(c: SCtx, u: Unit, kind: K): Extract<AbilityDef, { kind: K }> | undefined {
  return machineOf(c, u).abilities.find((a) => a.kind === kind) as Extract<AbilityDef, { kind: K }> | undefined;
}

export function rankMult(c: SCtx, r: Rank): number {
  return c.data.tuning.adapt[r];
}

export function maxHpOf(c: SCtx, u: Unit): number {
  const m = machineOf(c, u);
  return m.hp + u.upgrades.hp * c.data.tuning.upgradeSteps.hp + (partMods(c, u).hp ?? 0);
}
export function maxEnOf(c: SCtx, u: Unit): number {
  const m = machineOf(c, u);
  return m.en + u.upgrades.en * c.data.tuning.upgradeSteps.en + (partMods(c, u).en ?? 0);
}
export function fervorCap(c: SCtx, u: Unit): number {
  return mainSkill(c, u, 'limitBreak') > 0 ? c.data.tuning.fervorMaxLimitBreak : c.data.tuning.fervorMax;
}

export function derive(c: SCtx, u: Unit): DerivedStats {
  const m = machineOf(c, u);
  const st = c.data.tuning.upgradeSteps;
  const pm = partMods(c, u);
  const hustle = u.effects.some((e) => e.kind === 'hustle') ? 3 : 0;
  return {
    maxHp: m.hp + u.upgrades.hp * st.hp + (pm.hp ?? 0),
    maxEn: m.en + u.upgrades.en * st.en + (pm.en ?? 0),
    armor: m.armor + u.upgrades.armor * st.armor + (pm.armor ?? 0),
    mobility: m.mobility + u.upgrades.mobility * st.mobility + (pm.mobility ?? 0),
    targeting: m.targeting + u.upgrades.targeting * st.targeting + (pm.targeting ?? 0),
    move: m.move + (pm.move ?? 0) + hustle,
    pilot: pilotStatsOf(c, u, u.pilot),
    level: u.level,
    maxResolve: maxResolveOf(c, u, u.pilot),
    env: envOf(c, u),
    fervorMax: fervorCap(c, u),
  };
}

/** STAT-1 */
export function weaponPower(_c: SCtx, u: Unit, w: WeaponDef): number {
  return w.power + u.upgrades.weapons * w.upgradeStep;
}
/** ATK-1: part range mods extend the top of the band for ranged weapons whose top is 2 or more. */
export function weaponRange(c: SCtx, u: Unit, w: WeaponDef): [number, number] {
  const bonus = w.kind === 'ranged' && w.range[1] >= 2 ? (partMods(c, u).range ?? 0) : 0;
  return [w.range[0], w.range[1] + bonus];
}
