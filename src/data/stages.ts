// The three episodes of the playtest. Maps are drawn as rows of characters, top row first.
import type { Cond, Placement, Pos, StageDef, TerrainId } from '../engine/types';

const KEY: Record<string, TerrainId> = {
  '.': 'plain', r: 'road', f: 'forest', c: 'city', x: 'ruin', m: 'mountain', w: 'water', b: 'base', '#': 'wall', s: 'space', d: 'debris',
};
const HEIGHT: Partial<Record<TerrainId, number>> = { mountain: 2, wall: 3, city: 1, ruin: 1 };

function grid(rows: string[]): { terrain: TerrainId[][]; elevation: number[][]; width: number; height: number } {
  const width = rows[0]!.length;
  const terrain = rows.map((row, y) => {
    if (row.length !== width) throw new Error(`map row ${y} is ${row.length} wide, expected ${width}`);
    return [...row].map((ch) => {
      const id = KEY[ch];
      if (!id) throw new Error(`unknown map character ${ch}`);
      return id;
    });
  });
  const elevation = terrain.map((row) => row.map((id) => HEIGHT[id] ?? 0));
  return { terrain, elevation, width, height: rows.length };
}

const p = (x: number, y: number): Pos => ({ x, y });
const foe = (unit: string, machine: string, x: number, y: number, level: number, ai: Placement['ai'] = 'advance', extra: Partial<Placement> = {}): Placement =>
  ({ unit, side: 'enemy', machine, pilot: machine === 'shard' ? 'unsung' : 'regular', pos: p(x, y), level, upgrades: 0, ai, ...extra });
const ally = (unit: string, pilot: string, x: number, y: number, extra: Partial<Placement> = {}): Placement =>
  ({ unit, side: 'player', machine: unit, pilot, pos: p(x, y), ...extra });
const LONGWAKE = (x: number, y: number): Placement => ally('longwake', 'odile', x, y, { subPilots: ['tam', 'sorrel'] });
const not = (cond: Cond): Cond => ({ kind: 'not', cond });

// ---------- Episode 1 ----------
const ep1 = grid([
  'wwww..ff....mmmm',
  'www...ff..c..mmm',
  'ww.b..r...cc..mm',
  'ww.b..r....c...m',
  'w..bbrrrrr......',
  'w....r...rr..f..',
  'w.c..r..x.rrrr..',
  '..cc.r..xx...r..',
  '..c..rr......r.f',
  '......r..ff..rff',
  'ww....r..ff..r..',
  'www...r......r..',
]);

const EP1: StageDef = {
  id: 'ep1', episode: 1, title: 'Sortie at Low Tide', env: 'earth', backdrop: 'port', ...ep1,
  placements: [
    LONGWAKE(3, 3),
    ally('halyard', 'ines', 3, 3, { docked: true }),
    ally('goliath', 'dov', 3, 3, { docked: true }),
    foe('e1-l1', 'lancet', 10, 4, 1),
    foe('e1-l2', 'lancet', 11, 6, 1),
    foe('e1-l3', 'lancet', 12, 8, 1),
    foe('e1-l4', 'lancet', 12, 3, 2),
    foe('e1-b1', 'ballast', 13, 5, 2, 'hold'),
  ],
  deploy: { required: ['longwake', 'halyard', 'goliath'], max: 3, tiles: [p(4, 3), p(4, 5), p(3, 5), p(5, 4)] },
  win: { kind: 'unitDown', unit: 'quake' },
  lose: { kind: 'unitDown', unit: 'longwake' },
  objectiveText: 'Break the raid on the anchor port.',
  loseText: 'The Longwake is destroyed.',
  ace: { text: 'Bring down Titan-Quake before turn 8.', cond: not({ kind: 'turnReached', turn: 8 }) },
  events: [
    {
      id: 'ep1-reinforce',
      when: { kind: 'any', conds: [{ kind: 'turnReached', turn: 3 }, { kind: 'allEnemiesDown' }] },
      effects: [
        { kind: 'spawn', units: [
          foe('quake', 'quake', 14, 6, 4, 'advance', { pilot: 'gorr', boss: true }),
          foe('e1-w1', 'wasp', 13, 2, 2, 'target-carrier'),
          foe('e1-w2', 'wasp', 14, 10, 2, 'target-carrier'),
        ] },
        { kind: 'setFlag', flag: 'quake-here' },
        { kind: 'story', scene: 'ep1-quake' },
        { kind: 'objective', text: 'Bring down Titan-Quake.' },
      ],
    },
    {
      id: 'ep1-titans',
      when: { kind: 'all', conds: [{ kind: 'flag', flag: 'quake-here' }, { kind: 'any', conds: [{ kind: 'turnReached', turn: 4 }, { kind: 'hpBelowPct', unit: 'longwake', pct: 60 }] }] },
      effects: [
        { kind: 'spawn', units: [ally('volcanic', 'kell', 7, 1), ally('galvan', 'vivi', 7, 10)] },
        { kind: 'joinRoster', unit: 'volcanic' },
        { kind: 'joinRoster', unit: 'galvan' },
        { kind: 'fervor', side: 'player', add: 5 },
        { kind: 'story', scene: 'ep1-titans' },
      ],
    },
  ],
  intro: 'ep1-intro', outro: 'ep1-outro',
  music: { player: 'bed-sortie', enemy: 'bed-threat' },
  rewards: { credits: 12000, parts: ['scope', 'booster'] },
};

// ---------- Episode 2 ----------
const ep2 = grid([
  'cc.c..r..ww..cc.cc',
  'c..c..r..ww..c...c',
  '...rrrrrrrrrrrr...',
  '.c.r..c..ww..cr.c.',
  '.c.r.cc..ww.ccr.c.',
  '...r..x..ww...r...',
  'bb.r.....ww..xr.ff',
  'bb.rrrrrrrrrrrr.ff',
  '...r..c..ww...r...',
  '.c.r.cc..ww.c.r.c.',
  '.c.r..c..ww.ccr.c.',
  '...rrrrrrrrrrrr...',
  'c..c..r..ww..c...c',
  'cc.c..r..ww..cc.cc',
]);
const EP2_PLAYERS = ['halyard', 'goliath', 'volcanic', 'galvan', 'chimera'];

const EP2: StageDef = {
  id: 'ep2', episode: 2, title: 'A Phantom over Tether City', env: 'earth', backdrop: 'city', ...ep2,
  placements: [
    LONGWAKE(1, 6),
    ally('halyard', 'ines', 3, 6),
    ally('goliath', 'dov', 2, 7),
    ally('volcanic', 'kell', 3, 7),
    ally('galvan', 'vivi', 2, 5),
    foe('e2-l1', 'lancet', 8, 2, 3),
    foe('e2-l2', 'lancet', 8, 7, 3),
    foe('e2-l3', 'lancet', 8, 11, 3),
    foe('e2-l4', 'lancet', 12, 4, 4),
    foe('e2-l5', 'lancet', 12, 9, 4),
    foe('e2-b1', 'ballast', 13, 6, 4, 'hold'),
    foe('e2-b2', 'ballast', 15, 3, 3, 'hold'),
    foe('e2-w1', 'wasp', 11, 1, 3, 'target-carrier'),
    foe('e2-w2', 'wasp', 11, 12, 3, 'target-carrier'),
    foe('e2-w3', 'wasp', 14, 7, 4),
  ],
  deploy: { required: ['longwake', 'halyard', 'goliath', 'volcanic', 'galvan'], max: 5, tiles: [p(2, 5), p(2, 7), p(3, 6), p(3, 7), p(2, 8), p(3, 5)] },
  win: { kind: 'unitGone', unit: 'phantom' },
  lose: { kind: 'unitDown', unit: 'longwake' },
  objectiveText: 'Hold the west bank. Drive off whatever is leading them.',
  loseText: 'The Longwake is destroyed.',
  ace: { text: 'Win without losing a machine.', cond: not({ kind: 'anyPlayerDown', units: EP2_PLAYERS }) },
  events: [
    {
      id: 'ep2-phantom', when: { kind: 'turnReached', turn: 2 }, atPhaseStart: 'enemy',
      effects: [
        { kind: 'spawn', units: [foe('phantom', 'phantom', 15, 7, 7, 'advance', { pilot: 'noct', boss: true, retreatAtPct: 35 })] },
        { kind: 'story', scene: 'ep2-phantom' },
        { kind: 'objective', text: 'Drive off Astral-Phantom.' },
      ],
    },
    {
      id: 'ep2-chimera', when: { kind: 'turnReached', turn: 3 }, atPhaseStart: 'player',
      effects: [
        { kind: 'spawn', units: [ally('chimera', 'seren', 8, 5)] },
        { kind: 'joinRoster', unit: 'chimera' },
        { kind: 'story', scene: 'ep2-chimera' },
      ],
    },
    {
      id: 'ep2-secret',
      when: { kind: 'all', conds: [{ kind: 'hpBelowPct', unit: 'phantom', pct: 60 }, not({ kind: 'turnReached', turn: 6 })] },
      effects: [{ kind: 'grantPart', part: 'umbral' }, { kind: 'story', scene: 'ep2-secret' }],
    },
  ],
  intro: 'ep2-intro', outro: 'ep2-outro',
  music: { player: 'bed-city', enemy: 'bed-threat' },
  rewards: { credits: 15000, parts: ['servo', 'cell'] },
};

// ---------- Episode 3 ----------
const ep3 = grid([
  'mmmmmmmmm..mmmmmmmmm',
  'mmm.....x..x.....mmm',
  'mm...ff......ff...mm',
  'm...ff...xx...ff...m',
  'm.......x##x.......m',
  '..r....x#..#x....r..',
  '..r...x..........r..',
  'bbrrrrrrrrrrrrrrrr..',
  '..r...x..........r..',
  '..r....x#..#x....r..',
  'm.......x##x.......m',
  'm...ff...xx...ff...m',
  'mm...ff......ff...mm',
  'mmm.....x..x.....mmm',
]);

const EP3: StageDef = {
  id: 'ep3', episode: 3, title: 'What Answered the Signal', env: 'earth', backdrop: 'caldera', ...ep3,
  placements: [
    LONGWAKE(1, 7),
    ally('halyard', 'ines', 3, 6),
    ally('goliath', 'dov', 2, 8),
    ally('volcanic', 'kell', 3, 7),
    ally('galvan', 'vivi', 3, 8),
    ally('chimera', 'seren', 2, 6),
    foe('e3-s1', 'shard', 7, 3, 6),
    foe('e3-s2', 'shard', 7, 11, 6),
    foe('e3-s3', 'shard', 12, 2, 7),
    foe('e3-s4', 'shard', 12, 12, 7),
    foe('e3-s5', 'shard', 15, 5, 7),
    foe('e3-s6', 'shard', 15, 9, 7),
    foe('drago', 'drago', 13, 7, 9, 'guardian', { pilot: 'seventh', boss: true }),
  ],
  deploy: { required: ['longwake', 'halyard', 'goliath', 'volcanic', 'galvan', 'chimera'], max: 6, tiles: [p(3, 6), p(2, 8), p(3, 7), p(3, 8), p(2, 6), p(2, 7)] },
  win: { kind: 'unitDown', unit: 'drago' },
  lose: { kind: 'unitDown', unit: 'longwake' },
  objectiveText: 'Reach the shrine in the caldera. Stop the seventh Titan.',
  loseText: 'The Longwake is destroyed.',
  ace: { text: 'Bring down Drago-Volcanus before turn 8.', cond: not({ kind: 'turnReached', turn: 8 }) },
  events: [
    {
      id: 'ep3-wave', when: { kind: 'turnReached', turn: 4 }, atPhaseStart: 'enemy',
      effects: [
        { kind: 'spawn', units: [
          foe('e3-s7', 'shard', 9, 0, 7, 'target-carrier'),
          foe('e3-s8', 'shard', 10, 0, 7, 'target-carrier'),
          foe('e3-s9', 'shard', 9, 13, 7, 'target-carrier'),
          foe('e3-s10', 'shard', 10, 13, 7, 'target-carrier'),
          foe('e3-s13', 'shard', 11, 0, 7, 'target-carrier'),
          foe('e3-s14', 'shard', 11, 13, 7, 'target-carrier'),
        ] },
        { kind: 'story', scene: 'ep3-wave' },
      ],
    },
    {
      id: 'ep3-rage', when: { kind: 'hpBelowPct', unit: 'drago', pct: 50 },
      effects: [
        { kind: 'fervor', side: 'enemy', add: 10 },
        { kind: 'spawn', units: [foe('e3-s11', 'shard', 16, 6, 8), foe('e3-s12', 'shard', 16, 8, 8)] },
        { kind: 'story', scene: 'ep3-rage' },
      ],
    },
  ],
  intro: 'ep3-intro', outro: 'ep3-outro',
  music: { player: 'bed-caldera', enemy: 'bed-threat' },
  rewards: { credits: 20000, parts: ['frame'] },
};

export const STAGES: StageDef[] = [EP1, EP2, EP3];
