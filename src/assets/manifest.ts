// Asset manifest types and loader (docs/spec/20-scene.md section 2). The loader reads only manifest.json.
export interface PoseArt { file: string; w: number; h: number; feet: [number, number]; sockets?: Record<string, [number, number]> }
export interface UnitSet { faces: 'left' | 'right'; poses: Record<string, PoseArt>; icon: string }
export interface PilotArt { exprs: Record<string, string>; cutin?: string }
export interface BackdropLayer { file: string; layer: 'sky' | 'far' | 'mid' | 'ground' | 'fore'; y: number; scale: number; tileX?: boolean }
export interface Backdrop { layers: BackdropLayer[]; groundColor: string; ambient: string }
export interface MusicEntry { file: string; bpm?: number; entry?: number; loop?: [number, number] }
export interface AudioManifest {
  music: Record<string, MusicEntry>;
  sfx: Record<string, { files: string[]; vol?: number }>;
  voice: Record<string, Record<string, string>>;
}
export interface Manifest {
  units: Record<string, UnitSet>;
  pilots: Record<string, PilotArt>;
  backdrops: Record<string, Backdrop>;
  tiles: Record<string, string>;
  ui: Record<string, string>;
  story: Record<string, string>;
  audio: AudioManifest;
}
export const EMPTY_MANIFEST: Manifest = {
  units: {}, pilots: {}, backdrops: {}, tiles: {}, ui: {}, story: {}, audio: { music: {}, sfx: {}, voice: {} },
};
/** Base URL of the assets folder, correct under a GitHub Pages sub-path. */
export const ASSET_BASE = `${import.meta.env.BASE_URL}assets/`;
export const assetUrl = (file: string): string => ASSET_BASE + file;
/** Loads manifest.json; a missing manifest yields an empty one (every page still works on placeholders). */
export async function loadManifest(): Promise<Manifest> {
  try {
    const r = await fetch(assetUrl('manifest.json'), { cache: 'no-cache' });
    if (!r.ok) return EMPTY_MANIFEST;
    const m = (await r.json()) as Partial<Manifest>;
    return { ...EMPTY_MANIFEST, ...m, audio: { ...EMPTY_MANIFEST.audio, ...(m.audio ?? {}) } };
  } catch {
    return EMPTY_MANIFEST;
  }
}
