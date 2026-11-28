// A small self-made roster for the cutting room and the scene tests, used when src/data/index.ts is not
// available. Original names; plain data only.
import type { Adapt, GameData, MachineDef, PilotDef, WeaponDef } from '../engine/types';

const A: Adapt = { air: 'A', ground: 'A', water: 'B', space: 'A' };
let wi = 0;
function w(name: string, seq: string, p: Partial<WeaponDef> = {}): WeaponDef {
  return {
    id: `dev-w${wi++}`, name, kind: 'ranged', power: 2000, range: [1, 4], postMove: true, hit: 0, crit: 5, en: 0, ammo: null,
    fervor: 0, adapt: A, tags: ['solid'], upgradeStep: 100, seq, tier: 'standard', ...p,
  };
}
function m(id: string, name: string, p: Partial<MachineDef> & Pick<MachineDef, 'weapons'>): MachineDef {
  return {
    id, name, series: 'X', size: 'M', heightM: 18, hp: 5000, en: 200, armor: 1200, mobility: 100, targeting: 150, move: 5,
    flying: false, adapt: A, abilities: [], partSlots: 2, art: id, blurb: '', ...p,
  };
}
const MACHINES: MachineDef[] = [
  m('dev-tensor', 'Tensor Frame', {
    series: 'A', heightM: 18,
    weapons: [
      w('Rail Carbine', 'tpl-rifle'),
      w('Arc Lance', 'tpl-beam', { tags: ['beam'] }),
      w('Anchor Rush', 'tpl-melee-rush', { kind: 'melee', tags: ['fist'], range: [1, 1] }),
    ],
  }),
  m('dev-bellwether', 'Bellwether', {
    series: 'B', size: 'L', heightM: 50, hp: 12000,
    weapons: [
      w('Toll Hammer', 'tpl-heavy-smash', { kind: 'melee', tags: ['fist'], range: [1, 1], tier: 'heavy', power: 4200 }),
      w('Chest Vulcans', 'tpl-burst'),
    ],
  }),
  m('dev-reedspear', 'Reedspear', {
    series: 'C', heightM: 21,
    weapons: [
      w('Inkline Cut', 'tpl-blade-dash', { kind: 'melee', tags: ['blade'], range: [1, 2] }),
      w('Seed Volley', 'tpl-missile-swarm', { tags: ['missile'], tier: 'heavy' }),
    ],
  }),
  m('dev-kestrel', 'Kestrel Trooper', {
    series: 'X', heightM: 16, flying: true,
    weapons: [w('Service Rifle', 'tpl-rifle'), w('Pod Rockets', 'tpl-missile-swarm', { tags: ['missile'], tier: 'heavy' }), w('Spray Gun', 'tpl-burst')],
  }),
  m('dev-hollow', 'Hollow Choir', {
    series: 'D', heightM: 24,
    weapons: [
      w('Null Cannon', 'tpl-heavy-cannon', { tags: ['beam'], tier: 'heavy', power: 3800 }),
      w('Static Rain', 'tpl-area-barrage', { tier: 'heavy', area: { shape: 'burst', size: 1, width: 1, friendlyFire: false } }),
    ],
  }),
  m('dev-meridian', 'Meridian Carrier', {
    series: 'X', size: 'XL', heightM: 400, hp: 40000, flying: true,
    weapons: [w('Broadside', 'tpl-carrier-turrets', { tier: 'heavy' }), w('Saturation Fire', 'tpl-area-barrage', { tier: 'heavy', area: { shape: 'burst', size: 2, width: 1, friendlyFire: false } })],
  }),
];
const stats = { melee: 150, ranged: 150, defense: 150, skill: 150, evade: 150, hit: 150 };
function pilot(id: string, name: string, series: PilotDef['series']): PilotDef {
  return {
    id, name, callsign: name.split(' ')[0] ?? name, series, base: stats, growth: stats, resolveBase: 40, resolveGrowth: 2,
    commands: [], skills: [], temper: { hit: 1, miss: 0, damaged: 1, evade: 1, allyDown: 3, kill: 3 }, startFervor: 100,
    ace: { text: '', effect: { kind: 'crit', add: 5 } }, portrait: id, theme: '', voice: id, blurb: '',
  };
}
const PILOTS: PilotDef[] = [
  pilot('dev-ines', 'Ines Varga', 'A'), pilot('dev-tomo', 'Tomo Okafor', 'B'), pilot('dev-sel', 'Sel Ardent', 'C'),
  pilot('dev-grunt', 'Lt. Haskel', 'X'), pilot('dev-null', 'The Quiet One', 'D'), pilot('dev-cap', 'Captain Morrow', 'X'),
];
export const DEV_PILOT_FOR: Record<string, string> = {
  'dev-tensor': 'dev-ines', 'dev-bellwether': 'dev-tomo', 'dev-reedspear': 'dev-sel', 'dev-kestrel': 'dev-grunt', 'dev-hollow': 'dev-null', 'dev-meridian': 'dev-cap',
};

export const DEV_DATA: GameData = {
  terrain: {} as GameData['terrain'],
  machines: Object.fromEntries(MACHINES.map((x) => [x.id, x])),
  pilots: Object.fromEntries(PILOTS.map((x) => [x.id, x])),
  commands: {} as GameData['commands'],
  skills: {} as GameData['skills'],
  parts: {},
  stages: [],
  tuning: {} as GameData['tuning'],
  startRoster: [],
  startCredits: 0,
};
