import { useState } from 'react';
import type { Manifest } from '../assets/manifest';
import type { MachineDef } from '../engine/types';
import { initials, machinePicUrl } from './art';

/** A machine's idle pose, or a two-tone standee with its initials when there is no art. */
export function MachinePic({ machine, manifest, tone = 'player' }: { machine: MachineDef | undefined; manifest: Manifest; tone?: 'player' | 'enemy' }) {
  const src = machinePicUrl(manifest, machine);
  const [failed, setFailed] = useState<string | null>(null);
  const ok = src !== undefined && failed !== src;
  const name = machine?.name ?? '?';
  return (
    <div className={`mpic ${tone}${ok ? ' has-art' : ''}`} role="img" aria-label={name}>
      {ok ? <img src={src} alt="" draggable={false} onError={() => setFailed(src ?? null)} /> : (
        <>
          <span className="mpic-fig" aria-hidden><i /><i /><i /></span>
          <span className="mpic-ini">{initials(name)}</span>
        </>
      )}
    </div>
  );
}
