import { fmt } from './hooks';

export type BarTone = 'hp' | 'en' | 'xp' | 'gold' | 'teal' | 'red' | 'amber';

/** A flat meter. The fill is a transform so it can animate cheaply. */
export function Bar({ value, max, tone = 'teal', label, numbers = true, slow = false, instant = false }: {
  value: number; max: number; tone?: BarTone; label?: string; numbers?: boolean; slow?: boolean; instant?: boolean;
}) {
  const frac = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div className="bar" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      {label && <span className="bar-label">{label}</span>}
      <span className="bar-track">
        <span className={`bar-fill ${tone}${slow ? ' slow' : ''}${instant ? ' instant' : ''}`} style={{ transform: `scaleX(${frac})` }} />
      </span>
      {numbers && <span className="bar-num num">{fmt(value)}<i>/</i>{fmt(max)}</span>}
    </div>
  );
}
