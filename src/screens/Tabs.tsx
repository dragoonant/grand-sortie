import { useRef } from 'react';

export interface TabDef<T extends string> { id: T; label: string }

export function Tabs<T extends string>({ tabs, value, onChange, label }: {
  tabs: TabDef<T>[]; value: T; onChange(id: T): void; label: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (to: number) => {
    const n = tabs.length;
    const i = ((to % n) + n) % n;
    const t = tabs[i];
    if (!t) return;
    onChange(t.id);
    refs.current[i]?.focus();
  };
  return (
    <div className="tabs" role="tablist" aria-label={label}
      onKeyDown={(e) => {
        const cur = tabs.findIndex((t) => t.id === value);
        if (e.key === 'ArrowRight') { e.preventDefault(); move(cur + 1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); move(cur - 1); }
        else if (e.key === 'Home') { e.preventDefault(); move(0); }
        else if (e.key === 'End') { e.preventDefault(); move(tabs.length - 1); }
      }}>
      {tabs.map((t, i) => (
        <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-selected={t.id === value} tabIndex={t.id === value ? 0 : -1}
          className={`tab${t.id === value ? ' on' : ''}`} ref={(el) => { refs.current[i] = el; }} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}
