import { useMemo, useState } from 'react';
import type { Manifest } from '../assets/manifest';
import type { CampaignState, GameData, Id } from '../engine/types';
import { pilotPicUrl } from './art';
import { MachinePic } from './MachinePic';
import { Portrait } from './Portrait';
import { Tabs } from './Tabs';

/** Machines and pilots met so far: the roster, every cleared episode's cast, and (for the next one) nothing early. */
export function Library({ campaign, data, manifest }: { campaign: CampaignState; data: GameData; manifest: Manifest }) {
  const [kind, setKind] = useState<'machines' | 'pilots'>('machines');
  const met = useMemo(() => {
    const machines = new Set<Id>();
    const pilots = new Set<Id>();
    for (const r of campaign.roster) { machines.add(r.machine); pilots.add(r.pilot); r.subPilots.forEach((p) => pilots.add(p)); }
    for (const s of data.stages) {
      if (!campaign.cleared.includes(s.id)) continue;
      for (const p of s.placements) { machines.add(p.machine); pilots.add(p.pilot); (p.subPilots ?? []).forEach((x) => pilots.add(x)); }
    }
    return {
      machines: [...machines].filter((id) => data.machines[id]),
      pilots: [...pilots].filter((id) => data.pilots[id]),
    };
  }, [campaign, data]);

  return (
    <div className="lib">
      <Tabs<'machines' | 'pilots'> label="Library section" value={kind} onChange={setKind}
        tabs={[{ id: 'machines', label: `Machines ${met.machines.length}` }, { id: 'pilots', label: `Pilots ${met.pilots.length}` }]} />
      <ul className="lib-grid">
        {kind === 'machines' && met.machines.map((id) => {
          const m = data.machines[id];
          if (!m) return null;
          return (
            <li key={id} className="lib-entry bracket">
              <MachinePic machine={m} manifest={manifest} />
              <div>
                <p><b>{m.name}</b></p>
                <p className="int-sub num">Series {m.series} - Size {m.size} - {m.heightM} m</p>
                <p className="int-blurb">{m.blurb}</p>
              </div>
            </li>
          );
        })}
        {kind === 'pilots' && met.pilots.map((id) => {
          const p = data.pilots[id];
          if (!p) return null;
          return (
            <li key={id} className="lib-entry bracket">
              <Portrait variant="chip" name={p.name} src={pilotPicUrl(manifest, p.portrait ?? id)} />
              <div>
                <p><b>{p.name}</b> <span className="callsign">"{p.callsign}"</span></p>
                <p className="int-sub num">Series {p.series}</p>
                <p className="int-blurb">{p.blurb}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
