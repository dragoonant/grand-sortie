import { useEffect, useRef } from 'react';
import type { Side, StageDef } from '../engine/types';
import '../styles/screens.css';
import { pad2, useWindowKey } from './hooks';

export interface EyecatchProps { side: Side; turn: number; stage: StageDef; onDone(): void }

/** The phase card. 1.4 s, skippable, and it alternates between two layouts from one phase to the next. */
export function Eyecatch({ side, turn, stage, onDone }: EyecatchProps) {
  const layout = (turn + (side === 'enemy' ? 1 : 0)) % 2 === 0 ? 'a' : 'b';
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
    const t = window.setTimeout(finish, 1400);
    return () => window.clearTimeout(t);
  }, [side, turn, stage.id]);
  useWindowKey((e) => {
    if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') return;
    finish();
  });
  const phase = side === 'player' ? 'Player phase' : 'Enemy phase';
  return (
    <div className={`scr eye ${layout} ${side}`} onClick={finish} role="presentation" aria-label={`${phase}, turn ${turn}`}>
      {layout === 'a' ? (
        <>
          <div className="eye-slab" aria-hidden />
          <div className="eye-text">
            <p className="eye-ep num">EP {pad2(stage.episode)} / {stage.title}</p>
            <h1 className="eye-phase">{phase}</h1>
            <p className="eye-turn">Turn <b className="num">{turn}</b></p>
          </div>
        </>
      ) : (
        <>
          <div className="eye-bug lower-third" aria-hidden>
            <span className="num">EP {pad2(stage.episode)}</span><span className="eye-bug-title">{stage.title}</span>
          </div>
          <div className="eye-center">
            <h1 className="eye-phase">{phase}</h1>
            <div className="eye-bars" aria-hidden />
            <p className="eye-turn">Turn <b className="num">{turn}</b></p>
          </div>
        </>
      )}
    </div>
  );
}
