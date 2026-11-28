// npm run sim -- --games 50 [--fixture] [--seed 1] [--stage ep2] [--verbose]
// autoPlayer (player) vs enemyPolicy over every stage, invariants after every step.
// A lost stage is carried forward as if it had been won (so a later stage always has its full roster); the
// numbers per stage are therefore "this stage with the roster the story gives you", measured independently.
import { autoPlayer, enemyPolicy } from '../src/ai/index';
import { engine } from '../src/engine/index';
import type { CampaignState, Cond, GameData, Id, UpgradeKey } from '../src/engine/types';
import { arg, flag, loadData, playGame } from './harness';

const games = arg('games', 50);
const seed0 = arg('seed', 1);
const onlyIdx = process.argv.indexOf('--stage');
const only = onlyIdx >= 0 ? process.argv[onlyIdx + 1] : null;
const loaded = await loadData(flag('fixture'));
if (!loaded) process.exit(1);
const { data, deploy } = loaded;

interface Row {
  played: number; wins: number; turns: number; winTurns: number; lost: number; lostInWins: number; aceWins: number;
  bossLeft: number; bossLeftPct: number; losses: number; fails: string[]; capped: number; carrierLost: number;
}
const rows = new Map<string, Row>();
let failures = 0;
let lastKey: { turn: number; phase: string } = { turn: 0, phase: '' };

/** What a player does between stages: spend every credit on upgrades (lowest level first, weapons then armor then hull) and fit parts. */
function spend(data: GameData, start: CampaignState): CampaignState {
  if (flag('no-upgrades')) return start;
  let c = start;
  const order = c.roster.map((r) => r.unit).sort((a, b) => Number(a === 'longwake') - Number(b === 'longwake'));
  for (const part of [...c.inventory]) {
    for (const u of order) { const r = engine.intermission.equip(data, c, u, part); if (r.ok) { c = r.campaign; break; } }
  }
  const keys: UpgradeKey[] = ['weapons', 'armor', 'hp'];
  for (;;) {
    let best: { u: Id; k: UpgradeKey; lv: number } | null = null;
    for (const u of order) for (const k of keys) {
      if (u === 'longwake' && k === 'weapons') continue;
      const cost = engine.intermission.upgradeCost(data, c, u, k);
      if (cost === null || cost > c.credits) continue;
      const lv = c.roster.find((r) => r.unit === u)!.upgrades[k];
      if (!best || lv < best.lv) best = { u, k, lv };
    }
    if (!best) break;
    c = engine.intermission.upgrade(data, c, best.u, best.k).campaign;
  }
  return c;
}

function winUnit(c: Cond): Id | null {
  if (c.kind === 'unitDown' || c.kind === 'unitGone') return c.unit;
  return null;
}

for (let g = 0; g < games; g++) {
  let campaign = engine.newCampaign(data, seed0 + g);
  for (const stage of data.stages) {
    campaign = { ...campaign, stageIndex: data.stages.indexOf(stage) };
    const ids = campaign.roster.map((r) => r.unit);
    void deploy;
    const dump = flag('dump') && arg('seed', 1) + 0 >= 0 && arg('dump-seed', -1) === seed0 + g && process.argv.includes(stage.id) && process.argv.indexOf(stage.id) > process.argv.indexOf('--dump');
    const r = playGame(data, campaign, stage.id, ids, { player: autoPlayer, enemy: enemyPolicy }, {
      roundTripEvery: 50,
      onStep: dump ? (before, a, after) => {
        if (before.turn !== lastKey.turn || before.phase !== lastKey.phase) {
          lastKey = { turn: before.turn, phase: before.phase };
          console.log(`--- turn ${before.turn} ${before.phase}`);
          for (const u of before.units) if (u.gone === 'no') console.log(`  ${u.side[0]} ${u.id.padEnd(9)} ${u.dockedIn ? 'docked' : `(${u.pos.x},${u.pos.y})`.padEnd(7)} hp ${u.hp}/${data.machines[u.machine]!.hp} fv ${u.fervor} res ${Object.values(u.resolve).join('/')}`);
        }
        if (a.t !== 'endPhase' && a.t !== 'respond') console.log(`    ${before.toAct[0]} ${JSON.stringify(a)}`);
        void after;
        return null;
      } : undefined,
    });
    const row = rows.get(stage.id) ?? { played: 0, wins: 0, turns: 0, winTurns: 0, lost: 0, lostInWins: 0, aceWins: 0, bossLeft: 0, bossLeftPct: 0, losses: 0, fails: [], capped: 0, carrierLost: 0 };
    rows.set(stage.id, row);
    if (only && stage.id !== only) {
      // still advance the campaign so later stages get the right roster
      const forced = { ...r.state, over: 'win' as const };
      campaign = spend(data, engine.finishStage(data, forced));
      continue;
    }
    row.played++;
    row.turns += r.turns;
    row.lost += r.lost;
    if (r.capped) { row.capped++; if (flag('verbose')) console.log(`  capped: ${stage.id} seed ${seed0 + g}`); }
    if (r.failure) { failures++; row.fails.push(`seed ${seed0 + g} action ${r.failure.index}: ${r.failure.message}`); }
    const bossId = winUnit(stage.win);
    const boss = bossId ? r.state.units.find((u) => u.id === bossId) : undefined;
    if (r.over === 'win') {
      row.wins++;
      row.winTurns += r.turns;
      row.lostInWins += r.lost;
      const next = engine.finishStage(data, r.state);
      if (next.aceObjectives > campaign.aceObjectives) row.aceWins++;
      campaign = spend(data, next);
    } else {
      row.losses++;
      if (boss) {
        const max = data.machines[boss.machine]!.hp;
        row.bossLeft += boss.gone === 'no' ? boss.hp : 0;
        row.bossLeftPct += boss.gone === 'no' ? boss.hp / max : 0;
      } else { row.bossLeft += 0; }
      const car = r.state.units.find((u) => u.id === 'longwake');
      if (car && car.gone !== 'no') row.carrierLost++;
      campaign = spend(data, engine.finishStage(data, { ...r.state, over: 'win' }));
    }
  }
}
console.log(`sim: ${games} games, ${flag('fixture') ? 'fixture' : 'real data'}, seed ${seed0}${only ? `, stage ${only}` : ''}`);
for (const [id, r] of rows) {
  if (!r.played) continue;
  const pct = (x: number, n: number) => (n ? (100 * x / n).toFixed(0) : '-');
  console.log(
    `${id}: win ${pct(r.wins, r.played)}%  avg turns ${(r.turns / r.played).toFixed(1)} (wins ${r.wins ? (r.winTurns / r.wins).toFixed(1) : '-'})  avg units lost ${(r.lost / r.played).toFixed(2)}`
    + `  (in wins ${r.wins ? (r.lostInWins / r.wins).toFixed(2) : '-'})  ace ${pct(r.aceWins, r.wins)}% of wins`
    + `  boss left on loss ${r.losses ? `${Math.round(r.bossLeft / r.losses)} HP / ${(100 * r.bossLeftPct / r.losses).toFixed(0)}%` : '-'}`
    + `  carrier lost in ${r.carrierLost} of ${r.losses} losses  capped ${r.capped}`,
  );
  for (const f of r.fails.slice(0, 5)) console.log(`  INVARIANT FAILURE ${f}`);
}
if (failures) { console.log(`${failures} invariant failure(s)`); process.exit(1); }
console.log('no invariant failures');
