// Bridge order slips (confirm), the failed-episode card and the credits card.
import { useEffect } from 'react';
import { audio } from '../app/runtime';
import { set, useStore } from '../app/store';
import { KeyHint } from './common';

export function ConfirmSlip() {
  const c = useStore((s) => s.confirm);
  if (!c) return null;
  return (
    <div className="scrim" role="presentation" onPointerDown={(e) => e.stopPropagation()}>
      <div className="hslip bracket" role="alertdialog" aria-label={c.title}>
        <div className="panel-title">{c.title}</div>
        <p>{c.body}</p>
        <div className="row">
          <button type="button" className="btn primary" data-primary="true" autoFocus onClick={c.onYes}>{c.yes} <KeyHint k="Enter" /></button>
          <button type="button" className="btn" onClick={() => { audio.sfx('ui-back'); set({ confirm: null }); }}>{c.no} <KeyHint k="Esc" /></button>
        </div>
      </div>
    </div>
  );
}

export function FailedCard({ onRetry, onTitle }: { onRetry(): void; onTitle(): void }) {
  useEffect(() => { /* defeat bed is started by the flow */ }, []);
  return (
    <div className="scrim failed-scrim">
      <div className="failed bracket">
        <div className="failed-bars" aria-hidden />
        <h1>EPISODE FAILED</h1>
        <p className="dim">The broadcast was cut short. Try the episode again from the start of its first turn.</p>
        <div className="row">
          <button type="button" className="btn primary" data-primary="true" autoFocus onClick={onRetry}>Retry <KeyHint k="Enter" /></button>
          <button type="button" className="btn" onClick={onTitle}>Title</button>
        </div>
      </div>
    </div>
  );
}

export function CreditsCard() {
  const open = useStore((s) => s.creditsOpen);
  if (!open) return null;
  return (
    <div className="scrim" onPointerDown={(e) => e.stopPropagation()}>
      <div className="hslip bracket credits">
        <div className="panel-title">GRAND SORTIE</div>
        <p>A game by <b>evilgouki</b>.</p>
        <p className="dim">Built with Claude.</p>
        <div className="row"><button type="button" className="btn primary" data-primary="true" autoFocus onClick={() => set({ creditsOpen: false })}>Close <KeyHint k="Esc" /></button></div>
      </div>
    </div>
  );
}
