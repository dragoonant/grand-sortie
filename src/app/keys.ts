// Keyboard (Esc back, Enter primary, E end phase, T threat, C centre, Tab cycle, WASD/arrows pan) and the long-press rules (rule 24).
import { audio, rt } from './runtime';
import { S, set } from './store';
import { back, canAct, centreOnSelection, cycleReady, endPhaseFlow, toggleThreat } from './ui';

const typing = (t: EventTarget | null): boolean => {
  const el = t as HTMLElement | null;
  if (!el || !el.tagName) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
};

export function installKeys(): () => void {
  const held = new Set<string>();
  const pan = (): void => {
    const x = (held.has('d') || held.has('arrowright') ? 1 : 0) - (held.has('a') || held.has('arrowleft') ? 1 : 0);
    const y = (held.has('s') || held.has('arrowdown') ? 1 : 0) - (held.has('w') || held.has('arrowup') ? 1 : 0);
    rt.board?.setPanKeys(x, y);
  };

  const keydown = (e: KeyboardEvent): void => {
    audio.unlock();
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const s = S();
    const stage = s.screen === 'stage';
    const blocked = !!s.overlay || s.sceneActive;

    if (k === 'escape') {
      if (e.defaultPrevented) return;
      if (s.settingsOpen) { set({ settingsOpen: false }); return; }
      if (s.creditsOpen) { set({ creditsOpen: false }); return; }
      if (s.confirm) { set({ confirm: null }); return; }
      if (stage && !blocked) back();
      return;
    }
    if (k === 'enter') {
      if (e.defaultPrevented) return;
      const btn = document.querySelector<HTMLButtonElement>('[data-primary="true"]:not(:disabled):not([aria-disabled="true"])');
      if (btn && (stage || s.confirm || s.creditsOpen)) { e.preventDefault(); btn.click(); }
      return;
    }
    if (!stage || blocked || s.settingsOpen || s.confirm) return;
    switch (k) {
      case 'e': if (!e.repeat) endPhaseFlow(); return;
      case 't': if (!e.repeat) toggleThreat(); return;
      case 'c': centreOnSelection(); return;
      case 'tab': if (canAct()) { e.preventDefault(); cycleReady(e.shiftKey ? -1 : 1); } return;
      case 'w': case 'a': case 's': case 'd': case 'arrowup': case 'arrowdown': case 'arrowleft': case 'arrowright':
        if ((e.target as HTMLElement | null)?.closest?.('.hdd')) return;
        e.preventDefault();
        held.add(k);
        pan();
        return;
      default:
    }
  };
  const keyup = (e: KeyboardEvent): void => { held.delete(e.key.toLowerCase()); pan(); };
  const blur = (): void => { held.clear(); pan(); };

  // Rule 24: a long press never selects text or pops a context menu, except in inputs.
  const noSelect = (e: Event): void => { if (!typing(e.target)) e.preventDefault(); };
  const first = (): void => audio.unlock();

  window.addEventListener('keydown', keydown);
  window.addEventListener('keyup', keyup);
  window.addEventListener('blur', blur);
  document.addEventListener('selectstart', noSelect);
  document.addEventListener('contextmenu', noSelect);
  document.addEventListener('pointerdown', first, { passive: true });
  return () => {
    window.removeEventListener('keydown', keydown);
    window.removeEventListener('keyup', keyup);
    window.removeEventListener('blur', blur);
    document.removeEventListener('selectstart', noSelect);
    document.removeEventListener('contextmenu', noSelect);
    document.removeEventListener('pointerdown', first);
  };
}
