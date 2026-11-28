import { autoPlayer, enemyPolicy } from '../../src/ai/index';
import { engine } from '../../src/engine/index';
import { DATA as data } from '../../src/data/index';
import { arg } from '../harness';
const stageId = process.argv[2]!;
const seed = arg('seed', 1);
const maxTurn = arg('turns', 10);
let campaign = engine.newCampaign(data, seed);
campaign = { ...campaign, stageIndex: data.stages.findIndex((s) => s.id === stageId) };
if (stageId !== 'ep1') {
  // add the joined allies
  for (const id of ['volcanic', 'galvan', 'chimera']) {
    const m = data.machines[id]!;
    void m;
  }
}
let { state } = engine.startStage(data, campaign, stageId, campaign.roster.map((r) => r.unit));
let n = 0;
let lastTurn = 0, lastPhase = '';
const show = () => {
  console.log(`--- turn ${state.turn} ${state.phase}`);
  for (const u of state.units) if (u.gone === 'no') console.log(`  ${u.side[0]} ${u.id.padEnd(9)} ${u.dockedIn ? 'docked' : `(${u.pos.x},${u.pos.y})`.padEnd(7)} hp ${u.hp}/${data.machines[u.machine]!.hp} fv ${u.fervor} res ${Object.values(u.resolve).join('/')}`);
};
while (!state.over && state.turn <= maxTurn && n++ < 5000) {
  if (state.turn !== lastTurn || state.phase !== lastPhase) { lastTurn = state.turn; lastPhase = state.phase; show(); }
  const a = (state.toAct === 'player' ? autoPlayer : enemyPolicy)(data, state);
  const r = engine.step(data, state, a);
  if (!r.ok) throw new Error(r.reason);
  if (a.t !== 'endPhase' && a.t !== 'respond') console.log(`    ${state.toAct[0]} ${JSON.stringify(a)}`);
  for (const e of r.events) if (e.t === 'exchange') for (const b of e.result.beats) console.log(`      beat ${b.kind} ${b.actor}->${b.target} ${b.weapon} ${b.outcome} dmg ${b.damage} hp ${b.hpBefore}->${b.hpAfter}${b.destroyed ? ' DESTROYED' : ''}`);
  state = r.state;
}
console.log('over', state.over, 'turn', state.turn);
