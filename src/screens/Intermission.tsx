import { useCallback, useEffect, useState } from 'react';
import type { Manifest } from '../assets/manifest';
import type { CampaignState, EngineApi, GameData, StageDef } from '../engine/types';
import '../styles/screens.css';
import { Briefing } from './Briefing';
import { Hangar } from './Hangar';
import { fmt, fromControl, pad2, useWindowKey } from './hooks';
import type { PurchaseResult } from './interTypes';
import { Library } from './Library';
import { Pilots } from './Pilots';
import { Tabs } from './Tabs';

export interface IntermissionProps {
  campaign: CampaignState;
  data: GameData;
  engine: EngineApi;
  manifest: Manifest;
  nextStage: StageDef | null;
  onChange(c: CampaignState): void;
  onSortie(): void;
}

type Tab = 'hangar' | 'pilots' | 'briefing' | 'library';

/** Between episodes. Every purchase goes through engine.intermission.*; a refusal shows the engine's reason. */
export function Intermission({ campaign, data, engine, manifest, nextStage, onChange, onSortie }: IntermissionProps) {
  const [tab, setTab] = useState<Tab>('hangar');
  const [note, setNote] = useState<{ text: string; ok: boolean; n: number } | null>(null);

  const run = useCallback((res: PurchaseResult, done: string) => {
    if (res.ok) {
      onChange(res.campaign);
      setNote({ text: done, ok: true, n: Date.now() });
    } else {
      setNote({ text: res.reason || 'That is not possible right now.', ok: false, n: Date.now() });
    }
  }, [onChange]);

  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(null), 4500);
    return () => window.clearTimeout(t);
  }, [note]);

  const order: Tab[] = ['hangar', 'pilots', 'briefing', 'library'];
  useWindowKey((e) => {
    if (fromControl(e) && !(e.target instanceof HTMLElement && e.target.getAttribute('role') === 'option')) return;
    if (e.key === 'q' || e.key === 'Q' || e.key === '[') setTab(order[(order.indexOf(tab) + 3) % 4] ?? 'hangar');
    else if (e.key === 'e' || e.key === 'E' || e.key === ']') setTab(order[(order.indexOf(tab) + 1) % 4] ?? 'hangar');
  });

  const common = { campaign, data, engine, manifest, run };
  return (
    <div className="scr int">
      <header className="int-head">
        <div className="int-head-t">
          <p className="int-kicker">{nextStage ? <>Before episode <span className="num">{pad2(nextStage.episode)}</span></> : 'Intermission'}</p>
          <h1>{nextStage ? nextStage.title : 'Between episodes'}</h1>
        </div>
        <p className="int-credits" aria-label="Credits"><span>Credits</span><b className="num gold">{fmt(campaign.credits)}</b></p>
      </header>

      <Tabs<Tab> label="Intermission sections" value={tab} onChange={setTab}
        tabs={[{ id: 'hangar', label: 'Hangar' }, { id: 'pilots', label: 'Pilots' }, { id: 'briefing', label: 'Briefing' }, { id: 'library', label: 'Library' }]} />

      <main className="int-main" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'hangar' && <Hangar {...common} />}
        {tab === 'pilots' && <Pilots {...common} />}
        {tab === 'briefing' && <Briefing stage={nextStage} data={data} manifest={manifest} />}
        {tab === 'library' && <Library campaign={campaign} data={data} manifest={manifest} />}
      </main>

      <footer className="int-foot">
        <div className={`lower-third int-note${note ? (note.ok ? ' show' : ' show enemy') : ''}`} role="status" aria-live="polite">{note?.text ?? ''}</div>
        <span className="int-keys">Q / E switch tabs</span>
        <button type="button" className="btn primary big" onClick={onSortie}>{nextStage ? 'Sortie' : 'Continue'}</button>
      </footer>
    </div>
  );
}
