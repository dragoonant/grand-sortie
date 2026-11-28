import { autoPlayer, enemyPolicy } from '../../src/ai/index';
import { engine } from '../../src/engine/index';
import { DATA as data } from '../../src/data/index';
import { arg } from '../harness';
const stageId = process.argv[2]!;
const games = arg('games', 20);
const tally: Record<string, number> = {};
for (let g = 0; g < games; g++) {
  let campaign = engine.newCampaign(data, 1 + g);
  // progress campaign to the stage by forced wins
  for (const st of data.stages) {
    if (st.id === stageId) break;
    campaign = { ...campaign, stageIndex: data.stages.indexOf(st) };
    let { state } = engine.startStage(data, campaign, st.id, campaign.roster.map((r) => r.unit));
    let n = 0; while (!state.over && state.turn < 40 && n++ < 6000) { const r = engine.step(data, state, (state.toAct === 'player' ? autoPlayer : enemyPolicy)(data, state)); if (!r.ok) throw 1; state = r.state; }
    campaign = engine.finishStage(data, { ...state, over: 'win' });
  }
  campaign = { ...campaign, stageIndex: data.stages.findIndex((s) => s.id === stageId) };
  let { state } = engine.startStage(data, campaign, stageId, campaign.roster.map((r) => r.unit));
  let n = 0;
  while (!state.over && state.turn < 40 && n++ < 6000) {
    const a = (state.toAct === 'player' ? autoPlayer : enemyPolicy)(data, state);
    const r = engine.step(data, state, a); if (!r.ok) throw new Error(r.reason);
    for (const e of r.events) if (e.t === 'exchange') for (const b of e.result.beats) if (b.destroyed) {
      const victim = b.target; const k = `T${state.turn} ${victim} killed by ${b.actor}(${b.weapon})`;
      if (state.units.find((u) => u.id === victim)?.side === 'player') { const kk = `${victim} by ${b.actor.replace(/e[0-9]-/,"")}`; tally[kk] = (tally[kk] ?? 0) + 1; }
      void k;
    }
    state = r.state;
  }
}
console.log(Object.entries(tally).sort((a, b) => b[1] - a[1]));
