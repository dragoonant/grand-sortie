// STAT-3: a unit starts a stage at full HP, EN, ammo and Resolve.
import type { Id, Pos, Unit, UpgradeKey } from './types';
import { SCtx, clamp } from './core';
import { aceEffect, derive, fervorCap, machineOf, maxResolveOf, mainSkill, pilotsAboard } from './stats';

export interface UnitSpec {
  id: Id;
  side: 'player' | 'enemy';
  machine: Id;
  pilot: Id;
  subPilots: Id[];
  pos: Pos;
  level: number;
  upgrades: number | Record<UpgradeKey, number>;
  parts: Id[];
  ai: 'advance' | 'hold' | 'guardian' | 'target-carrier';
  boss: boolean;
  retreatAtPct: number;
  dockedIn?: Id | null;
}

export const ZERO_UPGRADES = (): Record<UpgradeKey, number> => ({ hp: 0, en: 0, armor: 0, mobility: 0, targeting: 0, weapons: 0 });

export function buildUnit(c: SCtx, s: UnitSpec): Unit {
  const upgrades: Record<UpgradeKey, number> = typeof s.upgrades === 'number'
    ? { hp: s.upgrades, en: s.upgrades, armor: s.upgrades, mobility: s.upgrades, targeting: s.upgrades, weapons: s.upgrades }
    : { ...s.upgrades };
  const u: Unit = {
    id: s.id, side: s.side, machine: s.machine, pilot: s.pilot, subPilots: [...s.subPilots], pos: { ...s.pos },
    hp: 0, en: 0, ammo: {}, fervor: 0, resolve: {}, level: s.level, upgrades, parts: [...s.parts],
    moved: false, done: false, movedFrom: null, supportAttacksLeft: 0, supportDefendsLeft: 0, effects: [],
    dockedIn: s.dockedIn ?? null, ai: s.ai, boss: s.boss, retreatAtPct: s.retreatAtPct, gone: 'no',
    killsThisStage: 0, xpThisStage: 0,
  };
  const d = derive(c, u);
  u.hp = d.maxHp;
  u.en = d.maxEn;
  for (const w of machineOf(c, u).weapons) if (w.ammo !== null) u.ammo[w.id] = w.ammo;
  for (const pid of pilotsAboard(u)) u.resolve[pid] = maxResolveOf(c, u, pid);
  const pdef = c.data.pilots[u.pilot];
  let f = pdef?.startFervor ?? 100;
  const ace = aceEffect(c, u);
  if (ace && ace.kind === 'fervorStart') f += ace.add;
  u.fervor = clamp(f, c.data.tuning.fervorMin, fervorCap(c, u));
  u.supportAttacksLeft = mainSkill(c, u, 'supportAttack');
  u.supportDefendsLeft = mainSkill(c, u, 'supportDefend');
  return u;
}
