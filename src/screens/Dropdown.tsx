import { useEffect, useId, useRef, useState } from 'react';

export interface DropdownOption<T extends string> { value: T; label: string; detail?: string; disabled?: boolean }

/** Custom dropdown (no native select popup). Arrow keys move, Enter or Space picks, Esc closes. */
export function Dropdown<T extends string>({ value, options, onChange, label }: {
  value: T; options: DropdownOption<T>[]; onChange(v: T): void; label: string;
}) {
  const [open, setOpen] = useState(false);
  const cur = Math.max(0, options.findIndex((o) => o.value === value));
  const [hi, setHi] = useState(cur);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  const pick = (i: number) => {
    const o = options[i];
    if (!o || o.disabled) return;
    onChange(o.value);
    setOpen(false);
  };
  const step = (d: 1 | -1) => {
    let i = hi;
    for (let n = 0; n < options.length; n++) {
      i = (i + d + options.length) % options.length;
      if (!options[i]?.disabled) break;
    }
    setHi(i);
  };

  return (
    <div className="dd" ref={root}>
      <button type="button" className="dd-btn" aria-haspopup="listbox" aria-expanded={open} aria-label={label} aria-controls={id}
        onClick={() => { setHi(cur); setOpen(!open); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!open) { setHi(cur); setOpen(true); } else step(e.key === 'ArrowDown' ? 1 : -1);
          } else if ((e.key === 'Enter' || e.key === ' ') && open) {
            e.preventDefault(); pick(hi);
          } else if (e.key === 'Escape' && open) {
            e.preventDefault(); e.stopPropagation(); setOpen(false);
          }
        }}>
        <span className="dd-val">{options[cur]?.label ?? ''}</span>
        <span className="dd-caret" aria-hidden>{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <ul className="dd-list bracket" role="listbox" id={id} aria-label={label}>
          {options.map((o, i) => (
            <li key={o.value} role="option" aria-selected={o.value === value} aria-disabled={o.disabled}
              className={`dd-opt${i === hi ? ' hi' : ''}${o.value === value ? ' sel' : ''}${o.disabled ? ' off' : ''}`}
              onPointerEnter={() => setHi(i)} onClick={() => pick(i)}>
              <span>{o.label}</span>
              {o.detail && <small>{o.detail}</small>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
