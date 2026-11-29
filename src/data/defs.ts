// Terrain, commands, skills, parts and tuning. All numbers *(tune)*; the spec says the data wins.
import type { CommandDef, CommandId, PartDef, SkillDef, SkillId, TerrainDef, TerrainId, Tuning } from '../engine/types';

const t = (id: TerrainId, name: string, moveCost: number, guard: number, cover: number, regen: number, blocksAir = false): TerrainDef =>
  ({ id, name, moveCost, guard, cover, regen, blocksAir });

export const TERRAIN: Record<TerrainId, TerrainDef> = {
  plain: t('plain', 'Open ground', 1, 0, 0, 0),
  road: t('road', 'Road', 1, 0, 0, 0),
  forest: t('forest', 'Forest', 2, 10, 15, 0),
  city: t('city', 'City block', 2, 15, 10, 0),
  ruin: t('ruin', 'Ruins', 2, 10, 10, 0),
  mountain: t('mountain', 'Mountain', 3, 20, 10, 0),
  water: t('water', 'Water', 2, 0, 0, 0),
  base: t('base', 'Base', 1, 20, 10, 10),
  wall: t('wall', 'Wall', 99, 0, 0, 0, true),
  space: t('space', 'Open space', 1, 0, 0, 0),
  debris: t('debris', 'Debris field', 2, 10, 15, 0),
};

const c = (id: CommandId, name: string, cost: number, target: CommandDef['target'], text: string): CommandDef => ({ id, name, cost, target, text });
export const COMMANDS: Record<CommandId, CommandDef> = {
  lock: c('lock', 'Lock', 15, 'self', 'Your attacks cannot miss until the phase ends.'),
  slip: c('slip', 'Slip', 15, 'self', 'The next attack against you misses.'),
  brace: c('brace', 'Brace', 20, 'self', 'Damage you take is quartered until your next phase ends.'),
  surge: c('surge', 'Surge', 35, 'self', 'Your next attack deals double damage.'),
  secondWind: c('secondWind', 'Second Wind', 30, 'self', 'Restore 40% of your HP.'),
  hustle: c('hustle', 'Hustle', 10, 'self', 'Move 3 tiles further this phase.'),
  rally: c('rally', 'Rally', 30, 'ally', 'An ally gains 10 Fervor.'),
  mend: c('mend', 'Mend', 35, 'ally', 'Restore half of an ally\'s HP.'),
  read: c('read', 'Read', 20, 'enemy', 'An enemy is easier to hit (+10) and takes 10% more damage.'),
  windfall: c('windfall', 'Windfall', 20, 'self', 'Your next kill pays double credits.'),
  tempo: c('tempo', 'Tempo', 50, 'self', 'Destroy a target this phase and act again.'),
};

const k = (id: SkillId, name: string, text: string, price: number | null): SkillDef => ({ id, name, text, price });
export const SKILLS: Record<SkillId, SkillDef> = {
  supportAttack: k('supportAttack', 'Support Attack', 'Follow an adjacent ally\'s attack with your own, once per rank each phase.', 60),
  supportDefend: k('supportDefend', 'Support Defend', 'Take a hit for an adjacent ally, once per rank each phase.', 50),
  infight: k('infight', 'Infighter', 'Melee damage +10%.', 80),
  gunfight: k('gunfight', 'Gunfighter', 'Ranged damage +10%.', 80),
  prevail: k('prevail', 'Prevail', 'Below half HP: hit, dodge and critical +10. Below a quarter: +20.', 70),
  counter: k('counter', 'Counter', 'Strike first when countering an attacker with lower Skill.', 90),
  limitBreak: k('limitBreak', 'Limit Break', 'Fervor can rise to 170.', 120),
  resolveSaver: k('resolveSaver', 'Composure', 'Resolve commands cost 20% less.', 100),
};

export const PARTS: Record<string, PartDef> = {
  booster: { id: 'booster', name: 'Vernier Booster', text: 'Move +1.', mods: { move: 1 } },
  plating: { id: 'plating', name: 'Ablative Plating', text: 'Armor +150.', mods: { armor: 150 } },
  servo: { id: 'servo', name: 'Fast Servos', text: 'Mobility +10.', mods: { mobility: 10 } },
  scope: { id: 'scope', name: 'Long Scope', text: 'Targeting +10 and ranged reach +1.', mods: { targeting: 10, range: 1 } },
  cell: { id: 'cell', name: 'Reserve Cell', text: 'EN +40.', mods: { en: 40 } },
  frame: { id: 'frame', name: 'Braced Frame', text: 'HP +800.', mods: { hp: 800 } },
  umbral: { id: 'umbral', name: 'Umbral Fragment', text: 'Mobility +15. A fragment of the veil that hides the Astral-Phantom.', mods: { mobility: 15 } },
};

export const TUNING: Tuning = {
  adapt: { S: 1.1, A: 1.0, B: 0.9, C: 0.8, D: 0.6 },
  // index = attacker size index - target size index + 3: a bigger attacker aims worse at a smaller target
  sizeHit: [15, 10, 5, 0, -5, -10, -15],
  sizeDamage: { S: 1.0, M: 1.0, L: 1.0, XL: 1.0 },
  baseHit: 85,
  critMult: 1.25,
  guardMult: 0.5,
  evadeHitMult: 0.5,
  supportAttackMult: 0.8,
  supportDefendMult: 0.5,
  counterAfterGuard: false,
  fervorMin: 50,
  fervorMax: 150,
  fervorMaxLimitBreak: 170,
  aceKills: 12,
  minDamage: 10,
  xpPerLevel: 100,
  upgradeCosts: [2000, 3000, 4500, 6500, 9000],
  upgradeSteps: { hp: 400, en: 10, armor: 60, mobility: 5, targeting: 4 },
  weaponUpgradeCosts: [2500, 4000, 6000, 8500, 12000],
  maxUpgrade: 5,
  killCredits: { S: 1200, M: 1500, L: 4000, XL: 8000 },
  dockRegenPct: 50,
};
