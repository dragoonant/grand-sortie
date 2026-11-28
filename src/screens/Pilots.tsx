import { useMemo, useRef, useState } from 'react';
import type { Id, StatKey } from '../engine/types';
import { pilotPicUrl } from './art';
import { Bar } from './Bar';
import { fmt } from './hooks';
import { HoverCard } from './HoverCard';
import { rich, type InterProps } from './interTypes';
import { Portrait } from './Portrait';

const STATS: { key: StatKey; label: string }[] = [
  { key: 'melee', label: 'Melee' }, { key: 'ranged', label: 'Ranged' }, { key: 'defense', label: 'Defense' },
  { key: 'skill', label: 'Skill' }, { key: 'evade', label: 'Evade' }, { key: 'hit', label: 'Hit' },
];

export function Pilots({ campaign, data, engine, manifest, run }: InterProps) {
  const entries = useMemo(() => {
    const out: { id: Id; unit: Id; main: boolean }[] = [];
    for (const r of campaign.roster) {
      out.push({ id: r.pilot, unit: r.unit, main: true });
      for (const s of r.subPilots) out.push({ id: s, unit: r.unit, main: false });
    }
    return out;
  }, [campaign.roster]);
  const [sel, setSel] = useState<Id>(entries[0]?.id ?? '');
  const list = useRef<(HTMLButtonElement | null)[]>([]);
  const entry = entries.find((e) => e.id === sel) ?? entries[0];
  const def = entry ? data.pilots[entry.id] : undefined;
  const rec = entry ? campaign.pilots[entry.id] : undefined;
  const sheet = useMemo(() => (entry?.main ? engine.intermission.sheet(data, campaign, entry.unit) : null), [entry, campaign, data, engine]);
  const trainPreview = useMemo(() => {
    const out: Partial<Record<StatKey, { after: number | null; reason: string }>> = {};
    if (!entry?.main) return out;
    const plenty = rich(campaign);
    for (const s of STATS) {
      const r = engine.intermission.trainStat(data, plenty, entry.id, s.key);
      out[s.key] = r.ok ? { after: engine.intermission.sheet(data, r.campaign, entry.unit).pilot[s.key], reason: '' } : { after: null, reason: r.reason };
    }
    return out;
  }, [entry, campaign, data, engine]);

  if (!entry || !def || !rec) return <p className="int-empty">No pilots on the roster.</p>;
  const per = data.tuning.xpPerLevel;
  const aceAt = data.tuning.aceKills;
  const isAce = rec.kills >= aceAt;
  const owned = [...def.skills, ...rec.bought];
  const ownedRank = (id: string) => owned.filter((s) => s.id === id).reduce((n, s) => Math.max(n, s.rank), 0);
  const buyable = Object.values(data.skills).filter((s) => s.price !== null);

  return (
    <div className="hng">
      <ul className="int-list" role="listbox" aria-label="Pilots">
        {entries.map((e, i) => {
          const d = data.pilots[e.id];
          const r = campaign.pilots[e.id];
          return (
            <li key={`${e.unit}${e.id}`} role="presentation">
              <button type="button" role="option" aria-selected={e.id === entry.id} className={`int-item${e.id === entry.id ? ' on' : ''}`}
                ref={(el) => { list.current[i] = el; }}
                onClick={() => setSel(e.id)} onFocus={() => setSel(e.id)}
                onKeyDown={(ev) => {
                  if (ev.key === 'ArrowDown') { ev.preventDefault(); list.current[Math.min(i + 1, entries.length - 1)]?.focus(); }
                  else if (ev.key === 'ArrowUp') { ev.preventDefault(); list.current[Math.max(i - 1, 0)]?.focus(); }
                }}>
                <Portrait variant="chip" name={d?.name ?? e.id} src={pilotPicUrl(manifest, d?.portrait ?? e.id)} />
                <span className="int-item-t"><b>{d?.name ?? e.id}</b><small>{e.main ? 'Pilot' : 'Sub-pilot'}{r ? ` - Lv ${r.level}` : ''}</small></span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="int-detail">
        <header className="int-dh">
          <Portrait variant="card" name={def.name} src={pilotPicUrl(manifest, def.portrait ?? entry.id)} />
          <div>
            <h2>{def.name} <small className="callsign">"{def.callsign}"</small></h2>
            <p className="int-sub num">Level {rec.level} - Series {def.series}</p>
            <p className="int-blurb">{def.blurb}</p>
          </div>
        </header>

        <section className="int-sec">
          <div className="pl-meters">
            <Bar value={Math.min(rec.xp, per)} max={per} tone="xp" label="XP" />
            <Bar value={Math.min(rec.kills, aceAt)} max={aceAt} tone="gold" label="Kills" />
          </div>
          <p className={`pl-ace${isAce ? ' got' : ''}`}><span className="star" aria-hidden>{'★'}</span> <b>{isAce ? 'Ace' : `Ace at ${aceAt} kills`}</b> {def.ace.text}</p>
          <p className="int-sub num">Kills {rec.kills}{sheet ? <> - Resolve {sheet.maxResolve}</> : null} - Training points <b className="gold">{fmt(rec.tp)}</b></p>
        </section>

        <section className="int-sec">
          <h3>Stats</h3>
          {sheet ? (
            <ul className="up-list">
              {STATS.map((s) => {
                const p = trainPreview[s.key];
                const cant = !p || p.after === null;
                return (
                  <li key={s.key} className="up-row">
                    <span className="up-name">{s.label}</span>
                    <span className="up-val num">{sheet.pilot[s.key]}{p?.after != null && <><i>{'→'}</i><b>{p.after}</b></>}</span>
                    <span className="up-fill" />
                    <button type="button" className={`btn small up-btn${rec.tp <= 0 ? ' cant' : ''}`} disabled={cant && p?.reason === 'max'}
                      onClick={() => run(engine.intermission.trainStat(data, campaign, entry.id, s.key), `${s.label} trained`)}>
                      Train
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : <p className="int-none">Sub-pilots lend their commands and skills aboard a machine; their stats count when they pilot.</p>}
        </section>

        <section className="int-sec">
          <h3>Commands</h3>
          <ul className="cmd-list">
            {def.commands.map((c) => {
              const cd = data.commands[c.id];
              const known = c.level <= rec.level;
              return (
                <li key={c.id} className={`cmd${known ? '' : ' later'}`}>
                  <b>{cd?.name ?? c.id}</b>
                  <span className="num cmd-meta">{known ? `Cost ${cd?.cost ?? '?'}` : `Learned at Lv ${c.level}`}</span>
                  <span className="cmd-text">{cd?.text}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="int-sec">
          <h3>Skills</h3>
          <ul className="chip-list">
            {owned.length === 0 && <li className="int-none">None yet.</li>}
            {owned.map((s, i) => (
              <li key={`${s.id}${i}`}>
                <HoverCard card={<><b>{data.skills[s.id]?.name ?? s.id}</b><br />{data.skills[s.id]?.text}</>}>
                  <span className="chip">{data.skills[s.id]?.name ?? s.id}{s.rank > 1 || s.id === 'supportAttack' ? ` ${s.rank}` : ''}</span>
                </HoverCard>
              </li>
            ))}
          </ul>
          <h4 className="int-h4">Training</h4>
          <ul className="up-list">
            {buyable.map((s) => {
              const rank = ownedRank(s.id);
              return (
                <li key={s.id} className="up-row skill">
                  <span className="up-name"><HoverCard card={s.text}><span>{s.name}</span></HoverCard></span>
                  <span className="up-val num">{rank > 0 ? `Rank ${rank}` : ''}</span>
                  <span className="up-fill" />
                  <button type="button" className={`btn small up-btn${rec.tp < (s.price ?? 0) ? ' cant' : ''}`}
                    onClick={() => run(engine.intermission.buySkill(data, campaign, entry.id, s.id), `${s.name} learned`)}>
                    <span>{rank > 0 ? 'Rank up' : 'Learn'}</span> <span className="num gold">{s.price} TP</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
