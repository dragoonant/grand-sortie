// HUD-1..6: the broadcast graphics laid over the board.
import { useEffect, useState } from 'react';
import { FLAGS } from '../app/flags';
import { dismissHint } from '../app/hints';
import { audio, board, machineOf, onMap, stageOf, statsOf, unitById } from '../app/runtime';
import { caption, set, useStore } from '../app/store';
import { canAct, endPhaseFlow, legalOf, selectUnit, setStep, toggleThreat } from '../app/ui';
import { ActionMenu, AimPanel, CommandMenu, LaunchList, TargetBar, WeaponList } from './Actions';
import { KeyHint, Meter, Tip, useNarrow } from './common';
import { ForecastPanel } from './Forecast';
import { ResponsePrompt } from './Response';
import { UnitCard } from './UnitCard';

function CornerBug() {
  const g = useStore((s) => s.presented);
  if (!g) return null;
  const stage = stageOf(g);
  return (
    <div className="bug bracket">
      <div className="bars-rule" aria-hidden />
      <div className="bug-row">
        <span className="bug-ep">EP {String(stage.episode).padStart(2, '0')}</span>
        <span className="bug-title">{stage.title}</span>
      </div>
      <div className="bug-row">
        <span className="bug-turn">TURN <b className="num">{g.turn}</b></span>
        <span className={`phase-chip ${g.phase}`}>{g.phase === 'player' ? 'PLAYER PHASE' : 'ENEMY PHASE'}</span>
      </div>
    </div>
  );
}

function Objective() {
  const g = useStore((s) => s.presented);
  const narrow = useNarrow();
  const [open, setOpen] = useState(false);
  if (!g) return null;
  const stage = stageOf(g);
  if (narrow && !open) return <button type="button" className="chip-btn bracket" onClick={() => setOpen(true)}>OBJECTIVE</button>;
  return (
    <div className="objective bracket">
      {narrow && <button type="button" className="close" onClick={() => setOpen(false)} aria-label="Close objective">×</button>}
      <div className="obj-label">OBJECTIVE</div>
      <div>{g.objectiveText || stage.objectiveText}</div>
      <div className="obj-label lose">DEFEAT IF</div>
      <div className="dim">{g.loseText || stage.loseText}</div>
      <div className={`obj-ace ${g.aceFailed ? 'failed' : ''}`}><span className="gold-mark" aria-hidden>◆</span> <b>ACE</b> {stage.ace.text}</div>
    </div>
  );
}

function Roster() {
  const g = useStore((s) => s.presented);
  const narrow = useNarrow();
  const [open, setOpen] = useState(false);
  if (!g) return null;
  const mine = g.units.filter((u) => u.side === 'player' && u.gone === 'no');
  if (narrow && !open) return <button type="button" className="chip-btn bracket" onClick={() => setOpen(true)}>ROSTER <span className="num">{mine.length}</span></button>;
  return (
    <div className="roster bracket">
      {narrow && <button type="button" className="close" onClick={() => setOpen(false)} aria-label="Close roster">×</button>}
      <div className="obj-label">ROSTER</div>
      <ul>
        {mine.map((u) => {
          const st = statsOf(g, u.id);
          const docked = u.dockedIn !== null;
          const carrier = docked ? unitById(g, u.dockedIn) : undefined;
          const click = (): void => {
            if (docked) {
              // A docked machine launches from its carrier: open the carrier's Launch list.
              if (!carrier || !onMap(carrier)) return;
              board().focus(carrier.pos);
              if (!canAct()) { audio.sfx('ui-select'); return; }
              selectUnit(carrier.id);
              if (carrier.done) caption(`${machineOf(carrier).name} has already acted.`, 'error');
              else if (legalOf('launch', carrier.id).length === 0) caption('No free tile beside the carrier to launch onto.', 'error');
              else setStep({ k: 'launch', unit: carrier.id });
              return;
            }
            if (!onMap(u)) return;
            board().focus(u.pos);
            if (canAct()) selectUnit(u.id); else audio.sfx('ui-select');
          };
          const row = (
            <button type="button" className={`roster-row ${u.done && g.phase === 'player' ? 'done' : ''} ${docked ? 'docked' : ''}`} onClick={click}>
              <span className="r-name">{machineOf(u).name}</span>
              <span className="r-hp"><Meter value={u.hp} max={st.maxHp} kind="hp" /></span>
              <span className="r-tick" aria-label={docked ? 'docked' : u.done ? 'done' : 'ready'}>{docked ? 'D' : u.done ? '✓' : ''}</span>
            </button>
          );
          return (
            <li key={u.id}>
              {docked ? <Tip passive className="row-tip" tip={<><b>Docked</b>{carrier ? <> in the {machineOf(carrier).name}.</> : '.'}<br />Click to open its Launch list.</>}>{row}</Tip> : row}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function CaptionFeed() {
  const caps = useStore((s) => s.captions);
  const hint = useStore((s) => s.hint);
  const last = caps.slice(-3);
  return (
    <div className="captions" aria-live="polite">
      {last.map((c) => <div key={c.id} className={`lower-third cap ${c.tone}`}>{c.text}</div>)}
      {hint && (
        <div className="lower-third cap hint-bar" role="status" data-hint={hint.id}>
          <span className="hint-tag">TIP</span>
          <span className="hint-text">{hint.text}</span>
          <button type="button" className="hint-x" aria-label="Dismiss tip" onClick={dismissHint}>×</button>
        </div>
      )}
    </div>
  );
}

function Buttons() {
  const g = useStore((s) => s.presented);
  const busy = useStore((s) => s.busy);
  const threat = useStore((s) => s.threat);
  const game = useStore((s) => s.game);
  if (!g) return null;
  const can = !busy && !!game && game.phase === 'player' && !game.pending && !game.over && !FLAGS.auto;
  return (
    <div className="buttons">
      <button type="button" className="btn primary" disabled={!can} onClick={endPhaseFlow}>End phase <KeyHint k="E" /></button>
      <button type="button" className={`btn ${threat ? 'on' : ''}`} aria-pressed={threat} onClick={toggleThreat}>Threat <KeyHint k="T" /></button>
      <button type="button" className="btn" onClick={() => { audio.sfx('ui-select'); set({ settingsOpen: true }); }}>Settings</button>
    </div>
  );
}

function PerfHud() {
  const [v, setV] = useState({ fps: 0, calls: 0 });
  useEffect(() => {
    const id = setInterval(() => {
      const p = (window as unknown as { __perf?: { fps: number; calls: number } }).__perf;
      if (p) setV({ fps: p.fps, calls: p.calls });
    }, 500);
    return () => clearInterval(id);
  }, []);
  return <div className="perf num">FPS {v.fps} · DRAW {v.calls}</div>;
}

function Steps() {
  const step = useStore((s) => s.step);
  const game = useStore((s) => s.game);
  const busy = useStore((s) => s.busy);
  const overlay = useStore((s) => s.overlay);
  if (!game || busy || overlay) return null;
  if (game.pending && game.toAct === 'player' && !FLAGS.auto) return <ResponsePrompt />;
  if (!canAct()) return null;
  switch (step.k) {
    case 'menu': return <ActionMenu unit={step.unit} />;
    case 'weapons': return <WeaponList unit={step.unit} />;
    case 'aim': return <AimPanel unit={step.unit} weapon={step.weapon} dir={step.dir} at={step.at} />;
    case 'forecast': return <ForecastPanel />;
    case 'commands': return <CommandMenu unit={step.unit} />;
    case 'launch': return <LaunchList unit={step.unit} />;
    case 'target': case 'cmdTarget': case 'ability': case 'dock': case 'launchTile': return <TargetBar />;
    default: return null;
  }
}

export function Hud() {
  const screen = useStore((s) => s.screen);
  const sceneActive = useStore((s) => s.sceneActive);
  const overlay = useStore((s) => s.overlay);
  const presented = useStore((s) => s.presented);
  if (screen !== 'stage' || sceneActive || overlay || !presented) return null;
  return (
    <div className="hud">
      <CornerBug />
      <div className="top-right"><Objective /><Roster /></div>
      <div className="bottom-left"><UnitCard /></div>
      <CaptionFeed />
      <Buttons />
      <Steps />
      {FLAGS.perf && <PerfHud />}
    </div>
  );
}

