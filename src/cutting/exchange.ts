// Synthesises an ExchangeResult and unit snapshots for the cutting room and the scene tests.
// This is a stand-in for the engine's output with plausible numbers; it decides nothing for the game.
import type { Beat, Env, GameData, Id, MachineDef, Side, WeaponDef } from '../engine/types';
import type { PlayOptions, SceneRequest, SceneUnit } from '../scene/director';
import { SEQUENCES } from '../scene/sequences/index';

export interface CutSpec {
  data: GameData;
  att: Id; def: Id;
  /** Weapon id on the attacker, or empty to pick by seq. */
  weapon?: string;
  seq?: string;
  outcome: Beat['outcome'];
  kill: boolean; crit: boolean;
  /** Which side the attacker stands on. */
  side?: Side;
  env?: Env; space?: boolean;
  backdrop?: string;
  length: 'full' | 'short'; reducedFlash: boolean; shake?: number;
  seed?: number;
  counter?: boolean;
  /** Extra struck units for an area weapon. */
  areaCount?: number;
  /** A supporting attacker machine id. */
  support?: Id;
  /** A covering defender machine id. */
  cover?: Id;
}

export function pickWeapon(m: MachineDef, seq?: string, weapon?: string): WeaponDef {
  const byId = weapon ? m.weapons.find((w) => w.id === weapon) : undefined;
  if (byId) return byId;
  const bySeq = seq ? m.weapons.find((w) => w.seq === seq) : undefined;
  if (bySeq) return bySeq;
  const base = m.weapons[0];
  if (!base) throw new Error(`machine ${m.id} has no weapons`);
  if (!seq) return base;
  // the attacker has no weapon with that sequence: borrow the first weapon, dressed for the template
  const tier = SEQUENCES[seq]?.tier === 'heavy' ? 'heavy' : 'standard';
  const tags = seq.includes('beam') ? ['beam'] : seq.includes('missile') || seq.includes('area') ? ['missile'] : seq.includes('blade') ? ['blade'] : seq.includes('melee') || seq.includes('smash') ? ['fist'] : ['solid'];
  const kind = seq.includes('melee') || seq.includes('smash') || seq.includes('blade') ? 'melee' : 'ranged';
  return { ...base, seq, tier, tags, kind, ...(seq.includes('area') ? { area: { shape: 'burst', size: 1, width: 1, friendlyFire: false } } : {}) };
}

export function makeRequest(s: CutSpec): { req: SceneRequest; weapon: WeaponDef; seq: string } {
  const D = s.data;
  const am = D.machines[s.att], dm = D.machines[s.def];
  if (!am || !dm) throw new Error('cutting room: unknown machine');
  const attSide: Side = s.side ?? 'player';
  const defSide: Side = attSide === 'player' ? 'enemy' : 'player';
  // machine -> pilot (and sub-pilots) from the roster, the stage placements and spawn effects
  const crewOf = new Map<Id, { pilot: Id; subPilots: Id[] }>();
  for (const r of D.startRoster) crewOf.set(r.machine, { pilot: r.pilot, subPilots: r.subPilots ?? [] });
  for (const st of D.stages) {
    const pls = [...st.placements, ...st.events.flatMap((e) => e.effects.flatMap((f) => (f.kind === 'spawn' ? f.units : [])))];
    for (const pl of pls) if (!crewOf.has(pl.machine) && D.pilots[pl.pilot]) crewOf.set(pl.machine, { pilot: pl.pilot, subPilots: pl.subPilots ?? [] });
  }
  const KNOWN: Record<string, string> = {
    halyard: 'ines', goliath: 'dov', longwake: 'odile', volcanic: 'kell', galvan: 'vivi', chimera: 'seren', quake: 'gorr',
    phantom: 'noct', drago: 'seventh', lancet: 'regular', ballast: 'regular', wasp: 'regular', shard: 'unsung',
    'dev-tensor': 'dev-ines', 'dev-bellwether': 'dev-tomo', 'dev-reedspear': 'dev-sel', 'dev-kestrel': 'dev-grunt', 'dev-hollow': 'dev-null', 'dev-meridian': 'dev-cap',
  };
  const pilotOf = (m: MachineDef): { pilot: Id; subPilots: Id[] } => {
    const k = KNOWN[m.id];
    if (k && D.pilots[k]) return { pilot: k, subPilots: crewOf.get(m.id)?.subPilots ?? (m.id === 'longwake' ? ['tam', 'sorrel'].filter((x) => D.pilots[x]) : []) };
    const c = crewOf.get(m.id);
    if (c) return c;
    const ps = Object.values(D.pilots);
    return { pilot: ps.find((p) => p.series === m.series)?.id ?? ps[0]?.id ?? 'pilot', subPilots: [] };
  };
  const env: Env = s.space ? 'space' : (s.env ?? 'ground');
  const unit = (id: Id, m: MachineDef, side: Side, hpFrac = 1): SceneUnit => ({
    id, side, machine: m.id, pilot: pilotOf(m).pilot, subPilots: pilotOf(m).subPilots, hp: Math.round(m.hp * hpFrac), maxHp: m.hp, en: m.en, maxEn: m.en,
    fervor: 110, level: 10, env: m.flying && env === 'ground' ? 'air' : env, terrain: 'plain',
  });
  const units: Record<Id, SceneUnit> = { A: unit('A', am, attSide), D: unit('D', dm, defSide, 0.82) };
  const weapon = pickWeapon(am, s.seq, s.weapon);
  const seq = s.seq ?? weapon.seq;
  const D0 = units.D as SceneUnit;
  const mkBeat = (actor: Id, target: Id, kind: Beat['kind'], w: WeaponDef, outcome: Beat['outcome'], kill: boolean, crit: boolean, hpBefore: number, maxHp: number): Beat => {
    const hitting = outcome === 'hit' || outcome === 'guarded';
    const base = Math.round((w.tier === 'heavy' ? 0.34 : 0.22) * maxHp * (crit ? 1.5 : 1) * (outcome === 'guarded' ? 0.5 : 1));
    const damage = !hitting ? 0 : kill ? hpBefore : Math.min(hpBefore - 1, base);
    return {
      kind, actor, partners: [], weapon: w.id, target, coverFor: null, response: 'none', outcome, crit: crit && hitting, hitChance: 75,
      damage, hpBefore, hpAfter: hpBefore - damage, maxHp, destroyed: kill && hitting, retreated: false,
      fervor: [{ unit: actor, before: 110, after: 112 }], xp: 0, credits: 0,
    };
  };
  const beats: Beat[] = [];
  const first = mkBeat('A', 'D', 'attack', weapon, s.outcome, s.kill, s.crit, D0.hp, D0.maxHp);
  if (s.cover && D.machines[s.cover]) {
    const cm = D.machines[s.cover] as MachineDef;
    units.C = unit('C', cm, defSide, 1);
    const cb = mkBeat('A', 'C', 'attack', weapon, s.outcome === 'miss' ? 'miss' : s.outcome, false, s.crit, cm.hp, cm.hp);
    beats.push({ ...cb, coverFor: 'D' });
  } else beats.push(first);
  // combination partners stand on the attacker's side
  if (weapon.combo && beats[0]) {
    weapon.combo.partners.forEach((mid, i) => {
      const pm = D.machines[mid];
      if (!pm || mid === am.id) return;
      const id = `P${i}`;
      units[id] = unit(id, pm, attSide);
      beats[0]?.partners.push(id);
    });
  }
  if (s.support && D.machines[s.support] && !weapon.area) {
    const sm = D.machines[s.support] as MachineDef;
    units.S = unit('S', sm, attSide);
    const tgt = beats[0]?.coverFor ? 'C' : 'D';
    const before = beats[0]?.hpAfter ?? D0.hp;
    const sw = sm.weapons[0] as WeaponDef;
    if (before > 0 && !beats[0]?.destroyed) beats.push(mkBeat('S', tgt, 'support', sw, 'hit', false, false, before, (units[tgt] as SceneUnit).maxHp));
  }
  if (weapon.area) {
    const n = s.areaCount ?? 3;
    for (let i = 0; i < n; i++) {
      const id = `X${i}`;
      const xm = dm;
      units[id] = unit(id, xm, defSide, 0.7);
      beats.push(mkBeat('A', id, 'attack', weapon, i === 1 ? 'miss' : 'hit', i === 2, false, (units[id] as SceneUnit).hp, xm.hp));
    }
  }
  const lastOnD = [...beats].reverse().find((x) => x.target === 'D');
  if (s.counter && !(lastOnD?.destroyed) && !weapon.area) {
    const cw = dm.weapons.find((x) => x.kind === 'ranged') ?? (dm.weapons[0] as WeaponDef);
    const A0 = units.A as SceneUnit;
    beats.push(mkBeat('D', 'A', 'counter', cw, 'hit', false, false, A0.hp, A0.maxHp));
  }
  const options: PlayOptions = { length: s.length, reducedFlash: s.reducedFlash, shake: s.shake ?? 1 };
  return {
    req: {
      data: D, exchange: { attacker: 'A', defender: beats[0]?.target === 'C' ? 'D' : 'D', beats, area: !!weapon.area }, units,
      backdrop: s.backdrop ?? (s.space ? 'space' : 'plains'), env: s.space ? 'space' : 'earth', seed: s.seed ?? 1, options,
    },
    weapon, seq,
  };
}
