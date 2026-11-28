// A small, self-contained GameData for the rule-id tests, the fuzz and the bench. Never imports src/data.
import type {
  AbilityDef, Adapt, CommandDef, CommandId, Cond, GameData, MachineDef, PartDef, PilotDef, Placement, Rank, SkillDef, SkillId, StageDef,
  StageEvent, TerrainDef, TerrainId, Tuning, WeaponDef,
} from '../../src/engine/types';

const ad = (air: Rank, ground: Rank, water: Rank, space: Rank): Adapt => ({ air, ground, water, space });

const terrain: Record<TerrainId, TerrainDef> = {
  plain: { id: 'plain', name: 'Plain', moveCost: 1, guard: 0, cover: 0, regen: 0, blocksAir: false },
  road: { id: 'road', name: 'Road', moveCost: 1, guard: 0, cover: 0, regen: 0, blocksAir: false },
  forest: { id: 'forest', name: 'Forest', moveCost: 2, guard: 10, cover: 15, regen: 0, blocksAir: false },
  city: { id: 'city', name: 'City', moveCost: 2, guard: 15, cover: 20, regen: 0, blocksAir: false },
  ruin: { id: 'ruin', name: 'Ruin', moveCost: 2, guard: 5, cover: 10, regen: 0, blocksAir: false },
  mountain: { id: 'mountain', name: 'Mountain', moveCost: 3, guard: 20, cover: 25, regen: 0, blocksAir: false },
  water: { id: 'water', name: 'Water', moveCost: 3, guard: 0, cover: 0, regen: 0, blocksAir: false },
  base: { id: 'base', name: 'Base', moveCost: 1, guard: 10, cover: 0, regen: 20, blocksAir: false },
  wall: { id: 'wall', name: 'Wall', moveCost: 99, guard: 0, cover: 0, regen: 0, blocksAir: true },
  space: { id: 'space', name: 'Open space', moveCost: 1, guard: 0, cover: 0, regen: 0, blocksAir: false },
  debris: { id: 'debris', name: 'Debris', moveCost: 1, guard: 10, cover: 20, regen: 0, blocksAir: false },
};

const wpn = (o: Partial<WeaponDef> & Pick<WeaponDef, 'id' | 'name' | 'kind' | 'power' | 'range'>): WeaponDef => ({
  postMove: false, hit: 10, crit: 5, en: 0, ammo: null, fervor: 0, adapt: ad('A', 'A', 'A', 'A'), tags: [], upgradeStep: 100, seq: 'strike', tier: 'standard', ...o,
});
const mach = (o: Partial<MachineDef> & Pick<MachineDef, 'id' | 'name' | 'size' | 'hp' | 'armor' | 'mobility' | 'targeting' | 'move' | 'weapons'>): MachineDef => ({
  series: 'A', heightM: 18, en: 120, flying: false, adapt: ad('B', 'A', 'B', 'B'), abilities: [] as AbilityDef[], partSlots: 2, art: o.id, blurb: 'fixture', ...o,
});

const machines: MachineDef[] = [
  mach({
    id: 'p-vanguard', name: 'Vanguard', size: 'M', hp: 5200, armor: 1100, mobility: 40, targeting: 45, move: 5,
    weapons: [
      wpn({ id: 'w-sabre', name: 'Sabre', kind: 'melee', power: 2600, range: [1, 1], postMove: true, hit: 15, crit: 10, tags: ['blade'], adapt: ad('C', 'A', 'B', 'B') }),
      wpn({ id: 'w-rifle', name: 'Rifle', kind: 'ranged', power: 1800, range: [2, 4], hit: 10, en: 10, tags: ['beam'] }),
      wpn({ id: 'w-twin', name: 'Twin Strike', kind: 'melee', power: 4200, range: [1, 1], postMove: true, hit: 20, crit: 15, en: 30, ammo: 3, fervor: 100, combo: { partners: ['p-skyhawk'] }, tier: 'combination', seq: 'twin' }),
    ],
  }),
  mach({
    id: 'p-skyhawk', name: 'Skyhawk', size: 'S', heightM: 14, hp: 3800, armor: 700, mobility: 65, targeting: 50, move: 6, flying: true, adapt: ad('A', 'B', 'B', 'A'), en: 100,
    weapons: [
      wpn({ id: 'w-missiles', name: 'Missiles', kind: 'ranged', power: 1400, range: [2, 5], postMove: true, hit: 5, ammo: 6, tags: ['missile'] }),
      wpn({ id: 'w-minigun', name: 'Minigun', kind: 'ranged', power: 900, range: [1, 3], postMove: true, hit: 10, en: 5 }),
    ],
  }),
  mach({
    id: 'p-bastion', name: 'Bastion', size: 'L', heightM: 22, hp: 7000, armor: 1500, mobility: 15, targeting: 35, move: 3, en: 140, partSlots: 3,
    abilities: [{ kind: 'barrier', name: 'Field', threshold: 600, en: 15 }],
    weapons: [
      wpn({ id: 'w-lance', name: 'Lance Beam', kind: 'ranged', power: 2200, range: [1, 1], en: 20, ammo: 4, tags: ['beam'], area: { shape: 'line', size: 4, width: 1, friendlyFire: false }, seq: 'lance', tier: 'heavy' }),
      wpn({ id: 'w-mace', name: 'Mace', kind: 'melee', power: 2800, range: [1, 1], postMove: true, tags: ['solid'] }),
    ],
  }),
  mach({
    id: 'p-carrier', name: 'Carrier', size: 'XL', heightM: 60, hp: 8500, armor: 1300, mobility: 10, targeting: 30, move: 3, en: 200,
    abilities: [{ kind: 'hangar', capacity: 2 }, { kind: 'regenEn', pct: 10 }],
    weapons: [
      wpn({ id: 'w-deck', name: 'Deck Gun', kind: 'ranged', power: 1600, range: [2, 4] }),
      wpn({ id: 'w-barrage', name: 'Barrage', kind: 'ranged', power: 1500, range: [2, 5], en: 20, ammo: 2, area: { shape: 'burst', size: 1, width: 1, friendlyFire: true }, seq: 'barrage', tier: 'heavy' }),
    ],
  }),
  mach({
    id: 'p-medic', name: 'Medic', size: 'M', hp: 3600, armor: 800, mobility: 40, targeting: 30, move: 5, en: 150,
    abilities: [{ kind: 'repair', pct: 30 }, { kind: 'regenHp', pct: 5 }],
    weapons: [wpn({ id: 'w-spray', name: 'Spray', kind: 'ranged', power: 700, range: [1, 3], postMove: true })],
  }),
  mach({
    id: 'p-supply', name: 'Supply', size: 'M', hp: 3400, armor: 700, mobility: 35, targeting: 30, move: 5, en: 150,
    abilities: [{ kind: 'resupply' }],
    weapons: [wpn({ id: 'w-pistol', name: 'Pistol', kind: 'ranged', power: 800, range: [1, 3], postMove: true })],
  }),
  mach({
    id: 'e-grunt', name: 'Grunt', size: 'M', hp: 3600, armor: 800, mobility: 30, targeting: 35, move: 4, en: 80,
    weapons: [
      wpn({ id: 'w-e-claw', name: 'Claw', kind: 'melee', power: 1700, range: [1, 1], postMove: true }),
      wpn({ id: 'w-e-rifle', name: 'Rifle', kind: 'ranged', power: 1300, range: [2, 3] }),
    ],
  }),
  mach({
    id: 'e-wasp', name: 'Wasp', size: 'S', heightM: 12, hp: 2800, armor: 600, mobility: 55, targeting: 45, move: 6, flying: true, adapt: ad('A', 'B', 'B', 'A'), en: 80,
    weapons: [
      wpn({ id: 'w-e-sting', name: 'Sting', kind: 'ranged', power: 1100, range: [1, 3], postMove: true }),
      wpn({ id: 'w-e-pierce', name: 'Piercer', kind: 'ranged', power: 1200, range: [2, 4], postMove: true, ammo: 3, tags: ['pierce', 'missile'] }),
    ],
  }),
  mach({
    id: 'e-juggernaut', name: 'Juggernaut', size: 'L', heightM: 24, hp: 6200, armor: 1300, mobility: 15, targeting: 30, move: 3, en: 100,
    weapons: [
      wpn({ id: 'w-e-cannon', name: 'Cannon', kind: 'ranged', power: 2400, range: [2, 5], ammo: 4 }),
      wpn({ id: 'w-e-ram', name: 'Ram', kind: 'melee', power: 2500, range: [1, 1], postMove: true }),
    ],
  }),
  mach({
    id: 'e-warlord', name: 'Warlord', size: 'XL', heightM: 40, hp: 7000, armor: 1400, mobility: 20, targeting: 45, move: 4, en: 200,
    weapons: [
      wpn({ id: 'w-b-blade', name: 'Warblade', kind: 'melee', power: 3000, range: [1, 1], postMove: true, crit: 15 }),
      wpn({ id: 'w-b-beam', name: 'Beam', kind: 'ranged', power: 2400, range: [2, 5], en: 20, tags: ['beam'] }),
      wpn({ id: 'w-b-burst', name: 'Burst', kind: 'ranged', power: 1800, range: [2, 4], en: 30, ammo: 3, area: { shape: 'burst', size: 1, width: 1, friendlyFire: false }, tier: 'heavy' }),
    ],
  }),
];

const cmd = (id: CommandId, name: string, cost: number, target: CommandDef['target'], text: string): CommandDef => ({ id, name, cost, target, text });
const commands: Record<CommandId, CommandDef> = {
  lock: cmd('lock', 'Lock', 15, 'self', 'Attacks hit.'),
  slip: cmd('slip', 'Slip', 15, 'self', 'The next incoming attack misses.'),
  brace: cmd('brace', 'Brace', 20, 'self', 'Damage x0.25.'),
  surge: cmd('surge', 'Surge', 35, 'self', 'Next attack x2.'),
  secondWind: cmd('secondWind', 'Second Wind', 30, 'self', 'Restore 40% HP.'),
  hustle: cmd('hustle', 'Hustle', 10, 'self', 'Move +3.'),
  rally: cmd('rally', 'Rally', 30, 'ally', '+10 Fervor.'),
  mend: cmd('mend', 'Mend', 35, 'ally', 'Restore 50% HP.'),
  read: cmd('read', 'Read', 20, 'enemy', 'Expose a target.'),
  windfall: cmd('windfall', 'Windfall', 20, 'self', 'Double kill credits.'),
  tempo: cmd('tempo', 'Tempo', 50, 'self', 'Act again after a kill.'),
};

const skill = (id: SkillId, name: string, price: number | null): SkillDef => ({ id, name, text: name, price });
const skills: Record<SkillId, SkillDef> = {
  supportAttack: skill('supportAttack', 'Support Attack', 30),
  supportDefend: skill('supportDefend', 'Support Defend', 30),
  infight: skill('infight', 'Infight', 40),
  gunfight: skill('gunfight', 'Gunfight', 40),
  prevail: skill('prevail', 'Prevail', 60),
  counter: skill('counter', 'Counter', 50),
  limitBreak: skill('limitBreak', 'Limit Break', null),
  resolveSaver: skill('resolveSaver', 'Resolve Saver', 50),
};

const stats = (melee: number, ranged: number, defense: number, skill: number, evade: number, hit: number) => ({ melee, ranged, defense, skill, evade, hit });
const ALL_CMDS: CommandId[] = ['lock', 'slip', 'brace', 'surge', 'secondWind', 'hustle', 'rally', 'mend', 'read', 'windfall', 'tempo'];
const pilot = (o: Partial<PilotDef> & Pick<PilotDef, 'id' | 'name' | 'base'>): PilotDef => ({
  callsign: o.name, series: 'A', growth: stats(2, 2, 2, 1, 1, 1), resolveBase: 100, resolveGrowth: 5, commands: ALL_CMDS.map((id) => ({ id, level: 1 })), skills: [],
  temper: { hit: 5, miss: -3, damaged: 3, evade: 4, allyDown: 2, kill: 10 }, startFervor: 100, ace: { text: 'ace', effect: { kind: 'damage', pct: 10 } },
  portrait: o.id, theme: o.id, voice: o.id, blurb: 'fixture', ...o,
});

const pilots: PilotDef[] = [
  pilot({ id: 'pl-hero', name: 'Hero', base: stats(100, 90, 90, 80, 80, 90), skills: [{ id: 'infight', rank: 1 }, { id: 'counter', rank: 1 }], commands: ALL_CMDS.map((id) => ({ id, level: id === 'tempo' ? 3 : 1 })), ace: { text: '+10% damage', effect: { kind: 'damage', pct: 10 } } }),
  pilot({ id: 'pl-ace', name: 'Ace', base: stats(80, 105, 80, 100, 100, 100), skills: [{ id: 'gunfight', rank: 1 }, { id: 'prevail', rank: 1 }, { id: 'supportAttack', rank: 1 }], ace: { text: 'fervor', effect: { kind: 'fervorStart', add: 10 } } }),
  pilot({ id: 'pl-tank', name: 'Tank', base: stats(90, 85, 110, 70, 60, 80), skills: [{ id: 'supportDefend', rank: 1 }, { id: 'resolveSaver', rank: 1 }], ace: { text: 'cheaper commands', effect: { kind: 'resolveCost', pct: 20 } } }),
  pilot({ id: 'pl-cap', name: 'Captain', base: stats(80, 90, 90, 80, 70, 85), skills: [{ id: 'supportAttack', rank: 1 }, { id: 'limitBreak', rank: 1 }], ace: { text: 'credits', effect: { kind: 'credits', pct: 25 } } }),
  pilot({ id: 'pl-sub1', name: 'Navigator', base: stats(70, 80, 80, 80, 90, 90), commands: [{ id: 'rally', level: 1 }, { id: 'read', level: 1 }] }),
  pilot({ id: 'pl-sub2', name: 'Gunner', base: stats(70, 90, 80, 80, 80, 95), commands: [{ id: 'lock', level: 1 }, { id: 'mend', level: 2 }] }),
  pilot({ id: 'pl-doc', name: 'Doc', base: stats(70, 80, 85, 75, 85, 85), skills: [{ id: 'supportDefend', rank: 1 }], ace: { text: 'crit', effect: { kind: 'crit', add: 10 } } }),
  pilot({ id: 'pl-sup', name: 'Quartermaster', base: stats(70, 80, 85, 70, 80, 80), startFervor: 90 }),
  pilot({ id: 'pl-guest', name: 'Guest', base: stats(90, 90, 90, 80, 80, 90) }),
  pilot({ id: 'pe-grunt', name: 'Grunt Pilot', base: stats(80, 80, 80, 60, 60, 70), commands: [{ id: 'lock', level: 1 }, { id: 'surge', level: 1 }, { id: 'brace', level: 1 }, { id: 'secondWind', level: 1 }], temper: { hit: 4, miss: -2, damaged: 2, evade: 3, allyDown: -2, kill: 8 } }),
  pilot({ id: 'pe-elite', name: 'Elite Pilot', base: stats(95, 95, 90, 85, 85, 90), skills: [{ id: 'supportAttack', rank: 1 }, { id: 'counter', rank: 1 }], commands: [{ id: 'lock', level: 1 }, { id: 'surge', level: 1 }, { id: 'brace', level: 1 }, { id: 'secondWind', level: 1 }] }),
  pilot({ id: 'pe-boss', name: 'Warlord Pilot', base: stats(110, 105, 100, 95, 85, 100), skills: [{ id: 'infight', rank: 1 }, { id: 'prevail', rank: 1 }], commands: [{ id: 'lock', level: 1 }, { id: 'surge', level: 1 }, { id: 'brace', level: 1 }, { id: 'secondWind', level: 1 }] }),
];

const parts: PartDef[] = [
  { id: 'part-armor', name: 'Armour Plate', text: '+armor', mods: { armor: 100, hp: 300 } },
  { id: 'part-scope', name: 'Scope', text: '+range', mods: { targeting: 10, range: 1 } },
  { id: 'part-boots', name: 'Boosters', text: '+move', mods: { move: 1 } },
];

const tuning: Tuning = {
  adapt: { S: 1.2, A: 1.0, B: 0.8, C: 0.6, D: 0.0 },
  sizeHit: [15, 10, 5, 0, -5, -10, -15],
  sizeDamage: { S: 1.1, M: 1.0, L: 0.95, XL: 0.9 },
  baseHit: 50, critMult: 1.5, guardMult: 0.6, evadeHitMult: 0.6, supportAttackMult: 0.7, supportDefendMult: 0.8, counterAfterGuard: false,
  fervorMin: 50, fervorMax: 150, fervorMaxLimitBreak: 175, aceKills: 3, minDamage: 10, xpPerLevel: 100,
  upgradeCosts: [500, 1000, 1500], upgradeSteps: { hp: 300, en: 10, armor: 40, mobility: 3, targeting: 3 }, weaponUpgradeCosts: [800, 1600, 2400],
  maxUpgrade: 3, killCredits: { S: 200, M: 300, L: 500, XL: 800 }, dockRegenPct: 25,
};

// ---------- stages ----------

const TERRAIN_KEY: Record<string, TerrainId> = { p: 'plain', r: 'road', f: 'forest', c: 'city', u: 'ruin', m: 'mountain', w: 'water', b: 'base', x: 'wall', s: 'space', d: 'debris' };
const grid = (rows: string[]): TerrainId[][] => rows.map((r) => r.split(' ').map((k) => TERRAIN_KEY[k]!));
const flat = (w: number, h: number): number[][] => Array.from({ length: h }, () => Array.from({ length: w }, () => 0));

const eu = (unit: string, machine: string, pilotId: string, x: number, y: number, o: Partial<Placement> = {}): Placement => ({ unit, side: 'enemy', machine, pilot: pilotId, pos: { x, y }, level: 1, ...o });

const s1Rows = [
  'p p p f f p p p c c p p',
  'p r r r p p f p c u p p',
  'p r p p p m m p p p p x',
  'p r p f p m w w p p p x',
  'b r p f p p w w p f p p',
  'p r p p p p p p p f f p',
  'p r r r r r r p p p p p',
  'p p p p f p r p c p p p',
  'p p p p p p r p c c p p',
];
const s2Rows = [
  's s s s s s s s s s s s s s',
  's s d s s s s s s d s s s s',
  's s s s s d s s s s s d s s',
  's s s d s s s s d s s s s s',
  's s s s s s s s s s s s s s',
  's s s s s s d s s s s s s s',
  's d s s s s s s s s s d s s',
  's s s s s s s d s s s s s s',
  's s s d s s s s s s d s s s',
  's s s s s s s s s s s s s s',
];

const events1: StageEvent[] = [
  { id: 'ev-intro', when: { kind: 'turnReached', turn: 1 }, effects: [{ kind: 'story', scene: 'fx-intro' }] },
  { id: 'ev-turn2', when: { kind: 'turnReached', turn: 2 }, effects: [{ kind: 'story', scene: 'fx-turn2' }, { kind: 'fervor', side: 'player', add: 5 }] },
  {
    id: 'ev-guest', when: { kind: 'turnReached', turn: 2 }, atPhaseStart: 'enemy',
    effects: [
      { kind: 'spawn', units: [{ unit: 'g-guest', side: 'player', machine: 'p-vanguard', pilot: 'pl-guest', pos: { x: 0, y: 0 }, level: 3 }] },
      { kind: 'joinRoster', unit: 'g-guest' }, { kind: 'grantPart', part: 'part-scope' }, { kind: 'grantCredits', credits: 500 },
    ],
  },
  {
    id: 'ev-reinf', when: { kind: 'turnReached', turn: 3 },
    effects: [
      { kind: 'spawn', units: [eu('e6', 'e-grunt', 'pe-grunt', 10, 0), eu('e7', 'e-wasp', 'pe-grunt', 11, 8)] },
      { kind: 'setFlag', flag: 'reinf' }, { kind: 'objective', text: 'Reinforcements have arrived. Destroy them all.' },
    ],
  },
  { id: 'ev-chain', when: { kind: 'flag', flag: 'reinf' }, effects: [{ kind: 'grantCredits', credits: 100 }] },
  { id: 'ev-leave', when: { kind: 'hpBelowPct', unit: 'e5', pct: 30 }, effects: [{ kind: 'removeUnit', unit: 'e5' }, { kind: 'story', scene: 'fx-leave' }] },
];

const s1: StageDef = {
  id: 's1', episode: 1, title: 'Fixture Plains', env: 'earth', backdrop: 'plain', width: 12, height: 9, terrain: grid(s1Rows), elevation: flat(12, 9),
  placements: [
    { unit: 'u-carrier', side: 'player', machine: 'p-carrier', pilot: 'pl-cap', pos: { x: 2, y: 6 } },
    { unit: 'u-skyhawk', side: 'player', machine: 'p-skyhawk', pilot: 'pl-ace', pos: { x: 2, y: 6 }, docked: true },
    eu('e1', 'e-grunt', 'pe-grunt', 9, 4), eu('e2', 'e-grunt', 'pe-grunt', 10, 5, { level: 2 }), eu('e3', 'e-grunt', 'pe-grunt', 9, 6, { ai: 'hold' }),
    eu('e4', 'e-wasp', 'pe-elite', 10, 2, { level: 2, upgrades: 1 }), eu('e5', 'e-juggernaut', 'pe-elite', 10, 7, { level: 2, ai: 'guardian' }),
  ],
  deploy: { required: ['u-hero', 'u-carrier'], max: 6, tiles: [{ x: 1, y: 5 }, { x: 1, y: 6 }, { x: 2, y: 5 }, { x: 3, y: 6 }, { x: 1, y: 7 }, { x: 2, y: 7 }, { x: 3, y: 5 }] },
  win: { kind: 'allEnemiesDown' },
  lose: { kind: 'any', conds: [{ kind: 'anyPlayerDown', units: ['u-hero'] }, { kind: 'turnReached', turn: 14 }] },
  objectiveText: 'Destroy all enemy units.', loseText: 'The Vanguard fell, or time ran out.',
  ace: { text: 'No losses.', cond: { kind: 'not', cond: { kind: 'anyPlayerDown', units: [] } } },
  events: events1, intro: 'fx-intro', outro: 'fx-outro', music: { player: 'a', enemy: 'b' }, rewards: { credits: 1000, parts: ['part-boots'] },
};

const events2: StageEvent[] = [
  { id: 'ev2-turn3', when: { kind: 'turnReached', turn: 3 }, atPhaseStart: 'player', effects: [{ kind: 'story', scene: 'fx-s2-turn3' }, { kind: 'fervor', side: 'enemy', add: 10 }] },
  { id: 'ev2-unitat', when: { kind: 'unitAt', unit: 'anyPlayer', x: 11, y: 5, r: 2 }, effects: [{ kind: 'setFlag', flag: 'near-boss' }] },
  { id: 'ev2-all', when: { kind: 'all', conds: [{ kind: 'flag', flag: 'near-boss' }, { kind: 'not', cond: { kind: 'unitDown', unit: 'b1' } }] }, effects: [{ kind: 'story', scene: 'fx-s2-boss' }] },
];
const s2: StageDef = {
  id: 's2', episode: 2, title: 'Fixture Void', env: 'space', backdrop: 'void', width: 14, height: 10, terrain: grid(s2Rows), elevation: flat(14, 10),
  placements: [
    eu('b1', 'e-warlord', 'pe-boss', 11, 5, { level: 3, boss: true, retreatAtPct: 35, ai: 'target-carrier' }),
    eu('f1', 'e-wasp', 'pe-elite', 9, 3, { level: 2 }), eu('f2', 'e-wasp', 'pe-elite', 9, 7, { level: 2 }),
    eu('g1', 'e-grunt', 'pe-grunt', 8, 5, { ai: 'hold' }), eu('g2', 'e-grunt', 'pe-grunt', 10, 1, { ai: 'guardian' }),
  ],
  deploy: { required: ['u-hero', 'u-carrier'], max: 6, tiles: [{ x: 1, y: 4 }, { x: 1, y: 5 }, { x: 2, y: 4 }, { x: 2, y: 5 }, { x: 1, y: 6 }, { x: 2, y: 6 }] },
  win: { kind: 'unitGone', unit: 'b1' },
  lose: { kind: 'any', conds: [{ kind: 'anyPlayerDown', units: ['u-carrier'] }, { kind: 'turnReached', turn: 22 }] },
  objectiveText: 'Defeat the Warlord.', loseText: 'The Carrier fell.',
  ace: { text: 'Win before turn 7.', cond: { kind: 'not', cond: { kind: 'turnReached', turn: 7 } } },
  events: events2, intro: 'fx-s2-intro', outro: 'fx-s2-outro', music: { player: 'a', enemy: 'b' }, rewards: { credits: 1500, parts: [] },
};

export const FIXTURE: GameData = {
  terrain,
  machines: Object.fromEntries(machines.map((m) => [m.id, m])),
  pilots: Object.fromEntries(pilots.map((p) => [p.id, p])),
  commands, skills,
  parts: Object.fromEntries(parts.map((p) => [p.id, p])),
  stages: [s1, s2],
  tuning,
  startRoster: [
    { unit: 'u-hero', machine: 'p-vanguard', pilot: 'pl-hero' },
    { unit: 'u-skyhawk', machine: 'p-skyhawk', pilot: 'pl-ace' },
    { unit: 'u-bastion', machine: 'p-bastion', pilot: 'pl-tank' },
    { unit: 'u-carrier', machine: 'p-carrier', pilot: 'pl-cap', subPilots: ['pl-sub1', 'pl-sub2'] },
    { unit: 'u-medic', machine: 'p-medic', pilot: 'pl-doc' },
    { unit: 'u-supply', machine: 'p-supply', pilot: 'pl-sup' },
  ],
  startCredits: 3000,
};

export const ALL_DEPLOY = ['u-hero', 'u-skyhawk', 'u-bastion', 'u-carrier', 'u-medic', 'u-supply'];
export type { Cond };
