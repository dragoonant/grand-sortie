// npm run validate:data: referential integrity of the real DATA. Exit code 1 with a readable list on failure.
import { DATA } from '../src/data/index';
import type { Cond, GameData, Id, Placement, StageEffect } from '../src/engine/types';

const errors: string[] = [];
const err = (m: string) => errors.push(m);
const d: GameData = DATA;

function checkCond(where: string, c: Cond, ids: Set<Id>, flags: Set<string>): void {
  switch (c.kind) {
    case 'unitDown': case 'unitGone': case 'hpBelowPct':
      if (!ids.has(c.unit)) err(`${where}: condition ${c.kind} names unknown unit "${c.unit}"`);
      break;
    case 'anyPlayerDown': for (const u of c.units) if (!ids.has(u)) err(`${where}: anyPlayerDown names unknown unit "${u}"`); break;
    case 'unitAt': if (c.unit !== 'anyPlayer' && !ids.has(c.unit)) err(`${where}: unitAt names unknown unit "${c.unit}"`); break;
    case 'flag': if (!flags.has(c.flag)) err(`${where}: flag "${c.flag}" is never set`); break;
    case 'not': checkCond(where, c.cond, ids, flags); break;
    case 'all': case 'any': for (const x of c.conds) checkCond(where, x, ids, flags); break;
    default: break;
  }
}

function checkPlacement(where: string, p: Placement, stage: GameData['stages'][number], rosterIds: Set<Id>, seen: Map<string, Id>): void {
  const roster = p.side === 'player' && rosterIds.has(p.unit);
  if (!roster) {
    if (!d.machines[p.machine]) err(`${where}: unit "${p.unit}" uses unknown machine "${p.machine}"`);
    if (!d.pilots[p.pilot]) err(`${where}: unit "${p.unit}" uses unknown pilot "${p.pilot}"`);
    for (const s of p.subPilots ?? []) if (!d.pilots[s]) err(`${where}: unit "${p.unit}" uses unknown sub-pilot "${s}"`);
  }
  const { x, y } = p.pos;
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= stage.width || y >= stage.height) { err(`${where}: unit "${p.unit}" is off the map at ${x},${y}`); return; }
  if (p.docked) return;
  const t = d.terrain[stage.terrain[y]?.[x] as keyof typeof d.terrain];
  const m = d.machines[p.machine] ?? d.machines[d.startRoster.find((r) => r.unit === p.unit)?.machine ?? ''];
  if (!t) err(`${where}: unit "${p.unit}" stands on unknown terrain`);
  else if (t.blocksAir || (!m?.flying && stage.env !== 'space' && t.moveCost >= 99)) err(`${where}: unit "${p.unit}" is placed on impassable ${t.id} at ${x},${y}`);
  const k = `${x},${y}`;
  if (seen.has(k)) err(`${where}: units "${p.unit}" and "${seen.get(k)}" are stacked at ${k}`);
  seen.set(k, p.unit);
}

const rosterIds = new Set(d.startRoster.map((r) => r.unit));
// Units that join through a joinRoster event are roster members for every later stage.
const rosterAt = (stageIdx: number): Set<Id> => {
  const ids = new Set(rosterIds);
  for (const st of d.stages.slice(0, stageIdx)) for (const ev of st.events) for (const e of ev.effects) if (e.kind === 'joinRoster') ids.add(e.unit);
  return ids;
};
for (const r of d.startRoster) {
  if (!d.machines[r.machine]) err(`startRoster ${r.unit}: unknown machine "${r.machine}"`);
  if (!d.pilots[r.pilot]) err(`startRoster ${r.unit}: unknown pilot "${r.pilot}"`);
  for (const s of r.subPilots ?? []) if (!d.pilots[s]) err(`startRoster ${r.unit}: unknown sub-pilot "${s}"`);
}
if (!d.startRoster.length) err('startRoster is empty');

for (const [id, m] of Object.entries(d.machines)) {
  if (m.id !== id) err(`machine key "${id}" differs from its id "${m.id}"`);
  if (!m.weapons.length) err(`machine ${id} has no weapons`);
  for (const w of m.weapons) {
    if (!w.seq || !w.seq.trim()) err(`weapon ${id}/${w.id} has an empty seq`);
    if (w.range[0] > w.range[1]) err(`weapon ${id}/${w.id} has an inverted range`);
    for (const p of w.combo?.partners ?? []) if (!d.machines[p]) err(`weapon ${id}/${w.id}: combo partner "${p}" is not a machine`);
    if (w.area && w.area.shape === 'line' && ![1, 3].includes(w.area.width)) err(`weapon ${id}/${w.id}: line width must be 1 or 3`);
  }
}
for (const [id, p] of Object.entries(d.pilots)) {
  if (p.id !== id) err(`pilot key "${id}" differs from its id "${p.id}"`);
  for (const c of p.commands) if (!d.commands[c.id]) err(`pilot ${id}: unknown command "${c.id}"`);
  for (const s of p.skills) if (!d.skills[s.id]) err(`pilot ${id}: unknown skill "${s.id}"`);
}
d.stages.forEach((s, stageIdx) => {
  const where = `stage ${s.id}`;
  if (s.terrain.length !== s.height) err(`${where}: terrain has ${s.terrain.length} rows, height is ${s.height}`);
  s.terrain.forEach((row, y) => {
    if (row.length !== s.width) err(`${where}: terrain row ${y} has ${row.length} tiles, width is ${s.width}`);
    row.forEach((t, x) => { if (!d.terrain[t]) err(`${where}: unknown terrain "${t}" at ${x},${y}`); });
  });
  if (s.elevation.length !== s.height || s.elevation.some((r) => r.length !== s.width)) err(`${where}: elevation grid does not match ${s.width}x${s.height}`);
  if (!s.intro || typeof s.intro !== 'string' || !s.intro.trim()) err(`${where}: intro is empty`);
  if (!s.outro || typeof s.outro !== 'string' || !s.outro.trim()) err(`${where}: outro is empty`);
  const ids = new Set<Id>();
  const seen = new Map<string, Id>();
  for (const p of s.placements) { ids.add(p.unit); checkPlacement(where, p, s, rosterAt(stageIdx), seen); }
  for (const r of d.startRoster) ids.add(r.unit);
  for (const r of rosterAt(stageIdx)) ids.add(r);
  const flags = new Set<string>();
  const spawned: Placement[] = [];
  const walk = (e: StageEffect) => {
    if (e.kind === 'spawn') for (const p of e.units) { ids.add(p.unit); spawned.push(p); }
    if (e.kind === 'setFlag') flags.add(e.flag);
  };
  for (const ev of s.events) for (const e of ev.effects) walk(e);
  const dummySeen = new Map<string, Id>();
  for (const p of spawned) checkPlacement(`${where} spawn`, p, s, rosterAt(stageIdx), dummySeen);
  for (const ev of s.events) {
    checkCond(`${where} event ${ev.id}`, ev.when, ids, flags);
    for (const e of ev.effects) {
      if (e.kind === 'grantPart' && !d.parts[e.part]) err(`${where} event ${ev.id}: unknown part "${e.part}"`);
      if ((e.kind === 'removeUnit' || e.kind === 'joinRoster') && !ids.has(e.unit)) err(`${where} event ${ev.id}: ${e.kind} names unknown unit "${e.unit}"`);
      if (e.kind === 'objective') { if (e.win) checkCond(`${where} event ${ev.id}`, e.win, ids, flags); if (e.lose) checkCond(`${where} event ${ev.id}`, e.lose, ids, flags); }
    }
  }
  checkCond(`${where} win`, s.win, ids, flags);
  checkCond(`${where} lose`, s.lose, ids, flags);
  checkCond(`${where} ace`, s.ace.cond, ids, flags);
  for (const p of s.rewards.parts) if (!d.parts[p]) err(`${where}: reward part "${p}" does not exist`);
  for (const u of s.deploy.required) if (!rosterAt(stageIdx).has(u)) err(`${where}: required deploy unit "${u}" is not in the roster at this point`);
  const seenT = new Set<string>();
  for (const t of s.deploy.tiles) {
    if (t.x < 0 || t.y < 0 || t.x >= s.width || t.y >= s.height) { err(`${where}: deploy tile ${t.x},${t.y} is off the map`); continue; }
    const terr = d.terrain[s.terrain[t.y]![t.x]!];
    if (terr && (terr.blocksAir || terr.moveCost >= 99)) err(`${where}: deploy tile ${t.x},${t.y} is impassable (${terr.id})`);
    const k = `${t.x},${t.y}`;
    if (seenT.has(k)) err(`${where}: deploy tile ${k} listed twice`);
    seenT.add(k);
    const occ = s.placements.find((p) => p.pos.x === t.x && p.pos.y === t.y && !p.docked && !(p.side === 'player' && rosterAt(stageIdx).has(p.unit)));
    if (occ) err(`${where}: deploy tile ${k} is occupied by placement "${occ.unit}"`);
  }
  if (s.deploy.tiles.length < Math.min(s.deploy.max, d.startRoster.length)) err(`${where}: only ${s.deploy.tiles.length} deploy tiles for up to ${s.deploy.max} units`);
});

if (errors.length) {
  console.log(`validate:data found ${errors.length} problem(s):`);
  for (const e of errors) console.log(` - ${e}`);
  process.exit(1);
}
console.log(`validate:data ok: ${Object.keys(d.machines).length} machines, ${Object.keys(d.pilots).length} pilots, ${d.stages.length} stages`);
