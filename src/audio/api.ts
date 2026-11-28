// The audio contract (docs/spec/20-scene.md section 8). Implemented in src/audio/index.ts.
import type { AudioManifest } from '../assets/manifest';
import type { Id } from '../engine/types';

export interface AudioApi {
  load(manifest: AudioManifest): Promise<void>;
  /** Call on the first user gesture. */
  unlock(): void;
  /** Looping bed; null stops it. */
  music(id: string | null, opts?: { fade?: number }): void;
  /** Start a pilot theme at its entry point and remember the bed. */
  themeTakeover(id: string, opts?: { fade?: number }): void;
  restoreBed(opts?: { fade?: number }): void;
  /** Music volume multiplier, reached over dur seconds. */
  duck(to: number, dur: number): void;
  sfx(name: string, opts?: { vol?: number; rate?: number; pan?: number }): void;
  /** True if a file exists for that pilot and line and it started. */
  voice(pilot: Id, line: string): boolean;
  beatInfo(): { bpm: number; nextDownbeatIn: number } | null;
  setVolumes(v: { master: number; music: number; sfx: number; voice: number }): void;
  stopAll(): void;
}
export interface AudioCue { t: number; kind: 'sfx' | 'voice' | 'music'; name: string; args?: Record<string, unknown> }
