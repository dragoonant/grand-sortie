// SAVE-5: settings persist separately under gs-settings.
import { DEFAULT_SETTINGS, type Settings } from '../screens/types';

const KEY = 'gs-settings';

const num = (v: unknown, d: number, lo: number, hi: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;

export function loadSettings(): Settings {
  const d = DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...d, volumes: { ...d.volumes } };
    const p = JSON.parse(raw) as Partial<Settings>;
    const v: Partial<Settings['volumes']> = p.volumes ?? {};
    return {
      scenes: p.scenes === 'full' || p.scenes === 'short' || p.scenes === 'off' ? p.scenes : d.scenes,
      shortAfterFirst: typeof p.shortAfterFirst === 'boolean' ? p.shortAfterFirst : d.shortAfterFirst,
      reducedFlash: typeof p.reducedFlash === 'boolean' ? p.reducedFlash : d.reducedFlash,
      shake: num(p.shake, d.shake, 0, 1),
      speed: p.speed === 2 ? 2 : 1,
      volumes: {
        master: num(v.master, d.volumes.master, 0, 1),
        music: num(v.music, d.volumes.music, 0, 1),
        sfx: num(v.sfx, d.volumes.sfx, 0, 1),
        voice: num(v.voice, d.volumes.voice, 0, 1),
      },
      textSpeed: num(p.textSpeed, d.textSpeed, 10, 120),
    };
  } catch {
    return { ...d, volumes: { ...d.volumes } };
  }
}

export function saveSettings(s: Settings): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage refused: settings last for this visit */ }
}
