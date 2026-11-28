import { autoPlayer, enemyPolicy } from '../../src/ai/index';
import { engine } from '../../src/engine/index';
import { DATA as data } from '../../src/data/index';
let campaign = engine.newCampaign(data, 1);
campaign = { ...campaign, stageIndex: 1 };
let { state } = engine.startStage(data, campaign, 'ep2', campaign.roster.map((r) => r.unit));
while (!state.over && state.turn < 12) {
  const a = (state.toAct === 'player' ? autoPlayer : enemyPolicy)(data, state);
  const r = engine.step(data, state, a); if (!r.ok) throw new Error(r.reason); state = r.state;
}
const q = engine.query;
for (const w of data.machines.phantom!.weapons) { const f = q.forecast(data, state, 'phantom', w.id, 'longwake'); console.log('ph->lw', w.id, f.attack.hit, f.attack.damage, f.counter && [f.counter.weapon, f.counter.hit, f.counter.damage]); }
for (const w of data.machines.longwake!.weapons) { try { const f = q.forecast(data, state, 'longwake', w.id, 'phantom'); console.log('lw->ph', w.id, f.attack.hit, f.attack.damage, f.attack.barrier); } catch (e) { console.log(w.id, String(e)); } }
console.log(engine.legalActions(data, state).filter((a: any) => a.unit === 'phantom' || a.unit==='longwake').map((a) => JSON.stringify(a)).slice(0, 30));
for (const u of state.units) console.log(u.id, JSON.stringify(u.effects), u.fervor, u.en, u.done, u.moved);
const f = q.forecast(data, state, 'longwake', 'lw-turrets', 'phantom'); console.log(JSON.stringify(f.attack.breakdown));
