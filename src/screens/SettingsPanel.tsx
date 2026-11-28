import { useEffect, useRef, type ReactNode } from 'react';
import '../styles/screens.css';
import { Dropdown } from './Dropdown';
import type { Settings } from './types';

export interface SettingsPanelProps {
  settings: Settings;
  onChange(s: Settings): void;
  onClose(): void;
  onCopyReport?(): void;
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="set-row">
      <div className="set-name"><span>{label}</span>{hint && <small>{hint}</small>}</div>
      <div className="set-ctl">{children}</div>
    </div>
  );
}

function Slider({ label, value, min, max, step, onChange, show }: {
  label: string; value: number; min: number; max: number; step: number; onChange(v: number): void; show: string;
}) {
  return (
    <label className="set-slider">
      <input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="num set-val">{show}</span>
    </label>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange(v: boolean): void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`set-toggle${on ? ' on' : ''}`} onClick={() => onChange(!on)}>
      <span>{on ? 'On' : 'Off'}</span>
    </button>
  );
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

/** An order slip: every setting in one panel, changes apply at once. */
export function SettingsPanel({ settings, onChange, onClose, onCopyReport }: SettingsPanelProps) {
  const root = useRef<HTMLDivElement>(null);
  const set = (p: Partial<Settings>) => onChange({ ...settings, ...p });
  const vol = (k: keyof Settings['volumes'], v: number) => onChange({ ...settings, volumes: { ...settings.volumes, [k]: v } });

  useEffect(() => {
    const prev = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    root.current?.querySelector<HTMLElement>('button, input')?.focus();
    return () => prev?.focus();
  }, []);
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [onClose]);

  return (
    <div className="slip-wrap" role="presentation" onClick={onClose}>
      <div className="slip set bracket" role="dialog" aria-modal="true" aria-label="Settings" ref={root} onClick={(e) => e.stopPropagation()}>
        <header className="set-head">
          <h2 className="slip-title">Settings</h2>
          <button type="button" className="btn" onClick={onClose}>Close</button>
        </header>
        <div className="set-body">
          <h3 className="set-group">Battle scenes</h3>
          <Row label="Scenes" hint="Full plays every exchange, short trims them">
            <Dropdown label="Scenes" value={settings.scenes} onChange={(v) => set({ scenes: v })}
              options={[{ value: 'full', label: 'Full' }, { value: 'short', label: 'Short' }, { value: 'off', label: 'Off', detail: 'map hits only' }]} />
          </Row>
          <Row label="Short cut after first viewing" hint="A scene seen once is trimmed next time">
            <Toggle label="Short cut after first viewing" on={settings.shortAfterFirst} onChange={(v) => set({ shortAfterFirst: v })} />
          </Row>
          <Row label="Reduced flash"><Toggle label="Reduced flash" on={settings.reducedFlash} onChange={(v) => set({ reducedFlash: v })} /></Row>
          <Row label="Screen shake"><Slider label="Screen shake" value={settings.shake} min={0} max={1} step={0.05} onChange={(v) => set({ shake: v })} show={pct(settings.shake)} /></Row>
          <Row label="Speed">
            <div className="seg" role="group" aria-label="Speed">
              {([1, 2] as const).map((s) => (
                <button key={s} type="button" aria-pressed={settings.speed === s} className={`seg-b${settings.speed === s ? ' on' : ''}`} onClick={() => set({ speed: s })}>{s}x</button>
              ))}
            </div>
          </Row>

          <h3 className="set-group">Story</h3>
          <Row label="Text speed" hint="Characters per second">
            <Slider label="Text speed" value={settings.textSpeed} min={10} max={120} step={5} onChange={(v) => set({ textSpeed: v })} show={`${settings.textSpeed}`} />
          </Row>

          <h3 className="set-group">Sound</h3>
          <Row label="Master"><Slider label="Master volume" value={settings.volumes.master} min={0} max={1} step={0.05} onChange={(v) => vol('master', v)} show={pct(settings.volumes.master)} /></Row>
          <Row label="Music"><Slider label="Music volume" value={settings.volumes.music} min={0} max={1} step={0.05} onChange={(v) => vol('music', v)} show={pct(settings.volumes.music)} /></Row>
          <Row label="Effects"><Slider label="Effects volume" value={settings.volumes.sfx} min={0} max={1} step={0.05} onChange={(v) => vol('sfx', v)} show={pct(settings.volumes.sfx)} /></Row>
          <Row label="Voice"><Slider label="Voice volume" value={settings.volumes.voice} min={0} max={1} step={0.05} onChange={(v) => vol('voice', v)} show={pct(settings.volumes.voice)} /></Row>

          {onCopyReport && (
            <>
              <h3 className="set-group">Trouble</h3>
              <Row label="Report a problem" hint="Copies the seed, the stage, the action log and the browser as JSON">
                <button type="button" className="btn" onClick={onCopyReport}>Copy report</button>
              </Row>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
