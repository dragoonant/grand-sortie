import { useEffect, useRef, useState } from 'react';
import type { CampaignState, GameData } from '../engine/types';
import '../styles/screens.css';
import { fmt, fromControl, pad2, useReducedMotion, useWindowKey } from './hooks';
import { Wordmark } from './TitleScreen';

export interface EndingProps { campaign: CampaignState; data: GameData; onDone(): void }

/** "TO BE CONTINUED", then the staff roll with the run's numbers. */
export function Ending({ campaign, data, onDone }: EndingProps) {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<'card' | 'roll' | 'end'>('card');
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (phase !== 'card') return;
    const t = window.setTimeout(() => setPhase('roll'), 3600);
    return () => window.clearTimeout(t);
  }, [phase]);

  useWindowKey((e) => {
    if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') return;
    if (fromControl(e) && e.key !== 'Escape') return;
    if (phase === 'card') setPhase('roll');
    else if (phase === 'roll') setPhase('end');
    else if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') done.current();
  });

  const episodes = campaign.cleared.map((id) => data.stages.find((s) => s.id === id)).filter((s): s is NonNullable<typeof s> => !!s);
  const turns = campaign.flags['turns'];
  const killers = Object.entries(campaign.pilots)
    .filter(([, r]) => r.kills > 0)
    .sort((a, b) => b[1].kills - a[1].kills);
  const cast = campaign.roster.flatMap((r) => [r.pilot, ...r.subPilots]).filter((id, i, a) => a.indexOf(id) === i);

  return (
    <div className={`scr end phase-${phase}`} onClick={() => { if (phase === 'card') setPhase('roll'); else if (phase === 'roll') setPhase('end'); }} role="presentation">
      {phase === 'card' && (
        <div className="end-tbc" aria-live="polite">
          <h1>To be continued</h1>
          <div className="end-tbc-bars" aria-hidden />
        </div>
      )}

      {phase === 'roll' && (
        <div className="end-window">
          <div className={`end-roll${reduced ? ' still' : ''}`} onAnimationEnd={() => setPhase('end')}>
            <Roll data={data} episodes={episodes} cast={cast} killers={killers} aces={campaign.aceObjectives} turns={typeof turns === 'number' ? turns : null} credits={campaign.credits} />
          </div>
        </div>
      )}

      {phase === 'end' && (
        <div className="end-final">
          <Wordmark />
          <p className="end-credit">A game by <b>evilgouki</b></p>
          <p className="end-credit">Built with <b>Claude</b></p>
          <button type="button" className="btn primary big" autoFocus onClick={onDone}>Return to title</button>
        </div>
      )}

      {phase !== 'end' && <p className="end-hint" aria-hidden>any key to skip</p>}
    </div>
  );
}

function Roll({ data, episodes, cast, killers, aces, turns, credits }: {
  data: GameData; episodes: { id: string; episode: number; title: string }[]; cast: string[]; killers: [string, { kills: number }][];
  aces: number; turns: number | null; credits: number;
}) {
  return (
    <>
      <Wordmark />
      <h2>Episodes</h2>
      <ul>{episodes.map((s) => <li key={s.id}><span className="num">EP {pad2(s.episode)}</span> {s.title}</li>)}</ul>
      <h2>Starring</h2>
      <ul>{cast.map((id) => <li key={id}>{data.pilots[id]?.name ?? id}<small>{data.pilots[id]?.callsign ?? ''}</small></li>)}</ul>
      <h2>The run</h2>
      <dl>
        {turns !== null && <><dt>Turns</dt><dd className="num">{fmt(turns)}</dd></>}
        <dt>Ace objectives</dt><dd className="num">{aces}</dd>
        <dt>Episodes cleared</dt><dd className="num">{episodes.length}</dd>
        <dt>Credits on hand</dt><dd className="num">{fmt(credits)}</dd>
      </dl>
      <h2>Kills by pilot</h2>
      <dl>{killers.map(([id, r]) => <div key={id} className="end-kill"><dt>{data.pilots[id]?.name ?? id}</dt><dd className="num">{r.kills}</dd></div>)}</dl>
      <h2>Credits</h2>
      <p className="end-big">A game by <b>evilgouki</b></p>
      <p className="end-big">Built with <b>Claude</b></p>
      <p className="end-fin">Thanks for watching</p>
    </>
  );
}
