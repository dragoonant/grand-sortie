import { useMemo, useRef, useState } from 'react';
import type { Manifest } from '../assets/manifest';
import type { CampaignState, GameData, Id, StageDef } from '../engine/types';
import '../styles/screens.css';
import { fmt, pad2 } from './hooks';
import { MachinePic } from './MachinePic';

export interface DeployProps {
  stage: StageDef;
  campaign: CampaignState;
  data: GameData;
  manifest: Manifest;
  onSortie(deployed: Id[]): void;
}

/** Crew files: required units are locked in, the rest are chosen up to the stage's limit. */
export function Deploy({ stage, campaign, data, manifest, onSortie }: DeployProps) {
  const required = useMemo(() => new Set(stage.deploy.required), [stage]);
  const [picked, setPicked] = useState<Set<Id>>(() => new Set(stage.deploy.required));
  const [note, setNote] = useState('');
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const max = stage.deploy.max;
  const optional = campaign.roster.filter((r) => !required.has(r.unit));
  const count = campaign.roster.filter((r) => picked.has(r.unit)).length;

  const toggle = (unit: Id) => {
    if (required.has(unit)) { setNote('Required for this episode: cannot stand down.'); return; }
    const next = new Set(picked);
    if (next.has(unit)) { next.delete(unit); setNote(''); }
    else if (count >= max) { setNote(`The hangar deck holds ${max}. Stand another unit down first.`); return; }
    else { next.add(unit); setNote(''); }
    setPicked(next);
  };

  const go = () => onSortie(campaign.roster.filter((r) => picked.has(r.unit)).map((r) => r.unit));
  const nav = (i: number, d: number) => cards.current[Math.max(0, Math.min(cards.current.length - 1, i + d))]?.focus();

  return (
    <div className="scr dep">
      <header className="dep-head">
        <div>
          <p className="dep-kicker num">EP {pad2(stage.episode)} - SORTIE</p>
          <h1 className="dep-title">{stage.title}</h1>
        </div>
        <div className="dep-count" aria-live="polite">
          <span className="dep-count-label">Deployed</span>
          <span className="dep-count-num num"><b>{count}</b> / {max}</span>
        </div>
      </header>

      <div className="dep-body">
        <aside className="dep-obj bracket">
          <h2>Objective</h2>
          <p>{stage.objectiveText}</p>
          <h2 className="lose">Defeat if</h2>
          <p>{stage.loseText}</p>
          <h2 className="ace">Ace objective</h2>
          <p className="ace-text"><span className="star" aria-hidden>{'★'}</span> {stage.ace.text}</p>
          <p className="dep-meta num">{stage.deploy.tiles.length} deploy tiles - reward {fmt(stage.rewards.credits)} cr</p>
        </aside>

        <section className="dep-crew" aria-label="Crew files">
          <ul className="dep-grid" role="listbox" aria-multiselectable aria-label="Units">
            {campaign.roster.map((r, i) => {
              const m = data.machines[r.machine];
              const p = data.pilots[r.pilot];
              const rec = campaign.pilots[r.pilot];
              const on = picked.has(r.unit);
              const lock = required.has(r.unit);
              const blocked = !on && count >= max;
              return (
                <li key={r.unit} role="presentation">
                  <button type="button" role="option" aria-selected={on}
                    className={`crew${on ? ' on' : ''}${lock ? ' lock' : ''}${blocked ? ' blocked' : ''}`}
                    ref={(el) => { cards.current[i] = el; }}
                    onClick={() => toggle(r.unit)}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); nav(i, 1); }
                      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); nav(i, -1); }
                    }}>
                    <MachinePic machine={m} manifest={manifest} />
                    <span className="crew-body">
                      <span className="crew-machine">{m?.name ?? r.machine}</span>
                      <span className="crew-pilot">{p?.name ?? r.pilot}{rec ? <> - Lv <b className="num">{rec.level}</b></> : null}</span>
                      {m && <span className="crew-stats num">HP {fmt(m.hp)} EN {fmt(m.en)} MOV {m.move}{m.flying ? ' FLY' : ''}</span>}
                    </span>
                    <span className="crew-tag">{lock ? 'Required' : on ? 'Deployed' : 'Stand-by'}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <footer className="dep-foot">
        <p className={`dep-note${note ? ' show' : ''}`} role="status">{note || (optional.length === 0 ? 'Everyone aboard is required for this episode.' : 'Choose who sorties. Space or Enter toggles a file.')}</p>
        <button type="button" className="btn primary big" onClick={go}>Sortie</button>
      </footer>
    </div>
  );
}
