// Believable mock content for the screens gallery. Typed against the real engine types; nothing here is game data.
import type { AudioApi } from '../../audio/api';
import { PREVIEWS, SPEAKERS, type StoryScene } from '../../data/story';
import { EMPTY_MANIFEST, type Manifest } from '../../assets/manifest';
import type {
  Adapt, CampaignState, EngineApi, GameData, GameState, MachineDef, PilotDef, PilotStats, RosterUnit, StageDef, TerrainId, Tuning, UpgradeKey, WeaponDef,
} from '../../engine/types';

const adapt = (air: 'S' | 'A' | 'B' | 'C' | 'D', ground: 'S' | 'A' | 'B' | 'C' | 'D', water: 'S' | 'A' | 'B' | 'C' | 'D', space: 'S' | 'A' | 'B' | 'C' | 'D'): Adapt => ({ air, ground, water, space });

const weapon = (id: string, name: string, kind: 'melee' | 'ranged', power: number, range: [number, number], over: Partial<WeaponDef> = {}): WeaponDef => ({
  id, name, kind, power, range, postMove: kind === 'ranged', hit: 80, crit: 10, en: 0, ammo: null, fervor: 100, adapt: adapt('A', 'A', 'B', 'B'),
  tags: [], upgradeStep: 120, seq: id, tier: 'standard', ...over,
});

const machine = (id: string, name: string, series: MachineDef['series'], size: MachineDef['size'], heightM: number, over: Partial<MachineDef>): MachineDef => ({
  id, name, series, size, heightM, hp: 4200, en: 120, armor: 900, mobility: 95, targeting: 90, move: 5, flying: false, adapt: adapt('A', 'A', 'B', 'B'),
  weapons: [], abilities: [], partSlots: 2, art: id, blurb: '', ...over,
});

const machines: Record<string, MachineDef> = {
  lark: machine('lark', 'Lark Mk II', 'A', 'M', 18, {
    blurb: 'A road-worn patrol frame with a long rifle and a habit of coming home.',
    weapons: [weapon('lark-rifle', 'Lark Rifle', 'ranged', 1800, [2, 5], { en: 5 }), weapon('lark-blade', 'Pulse Knife', 'melee', 2100, [1, 1], { hit: 90, crit: 20 }), weapon('lark-volley', 'Overwatch Volley', 'ranged', 3200, [3, 6], { en: 30, ammo: 4, fervor: 110, tier: 'heavy' })],
  }),
  kestrel: machine('kestrel', 'Kestrel', 'B', 'M', 16, {
    flying: true, move: 6, hp: 3600, partSlots: 3, mobility: 125,
    blurb: 'A light flyer that fights like it is late for something.',
    weapons: [weapon('kes-claw', 'Talon Dive', 'melee', 2400, [1, 1], { tier: 'signature', fervor: 120, crit: 25 }), weapon('kes-gun', 'Wing Cannon', 'ranged', 1500, [2, 4], { en: 4 })],
  }),
  bastion: machine('bastion', 'Bastion', 'D', 'L', 24, {
    hp: 7200, armor: 1500, mobility: 55, move: 4, partSlots: 2, abilities: [{ kind: 'barrier', name: 'Bulwark', threshold: 600, en: 10 }],
    blurb: 'A shield with legs. The crew calls it the front door.',
    weapons: [weapon('bas-ram', 'Shield Ram', 'melee', 2600, [1, 1]), weapon('bas-lance', 'Siege Lance', 'ranged', 2800, [2, 4], { postMove: false, en: 20, tier: 'heavy' })],
  }),
  gale: machine('gale', 'Gale Runner', 'C', 'S', 12, {
    move: 7, hp: 2800, mobility: 140, partSlots: 1,
    blurb: 'Quick, thin and impossible to pin down. Do not ask it to hold a line.',
    weapons: [weapon('gal-twin', 'Twin Edge', 'melee', 1900, [1, 1], { crit: 30 })],
  }),
  carrier: machine('carrier', 'Heron Carrier', 'A', 'XL', 62, {
    hp: 12000, armor: 1800, mobility: 30, move: 3, partSlots: 4, abilities: [{ kind: 'hangar', capacity: 3 }, { kind: 'repair', pct: 30 }],
    blurb: 'The hull the whole series is shot from.',
    weapons: [weapon('her-bat', 'Bow Battery', 'ranged', 2200, [3, 7], { en: 15 })],
  }),
  drone: machine('drone', 'Pale Drone', 'X', 'S', 9, { hp: 1800, move: 5, blurb: 'Mass-built. It does not blink.', weapons: [weapon('dr-beam', 'Needle Beam', 'ranged', 900, [2, 4])] }),
  warden: machine('warden', 'Warden Frame', 'X', 'M', 17, { hp: 4800, blurb: 'A sentry that outlived its post.', weapons: [weapon('wa-maul', 'Maul', 'melee', 2300, [1, 1])] }),
  regent: machine('regent', 'Regent of Salt', 'X', 'L', 26, { hp: 9800, armor: 1700, blurb: 'The one the others stand behind.', weapons: [weapon('re-crown', 'Crown Burst', 'ranged', 3600, [2, 6], { en: 40, tier: 'signature' })] }),
};

const stats = (m: number, r: number, d: number, s: number, e: number, h: number): PilotStats => ({ melee: m, ranged: r, defense: d, skill: s, evade: e, hit: h });
const temper = { hit: 2, miss: 1, damaged: 2, evade: 2, allyDown: 3, kill: 4 };
const pilot = (id: string, name: string, callsign: string, series: PilotDef['series'], base: PilotStats, over: Partial<PilotDef>): PilotDef => ({
  id, name, callsign, series, base, growth: stats(2, 2, 2, 2, 2, 2), resolveBase: 40, resolveGrowth: 2,
  commands: [{ id: 'lock', level: 1 }, { id: 'brace', level: 4 }, { id: 'surge', level: 8 }],
  skills: [], temper, startFervor: 100, ace: { text: 'Deals 10% more damage.', effect: { kind: 'damage', pct: 10 } },
  portrait: id, theme: id, voice: id, blurb: '', ...over,
});

const pilots: Record<string, PilotDef> = {
  ayla: pilot('ayla', 'Ayla Voss', 'Wren', 'A', stats(110, 130, 105, 120, 115, 125), {
    blurb: 'Patrol lead. Calm on the radio, careful with everyone but herself.', skills: [{ id: 'supportAttack', rank: 1 }],
    commands: [{ id: 'lock', level: 1 }, { id: 'read', level: 3 }, { id: 'rally', level: 6 }, { id: 'surge', level: 9 }],
  }),
  tomas: pilot('tomas', 'Tomas Hale', 'Anvil', 'D', stats(125, 95, 135, 90, 80, 100), {
    blurb: 'Carries the shield and the grudges.', skills: [{ id: 'supportDefend', rank: 1 }],
    commands: [{ id: 'brace', level: 1 }, { id: 'rally', level: 4 }, { id: 'secondWind', level: 7 }],
    ace: { text: 'Starts each stage at +10 Fervor.', effect: { kind: 'fervorStart', add: 10 } },
  }),
  ines: pilot('ines', 'Ines Okoro', 'Lantern', 'B', stats(135, 100, 90, 115, 140, 120), {
    blurb: 'Flies low, talks fast, never lands where she said she would.',
    commands: [{ id: 'slip', level: 1 }, { id: 'hustle', level: 3 }, { id: 'tempo', level: 7 }],
    ace: { text: 'Critical chance +8.', effect: { kind: 'crit', add: 8 } },
  }),
  juno: pilot('juno', 'Juno Pell', 'Spark', 'C', stats(120, 90, 85, 110, 135, 105), { blurb: 'Newest on the roster and loudest in the hangar.', commands: [{ id: 'slip', level: 1 }, { id: 'windfall', level: 5 }] }),
  marek: pilot('marek', 'Marek Dunn', 'Quay', 'A', stats(100, 105, 100, 100, 100, 100), { blurb: 'Runs the Heron Carrier hangar and takes the second seat.', commands: [{ id: 'mend', level: 1 }, { id: 'read', level: 5 }] }),
  sable: pilot('sable', 'Commander Sable', 'Salt', 'X', stats(130, 130, 120, 125, 110, 125), { blurb: 'Speaks softly. The fleet behind her does not.', commands: [{ id: 'lock', level: 1 }] }),
};

const tuning: Tuning = {
  adapt: { S: 1.1, A: 1, B: 0.9, C: 0.75, D: 0.6 }, sizeHit: [-15, -10, -5, 0, 5, 10, 15], sizeDamage: { S: 0.8, M: 1, L: 1.1, XL: 1.2 },
  baseHit: 60, critMult: 1.5, guardMult: 0.5, evadeHitMult: 0.5, supportAttackMult: 0.7, supportDefendMult: 0.8, counterAfterGuard: true,
  fervorMin: 50, fervorMax: 130, fervorMaxLimitBreak: 150, aceKills: 10, minDamage: 100, xpPerLevel: 100,
  upgradeCosts: [1000, 1400, 1800, 2400, 3200], upgradeSteps: { hp: 400, en: 10, armor: 100, mobility: 5, targeting: 5 },
  weaponUpgradeCosts: [1500, 2000, 2600, 3400, 4400], maxUpgrade: 5,
  killCredits: { S: 400, M: 800, L: 1600, XL: 3200 }, dockRegenPct: 20,
};

const parts = {
  'p-plate': { id: 'p-plate', name: 'Ablative Plate', text: 'Layered tiles that boil off before the hull does.', mods: { armor: 150 } },
  'p-cell': { id: 'p-cell', name: 'Spare Cell', text: 'A second power cell, strapped in where it should not fit.', mods: { en: 30, hp: 200 } },
  'p-vane': { id: 'p-vane', name: 'Trim Vanes', text: 'Little fins that make a big difference to turning.', mods: { mobility: 20, move: 1 } },
};

const grid = (w: number, h: number, t: TerrainId): TerrainId[][] => Array.from({ length: h }, () => Array.from({ length: w }, () => t));
const zeros = (w: number, h: number): number[][] => Array.from({ length: h }, () => Array.from({ length: w }, () => 0));

const stage = (id: string, episode: number, title: string, over: Partial<StageDef>): StageDef => ({
  id, episode, title, env: 'earth', backdrop: 'coast', width: 12, height: 12, terrain: grid(12, 12, 'plain'), elevation: zeros(12, 12),
  placements: [], deploy: { required: ['u-lark'], max: 4, tiles: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }, { x: 2, y: 2 }] },
  win: { kind: 'allEnemiesDown' }, lose: { kind: 'unitDown', unit: 'u-lark' }, objectiveText: 'Defeat every enemy.', loseText: 'The Lark Mk II is lost.',
  ace: { text: 'Clear it by turn 6.', cond: { kind: 'turnReached', turn: 6 } }, events: [], intro: `${id}-in`, outro: `${id}-out`,
  music: { player: 'bed-a', enemy: 'bed-b' }, rewards: { credits: 3200, parts: [] }, ...over,
});

const enemyAt = (unit: string, machineId: string, pilotId: string, x: number, y: number, boss = false) => ({ unit, side: 'enemy' as const, machine: machineId, pilot: pilotId, pos: { x, y }, boss });

const stages: StageDef[] = [
  stage('s1', 1, 'The Quiet Coast', {
    placements: [enemyAt('e1', 'drone', 'sable', 8, 8), enemyAt('e2', 'drone', 'sable', 9, 8), enemyAt('e3', 'warden', 'sable', 8, 9)],
    objectiveText: 'Defeat every enemy.', ace: { text: 'Win without losing a unit.', cond: { kind: 'allEnemiesDown' } },
  }),
  stage('s2', 2, 'Salt Under The Hull', {
    placements: [enemyAt('e1', 'drone', 'sable', 8, 8), enemyAt('e2', 'drone', 'sable', 9, 8), enemyAt('e3', 'drone', 'sable', 7, 9), enemyAt('e4', 'warden', 'sable', 8, 9), enemyAt('e5', 'regent', 'sable', 10, 10, true)],
    deploy: { required: ['u-lark', 'u-bastion'], max: 4, tiles: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }, { x: 2, y: 2 }] },
    objectiveText: 'Defeat the Regent of Salt before the tide turns.', loseText: 'Either the Lark Mk II or the Bastion is lost, or turn 12 ends.',
    ace: { text: 'Defeat the Regent of Salt in a single phase.', cond: { kind: 'unitDown', unit: 'e5' } }, rewards: { credits: 4800, parts: ['p-vane'] },
  }),
  stage('s3', 3, 'A Light Left On', { env: 'space', placements: [enemyAt('e1', 'warden', 'sable', 9, 9)] }),
];

export const mockData: GameData = {
  terrain: {} as GameData['terrain'], machines, pilots, tuning, parts, stages,
  commands: {
    lock: { id: 'lock', name: 'Lock', cost: 15, target: 'self', text: 'The next attack cannot miss.' },
    slip: { id: 'slip', name: 'Slip', cost: 15, target: 'self', text: 'The next incoming attack is halved in accuracy.' },
    brace: { id: 'brace', name: 'Brace', cost: 20, target: 'self', text: 'Damage taken next is reduced by a third.' },
    surge: { id: 'surge', name: 'Surge', cost: 30, target: 'self', text: 'The next attack deals double damage.' },
    secondWind: { id: 'secondWind', name: 'Second Wind', cost: 40, target: 'self', text: 'Restore a quarter of max HP and EN.' },
    hustle: { id: 'hustle', name: 'Hustle', cost: 20, target: 'self', text: 'Move two extra tiles this phase.' },
    rally: { id: 'rally', name: 'Rally', cost: 25, target: 'ally', text: 'An ally gains 10 Fervor.' },
    mend: { id: 'mend', name: 'Mend', cost: 25, target: 'ally', text: 'An ally recovers 30% HP.' },
    read: { id: 'read', name: 'Read', cost: 15, target: 'enemy', text: 'Your side sees an enemy\'s next move.' },
    windfall: { id: 'windfall', name: 'Windfall', cost: 30, target: 'self', text: 'Credits earned this stage rise by a fifth.' },
    tempo: { id: 'tempo', name: 'Tempo', cost: 35, target: 'self', text: 'Act again after this action.' },
  },
  skills: {
    supportAttack: { id: 'supportAttack', name: 'Support Attack', text: 'Join an ally\'s attack once per phase.', price: 12 },
    supportDefend: { id: 'supportDefend', name: 'Support Defend', text: 'Take a hit meant for a neighbour.', price: 12 },
    infight: { id: 'infight', name: 'Infight', text: 'Melee weapons hit harder.', price: 8 },
    gunfight: { id: 'gunfight', name: 'Gunfight', text: 'Ranged weapons hit harder.', price: 8 },
    prevail: { id: 'prevail', name: 'Prevail', text: 'Fight on at low HP with a bonus to hit.', price: 15 },
    counter: { id: 'counter', name: 'Counter', text: 'Counterattacks strike first.', price: 20 },
    limitBreak: { id: 'limitBreak', name: 'Limit Break', text: 'Fervor can rise past its usual ceiling.', price: null },
    resolveSaver: { id: 'resolveSaver', name: 'Resolve Saver', text: 'Commands cost a little less Resolve.', price: 10 },
  },
  startRoster: [
    { unit: 'u-lark', machine: 'lark', pilot: 'ayla' }, { unit: 'u-bastion', machine: 'bastion', pilot: 'tomas' },
    { unit: 'u-kestrel', machine: 'kestrel', pilot: 'ines' }, { unit: 'u-gale', machine: 'gale', pilot: 'juno' },
    { unit: 'u-carrier', machine: 'carrier', pilot: 'marek' },
  ],
  startCredits: 6000,
};

const ru = (unit: string, machineId: string, pilotId: string, up: Partial<Record<UpgradeKey, number>> = {}, partIds: string[] = []): RosterUnit => ({
  unit, machine: machineId, pilot: pilotId, subPilots: [], parts: partIds,
  upgrades: { hp: 0, en: 0, armor: 0, mobility: 0, targeting: 0, weapons: 0, ...up },
});

const rec = (level: number, xp: number, kills: number, tp: number, bought: { id: 'supportAttack'; rank: number }[] = []) => ({
  level, xp, kills, tp, bought, bonus: stats(0, 0, 0, 0, 0, 0),
});

export const mockCampaign: CampaignState = {
  version: 1, seed: 7, stageIndex: 1, credits: 12400,
  roster: [
    ru('u-lark', 'lark', 'ayla', { hp: 2, armor: 1, weapons: 1 }, ['p-plate']),
    ru('u-bastion', 'bastion', 'tomas', { armor: 3 }),
    ru('u-kestrel', 'kestrel', 'ines', { mobility: 2 }),
    ru('u-gale', 'gale', 'juno'),
    { ...ru('u-carrier', 'carrier', 'marek', { en: 1 }), subPilots: [] },
  ],
  pilots: { ayla: rec(7, 40, 8, 14), tomas: rec(6, 85, 5, 6), ines: rec(6, 20, 11, 9), juno: rec(3, 55, 1, 3), marek: rec(5, 10, 0, 4) },
  inventory: ['p-cell', 'p-vane'], flags: { turns: 31 }, aceObjectives: 1, cleared: ['s1'],
};

/** The campaign as it stood before the stage in the results mock: a few levels lower. */
export const mockBefore: CampaignState = {
  ...mockCampaign, credits: 6200, aceObjectives: 0, roster: mockCampaign.roster.filter((r) => r.unit !== 'u-gale'),
  pilots: { ...mockCampaign.pilots, ayla: rec(6, 70, 5, 10), tomas: rec(6, 60, 3, 6), ines: rec(5, 90, 9, 6), juno: rec(3, 55, 1, 3) },
};

const unit = (id: string, side: 'player' | 'enemy', machineId: string, pilotId: string, over: Partial<GameState['units'][number]> = {}): GameState['units'][number] => ({
  id, side, machine: machineId, pilot: pilotId, subPilots: [], pos: { x: 1, y: 1 }, hp: 3000, en: 100, ammo: {}, fervor: 100, resolve: {}, level: 5,
  upgrades: { hp: 0, en: 0, armor: 0, mobility: 0, targeting: 0, weapons: 0 }, parts: [], moved: false, done: false, movedFrom: null,
  supportAttacksLeft: 1, supportDefendsLeft: 1, effects: [], dockedIn: null, ai: 'advance', boss: false, retreatAtPct: 0, gone: 'no',
  killsThisStage: 0, xpThisStage: 0, ...over,
});

export const mockState: GameState = {
  version: 1, stage: 's2', campaign: mockBefore, rng: [1, 2, 3, 4], turn: 7, phase: 'player', toAct: 'player',
  units: [
    unit('u-lark', 'player', 'lark', 'ayla', { killsThisStage: 3, xpThisStage: 120 }),
    unit('u-bastion', 'player', 'bastion', 'tomas', { killsThisStage: 2, xpThisStage: 80 }),
    unit('u-kestrel', 'player', 'kestrel', 'ines', { killsThisStage: 2, xpThisStage: 95, gone: 'destroyed' }),
    unit('e5', 'enemy', 'regent', 'sable', { gone: 'destroyed', boss: true }),
  ],
  pending: null, win: { kind: 'allEnemiesDown' }, lose: { kind: 'unitDown', unit: 'u-lark' }, objectiveText: 'Defeat the Regent of Salt.', loseText: 'x',
  aceFailed: false, fired: [], flags: {}, creditsEarned: 1900, partsEarned: ['p-cell'], joined: ['u-gale'], over: 'win', actionCount: 142,
};

export const mockAfter: CampaignState = { ...mockCampaign, credits: 12400, aceObjectives: 1 };

SPEAKERS['bridge'] = { name: 'Bridge', side: 'neutral' };
SPEAKERS['radio'] = { name: 'Unknown Voice', side: 'enemy' };
PREVIEWS['s3'] = [
  'The lights are still on in the old relay.',
  'Somebody left them that way for a reason.',
  'Next time: A Light Left On.',
];

export const mockScenes: Record<string, StoryScene> = {
  story: {
    id: 'ep2-intro', bg: 'harbour-dusk', music: 'bed-a',
    lines: [
      { who: 'ayla', side: 'left', text: 'Lark to Heron. We are over the breakwater. Nothing on the scope but weather.' },
      { who: 'bridge', side: 'right', text: 'Keep it that way. The fleet at the next harbour has stopped answering and we do not like silence.' },
      { who: 'sable', side: 'right', expr: 'cold', text: 'You are very far from home, patrol. Turn back and I will let you keep the carrier.' },
      { do: 'flash' },
      { who: 'tomas', text: 'Funny. That is what the last one said before he asked us for help.' },
      { who: 'narrator', text: 'Far below, the tide began to turn, and the salt came up with it.' },
      { do: 'card', text: 'Episode two: Salt under the hull' },
    ],
  },
  card: { id: 'card-first', bg: 'black', lines: [{ do: 'card', text: 'Three weeks earlier, on a different coast' }, { who: 'narrator', text: 'The carrier was not yet a carrier.' }] },
  narrator: { id: 'narr-first', bg: 'night-sea', lines: [{ who: 'narrator', text: 'Before any of this, there was a harbour with its lights on and nobody home.' }, { who: 'ayla', text: 'I know a ghost ship when I see one.' }] },
};

export const mockManifest: Manifest = { ...EMPTY_MANIFEST };

export const mockAudio: AudioApi = {
  load: async () => {}, unlock: () => {}, music: () => {}, themeTakeover: () => {}, restoreBed: () => {}, duck: () => {},
  sfx: (name) => { const w = window as unknown as { __sfx?: string[] }; (w.__sfx ??= []).push(name); },
  voice: () => false, beatInfo: () => null, setVolumes: () => {}, stopAll: () => {},
};

// ---------- a small stand-in for engine.intermission, enough to exercise every button ----------

type Res = { ok: boolean; campaign: CampaignState; reason: string };
const fail = (campaign: CampaignState, reason: string): Res => ({ ok: false, campaign, reason });
const ok = (campaign: CampaignState): Res => ({ ok: true, campaign, reason: '' });

const upgradeCost = (c: CampaignState, unitId: string, key: UpgradeKey): number | null => {
  const r = c.roster.find((x) => x.unit === unitId);
  if (!r) return null;
  const lvl = r.upgrades[key];
  if (lvl >= tuning.maxUpgrade) return null;
  return (key === 'weapons' ? tuning.weaponUpgradeCosts : tuning.upgradeCosts)[lvl] ?? null;
};

export const mockIntermission: EngineApi['intermission'] = {
  upgradeCost: (_d, c, unit, key) => upgradeCost(c, unit, key),
  upgrade: (_d, c, unit, key) => {
    const cost = upgradeCost(c, unit, key);
    if (cost === null) return fail(c, 'Already at the highest upgrade.');
    if (c.credits < cost) return fail(c, `Not enough credits: ${cost.toLocaleString('en-US')} needed.`);
    return ok({ ...c, credits: c.credits - cost, roster: c.roster.map((r) => (r.unit === unit ? { ...r, upgrades: { ...r.upgrades, [key]: r.upgrades[key] + 1 } } : r)) });
  },
  equip: (d, c, unit, part) => {
    const r = c.roster.find((x) => x.unit === unit);
    if (!r) return fail(c, 'No such unit.');
    if (r.parts.length >= (d.machines[r.machine]?.partSlots ?? 0)) return fail(c, 'Every slot on that machine is full.');
    const i = c.inventory.indexOf(part);
    if (i < 0) return fail(c, 'That part is not in the inventory.');
    return ok({ ...c, inventory: c.inventory.filter((_, j) => j !== i), roster: c.roster.map((x) => (x.unit === unit ? { ...x, parts: [...x.parts, part] } : x)) });
  },
  unequip: (_d, c, unit, part) => ok({ ...c, inventory: [...c.inventory, part], roster: c.roster.map((x) => (x.unit === unit ? { ...x, parts: x.parts.filter((p, i) => !(p === part && x.parts.indexOf(part) === i)) } : x)) }),
  buySkill: (d, c, pilotId, skill) => {
    const price = d.skills[skill]?.price ?? null;
    const rc = c.pilots[pilotId];
    if (price === null || !rc) return fail(c, 'That skill cannot be bought.');
    if (rc.tp < price) return fail(c, `Not enough training points: ${price} needed.`);
    return ok({ ...c, pilots: { ...c.pilots, [pilotId]: { ...rc, tp: rc.tp - price, bought: [...rc.bought, { id: skill, rank: 1 }] } } });
  },
  trainStat: (_d, c, pilotId, stat) => {
    const rc = c.pilots[pilotId];
    if (!rc) return fail(c, 'No such pilot.');
    if (rc.tp < 2) return fail(c, 'Training a stat costs 2 training points.');
    return ok({ ...c, pilots: { ...c.pilots, [pilotId]: { ...rc, tp: rc.tp - 2, bonus: { ...rc.bonus, [stat]: rc.bonus[stat] + 1 } } } });
  },
  sheet: (d, c, unit) => {
    const r = c.roster.find((x) => x.unit === unit);
    const m = r ? d.machines[r.machine] : undefined;
    const p = r ? d.pilots[r.pilot] : undefined;
    const rc = r ? c.pilots[r.pilot] : undefined;
    if (!r || !m || !p || !rc) throw new Error(`mock sheet: unknown unit ${unit}`);
    const mod = (k: 'hp' | 'en' | 'armor' | 'mobility' | 'targeting' | 'move') => r.parts.reduce((n, id) => n + (d.parts[id]?.mods[k] ?? 0), 0);
    const st = (k: keyof PilotStats) => p.base[k] + p.growth[k] * (rc.level - 1) + rc.bonus[k];
    return {
      maxHp: m.hp + tuning.upgradeSteps.hp * r.upgrades.hp + mod('hp'), maxEn: m.en + tuning.upgradeSteps.en * r.upgrades.en + mod('en'),
      armor: m.armor + tuning.upgradeSteps.armor * r.upgrades.armor + mod('armor'), mobility: m.mobility + tuning.upgradeSteps.mobility * r.upgrades.mobility + mod('mobility'),
      targeting: m.targeting + tuning.upgradeSteps.targeting * r.upgrades.targeting + mod('targeting'), move: m.move + mod('move'),
      pilot: { melee: st('melee'), ranged: st('ranged'), defense: st('defense'), skill: st('skill'), evade: st('evade'), hit: st('hit') },
      level: rc.level, maxResolve: p.resolveBase + p.resolveGrowth * (rc.level - 1), env: 'ground', fervorMax: tuning.fervorMax,
    };
  },
};

export const mockEngine = { intermission: mockIntermission } as unknown as EngineApi;
