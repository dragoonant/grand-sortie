// npm run bench:ai [-- --games 100]
// The scoring policy controls one side, randomPolicy the other; then the reverse. Gate: scoring wins >= 95% on the fixture.
import { enemyPolicy, randomPolicy } from '../src/ai/index';
import { engine } from '../src/engine/index';
import { arg, loadData, mulberry, playGame } from './harness';
import type { Side } from '../src/engine/types';

const games = arg('games', 100);
const loaded = await loadData(true);
if (!loaded) process.exit(1);
const { data, deploy } = loaded;
let ok = true;
for (const stage of data.stages) {
  for (const smart of ['player', 'enemy'] as Side[]) {
    let wins = 0;
    let fails = 0;
    let turns = 0;
    for (let g = 0; g < games; g++) {
      const rand = mulberry(1000 + g);
      const campaign = engine.newCampaign(data, 500 + g);
      const rnd = (d: typeof data, s: Parameters<typeof randomPolicy>[1]) => randomPolicy(d, s, rand);
      const r = playGame(data, campaign, stage.id, deploy, smart === 'player' ? { player: enemyPolicy, enemy: rnd } : { player: rnd, enemy: enemyPolicy }, { maxTurns: 30, invariants: false });
      if (r.failure) fails++;
      turns += r.turns;
      if ((smart === 'player' && r.over === 'win') || (smart === 'enemy' && r.over === 'lose')) wins++;
    }
    const pct = 100 * wins / games;
    console.log(`${stage.id}: scoring policy as ${smart} beats random ${pct.toFixed(0)}% (avg turns ${(turns / games).toFixed(1)}, failures ${fails})`);
    if (pct < 95 || fails) ok = false;
  }
}
console.log(ok ? 'bench: PASS (>= 95%)' : 'bench: FAIL');
process.exit(ok ? 0 : 1);
