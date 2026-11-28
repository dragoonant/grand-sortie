import { useEffect, useRef } from 'react';
import type { StageDef } from '../engine/types';
import '../styles/screens.css';
import { pad2, useWindowKey } from './hooks';

export interface EpisodeCardProps { stage: StageDef; onDone(): void }

/** "EPISODE 02" and the title, three seconds, any key or tap skips. */
export function EpisodeCard({ stage, onDone }: EpisodeCardProps) {
  const fired = useRef(false);
  const done = useRef(onDone);
  done.current = onDone;
  const finish = () => {
    if (fired.current) return;
    fired.current = true;
    done.current();
  };
  useEffect(() => {
    fired.current = false;
    const t = window.setTimeout(finish, 3000);
    return () => window.clearTimeout(t);
  }, [stage.id]);
  useWindowKey((e) => {
    if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') return;
    finish();
  });
  return (
    <div className="scr epc" onClick={finish} role="presentation">
      <div className="epc-grid" aria-hidden />
      <div className="epc-card bracket">
        <p className="epc-kicker">Episode</p>
        <p className="epc-num">{pad2(stage.episode)}</p>
        <div className="epc-rule" aria-hidden />
        <h1 className="epc-title">{stage.title}</h1>
      </div>
      <p className="epc-hint">any key to skip</p>
    </div>
  );
}
