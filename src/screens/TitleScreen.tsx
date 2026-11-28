import { useEffect, useRef, useState } from 'react';
import { assetUrl, type Manifest } from '../assets/manifest';
import '../styles/screens.css';
import { fromControl, pad2, useReducedMotion, useWindowKey } from './hooks';
import type { SaveSummary } from './types';

export interface TitleScreenProps {
  save: SaveSummary | null;
  saveError: string | null;
  onNew(): void;
  onContinue(): void;
  onDiscard(): void;
  onSettings(): void;
  onCredits(): void;
  manifest: Manifest;
}

function savedClock(ms: number): string {
  const d = new Date(ms);
  const time = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return time;
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${time}`;
}

/** The running timecode in the corner; written straight to the DOM so the screen does not re-render. */
function Timecode() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const t0 = performance.now();
    const id = window.setInterval(() => {
      const ms = performance.now() - t0;
      const s = Math.floor(ms / 1000);
      const f = Math.floor((ms % 1000) / 41.7);
      if (ref.current) ref.current.textContent = `${pad2(s / 3600)}:${pad2((s / 60) % 60)}:${pad2(s % 60)}:${pad2(f)}`;
    }, 40);
    return () => window.clearInterval(id);
  }, []);
  return <span ref={ref} className="ttl-tc num">00:00:00:00</span>;
}

export function Wordmark({ small = false }: { small?: boolean }) {
  return (
    <div className={`wordmark${small ? ' small' : ''}`}>
      <h1 className="wordmark-text">GRAND SORTIE</h1>
      <div className="wordmark-bars" />
    </div>
  );
}

export function TitleScreen({ save, saveError, onNew, onContinue, onDiscard, onSettings, onCredits, manifest }: TitleScreenProps) {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<'ident' | 'menu'>(reduced ? 'menu' : 'ident');
  const [confirmNew, setConfirmNew] = useState(false);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const bg = manifest.ui['title'];

  useEffect(() => {
    if (phase !== 'ident') return;
    const t = window.setTimeout(() => setPhase('menu'), 2800);
    return () => window.clearTimeout(t);
  }, [phase]);
  useEffect(() => {
    if (phase === 'menu') items.current.find((b) => b)?.focus();
  }, [phase]);

  useWindowKey((e) => {
    if (phase === 'ident') {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); setPhase('menu'); }
      return;
    }
    if (confirmNew) {
      if (e.key === 'Escape') { e.preventDefault(); setConfirmNew(false); }
      return;
    }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !fromControl(e)) {
      e.preventDefault();
      items.current.find((b) => b)?.focus();
    }
  });

  const move = (from: number, d: 1 | -1) => {
    const list = items.current.filter((b): b is HTMLButtonElement => b !== null);
    const cur = list.findIndex((b) => b === items.current[from]);
    list[(cur + d + list.length) % list.length]?.focus();
  };

  const rows: { key: string; label: string; detail?: string; run(): void }[] = [];
  if (save) {
    rows.push({
      key: 'continue', label: 'Continue',
      detail: `EP ${pad2(save.episode)} - ${save.title} - ${save.where} - saved ${savedClock(save.savedAt)}`,
      run: onContinue,
    });
  }
  rows.push({ key: 'new', label: 'New game', run: () => { if (save) setConfirmNew(true); else onNew(); } });
  rows.push({ key: 'settings', label: 'Settings', run: onSettings });
  rows.push({ key: 'credits', label: 'Credits', run: onCredits });

  return (
    <div className={`scr ttl phase-${phase}`} onClick={() => { if (phase === 'ident') setPhase('menu'); }}>
      <div className="ttl-bg" aria-hidden>
        {bg ? <img src={assetUrl(bg)} alt="" draggable={false} /> : (
          <>
            <div className="ttl-glow" />
            <div className="ttl-lines" />
          </>
        )}
        <div className="ttl-shade" />
      </div>
      <div className="ttl-edge top" aria-hidden />
      <div className="ttl-edge bottom" aria-hidden />
      <Timecode />
      <span className="ttl-ch num" aria-hidden>CH 05</span>

      {phase === 'ident' && (
        <div className="ttl-ident" aria-label="Grand Sortie">
          <div className="ttl-bars" aria-hidden>
            {Array.from({ length: 7 }, (_, i) => <span key={i} style={{ animationDelay: `${i * 70}ms` }} className={`b${i}`} />)}
          </div>
          <Wordmark />
          <p className="ttl-skip">press any key</p>
        </div>
      )}

      {phase === 'menu' && (
        <div className="ttl-main">
          <div className="ttl-brand">
            <p className="ttl-kicker">Tonight, late</p>
            <Wordmark />
            <p className="ttl-tag">A robot series that never aired</p>
          </div>

          <div className="ttl-listing">
            {saveError && (
              <div className="lower-third enemy ttl-error" role="alert">
                <span className="ttl-error-text">{saveError}</span>
                <button type="button" className="btn danger" onClick={onDiscard}>Discard save</button>
              </div>
            )}
            <p className="ttl-listing-head num">PROGRAMME LISTING</p>
            <ul className="ttl-menu" role="menu" aria-label="Main menu">
              {rows.map((r, i) => (
                <li key={r.key} role="none">
                  <button type="button" role="menuitem" className={`ttl-item${r.key === 'continue' ? ' resume' : ''}`}
                    ref={(el) => { items.current[i] = el; }}
                    onClick={(e) => { e.stopPropagation(); r.run(); }}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowDown') { e.preventDefault(); move(i, 1); }
                      else if (e.key === 'ArrowUp') { e.preventDefault(); move(i, -1); }
                    }}>
                    <span className="ttl-slot num">{pad2(i + 1)}</span>
                    <span className="ttl-label">{r.label}</span>
                    {r.detail && <span className="ttl-detail">{r.detail}</span>}
                  </button>
                </li>
              ))}
            </ul>
            <p className="ttl-hint">Up and down to choose, Enter to confirm</p>
          </div>
        </div>
      )}

      {confirmNew && save && (
        <div className="slip-wrap" role="presentation">
          <div className="slip bracket" role="alertdialog" aria-label="Start a new game">
            <h2 className="slip-title">Start a new game?</h2>
            <p>This replaces the saved game: EP {pad2(save.episode)} - {save.title} - {save.where}</p>
            <div className="slip-actions">
              <button type="button" className="btn" autoFocus onClick={() => setConfirmNew(false)}>Keep my save</button>
              <button type="button" className="btn danger" onClick={onNew}>Replace it</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
