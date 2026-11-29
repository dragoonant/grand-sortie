import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { AudioApi } from '../audio/api';
import type { StoryScene } from '../data/story';
import type { GameData } from '../engine/types';
import type { Manifest } from '../assets/manifest';
import '../styles/screens.css';
import { pilotPicUrl, resolveSpeaker, storyBgUrl } from './art';
import { fromControl, useReducedMotion, useWindowKey } from './hooks';
import { Portrait } from './Portrait';

export interface StoryPlayerProps {
  scene: StoryScene;
  data: GameData;
  manifest: Manifest;
  audio: AudioApi;
  onDone(): void;
  /** Added beyond the spec: characters per second from Settings.textSpeed (default 40). */
  textSpeed?: number;
}

type Face = { who: string; expr: string };
type Span = [from: number, to: number];
/** A term the cast is hearing for the first time is written <Like This> in the data: shown without the marks, in the accent colour. */
function splitTerms(raw: string): { text: string; terms: Span[] } {
  const terms: Span[] = [];
  let text = '';
  let open = -1;
  for (const ch of raw) {
    if (ch === '<' && open < 0) open = text.length;
    else if (ch === '>' && open >= 0) { terms.push([open, text.length]); open = -1; }
    else text += ch;
  }
  return { text, terms };
}
/** The characters from..to of a line, with the parts that fall inside a term wrapped. */
function rich(text: string, terms: Span[], from: number, to: number): ReactNode[] {
  const out: ReactNode[] = [];
  let at = from;
  for (const [a, b] of terms) {
    const lo = Math.max(a, from), hi = Math.min(b, to);
    if (lo >= hi) continue;
    if (lo > at) out.push(text.slice(at, lo));
    out.push(<em className="sty-term" key={lo}>{text.slice(lo, hi)}</em>);
    at = hi;
  }
  if (to > at) out.push(text.slice(at, to));
  return out;
}
type Shown =
  | { kind: 'say'; who: string; name: string; tone: 'player' | 'enemy' | 'neutral'; text: string; terms: Span[]; narrator: boolean; side: 'left' | 'right' }
  | { kind: 'card'; text: string };

export function StoryPlayer({ scene, data, manifest, audio, onDone, textSpeed = 40 }: StoryPlayerProps) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState<Shown | null>(null);
  const [typed, setTyped] = useState(0);
  const [bg, setBg] = useState(scene.bg);
  const [faces, setFaces] = useState<{ left: Face | null; right: Face | null }>({ left: null, right: null });
  const [log, setLog] = useState<{ name: string; text: string }[]>([]);
  const [flash, setFlash] = useState(0);
  const [shake, setShake] = useState(0);
  const [confirmSkip, setConfirmSkip] = useState(false);
  const [showLog, setShowLog] = useState(false);

  const idx = useRef(0);
  const finished = useRef(false);
  const waitTimer = useRef<number | null>(null);
  const typedRef = useRef(0);
  const shownRef = useRef<Shown | null>(null);
  const facesRef = useRef(faces);
  const ctrl = useRef(false);
  const modal = useRef(false);
  const live = useRef({ scene, data, audio, onDone, textSpeed });
  live.current = { scene, data, audio, onDone, textSpeed };
  modal.current = confirmSkip || showLog;
  shownRef.current = shown;
  typedRef.current = typed;
  facesRef.current = faces;

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    if (waitTimer.current !== null) window.clearTimeout(waitTimer.current);
    live.current.onDone();
  }, []);

  /** Run lines until one needs the player: speech, a card, or a timed wait. */
  const run = useCallback(() => {
    if (finished.current) return;
    const { scene: sc, data: d, audio: au } = live.current;
    for (;;) {
      const line = sc.lines[idx.current++];
      if (!line) { finish(); return; }
      if ('do' in line) {
        switch (line.do) {
          case 'bg': setBg(line.bg); break;
          case 'music': au.music(line.music); break;
          case 'sfx': au.sfx(line.sfx); break;
          case 'flash': setFlash((n) => n + 1); break;
          case 'shake': setShake((n) => n + 1); break;
          case 'card':
            setShown({ kind: 'card', text: line.text });
            setTyped(0);
            setLog((l) => [...l, { name: '', text: line.text }]);
            return;
          case 'wait':
            setShown(null);
            waitTimer.current = window.setTimeout(() => { waitTimer.current = null; run(); }, line.ms);
            return;
        }
        continue;
      }
      const narrator = line.who === 'narrator';
      const sp = narrator ? { name: '', tone: 'neutral' as const, isPilot: false } : resolveSpeaker(d, line.who);
      let side: 'left' | 'right' = line.side ?? 'left';
      if (!narrator) {
        const cur = facesRef.current;
        if (!line.side) {
          if (cur.left?.who === line.who) side = 'left';
          else if (cur.right?.who === line.who) side = 'right';
          else side = cur.left && !cur.right ? 'right' : cur.left && cur.right ? 'left' : 'left';
        }
        const next = { ...cur, [side]: { who: line.who, expr: line.expr ?? 'neutral' } };
        facesRef.current = next;
        setFaces(next);
        if (line.voice && sp.isPilot) au.voice(line.who, line.voice);
      }
      const { text, terms } = splitTerms(line.text);
      setShown({ kind: 'say', who: line.who, name: sp.name, tone: sp.tone, text, terms, narrator, side });
      setTyped(0);
      setLog((l) => [...l, { name: sp.name, text }]);
      return;
    }
  }, [finish]);

  useEffect(() => {
    idx.current = 0;
    finished.current = false;
    facesRef.current = { left: null, right: null };
    setFaces({ left: null, right: null });
    setLog([]);
    setBg(scene.bg);
    if (scene.music !== undefined) audio.music(scene.music);
    run();
    return () => { if (waitTimer.current !== null) window.clearTimeout(waitTimer.current); };
    // The scene is fixed for the life of the component; the app keys it by scene id.
  }, []);

  // Typewriter: characters per second, accumulated so high speeds stay smooth.
  useEffect(() => {
    if (!shown) return;
    const total = shown.text.length;
    let acc = 0;
    let last = performance.now();
    let lastTick = 0;
    const id = window.setInterval(() => {
      const now = performance.now();
      acc += ((now - last) / 1000) * Math.max(5, live.current.textSpeed);
      last = now;
      const n = Math.min(total, Math.floor(acc));
      if (n <= typedRef.current) return;
      typedRef.current = n;
      setTyped(n);
      if (n - lastTick >= 3 && shown.kind === 'say' && !shown.narrator) { lastTick = n; live.current.audio.sfx('ui-text'); }
      if (n >= total) window.clearInterval(id);
    }, 16);
    return () => window.clearInterval(id);
  }, [shown]);

  const press = useCallback(() => {
    if (finished.current || modal.current) return;
    if (waitTimer.current !== null) {
      window.clearTimeout(waitTimer.current);
      waitTimer.current = null;
      run();
      return;
    }
    const s = shownRef.current;
    if (s && typedRef.current < s.text.length) {
      typedRef.current = s.text.length;
      setTyped(s.text.length);
      return;
    }
    live.current.audio.sfx('ui-select');
    run();
  }, [run]);

  // Holding Ctrl fast-forwards.
  useEffect(() => {
    const down = (e: KeyboardEvent) => { if (e.key === 'Control') ctrl.current = true; };
    const up = (e: KeyboardEvent) => { if (e.key === 'Control') ctrl.current = false; };
    const blur = () => { ctrl.current = false; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    const id = window.setInterval(() => { if (ctrl.current) press(); }, 70);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      window.clearInterval(id);
    };
  }, [press]);

  useWindowKey((e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (showLog) setShowLog(false);
      else if (confirmSkip) setConfirmSkip(false);
      else { audio.sfx('ui-select'); setConfirmSkip(true); }
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && !fromControl(e)) {
      e.preventDefault();
      press();
    } else if ((e.key === 'l' || e.key === 'L') && !e.ctrlKey && !fromControl(e)) {
      setShowLog((v) => !v);
    }
  });

  const bgUrl = storyBgUrl(manifest, bg);
  const speaking = shown?.kind === 'say' && !shown.narrator ? shown.side : null;
  const complete = shown ? typed >= shown.text.length : false;

  const stagePortrait = (side: 'left' | 'right') => {
    const f = faces[side];
    if (!f) return null;
    const sp = resolveSpeaker(data, f.who);
    return (
      <div className={`sty-who ${side}${speaking === side ? ' lit' : ''}`} key={side}>
        <Portrait variant="stage" name={sp.name} tone={sp.tone} src={pilotPicUrl(manifest, data.pilots[f.who]?.portrait ?? f.who, f.expr)} dim={speaking !== null && speaking !== side} flip={side === 'right'} />
      </div>
    );
  };

  return (
    <div className="scr sty" onClick={press} role="presentation">
      <div className={`sty-shake${shake > 0 && !reduced ? ' go' : ''}`} key={`shake${shake}`}>
        <div className="sty-bg" aria-hidden>
          {bgUrl ? <img src={bgUrl} alt="" draggable={false} /> : (
            <div className="sty-bgfill"><span>{scene.id}<br /><small>{bg}</small></span></div>
          )}
          <div className="sty-vignette" />
        </div>
        <div className="sty-cast">{stagePortrait('left')}{stagePortrait('right')}</div>

        {shown?.kind === 'say' && (
          <div className={`sty-box bracket ${shown.narrator ? 'narr' : ''}`} aria-live="polite">
            {!shown.narrator && (
              <div className={`sty-plate lower-third ${shown.tone === 'enemy' ? 'enemy' : shown.tone === 'neutral' ? 'neutral' : ''} ${shown.side}`}>{shown.name}</div>
            )}
            <p className="sty-text">
              <span>{rich(shown.text, shown.terms, 0, typed)}</span><span className="sty-ghost">{shown.text.slice(typed)}</span>
            </p>
            {complete && <span className="sty-more" aria-hidden>{'▼'}</span>}
          </div>
        )}

        {shown?.kind === 'card' && (
          <div className="sty-card" aria-live="polite">
            <div className="sty-card-in">
              <p><span>{shown.text.slice(0, typed)}</span><span className="sty-ghost">{shown.text.slice(typed)}</span></p>
              <div className="sty-card-rule" aria-hidden />
            </div>
          </div>
        )}
      </div>

      {flash > 0 && !reduced && <div className="sty-flash" key={`f${flash}`} aria-hidden />}

      <div className="sty-tools" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="btn small" onClick={() => setShowLog(true)}>Log</button>
        <button type="button" className="btn small" onClick={() => setConfirmSkip(true)}>Skip</button>
      </div>
      <p className="sty-hint" aria-hidden>Enter to advance, hold Ctrl to fast-forward</p>

      {confirmSkip && (
        <div className="slip-wrap" onClick={(e) => e.stopPropagation()}>
          <div className="slip bracket" role="alertdialog" aria-label="Skip this scene">
            <h2 className="slip-title">Skip this scene?</h2>
            <p>The story jumps to its end. The log keeps what you have seen.</p>
            <div className="slip-actions">
              <button type="button" className="btn" onClick={() => setConfirmSkip(false)}>Keep watching</button>
              <button type="button" className="btn primary" autoFocus onClick={finish}>Skip</button>
            </div>
          </div>
        </div>
      )}

      {showLog && (
        <div className="slip-wrap" onClick={(e) => { e.stopPropagation(); setShowLog(false); }}>
          <div className="slip sty-log bracket" role="dialog" aria-label="Backlog" onClick={(e) => e.stopPropagation()}>
            <header className="set-head">
              <h2 className="slip-title">Backlog</h2>
              <button type="button" className="btn" autoFocus onClick={() => setShowLog(false)}>Close</button>
            </header>
            <ol className="sty-loglist">
              {log.map((l, i) => (
                <li key={i}>{l.name && <b>{l.name}</b>}<span>{l.text}</span></li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
