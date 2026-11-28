import { autoPlayer, enemyPolicy } from '../../src/ai/index';
import { engine } from '../../src/engine/index';
import { DATA as data } from '../../src/data/index';
import { playGame } from '../harness';
import { mkCtx } from '../../src/engine/core';
import { spawnPlacement } from '../../src/engine/spawn';
const q = engine.query;
let campaign = engine.newCampaign(data, 1);
const starts: Record<string, any> = {};
for (const stage of data.stages) {
  campaign = { ...campaign, stageIndex: data.stages.indexOf(stage) };
  starts[stage.id] = campaign;
  const r = playGame(data, campaign, stage.id, campaign.roster.map((x) => x.unit), { player: autoPlayer, enemy: enemyPolicy }, { invariants: false });
  campaign = engine.finishStage(data, { ...r.state, over: 'win' });
}
const only = process.argv[2];
for (const stage of data.stages) {
  if (only && stage.id !== only) continue;
  const camp = starts[stage.id];
  console.log(`== ${stage.id} pilot levels`, Object.entries(camp.pilots).map(([k, v]: any) => `${k}:${v.level}`).join(' '));
  const { state } = engine.startStage(data, camp, stage.id, camp.roster.map((x: any) => x.unit));
  const c = { ...mkCtx(data, state), out: [], post: [] } as any;
  const spawn = stage.events.flatMap((e) => e.effects.flatMap((f: any) => (f.kind === 'spawn' ? f.units : []))).filter((p: any) => p.side === 'enemy');
  const seen = new Set<string>();
  const foeIds: string[] = [];
  for (const p of [...stage.placements.filter((p) => p.side === 'enemy'), ...spawn]) {
    const key = p.machine + '@' + p.level + (p.boss ? 'B' : '');
    if (seen.has(key)) continue; seen.add(key);
    const u = spawnPlacement(c, { ...p, unit: 'T-' + key });
    foeIds.push(u.id);
  }
  const foes = state.units.filter((u) => foeIds.includes(u.id));
  const players = state.units.filter((u) => u.side === 'player' && u.dockedIn === null || u.side==='player');
  // for ep2/ep3 allies spawned by events (chimera) when absent from the start
  const evAllies = stage.events.flatMap((e) => e.effects.flatMap((f: any) => (f.kind === 'spawn' ? f.units : []))).filter((p: any) => p.side === 'player' && !state.units.some((u) => u.id === p.unit));
  for (const p of evAllies) spawnPlacement(c, p);
  const P = state.units.filter((u) => u.side === 'player');
  const f = (a: string, w: string, t: string, o = {}) => q.forecast(data, state, a, w, t, o).attack;
  console.log('PLAYER -> ENEMY   (hit% / dmg / hits-to-kill @ nominal)');
  for (const u of P) {
    const m = data.machines[u.machine]!;
    const line: string[] = [];
    for (const w of m.weapons) {
      const cells = foes.map((t) => { const a = f(u.id, w.id, t.id); const mh = data.machines[t.machine]!.hp; return `${t.machine.slice(0, 3)}${a.hit}/${a.damage}/${(t.hp / Math.max(1, a.damage)).toFixed(1)}`; });
      line.push(`${w.id}[${w.tier[0]}]: ${cells.join(' ')}`);
    }
    console.log(`${u.id} lv${u.level} hp${u.hp} fv${u.fervor}\n   ` + line.join('\n   '));
  }
  console.log('ENEMY -> PLAYER   (hit% / dmg / % of hp)');
  for (const t of foes) {
    const m = data.machines[t.machine]!;
    const cells = P.map((u) => {
      let best = { d: 0, h: 0, w: '' };
      for (const w of m.weapons) { const a = f(t.id, w.id, u.id); if (a.damage * a.hit > best.d * best.h) best = { d: a.damage, h: a.hit, w: w.id }; }
      return `${u.id.slice(0, 3)}:${best.h}%/${best.d}(${Math.round(100 * best.d / u.hp)}%)`;
    });
    console.log(`${t.id} lv${t.level} hp${t.hp}: ${cells.join('  ')}`);
  }
}
