import { useState } from 'react';
import { initials } from './art';

/** A bracketed picture panel. No image, or a failed one, falls back to the initials in the display face. */
export function Portrait({ src, name, tone = 'player', variant = 'card', dim = false }: {
  src?: string | undefined; name: string; tone?: 'player' | 'enemy' | 'neutral'; variant?: 'card' | 'stage' | 'chip'; dim?: boolean;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const ok = src !== undefined && failed !== src;
  return (
    <div className={`portrait ${variant} ${tone}${dim ? ' dim' : ''}${ok ? ' has-art' : ''}`} aria-label={name} role="img">
      {ok ? <img src={src} alt="" draggable={false} onError={() => setFailed(src ?? null)} /> : <span className="portrait-ini">{initials(name)}</span>}
    </div>
  );
}
