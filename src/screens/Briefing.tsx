import { useMemo } from 'react';
import type { GameData, Id, StageDef } from '../engine/types';
import type { Manifest } from '../assets/manifest';
import { fmt, pad2 } from './hooks';
import { MachinePic } from './MachinePic';

export function Briefing({ stage, data, manifest }: { stage: StageDef | null; data: GameData; manifest: Manifest }) {
  const enemies = useMemo(() => {
    if (!stage) return [];
    const map = new Map<Id, { machine: Id; count: number; boss: boolean; pilots: Set<Id> }>();
    for (const p of stage.placements) {
      if (p.side !== 'enemy') continue;
      const e = map.get(p.machine) ?? { machine: p.machine, count: 0, boss: false, pilots: new Set<Id>() };
      e.count += 1;
      e.boss = e.boss || !!p.boss;
      e.pilots.add(p.pilot);
      map.set(p.machine, e);
    }
    // Spawned reinforcements are not announced; only what is on the map at the start is briefed.
    return [...map.values()].sort((a, b) => Number(b.boss) - Number(a.boss) || b.count - a.count);
  }, [stage]);

  if (!stage) return <p className="int-empty">There is no further episode in the schedule.</p>;
  return (
    <div className="brf">
      <section className="brf-card bracket">
        <p className="int-sub num">EP {pad2(stage.episode)} - {stage.env === 'space' ? 'Space' : 'Earth'} - {stage.width} x {stage.height} tiles - up to {stage.deploy.max} units</p>
        <h2>{stage.title}</h2>
        <h3>Objective</h3>
        <p>{stage.objectiveText}</p>
        <h3 className="lose">Defeat if</h3>
        <p>{stage.loseText}</p>
        <h3 className="ace">Ace objective</h3>
        <p className="ace-text"><span className="star" aria-hidden>{'★'}</span> {stage.ace.text}</p>
        <p className="int-sub num">Reward {fmt(stage.rewards.credits)} cr{stage.rewards.parts.length > 0 ? ` and ${stage.rewards.parts.map((p) => data.parts[p]?.name ?? p).join(', ')}` : ''}</p>
      </section>
      <section className="brf-enemies" aria-label="Enemy types">
        <h3>Known enemy types</h3>
        <ul>
          {enemies.map((e) => {
            const m = data.machines[e.machine];
            return (
              <li key={e.machine} className="brf-enemy bracket">
                <MachinePic machine={m} manifest={manifest} tone="enemy" />
                <div>
                  <p><b>{m?.name ?? e.machine}</b> <span className="num">x{e.count}</span>{e.boss && <span className="brf-boss">Boss</span>}</p>
                  <p className="int-sub num">Size {m?.size} - HP {m ? fmt(m.hp) : '?'} - Move {m?.move}{m?.flying ? ' - Flying' : ''}</p>
                  <p className="int-blurb">{m?.blurb}</p>
                </div>
              </li>
            );
          })}
          {enemies.length === 0 && <li className="int-none">No contacts reported.</li>}
        </ul>
      </section>
    </div>
  );
}
