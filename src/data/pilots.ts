// Pilots. Stats are level-1 values; growth is added per level. All numbers *(tune)*.
import type { PilotDef, PilotStats } from '../engine/types';

const s = (melee: number, ranged: number, defense: number, skill: number, evade: number, hit: number): PilotStats => ({ melee, ranged, defense, skill, evade, hit });
const STEADY = s(1.5, 1.5, 1.5, 1.5, 1.5, 1.5);

type P = Omit<PilotDef, 'growth' | 'resolveGrowth' | 'skills' | 'startFervor' | 'voice'> & Partial<PilotDef>;
const pilot = (p: P): PilotDef => ({ growth: STEADY, resolveGrowth: 3, skills: [], startFervor: 100, voice: p.id, ...p });

export const PILOTS: Record<string, PilotDef> = Object.fromEntries([
  // ---------- the Longwake ----------
  pilot({
    id: 'ines', name: 'Ines Maro', callsign: 'Plumb', series: 'A', portrait: 'ines', theme: 'theme-ines',
    base: s(135, 150, 115, 150, 160, 150), growth: s(1.5, 2, 1, 2, 2, 2), resolveBase: 60,
    commands: [{ id: 'lock', level: 1 }, { id: 'hustle', level: 1 }, { id: 'slip', level: 3 }, { id: 'surge', level: 5 }, { id: 'tempo', level: 9 }],
    skills: [{ id: 'supportAttack', rank: 1 }, { id: 'prevail', rank: 1 }],
    temper: { hit: 2, miss: 1, damaged: 1, evade: 3, allyDown: 2, kill: 5 },
    ace: { text: 'Critical chance +15', effect: { kind: 'crit', add: 15 } },
    blurb: 'Test pilot for the Tether authority. Measures everything twice, including people. Dry as a filed report.',
  }),
  pilot({
    id: 'dov', name: 'Dov Brannik', callsign: 'Ballast', series: 'A', portrait: 'dov', theme: 'theme-longwake',
    base: s(120, 155, 140, 135, 105, 150), growth: s(1, 2, 2, 1.5, 1, 2), resolveBase: 55,
    commands: [{ id: 'brace', level: 1 }, { id: 'lock', level: 1 }, { id: 'read', level: 3 }, { id: 'surge', level: 6 }, { id: 'windfall', level: 8 }],
    skills: [{ id: 'supportAttack', rank: 2 }, { id: 'supportDefend', rank: 1 }, { id: 'gunfight', rank: 1 }],
    temper: { hit: 2, miss: 0, damaged: 2, evade: 1, allyDown: 3, kill: 4 },
    ace: { text: 'Damage dealt +10%', effect: { kind: 'damage', pct: 10 } },
    blurb: 'Twenty years of escort work and one pension he keeps not collecting. Covers the kids. Complains about it.',
  }),
  pilot({
    id: 'odile', name: 'Odile Verhane', callsign: 'Longwake Actual', series: 'A', portrait: 'odile', theme: 'theme-longwake',
    base: s(100, 140, 150, 150, 90, 145), growth: s(1, 1.5, 2, 2, 1, 1.5), resolveBase: 70, resolveGrowth: 4,
    commands: [{ id: 'rally', level: 1 }, { id: 'brace', level: 1 }, { id: 'windfall', level: 3 }, { id: 'lock', level: 5 }],
    skills: [{ id: 'supportDefend', rank: 1 }, { id: 'resolveSaver', rank: 1 }],
    temper: { hit: 2, miss: 1, damaged: 2, evade: 1, allyDown: 4, kill: 3 },
    ace: { text: 'Resolve costs -20%', effect: { kind: 'resolveCost', pct: 20 } },
    blurb: 'Captain of a tug that became a carrier in one afternoon. Has not raised her voice yet. The crew dreads the day.',
  }),
  pilot({
    id: 'tam', name: 'Tam Quill', callsign: 'Helm', series: 'A', portrait: 'tam', theme: 'theme-longwake',
    base: s(90, 110, 110, 130, 140, 120), resolveBase: 40,
    commands: [{ id: 'hustle', level: 1 }, { id: 'slip', level: 1 }, { id: 'secondWind', level: 6 }],
    temper: { hit: 1, miss: 1, damaged: 1, evade: 2, allyDown: 2, kill: 2 },
    ace: { text: 'Resolve costs -10%', effect: { kind: 'resolveCost', pct: 10 } },
    blurb: 'Flies four hundred metres of hull like a courier skiff. Apologises to the ship when it scrapes.',
  }),
  pilot({
    id: 'sorrel', name: 'Sorrel Pike', callsign: 'Guns', series: 'A', portrait: 'sorrel', theme: 'theme-longwake',
    base: s(90, 140, 100, 140, 100, 150), resolveBase: 45,
    commands: [{ id: 'lock', level: 1 }, { id: 'read', level: 1 }, { id: 'surge', level: 5 }],
    temper: { hit: 2, miss: 1, damaged: 1, evade: 1, allyDown: 2, kill: 3 },
    ace: { text: 'Critical chance +10', effect: { kind: 'crit', add: 10 } },
    blurb: 'Gunnery. Was a cargo loader last month. Reads the keel gun manual aloud while aiming it.',
  }),
  // ---------- the Titans ----------
  pilot({
    id: 'kell', name: 'Kell Ardent', callsign: 'Forge', series: 'B', portrait: 'kell', theme: 'theme-kell',
    base: s(165, 120, 150, 130, 100, 135), growth: s(2.5, 1, 2, 1.5, 1, 1.5), resolveBase: 50, startFervor: 105,
    commands: [{ id: 'surge', level: 1 }, { id: 'secondWind', level: 1 }, { id: 'brace', level: 3 }, { id: 'lock', level: 5 }, { id: 'tempo', level: 10 }],
    skills: [{ id: 'infight', rank: 1 }, { id: 'prevail', rank: 1 }],
    temper: { hit: 3, miss: 1, damaged: 3, evade: 1, allyDown: 5, kill: 6 },
    ace: { text: 'Starting Fervor +10', effect: { kind: 'fervorStart', add: 10 } },
    blurb: 'Bearer of Titan-Volcanic. Announces every attack by name because, he says, the hammer deserves to know.',
  }),
  pilot({
    id: 'vivi', name: 'Vivi Sparrow', callsign: 'Coil', series: 'B', portrait: 'vivi', theme: 'theme-vivi',
    base: s(155, 130, 125, 145, 130, 145), growth: s(2, 1.5, 1.5, 2, 1.5, 2), resolveBase: 55,
    commands: [{ id: 'hustle', level: 1 }, { id: 'lock', level: 1 }, { id: 'slip', level: 4 }, { id: 'surge', level: 6 }, { id: 'rally', level: 8 }],
    skills: [{ id: 'infight', rank: 1 }, { id: 'counter', rank: 1 }, { id: 'supportAttack', rank: 1 }],
    temper: { hit: 3, miss: 2, damaged: 1, evade: 2, allyDown: 3, kill: 5 },
    ace: { text: 'Critical chance +15', effect: { kind: 'crit', add: 15 } },
    blurb: 'Bearer of Galvan-Rush. Talks faster than she punches, which is saying something. Keeps score. Out loud.',
  }),
  // ---------- the Astral world ----------
  pilot({
    id: 'seren', name: 'Seren Vael', callsign: 'Chimera', series: 'C', portrait: 'seren', theme: 'theme-seren',
    base: s(150, 150, 115, 160, 165, 155), growth: s(2, 2, 1, 2, 2, 2), resolveBase: 65, resolveGrowth: 4,
    commands: [{ id: 'slip', level: 1 }, { id: 'mend', level: 1 }, { id: 'lock', level: 3 }, { id: 'read', level: 5 }, { id: 'surge', level: 7 }],
    skills: [{ id: 'prevail', rank: 1 }, { id: 'counter', rank: 1 }],
    temper: { hit: 2, miss: 1, damaged: 2, evade: 2, allyDown: 4, kill: 4 },
    ace: { text: 'Resolve costs -15%', effect: { kind: 'resolveCost', pct: 15 } },
    blurb: 'Came through a door in the sky after her brother. Speaks rarely and exactly. Has never seen rain before this week.',
  }),
  // ---------- the other side ----------
  pilot({
    id: 'regular', name: 'League Regular', callsign: 'Vesper', series: 'A', portrait: 'regular', theme: 'theme-league',
    base: s(115, 120, 100, 100, 110, 125), growth: s(1.5, 1.5, 1.5, 1.5, 1.5, 1.5), resolveBase: 20,
    commands: [{ id: 'lock', level: 6 }],
    temper: { hit: 1, miss: 0, damaged: 1, evade: 1, allyDown: 1, kill: 2 },
    ace: { text: 'None', effect: { kind: 'crit', add: 0 } },
    blurb: 'A line pilot of the Vesper League. Paid on time, which is more than the surface ever managed.',
  }),
  pilot({
    id: 'gorr', name: 'Gorr Maddock', callsign: 'Quake', series: 'X', portrait: 'gorr', theme: 'theme-boss',
    base: s(140, 125, 145, 130, 85, 140), growth: s(2, 1, 2, 1.5, 1, 1.5), resolveBase: 30, startFervor: 105,
    commands: [{ id: 'brace', level: 1 }, { id: 'surge', level: 1 }, { id: 'lock', level: 1 }],
    skills: [{ id: 'infight', rank: 1 }, { id: 'prevail', rank: 1 }],
    temper: { hit: 3, miss: 1, damaged: 2, evade: 1, allyDown: 1, kill: 5 },
    ace: { text: 'None', effect: { kind: 'crit', add: 0 } },
    blurb: 'Demolition contractor. Took a Titan frame as payment once and never gave it back. Bills by the building.',
  }),
  pilot({
    id: 'noct', name: 'Noct Vael', callsign: 'Phantom', series: 'C', portrait: 'noct', theme: 'theme-noct',
    base: s(165, 150, 120, 170, 130, 160), growth: s(2, 2, 1, 2, 2, 2), resolveBase: 80, startFervor: 105,
    commands: [{ id: 'lock', level: 1 }, { id: 'slip', level: 1 }, { id: 'surge', level: 1 }],
    skills: [{ id: 'counter', rank: 1 }, { id: 'prevail', rank: 1 }],
    temper: { hit: 3, miss: 1, damaged: 2, evade: 3, allyDown: 0, kill: 5 },
    ace: { text: 'None', effect: { kind: 'crit', add: 0 } },
    blurb: 'Seren\'s brother. Left the Astral world first and found the League waiting. Polite, patient, and done explaining.',
  }),
  pilot({
    id: 'unsung', name: 'Unsung', callsign: '', series: 'D', portrait: 'unsung', theme: 'theme-unsung',
    base: s(130, 135, 110, 120, 125, 135), resolveBase: 0,
    commands: [],
    temper: { hit: 1, miss: 1, damaged: 1, evade: 1, allyDown: 0, kill: 1 },
    ace: { text: 'None', effect: { kind: 'crit', add: 0 } },
    blurb: 'No pilot has been found in any wreck. The name comes from the sound they make on the radio: a choir, missing its tune.',
  }),
  pilot({
    id: 'seventh', name: 'The Seventh', callsign: '', series: 'B', portrait: 'seventh', theme: 'theme-boss',
    base: s(145, 135, 140, 150, 100, 150), growth: s(2, 2, 2, 1.5, 1, 1.5), resolveBase: 60, startFervor: 110,
    commands: [{ id: 'surge', level: 1 }, { id: 'brace', level: 1 }, { id: 'lock', level: 1 }],
    skills: [{ id: 'infight', rank: 1 }, { id: 'prevail', rank: 1 }, { id: 'limitBreak', rank: 1 }],
    temper: { hit: 3, miss: 1, damaged: 3, evade: 1, allyDown: 0, kill: 6 },
    ace: { text: 'None', effect: { kind: 'crit', add: 0 } },
    blurb: 'Whoever bore Drago-Volcanus is long gone. Something else answers when it is hailed.',
  }),
].map((p) => [p.id, p]));
