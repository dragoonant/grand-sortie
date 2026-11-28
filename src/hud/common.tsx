// Shared HUD pieces: custom hover card and dropdown (no native tooltips or selects), bars, portraits, anchored panels.
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { assetUrl } from '../assets/manifest';
import { board } from '../app/runtime';
import { useStore } from '../app/store';
import type { Id } from '../engine/types';

export const initials = (name: string): string => {
  const parts = name.split(/[\s\-_.]+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return (parts[0] ?? '?').slice(0, 2).toUpperCase();
  return ((parts[0]?.[0] ?? '') + (parts[parts.length - 1]?.[0] ?? '')).toUpperCase();
};

/** Hook: true while a media query matches. */
export function useMedia(q: string): boolean {
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const f = (): void => setM(mq.matches);
    mq.addEventListener('change', f);
    f();
    return () => mq.removeEventListener('change', f);
  }, [q]);
  return m;
}
export const useNarrow = (): boolean => useMedia('(max-width: 900px), (max-height: 520px)');

// ---------- hover card ----------

/** A custom hover card. On touch, a tap on the wrapped element toggles it. */
export function Tip({ tip, children, className }: { tip: ReactNode; children: ReactNode; className?: string }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const show = (): void => {
    const r = ref.current?.getBoundingClientRect();
    if (r) setPos({ x: r.left + r.width / 2, y: r.top });
  };
  useEffect(() => {
    if (!pos) return;
    const away = (e: PointerEvent): void => { if (!ref.current?.contains(e.target as Node)) setPos(null); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [pos]);
  if (!tip) return <span className={className}>{children}</span>;
  return (
    <span ref={ref} className={`tip-host ${className ?? ''}`} onPointerEnter={(e) => { if (e.pointerType === 'mouse') show(); }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') setPos(null); }}
      onClick={() => (pos ? setPos(null) : show())} onFocus={show} onBlur={() => setPos(null)} tabIndex={0}>
      {children}
      {pos && <HoverCard x={pos.x} y={pos.y}>{tip}</HoverCard>}
    </span>
  );
}

function HoverCard({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState(x);
  useLayoutEffect(() => {
    const w = ref.current?.offsetWidth ?? 0;
    setLeft(Math.max(8 + w / 2, Math.min(window.innerWidth - 8 - w / 2, x)));
  }, [x]);
  return <div ref={ref} className="hovercard bracket" role="tooltip" style={{ left, top: y - 8 }}>{children}</div>;
}

// ---------- dropdown ----------

export interface DdOption<T extends string> { value: T; label: string; detail?: string; disabled?: boolean }

export function Dropdown<T extends string>({ value, options, onChange, label }: { value: T; options: DdOption<T>[]; onChange(v: T): void; label: string }) {
  const [open, setOpen] = useState(false);
  const cur = Math.max(0, options.findIndex((o) => o.value === value));
  const [hi, setHi] = useState(cur);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent): void => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  const pick = (i: number): void => {
    const o = options[i];
    if (!o || o.disabled) return;
    onChange(o.value);
    setOpen(false);
  };
  const selected = options[cur];
  return (
    <div className="hdd" ref={root}>
      <button type="button" className="hdd-btn" aria-haspopup="listbox" aria-expanded={open} aria-label={label} aria-controls={id}
        onClick={() => { setHi(cur); setOpen(!open); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); if (!open) setOpen(true); setHi((hi + 1) % options.length); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); if (!open) setOpen(true); setHi((hi - 1 + options.length) % options.length); }
          else if (e.key === 'Enter' && open) { e.preventDefault(); e.stopPropagation(); pick(hi); }
          else if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
        }}>
        <span className="hdd-label">{selected?.label ?? ''}</span>
        {selected?.detail && <span className="hdd-detail num">{selected.detail}</span>}
        <span className="hdd-caret" aria-hidden>▾</span>
      </button>
      {open && (
        <ul className="hdd-list bracket" role="listbox" id={id}>
          {options.map((o, i) => (
            <li key={o.value} role="option" aria-selected={o.value === value} aria-disabled={o.disabled}
              className={`${i === hi ? 'hi' : ''} ${o.disabled ? 'off' : ''}`}
              onPointerEnter={() => setHi(i)} onClick={() => pick(i)}>
              <span>{o.label}</span>{o.detail && <span className="hdd-detail num">{o.detail}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------- bars and portraits ----------

export function Meter({ value, max, kind, label }: { value: number; max: number; kind: 'hp' | 'en' | 'fervor'; label?: string }) {
  const f = Math.max(0, Math.min(1, value / Math.max(1, max)));
  const cls = kind === 'hp' ? (f > 0.5 ? 'hi' : f > 0.25 ? 'mid' : 'lo') : kind;
  return (
    <div className="meter">
      {label && <span className="meter-label">{label}</span>}
      <div className="meter-track"><div className={`meter-fill ${cls}`} style={{ width: `${f * 100}%` }} /></div>
      <span className="meter-num num">{Math.round(value)}<i>/{Math.round(max)}</i></span>
    </div>
  );
}

export function Portrait({ pilot, name, size = 56, tone }: { pilot: Id; name: string; size?: number; tone?: 'player' | 'enemy' }) {
  const manifest = useStore((s) => s.manifest);
  const art = manifest.pilots[pilot];
  const file = art?.exprs['neutral'] ?? Object.values(art?.exprs ?? {})[0];
  const style: CSSProperties = { width: size, height: size };
  return (
    <div className={`hportrait ${tone ?? ''}`} style={style}>
      {file ? <img src={assetUrl(file)} alt="" draggable={false} /> : <span className="num" style={{ fontSize: size * 0.4 }}>{initials(name)}</span>}
    </div>
  );
}

// ---------- panels that follow a unit on the board ----------

export function Anchored({ unit, children, className }: { unit: Id; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = (): void => {
      const el = ref.current;
      let p: { x: number; y: number; h: number } | null = null;
      try { p = board().unitClient(unit); } catch { p = null; }
      if (el && p) {
        const w = el.offsetWidth, h = el.offsetHeight;
        const W = window.innerWidth, H = window.innerHeight;
        let x = p.x + 54;
        if (x + w > W - 8) x = p.x - 54 - w;
        let y = p.y - p.h * 0.55 - h / 2;
        x = Math.max(8, Math.min(W - w - 8, x));
        y = Math.max(8, Math.min(H - h - 8, y));
        el.style.left = `${Math.round(x)}px`; el.style.top = `${Math.round(y)}px`;
        el.style.visibility = 'visible';
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [unit]);
  return <div ref={ref} className={`anchored bracket ${className ?? ''}`} style={{ visibility: 'hidden' }}>{children}</div>;
}

export function KeyHint({ k }: { k: string }) { return <kbd className="kbd">{k}</kbd>; }
