// A silent AudioApi for the cutting room when src/audio/index.ts is not available.
import type { AudioApi } from '../audio/api';

export function createStubAudio(): AudioApi {
  return {
    load: async () => {},
    unlock: () => {},
    music: () => {},
    themeTakeover: () => {},
    restoreBed: () => {},
    duck: () => {},
    sfx: () => {},
    voice: () => false,
    beatInfo: () => null,
    setVolumes: () => {},
    stopAll: () => {},
  };
}
