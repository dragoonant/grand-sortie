import { useState } from 'react';
import { initials } from './art';

/** A bracketed picture panel. No image, or a failed one, falls back to the initials in the display face. */
/** Portrait art is drawn facing right. `flip` mirrors it, for a speaker standing on the right so the two face each other. */
export function Portrait({ src, name, tone = 'player', variant = 'card', dim = false, flip = false }: {
  src?: string | undefined; name: string; tone?: 'player' | 'enemy' | 'neutral'; variant?: 'card' | 'stage' | 'chip'; dim?: boolean; flip?: boolean;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const ok = src !== undefined && failed !== src;
  return (
    <div className={`portrait ${variant} ${tone}${dim ? ' dim' : ''}${ok ? ' has-art' : ''}`} aria-label={name} role="img">
      {ok ? <img src={src} alt="" draggable={false} style={flip ? { transform: 'scaleX(-1)' } : undefined} onError={() => setFailed(src ?? null)} /> : <span className="portrait-ini">{initials(name)}</span>}
    </div>
  );
}
