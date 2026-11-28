// Shared screen types (docs/spec/30-client.md section 4).

export interface Settings {
  scenes: 'full' | 'short' | 'off';
  shortAfterFirst: boolean;
  reducedFlash: boolean;
  /** 0 to 1. */
  shake: number;
  speed: 1 | 2;
  /** Each 0 to 1. */
  volumes: { master: number; music: number; sfx: number; voice: number };
  /** Typewriter speed in characters per second (10 to 120). */
  textSpeed: number;
}

export const DEFAULT_SETTINGS: Settings = {
  scenes: 'full',
  shortAfterFirst: true,
  reducedFlash: false,
  shake: 1,
  speed: 1,
  volumes: { master: 0.8, music: 0.7, sfx: 0.9, voice: 1 },
  textSpeed: 40,
};

export interface SaveSummary {
  episode: number;
  title: string;
  /** Where the save reopens, for example "turn 3, player phase" or "Intermission before episode 3". */
  where: string;
  /** Epoch milliseconds. */
  savedAt: number;
}
