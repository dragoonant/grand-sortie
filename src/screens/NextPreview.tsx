import { useEffect, useRef, useState } from 'react';
import type { AudioApi } from '../audio/api';
import type { Manifest } from '../assets/manifest';
import { PREVIEWS } from '../data/story';
import type { GameData, StageDef } from '../engine/types';
import '../styles/screens.css';
import { storyBgUrl } from './art';
import { fromControl, pad2, useWindowKey } from './hooks';

export interface NextPreviewProps {
  next: StageDef;
  data: GameData;
  manifest: Manifest;
  audio: AudioApi;
  onDone(): void;
}

/** "NEXT EPISODE": the title, then up to three teaser lines typed over a slow pan of a still. */
export function NextPreview({ next, manifest, audio, onDone }: NextPreviewProps) {
  const lines = (PREVIEWS[next.id] ?? []).slice(0, 3);
  const [line, setLine] = useState(0);
  const [typed, setTyped] = useState(0);
  const typedRef = useRef(0);
  const still = storyBgUrl(manifest, `preview-${next.id}`);
  const current = lines[line] ?? '';
  const allDone = lines.length === 0 || (line >= lines.length - 1 && typed >= current.length);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (!current) return;
    typedRef.current = 0;
    setTyped(0);
    let acc = 0;
    let last = performance.now() + 900;
    let tick = 0;
    const id = window.setInterval(() => {
      const now = performance.now();
      if (now < last) return;
      acc += ((now - last) / 1000) * 34;
      last = now;
      const n = Math.min(current.length, Math.floor(acc));
      if (n <= typedRef.current) return;
      typedRef.current = n;
      setTyped(n);
      if (n - tick >= 3) { tick = n; audio.sfx('ui-text'); }
      if (n >= current.length) window.clearInterval(id);
    }, 16);
    return () => window.clearInterval(id);
  }, [line, current, audio]);

  // Lines follow one another on their own; Enter only speeds things up.
  useEffect(() => {
    if (!current || typed < current.length || line >= lines.length - 1) return;
    const t = window.setTimeout(() => setLine((l) => l + 1), 1100);
    return () => window.clearTimeout(t);
  }, [typed, current, line, lines.length]);

  const press = () => {
    if (current && typedRef.current < current.length) { typedRef.current = current.length; setTyped(current.length); return; }
    if (line < lines.length - 1) { audio.sfx('ui-select'); setLine(line + 1); return; }
    audio.sfx('ui-confirm');
    done.current();
  };

  useWindowKey((e) => {
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && !fromControl(e)) { e.preventDefault(); press(); }
    else if (e.key === 'Escape') { e.preventDefault(); audio.sfx('ui-back'); done.current(); }
  });

  return (
    <div className="scr nxt" onClick={press} role="presentation">
      <div className="nxt-bg" aria-hidden>{still ? <img src={still} alt="" draggable={false} /> : <div className="nxt-fill" />}</div>
      <div className="nxt-shade" aria-hidden />
      <div className="nxt-mark lower-third" aria-hidden><span className="num">NEXT EPISODE</span></div>
      <div className="nxt-main">
        <p className="nxt-ep num">EP {pad2(next.episode)}</p>
        <h1 className="nxt-title">{next.title}</h1>
        <div className="nxt-rule" aria-hidden />
        <div className="nxt-lines" aria-live="polite">
          {lines.map((l, i) => (
            <p key={i} className={i < line ? 'old' : i === line ? 'now' : 'later'}>
              {i < line ? l : i === line ? <><span>{l.slice(0, typed)}</span><span className="sty-ghost">{l.slice(typed)}</span></> : <span className="sty-ghost">{l}</span>}
            </p>
          ))}
        </div>
      </div>
      <div className="nxt-foot" onClick={(e) => e.stopPropagation()}>
        <span className="res-hint">{allDone ? 'Enter to continue' : 'Enter to read on'}</span>
        <button type="button" className="btn primary" onClick={() => { audio.sfx('ui-confirm'); done.current(); }}>Continue</button>
      </div>
    </div>
  );
}
