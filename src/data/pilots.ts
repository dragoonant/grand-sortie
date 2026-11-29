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
    blurb: "A test pilot with the Tether Authority, assigned to the Halyard-07. Serious and hardworking, she knows her machine better than anyone, but she had never seen combat before the attack on the port.",
  }),
  pilot({
    id: 'dov', name: 'Dov Brannik', callsign: 'Ballast', series: 'A', portrait: 'dov', theme: 'theme-longwake',
    base: s(120, 155, 140, 135, 105, 150), growth: s(1, 2, 2, 1.5, 1, 2), resolveBase: 55,
    commands: [{ id: 'brace', level: 1 }, { id: 'lock', level: 1 }, { id: 'read', level: 3 }, { id: 'surge', level: 6 }, { id: 'windfall', level: 8 }],
    skills: [{ id: 'supportAttack', rank: 2 }, { id: 'supportDefend', rank: 1 }, { id: 'gunfight', rank: 1 }],
    temper: { hit: 2, miss: 0, damaged: 2, evade: 1, allyDown: 3, kill: 4 },
    ace: { text: 'Damage dealt +10%', effect: { kind: 'damage', pct: 10 } },
    blurb: "A veteran escort pilot with twenty years of experience, known to the crew as the Chief. He is gruff and likes to tease the younger pilots, but he always puts himself between them and danger.",
  }),
  pilot({
    id: 'odile', name: 'Odile Verhane', callsign: 'Longwake Actual', series: 'A', portrait: 'odile', theme: 'theme-longwake',
    base: s(100, 140, 150, 150, 90, 145), growth: s(1, 1.5, 2, 2, 1, 1.5), resolveBase: 70, resolveGrowth: 4,
    commands: [{ id: 'rally', level: 1 }, { id: 'brace', level: 1 }, { id: 'windfall', level: 3 }, { id: 'lock', level: 5 }],
    skills: [{ id: 'supportDefend', rank: 1 }, { id: 'resolveSaver', rank: 1 }],
    temper: { hit: 2, miss: 1, damaged: 2, evade: 1, allyDown: 4, kill: 3 },
    ace: { text: 'Resolve costs -20%', effect: { kind: 'resolveCost', pct: 20 } },
    blurb: "Captain of the Longwake. She stays calm under any circumstances and has the complete trust of her crew. She took command of the defense when the port had no one else to turn to.",
  }),
  pilot({
    id: 'tam', name: 'Tam Quill', callsign: 'Helm', series: 'A', portrait: 'tam', theme: 'theme-longwake',
    base: s(90, 110, 110, 130, 140, 120), resolveBase: 40,
    commands: [{ id: 'hustle', level: 1 }, { id: 'slip', level: 1 }, { id: 'secondWind', level: 6 }],
    temper: { hit: 1, miss: 1, damaged: 1, evade: 2, allyDown: 2, kill: 2 },
    ace: { text: 'Resolve costs -10%', effect: { kind: 'resolveCost', pct: 10 } },
    blurb: "Helmsman of the Longwake. A nervous young man who is quick to panic, but his hands stay steady on the controls when it counts.",
  }),
  pilot({
    id: 'sorrel', name: 'Sorrel Pike', callsign: 'Guns', series: 'A', portrait: 'sorrel', theme: 'theme-longwake',
    base: s(90, 140, 100, 140, 100, 150), resolveBase: 45,
    commands: [{ id: 'lock', level: 1 }, { id: 'read', level: 1 }, { id: 'surge', level: 5 }],
    temper: { hit: 2, miss: 1, damaged: 1, evade: 1, allyDown: 2, kill: 3 },
    ace: { text: 'Critical chance +10', effect: { kind: 'crit', add: 10 } },
    blurb: "The Longwake's operator and gunnery officer. Quick and precise, she is always the first to report a new contact.",
  }),
  // ---------- the Titans ----------
  pilot({
    id: 'kell', name: 'Kell Ardent', callsign: 'Forge', series: 'B', portrait: 'kell', theme: 'theme-kell',
    base: s(165, 120, 150, 130, 100, 135), growth: s(2.5, 1, 2, 1.5, 1, 1.5), resolveBase: 50, startFervor: 105,
    commands: [{ id: 'surge', level: 1 }, { id: 'secondWind', level: 1 }, { id: 'brace', level: 3 }, { id: 'lock', level: 5 }, { id: 'tempo', level: 10 }],
    skills: [{ id: 'infight', rank: 1 }, { id: 'prevail', rank: 1 }],
    temper: { hit: 3, miss: 1, damaged: 3, evade: 1, allyDown: 5, kill: 6 },
    ace: { text: 'Starting Fervor +10', effect: { kind: 'fervorStart', add: 10 } },
    blurb: "The Bearer of Titan-Volcanic, raised at the Shrine of the Seven. Hot-blooded and straightforward, he acts before he thinks and calls out the name of every attack. He cannot forgive anyone who misuses a Titan.",
  }),
  pilot({
    id: 'vivi', name: 'Vivi Sparrow', callsign: 'Coil', series: 'B', portrait: 'vivi', theme: 'theme-vivi',
    base: s(155, 130, 125, 145, 130, 145), growth: s(2, 1.5, 1.5, 2, 1.5, 2), resolveBase: 55,
    commands: [{ id: 'hustle', level: 1 }, { id: 'lock', level: 1 }, { id: 'slip', level: 4 }, { id: 'surge', level: 6 }, { id: 'rally', level: 8 }],
    skills: [{ id: 'infight', rank: 1 }, { id: 'counter', rank: 1 }, { id: 'supportAttack', rank: 1 }],
    temper: { hit: 3, miss: 2, damaged: 1, evade: 2, allyDown: 3, kill: 5 },
    ace: { text: 'Critical chance +15', effect: { kind: 'crit', add: 15 } },
    blurb: "The Bearer of Galvan-Rush and Kell's childhood friend. She is always scolding him for rushing in, though she hates to lose just as much as he does.",
  }),
  // ---------- the Astral world ----------
  pilot({
    id: 'seren', name: 'Seren Vael', callsign: 'Chimera', series: 'C', portrait: 'seren', theme: 'theme-seren',
    base: s(150, 150, 115, 160, 165, 155), growth: s(2, 2, 1, 2, 2, 2), resolveBase: 65, resolveGrowth: 4,
    commands: [{ id: 'slip', level: 1 }, { id: 'mend', level: 1 }, { id: 'lock', level: 3 }, { id: 'read', level: 5 }, { id: 'surge', level: 7 }],
    skills: [{ id: 'prevail', rank: 1 }, { id: 'counter', rank: 1 }],
    temper: { hit: 2, miss: 1, damaged: 2, evade: 2, allyDown: 4, kill: 4 },
    ace: { text: 'Resolve costs -15%', effect: { kind: 'resolveCost', pct: 15 } },
    blurb: "A young woman who came through the gate from the Astral world in pursuit of her brother, Noct. She is calm and courteous, and determined to stop him no matter the cost.",
  }),
  // ---------- the other side ----------
  pilot({
    id: 'regular', name: 'League Regular', callsign: 'Vesper', series: 'A', portrait: 'regular', theme: 'theme-league',
    base: s(115, 120, 100, 100, 110, 125), growth: s(1.5, 1.5, 1.5, 1.5, 1.5, 1.5), resolveBase: 20,
    commands: [{ id: 'lock', level: 6 }],
    temper: { hit: 1, miss: 0, damaged: 1, evade: 1, allyDown: 1, kill: 2 },
    ace: { text: 'None', effect: { kind: 'crit', add: 0 } },
    blurb: "A regular pilot of the Vesper League's forces.",
  }),
  pilot({
    id: 'gorr', name: 'Gorr Maddock', callsign: 'Quake', series: 'X', portrait: 'gorr', theme: 'theme-boss',
    base: s(140, 125, 145, 130, 85, 140), growth: s(2, 1, 2, 1.5, 1, 1.5), resolveBase: 30, startFervor: 105,
    commands: [{ id: 'brace', level: 1 }, { id: 'surge', level: 1 }, { id: 'lock', level: 1 }],
    skills: [{ id: 'infight', rank: 1 }, { id: 'prevail', rank: 1 }],
    temper: { hit: 3, miss: 1, damaged: 2, evade: 1, allyDown: 1, kill: 5 },
    ace: { text: 'None', effect: { kind: 'crit', add: 0 } },
    blurb: "A mercenary who stole Titan-Quake from the Shrine of the Seven and hired himself out to the Vesper League. Loud and greedy, he loves to boast about his machine's power.",
  }),
  pilot({
    id: 'noct', name: 'Noct Vael', callsign: 'Phantom', series: 'C', portrait: 'noct', theme: 'theme-noct',
    base: s(165, 150, 120, 170, 130, 160), growth: s(2, 2, 1, 2, 2, 2), resolveBase: 80, startFervor: 105,
    commands: [{ id: 'lock', level: 1 }, { id: 'slip', level: 1 }, { id: 'surge', level: 1 }],
    skills: [{ id: 'counter', rank: 1 }, { id: 'prevail', rank: 1 }],
    temper: { hit: 3, miss: 1, damaged: 2, evade: 3, allyDown: 0, kill: 5 },
    ace: { text: 'None', effect: { kind: 'crit', add: 0 } },
    blurb: "Seren's elder brother, who came through the gate before her. Cold and composed, he seeks to open the gate that the signal has reached. His true goal is unknown.",
  }),
  pilot({
    id: 'unsung', name: 'Unsung', callsign: '', series: 'D', portrait: 'unsung', theme: 'theme-unsung',
    base: s(130, 135, 110, 120, 125, 135), resolveBase: 0,
    commands: [],
    temper: { hit: 1, miss: 1, damaged: 1, evade: 1, allyDown: 0, kill: 1 },
    ace: { text: 'None', effect: { kind: 'crit', add: 0 } },
    blurb: "Unmanned machines that appeared when the signal was answered. The name comes from the sound they give off over the radio, like singing without a melody.",
  }),
  pilot({
    id: 'seventh', name: 'The Seventh', callsign: '', series: 'B', portrait: 'seventh', theme: 'theme-boss',
    base: s(145, 135, 140, 150, 100, 150), growth: s(2, 2, 2, 1.5, 1, 1.5), resolveBase: 60, startFervor: 110,
    commands: [{ id: 'surge', level: 1 }, { id: 'brace', level: 1 }, { id: 'lock', level: 1 }],
    skills: [{ id: 'infight', rank: 1 }, { id: 'prevail', rank: 1 }, { id: 'limitBreak', rank: 1 }],
    temper: { hit: 3, miss: 1, damaged: 3, evade: 1, allyDown: 0, kill: 6 },
    ace: { text: 'None', effect: { kind: 'crit', add: 0 } },
    blurb: "The will that has taken hold of Drago-Volcanus. It came from beyond the gate, and speaks only in fragments.",
  }),
].map((p) => [p.id, p]));
