// One persistent PixiJS Application for the whole game (BRD-1, SCN-3).
import { Application } from 'pixi.js';

let app: Application | null = null;
let pending: Promise<Application> | null = null;

export function initApp(host: HTMLElement): Promise<Application> {
  if (pending) return pending;
  pending = (async () => {
    const a = new Application();
    await a.init({
      resizeTo: window,
      background: 0x0b0c10,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
      preference: 'webgl',
    });
    host.appendChild(a.canvas);
    app = a;
    return a;
  })();
  return pending;
}

export function getApp(): Application {
  if (!app) throw new Error('Pixi application not initialised');
  return app;
}
