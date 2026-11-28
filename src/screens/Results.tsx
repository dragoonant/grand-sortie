import { useEffect, useRef, useState } from 'react';
import type { Manifest } from '../assets/manifest';
import type { CampaignState, GameData, GameState, Id, StageDef } from '../engine/types';
import '../styles/screens.css';
import { pilotPicUrl } from './art';
import { Bar } from './Bar';
import { fmt, fromControl, pad2, useReducedMotion, useWindowKey } from './hooks';
import { Portrait } from './Portrait';

export interface ResultsProps {
  stage: StageDef;
  state: GameState;
  before: CampaignState;
  after: CampaignState;
  data: GameData;
  manifest: Manifest;
  onDone(): void;
}

interface Step { level: number; frac: number; instant: boolean }

/** The xp bar fills to the end of each level it passes, resets, and settles on the new progress. */
function useXpAnim(from: { level: number; xp: number }, to: { level: number; xp: number }, per: number, delay: number, reduced: boolean): Step {
  const frac = (xp: number) => (per > 0 ? Math.min(1, xp / per) : 0);
  const [now, setNow] = useState<Step>({ level: reduced ? to.level : from.level, frac: frac(reduced ? to.xp : from.xp), instant: true });
  useEffect(() => {
    if (reduced) return;
    const steps: Step[] = [];
    for (let l = from.level; l < to.level; l++) {
      steps.push({ level: l, frac: 1, instant: false });
      steps.push({ level: l + 1, frac: 0, instant: true });
    }
    steps.push({ level: to.level, frac: frac(to.xp), instant: false });
    const timers: number[] = [];
    let at = delay;
    for (const s of steps) {
      const when = at;
      timers.push(window.setTimeout(() => setNow(s), when));
      at += s.instant ? 90 : 850;
    }
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);
  return now;
}

function PilotRow({ id, data, manifest, before, after, state, delay }: {
  id: Id; data: GameData; manifest: Manifest; before: CampaignState; after: CampaignState; state: GameState; delay: number;
}) {
  const reduced = useReducedMotion();
  const def = data.pilots[id];
  const a = before.pilots[id];
  const b = after.pilots[id];
  const per = data.tuning.xpPerLevel;
  const now = useXpAnim({ level: a?.level ?? 1, xp: a?.xp ?? 0 }, { level: b?.level ?? 1, xp: b?.xp ?? 0 }, per, delay, reduced);
  if (!def || !a || !b) return null;
  const gained = state.units.find((u) => u.side === 'player' && u.pilot === id);
  const learned = def.commands.filter((c) => c.level > a.level && c.level <= b.level);
  const kills = b.kills - a.kills;
  return (
    <li className="res-pilot bracket" style={{ animationDelay: `${delay - 500}ms` }}>
      <Portrait variant="chip" name={def.name} src={pilotPicUrl(manifest, def.portrait ?? id)} />
      <div className="res-pilot-body">
        <p className="res-pilot-name"><b>{def.name}</b> <span className="num">Lv {now.level}</span>
          {b.level > a.level && <span className="res-up">Level up</span>}</p>
        <Bar value={now.frac * per} max={per} tone="xp" numbers={false} slow instant={now.instant} label={`${def.name} experience`} />
        <p className="res-pilot-sub num">
          {gained ? `+${fmt(gained.xpThisStage)} xp` : ''}{gained && kills > 0 ? '  ' : ''}{kills > 0 ? `${kills} ${kills === 1 ? 'kill' : 'kills'}` : ''}
          {!gained && kills <= 0 ? '' : ''}
        </p>
        {learned.length > 0 && (
          <p className="res-learn">New: {learned.map((c) => `${data.commands[c.id]?.name ?? c.id} (cost ${data.commands[c.id]?.cost ?? '?'})`).join(', ')}</p>
        )}
      </div>
    </li>
  );
}

export function Results({ stage, state, before, after, data, manifest, onDone }: ResultsProps) {
  const win = state.over === 'win';
  const total = after.credits - before.credits;
  const field = state.creditsEarned;
  const reward = win ? stage.rewards.credits : 0;
  const other = total - field - reward;
  const aceGot = after.aceObjectives > before.aceObjectives;
  const fell = state.units.filter((u) => u.side === 'player' && u.gone === 'destroyed');
  const joined = after.roster.filter((r) => !before.roster.some((o) => o.unit === r.unit));
  const pilotIds = Object.keys(after.pilots).filter((id) => {
    const a = before.pilots[id];
    const b = after.pilots[id];
    return a && b && (a.xp !== b.xp || a.level !== b.level || a.kills !== b.kills);
  });
  const done = useRef(onDone);
  done.current = onDone;
  useWindowKey((e) => {
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && !fromControl(e)) { e.preventDefault(); done.current(); }
  });

  return (
    <div className="scr res">
      <header className={`res-banner ${win ? 'win' : 'lose'}`}>
        <div>
          <p className="res-ep num">EP {pad2(stage.episode)} - {stage.title}</p>
          <h1 className="res-title">{win ? 'Mission complete' : 'Mission failed'}</h1>
        </div>
        <p className="res-turns"><span>Turns</span><b className="num">{state.turn}</b></p>
      </header>

      <div className="res-body">
        <div className="res-col">
          <section className={`res-ace bracket ${aceGot ? 'got' : ''}`}>
            <span className="res-stamp" aria-hidden>{aceGot ? 'ACE' : '---'}</span>
            <div>
              <h2>Ace objective {aceGot ? 'achieved' : 'not achieved'}</h2>
              <p>{stage.ace.text}</p>
            </div>
          </section>

          <section className="res-credits bracket">
            <h2>Credits</h2>
            <dl>
              {reward > 0 && <><dt>Episode reward</dt><dd className="num">{fmt(reward)}</dd></>}
              <dt>Salvage in the field</dt><dd className="num">{fmt(field)}</dd>
              {other > 0 && <><dt>Bonuses</dt><dd className="num">{fmt(other)}</dd></>}
            </dl>
            <p className="res-total"><span>Total</span><b className="num gold">+{fmt(total)}</b></p>
          </section>

          {state.partsEarned.length > 0 && (
            <section className="res-parts bracket">
              <h2>Parts found</h2>
              <ul>{state.partsEarned.map((p, i) => <li key={`${p}${i}`}><b>{data.parts[p]?.name ?? p}</b> <span>{data.parts[p]?.text ?? ''}</span></li>)}</ul>
            </section>
          )}

          {fell.length > 0 && (
            <section className="res-fell bracket">
              <h2>Fell in action</h2>
              <ul>{fell.map((u) => <li key={u.id}><b>{data.machines[u.machine]?.name ?? u.machine}</b> <span>{data.pilots[u.pilot]?.name ?? u.pilot} - returns next episode</span></li>)}</ul>
            </section>
          )}

          {joined.length > 0 && (
            <section className="res-join bracket">
              <h2>New to the roster</h2>
              <ul>{joined.map((r) => <li key={r.unit}><b>{data.machines[r.machine]?.name ?? r.machine}</b> <span>{data.pilots[r.pilot]?.name ?? r.pilot}</span></li>)}</ul>
            </section>
          )}
        </div>

        <div className="res-col">
          <section className="res-pilots" aria-label="Pilot progress">
            <h2>Pilots</h2>
            <ul>
              {pilotIds.map((id, i) => (
                <PilotRow key={id} id={id} data={data} manifest={manifest} before={before} after={after} state={state} delay={900 + i * 250} />
              ))}
              {pilotIds.length === 0 && <li className="res-none">No pilot progress this time.</li>}
            </ul>
          </section>
        </div>
      </div>

      <footer className="res-foot">
        <span className="res-hint">Enter to continue</span>
        <button type="button" className="btn primary big" autoFocus onClick={onDone}>Continue</button>
      </footer>
    </div>
  );
}
