// INT-1..4. Every function returns a new campaign and never mutates its input.
import type { CampaignState, DerivedStats, GameData, Id, SkillId, StatKey, StageDef, UpgradeKey } from './types';
import { derive } from './stats';
import { buildUnit } from './units';
import type { SCtx } from './core';
import { STAT_KEYS } from './stats';

type Res = { ok: boolean; campaign: CampaignState; reason: string };
const fail = (campaign: CampaignState, reason: string): Res => ({ ok: false, campaign, reason });

export function upgradeCost(data: GameData, campaign: CampaignState, unit: Id, key: UpgradeKey): number | null {
  const ru = campaign.roster.find((r) => r.unit === unit);
  if (!ru) return null;
  const lv = ru.upgrades[key];
  if (lv === undefined || lv >= data.tuning.maxUpgrade) return null;
  const table = key === 'weapons' ? data.tuning.weaponUpgradeCosts : data.tuning.upgradeCosts;
  return table[lv] ?? null;
}

/** INT-1 */
export function upgrade(data: GameData, campaign: CampaignState, unit: Id, key: UpgradeKey): Res {
  const cost = upgradeCost(data, campaign, unit, key);
  if (cost === null) return fail(campaign, 'cannot upgrade further');
  if (campaign.credits < cost) return fail(campaign, 'not enough credits');
  const next = structuredClone(campaign);
  next.credits -= cost;
  next.roster.find((r) => r.unit === unit)!.upgrades[key] += 1;
  return { ok: true, campaign: next, reason: '' };
}

/** INT-2 */
export function equip(data: GameData, campaign: CampaignState, unit: Id, part: Id): Res {
  const ru = campaign.roster.find((r) => r.unit === unit);
  if (!ru) return fail(campaign, 'unknown unit');
  if (!campaign.inventory.includes(part)) return fail(campaign, 'part not in inventory');
  const slots = data.machines[ru.machine]?.partSlots ?? 0;
  if (ru.parts.length >= slots) return fail(campaign, 'no free slot');
  const next = structuredClone(campaign);
  next.inventory.splice(next.inventory.indexOf(part), 1);
  next.roster.find((r) => r.unit === unit)!.parts.push(part);
  return { ok: true, campaign: next, reason: '' };
}
export function unequip(_data: GameData, campaign: CampaignState, unit: Id, part: Id): Res {
  const ru = campaign.roster.find((r) => r.unit === unit);
  if (!ru) return fail(campaign, 'unknown unit');
  if (!ru.parts.includes(part)) return fail(campaign, 'part is not equipped');
  const next = structuredClone(campaign);
  const r = next.roster.find((x) => x.unit === unit)!;
  r.parts.splice(r.parts.indexOf(part), 1);
  next.inventory.push(part);
  return { ok: true, campaign: next, reason: '' };
}

/** INT-3 */
export function buySkill(data: GameData, campaign: CampaignState, pilot: Id, skill: SkillId): Res {
  const rec = campaign.pilots[pilot];
  const def = data.skills[skill];
  const pdef = data.pilots[pilot];
  if (!rec || !def || !pdef) return fail(campaign, 'unknown pilot or skill');
  if (def.price === null) return fail(campaign, 'this skill cannot be bought');
  const own = pdef.skills.filter((s) => s.id === skill).reduce((n, s) => n + Math.max(1, s.rank), 0);
  const bought = rec.bought.find((s) => s.id === skill);
  const have = own + (bought ? Math.max(1, bought.rank) : 0);
  const cap = skill === 'supportAttack' || skill === 'supportDefend' ? 2 : 1;
  if (have >= cap) return fail(campaign, 'already at the maximum');
  if (rec.tp < def.price) return fail(campaign, 'not enough training points');
  const next = structuredClone(campaign);
  const r = next.pilots[pilot]!;
  r.tp -= def.price;
  const b = r.bought.find((s) => s.id === skill);
  if (b) b.rank += 1; else r.bought.push({ id: skill, rank: 1 });
  return { ok: true, campaign: next, reason: '' };
}

/** INT-4: 10 training points buy +1 to a stat, at most +20. */
export function trainStat(_data: GameData, campaign: CampaignState, pilot: Id, stat: StatKey): Res {
  const rec = campaign.pilots[pilot];
  if (!rec || !STAT_KEYS.includes(stat)) return fail(campaign, 'unknown pilot or stat');
  if (rec.bonus[stat] >= 20) return fail(campaign, 'stat is at +20');
  if (rec.tp < 10) return fail(campaign, 'not enough training points');
  const next = structuredClone(campaign);
  next.pilots[pilot]!.tp -= 10;
  next.pilots[pilot]!.bonus[stat] += 1;
  return { ok: true, campaign: next, reason: '' };
}

/** The stats a roster machine would take into a stage, at the pilot's campaign level. */
export function sheet(data: GameData, campaign: CampaignState, unit: Id): DerivedStats {
  const ru = campaign.roster.find((r) => r.unit === unit);
  if (!ru) throw new Error(`unknown roster unit ${unit}`);
  const stage: StageDef = data.stages[0] ?? ({ id: '-', env: 'earth', width: 1, height: 1, terrain: [['plain']] } as unknown as StageDef);
  const c: SCtx = { data, stage, campaign };
  const rec = campaign.pilots[ru.pilot];
  const u = buildUnit(c, {
    id: ru.unit, side: 'player', machine: ru.machine, pilot: ru.pilot, subPilots: ru.subPilots, pos: { x: 0, y: 0 }, level: rec?.level ?? 1,
    upgrades: ru.upgrades, parts: ru.parts, ai: 'advance', boss: false, retreatAtPct: 0,
  });
  return derive(c, u);
}
