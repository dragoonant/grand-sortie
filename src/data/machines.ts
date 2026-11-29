// Machines and their weapons. Every number is a first guess *(tune)*; changes need a sim result (rule 30).
// Names follow the owner's concept sheets where a machine comes from them (see docs/LORA.md).
import type { AbilityDef, Adapt, MachineDef, WeaponDef } from '../engine/types';

const A = (air: Adapt['air'], ground: Adapt['ground'], water: Adapt['water'], space: Adapt['space']): Adapt => ({ air, ground, water, space });
const ALL_A = A('A', 'A', 'A', 'A');
const SOLID = A('A', 'A', 'B', 'A');
const BEAM = A('A', 'A', 'C', 'A');
const MELEE_GROUND = A('B', 'A', 'B', 'A');

type W = Omit<WeaponDef, 'crit' | 'en' | 'ammo' | 'fervor' | 'adapt' | 'tags' | 'upgradeStep' | 'tier'> & Partial<WeaponDef>;
function weapon(w: W): WeaponDef {
  return {
    crit: 0, en: 0, ammo: null, fervor: 0, tags: [], tier: 'standard',
    adapt: w.kind === 'melee' ? MELEE_GROUND : SOLID,
    upgradeStep: Math.round(w.power * 0.05 / 10) * 10,
    ...w,
  };
}
type M = Omit<MachineDef, 'abilities' | 'partSlots' | 'flying' | 'adapt'> & Partial<MachineDef>;
function machine(m: M): MachineDef {
  return { abilities: [] as AbilityDef[], partSlots: 2, flying: false, adapt: A('C', 'A', 'B', 'A'), ...m };
}

const anvilCross = (partner: string): WeaponDef => weapon({
  id: 'anvil-cross', name: 'Anvil Cross', kind: 'melee', power: 5600, range: [1, 2], postMove: true, hit: 30, crit: 20,
  en: 50, fervor: 125, tags: ['cable', 'fist', 'pierce'], combo: { partners: [partner] }, seq: 'anvil-cross', tier: 'combination',
  adapt: ALL_A,
});

export const MACHINES: Record<string, MachineDef> = Object.fromEntries([
  // ---------- the Longwake's wing ----------
  machine({
    id: 'halyard', name: 'Halyard-07', series: 'A', size: 'M', heightM: 18.5, art: 'halyard',
    hp: 4200, en: 140, armor: 1000, mobility: 105, targeting: 40, move: 6, adapt: A('B', 'A', 'C', 'A'),
    blurb: "A test machine built by the Tether Authority for work on the Meridian Tether. It fires two rail anchors and reels itself along their cables. It was not designed for combat, but its pilot has found ways to fight with it.",
    weapons: [
      weapon({ id: 'hal-vulcan', name: 'Head Vulcans', kind: 'ranged', power: 1400, range: [1, 1], postMove: true, hit: 30, ammo: 10, tags: ['solid'], seq: 'tpl-burst' }),
      weapon({ id: 'hal-carbine', name: 'Rail Carbine', kind: 'ranged', power: 2400, range: [2, 5], postMove: false, hit: 15, crit: 10, ammo: 8, tags: ['solid'], seq: 'tpl-rifle' }),
      weapon({ id: 'hal-lash', name: 'Anchor Lash', kind: 'melee', power: 2700, range: [1, 2], postMove: true, hit: 20, crit: 15, en: 10, tags: ['cable', 'blade'], seq: 'halyard-lash', tier: 'heavy' }),
      weapon({ id: 'hal-pendulum', name: 'Pendulum Break', kind: 'melee', power: 3900, range: [1, 3], postMove: true, hit: 25, crit: 25, en: 40, fervor: 120, tags: ['cable', 'blade', 'pierce'], seq: 'pendulum-break', tier: 'signature', adapt: ALL_A }),
      anvilCross('volcanic'),
    ],
  }),
  machine({
    id: 'goliath', name: 'Grand-Goliath', series: 'A', size: 'M', heightM: 19, art: 'goliath',
    hp: 5600, en: 150, armor: 1400, mobility: 70, targeting: 45, move: 5,
    abilities: [{ kind: 'resupply' }],
    blurb: "A heavy escort machine armed with twin rotary cannons and a large shield. It is an old model, but its thick armor and firepower can still be relied on.",
    weapons: [
      weapon({ id: 'gol-rifle', name: 'Slab Rifle', kind: 'ranged', power: 2500, range: [1, 4], postMove: true, hit: 10, ammo: 10, tags: ['solid'], seq: 'tpl-rifle' }),
      weapon({ id: 'gol-rotary', name: 'Twin Rotary Cannons', kind: 'ranged', power: 3000, range: [2, 6], postMove: false, hit: 5, crit: 5, ammo: 6, tags: ['solid'], seq: 'tpl-burst', tier: 'heavy' }),
      weapon({ id: 'gol-fullburst', name: 'Full Burst', kind: 'ranged', power: 4100, range: [2, 6], postMove: false, hit: 15, crit: 10, en: 45, fervor: 115, tags: ['solid', 'missile'], seq: 'full-burst', tier: 'signature' }),
    ],
  }),
  machine({
    id: 'longwake', name: 'Longwake', series: 'A', size: 'XL', heightM: 380, art: 'longwake',
    hp: 16000, en: 300, armor: 1450, mobility: 40, targeting: 35, move: 4, flying: true, adapt: ALL_A, partSlots: 3,
    abilities: [{ kind: 'hangar', capacity: 5 }, { kind: 'repair', pct: 35 }, { kind: 'regenEn', pct: 10 }],
    blurb: "An orbital tug that was refitted as a carrier on the morning of the attack. Its Keel Cannon runs the length of the hull. It can carry, resupply and repair the wing's machines.",
    weapons: [
      weapon({ id: 'lw-turrets', name: 'Point-Defence Turrets', kind: 'ranged', power: 2200, range: [1, 3], postMove: true, hit: 25, tags: ['solid'], seq: 'tpl-carrier-turrets' }),
      weapon({ id: 'lw-broadside', name: 'Broadside', kind: 'ranged', power: 3300, range: [2, 6], postMove: false, hit: 5, ammo: 8, tags: ['solid'], seq: 'tpl-heavy-cannon', tier: 'heavy' }),
      weapon({ id: 'lw-keel', name: 'Keel Cannon', kind: 'ranged', power: 5400, range: [1, 7], postMove: false, hit: 20, en: 90, fervor: 120, tags: ['beam'], area: { shape: 'line', size: 7, width: 1, friendlyFire: false }, seq: 'keel-cannon', tier: 'combination', adapt: BEAM }),
    ],
  }),
  // ---------- the Titans ----------
  machine({
    id: 'volcanic', name: 'Titan-Volcanic', series: 'B', size: 'L', heightM: 48, art: 'volcanic',
    hp: 7800, en: 180, armor: 1550, mobility: 55, targeting: 40, move: 5, adapt: A('C', 'S', 'B', 'A'),
    abilities: [{ kind: 'barrier', name: 'Slag Plating', threshold: 1100, en: 10 }],
    blurb: "One of the seven Titans kept at the Shrine of the Seven. It draws its power from an internal furnace and fights with its fists and a giant hammer.",
    weapons: [
      weapon({ id: 'vol-knuckle', name: 'Furnace Knuckle', kind: 'melee', power: 2800, range: [1, 1], postMove: true, hit: 15, tags: ['fist'], seq: 'tpl-melee-rush' }),
      weapon({ id: 'vol-bellows', name: 'Bellows Flame', kind: 'ranged', power: 2600, range: [1, 3], postMove: true, hit: 10, en: 15, tags: ['beam', 'fire'], seq: 'tpl-beam', adapt: BEAM }),
      weapon({ id: 'vol-hammer', name: 'Forge Hammer', kind: 'melee', power: 3600, range: [1, 2], postMove: true, hit: 10, crit: 15, en: 20, fervor: 105, tags: ['fist', 'hammer'], seq: 'tpl-heavy-smash', tier: 'heavy' }),
      weapon({ id: 'vol-crucible', name: 'Crucible Fall', kind: 'melee', power: 5200, range: [1, 2], postMove: true, hit: 20, crit: 20, en: 60, fervor: 130, tags: ['hammer', 'fire', 'pierce'], seq: 'crucible-fall', tier: 'signature', adapt: ALL_A }),
      anvilCross('halyard'),
    ],
  }),
  machine({
    id: 'galvan', name: 'Galvan-Rush', series: 'B', size: 'L', heightM: 40, art: 'galvan',
    hp: 6600, en: 190, armor: 1300, mobility: 80, targeting: 42, move: 6, adapt: A('C', 'A', 'C', 'A'),
    blurb: "One of the seven Titans. The coils on its shoulders generate electricity, and it overwhelms its enemies with sheer speed.",
    weapons: [
      weapon({ id: 'gal-jab', name: 'Volt Jab', kind: 'melee', power: 2500, range: [1, 1], postMove: true, hit: 25, tags: ['fist', 'lightning'], seq: 'tpl-melee-rush' }),
      weapon({ id: 'gal-arc', name: 'Arc Caster', kind: 'ranged', power: 2700, range: [2, 5], postMove: false, hit: 15, en: 15, tags: ['beam', 'lightning'], seq: 'tpl-beam', adapt: BEAM }),
      weapon({ id: 'gal-coil', name: 'Coil Breaker', kind: 'melee', power: 3400, range: [1, 1], postMove: true, hit: 15, crit: 25, en: 25, fervor: 110, tags: ['fist', 'lightning'], seq: 'tpl-heavy-smash', tier: 'heavy' }),
      weapon({ id: 'gal-rush', name: 'Thousand-Volt Rush', kind: 'melee', power: 4800, range: [1, 2], postMove: true, hit: 25, crit: 20, en: 55, fervor: 125, tags: ['fist', 'lightning', 'pierce'], seq: 'thousand-volt-rush', tier: 'signature', adapt: ALL_A }),
    ],
  }),
  // ---------- the Astral world ----------
  machine({
    id: 'chimera', name: 'Astral-Chimera', series: 'C', size: 'M', heightM: 24, art: 'chimera',
    hp: 4800, en: 200, armor: 1050, mobility: 110, targeting: 45, move: 7, flying: true, adapt: A('S', 'A', 'C', 'A'),
    abilities: [{ kind: 'barrier', name: 'Astral Veil', threshold: 1400, en: 15 }, { kind: 'regenEn', pct: 10 }],
    blurb: "A machine from the Astral world, piloted by Seren. It flies without thrusters and fights with a spear and bladed feathers. The principles behind it are unknown.",
    weapons: [
      weapon({ id: 'chi-feather', name: 'Blade Feathers', kind: 'ranged', power: 2300, range: [1, 4], postMove: true, hit: 20, en: 10, tags: ['missile', 'blade'], seq: 'tpl-missile-swarm' }),
      weapon({ id: 'chi-spear', name: 'Astral Spear', kind: 'melee', power: 3000, range: [1, 2], postMove: true, hit: 20, crit: 20, en: 15, tags: ['blade'], seq: 'tpl-blade-dash', tier: 'heavy', adapt: ALL_A }),
      weapon({ id: 'chi-rend', name: 'Constellation Rend', kind: 'melee', power: 4600, range: [1, 3], postMove: true, hit: 30, crit: 25, en: 50, fervor: 120, tags: ['blade', 'star', 'pierce'], seq: 'constellation-rend', tier: 'signature', adapt: ALL_A }),
    ],
  }),
  // ---------- the Vesper League ----------
  machine({
    id: 'lancet', name: 'Lancet', series: 'A', size: 'M', heightM: 17, art: 'lancet',
    hp: 4200, en: 100, armor: 900, mobility: 80, targeting: 30, move: 5,
    blurb: "The Vesper League's mass-produced main machine. It carries a rifle and a heat blade and is deployed in large numbers.",
    weapons: [
      weapon({ id: 'lan-rifle', name: 'Line Rifle', kind: 'ranged', power: 2200, range: [1, 4], postMove: true, hit: 25, ammo: 8, tags: ['solid'], seq: 'tpl-rifle' }),
      weapon({ id: 'lan-blade', name: 'Heat Blade', kind: 'melee', power: 2300, range: [1, 1], postMove: true, hit: 20, tags: ['blade'], seq: 'tpl-blade-dash' }),
    ],
  }),
  machine({
    id: 'ballast', name: 'Ballast', series: 'A', size: 'M', heightM: 18, art: 'ballast',
    hp: 5200, en: 110, armor: 1200, mobility: 55, targeting: 35, move: 4,
    blurb: "A Vesper League artillery machine. It is slow, but its long-range mortar is a serious threat.",
    weapons: [
      weapon({ id: 'bal-mortar', name: 'Siege Mortar', kind: 'ranged', power: 3000, range: [3, 7], postMove: false, hit: 10, ammo: 6, tags: ['solid'], seq: 'tpl-heavy-cannon', tier: 'heavy', adapt: A('C', 'A', 'B', 'A') }),
      weapon({ id: 'bal-sidearm', name: 'Sidearm', kind: 'ranged', power: 1800, range: [1, 2], postMove: true, hit: 20, ammo: 10, tags: ['solid'], seq: 'tpl-rifle' }),
    ],
  }),
  machine({
    id: 'wasp', name: 'Wasp', series: 'A', size: 'S', heightM: 12, art: 'wasp',
    hp: 3000, en: 90, armor: 700, mobility: 110, targeting: 35, move: 7, flying: true, adapt: A('A', 'B', 'D', 'A'),
    blurb: "A Vesper League attack flyer. It is fast but lightly armored, and always attacks in groups.",
    weapons: [
      weapon({ id: 'wsp-missile', name: 'Micro-Missiles', kind: 'ranged', power: 2100, range: [1, 4], postMove: true, hit: 20, ammo: 6, tags: ['missile'], seq: 'tpl-missile-swarm' }),
      weapon({ id: 'wsp-gun', name: 'Chin Gun', kind: 'ranged', power: 1500, range: [1, 2], postMove: true, hit: 25, tags: ['solid'], seq: 'tpl-burst' }),
    ],
  }),
  // ---------- hired and worse ----------
  machine({
    id: 'quake', name: 'Titan-Quake', series: 'X', size: 'L', heightM: 44, art: 'quake',
    hp: 23500, en: 200, armor: 1650, mobility: 50, targeting: 35, move: 4, adapt: A('C', 'S', 'C', 'B'),
    abilities: [{ kind: 'regenEn', pct: 10 }],
    blurb: "One of the seven Titans, stolen from the shrine by Gorr Maddock and modified for destruction. It boasts tremendous strength and thick armor.",
    weapons: [
      weapon({ id: 'qk-drill', name: 'Shoulder Drill', kind: 'melee', power: 2600, range: [1, 1], postMove: true, hit: 10, tags: ['fist', 'drill'], seq: 'tpl-melee-rush' }),
      weapon({ id: 'qk-rocks', name: 'Rockfall Volley', kind: 'ranged', power: 3000, range: [2, 5], postMove: false, hit: 5, ammo: 6, tags: ['solid'], seq: 'tpl-heavy-cannon', tier: 'heavy' }),
      weapon({ id: 'qk-hammer', name: 'Bedrock Hammer', kind: 'melee', power: 3300, range: [1, 2], postMove: true, hit: 10, crit: 10, en: 20, fervor: 105, tags: ['fist', 'hammer'], seq: 'tpl-heavy-smash', tier: 'heavy' }),
    ],
  }),
  machine({
    id: 'phantom', name: 'Astral-Phantom', series: 'C', size: 'M', heightM: 23, art: 'phantom',
    hp: 30000, en: 220, armor: 1150, mobility: 90, targeting: 50, move: 7, flying: true, adapt: A('S', 'A', 'C', 'A'),
    abilities: [{ kind: 'barrier', name: 'Umbral Veil', threshold: 1300, en: 15 }, { kind: 'regenEn', pct: 10 }],
    blurb: "A machine from the Astral world, piloted by Noct. It resembles the Astral-Chimera and wields twin blades and crescent rings. It conceals itself behind the Umbral Veil.",
    weapons: [
      weapon({ id: 'ph-rings', name: 'Crescent Rings', kind: 'ranged', power: 2550, range: [1, 5], postMove: true, hit: 20, en: 10, tags: ['blade', 'missile'], seq: 'tpl-missile-swarm' }),
      weapon({ id: 'ph-fangs', name: 'Twin Fang Blades', kind: 'melee', power: 3000, range: [1, 1], postMove: true, hit: 25, crit: 25, tags: ['blade'], seq: 'tpl-melee-rush', tier: 'heavy', adapt: ALL_A }),
      weapon({ id: 'ph-eclipse', name: 'Eclipse Waltz', kind: 'melee', power: 4000, range: [1, 2], postMove: true, hit: 30, crit: 25, en: 50, fervor: 115, tags: ['blade', 'pierce'], seq: 'eclipse-waltz', tier: 'signature', adapt: ALL_A }),
    ],
  }),
  machine({
    id: 'shard', name: 'Shard', series: 'D', size: 'S', heightM: 10, art: 'shard',
    hp: 3400, en: 120, armor: 950, mobility: 95, targeting: 40, move: 6, flying: true, adapt: ALL_A,
    blurb: "An unmanned machine that looks like black glass. They appeared around the shrine when the signal was answered. No pilot has ever been found inside one.",
    weapons: [
      weapon({ id: 'sh-lance', name: 'Glass Lance', kind: 'ranged', power: 2400, range: [1, 4], postMove: true, hit: 20, tags: ['beam', 'glitch'], seq: 'tpl-beam', adapt: BEAM }),
      weapon({ id: 'sh-sever', name: 'Sever', kind: 'melee', power: 2400, range: [1, 1], postMove: true, hit: 20, crit: 10, tags: ['blade', 'glitch'], seq: 'tpl-blade-dash', adapt: ALL_A }),
    ],
  }),
  machine({
    id: 'drago', name: 'Drago-Volcanus', series: 'B', size: 'L', heightM: 52, art: 'drago',
    hp: 22000, en: 300, armor: 1300, mobility: 60, targeting: 42, move: 5, adapt: A('B', 'S', 'B', 'A'),
    abilities: [{ kind: 'regenEn', pct: 10 }, { kind: 'regenHp', pct: 2 }],
    blurb: "The seventh Titan, long believed to be missing from its pedestal. It awoke when the signal was answered, under the control of something from beyond the gate.",
    weapons: [
      weapon({ id: 'dr-claw', name: 'Magma Claw', kind: 'melee', power: 2800, range: [1, 1], postMove: true, hit: 20, tags: ['fist', 'fire'], seq: 'tpl-melee-rush' }),
      weapon({ id: 'dr-breath', name: 'Caldera Breath', kind: 'ranged', power: 3000, range: [1, 5], postMove: true, hit: 15, en: 20, tags: ['beam', 'fire'], seq: 'tpl-beam', tier: 'heavy', adapt: BEAM }),
      weapon({ id: 'dr-mace', name: 'Meteor Mace', kind: 'melee', power: 3700, range: [1, 2], postMove: true, hit: 15, crit: 15, en: 30, fervor: 110, tags: ['fist', 'hammer', 'fire'], seq: 'tpl-heavy-smash', tier: 'heavy' }),
      weapon({ id: 'dr-nova', name: 'Eruption Nova', kind: 'ranged', power: 3100, range: [1, 3], postMove: false, hit: 25, en: 60, fervor: 125, tags: ['fire'], area: { shape: 'burst', size: 1, width: 1, friendlyFire: false }, seq: 'tpl-area-barrage', tier: 'heavy', adapt: ALL_A }),
    ],
  }),
].map((m) => [m.id, m]));
