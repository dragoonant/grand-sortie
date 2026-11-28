import { useEffect, useRef, useState } from 'react';

export function useReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => typeof matchMedia === 'function' && matchMedia(query).matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const m = matchMedia(query);
    const on = () => setReduced(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return reduced;
}

/** True when the key event came from a control that handles Enter and Space itself. */
export function fromControl(e: KeyboardEvent): boolean {
  const t = e.target;
  if (!(t instanceof HTMLElement)) return false;
  return t.closest('button, a, input, select, textarea, [role="option"], [role="tab"], [role="menuitem"]') !== null;
}

/** Window keydown listener that always calls the latest handler. */
export function useWindowKey(handler: (e: KeyboardEvent) => void): void {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const on = (e: KeyboardEvent) => ref.current(e);
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
}

/** Calls fn once after ms; later changes to fn are used, ms is read at mount. */
export function useOnce(fn: () => void, ms: number): { fire: () => void } {
  const ref = useRef(fn);
  ref.current = fn;
  const fired = useRef(false);
  const fire = useRef(() => {
    if (fired.current) return;
    fired.current = true;
    ref.current();
  });
  useEffect(() => {
    fired.current = false;
    const t = window.setTimeout(() => fire.current(), ms);
    return () => window.clearTimeout(t);
  }, [ms]);
  return { fire: fire.current };
}

export const pad2 = (n: number): string => String(Math.max(0, Math.floor(n))).padStart(2, '0');
export const fmt = (n: number): string => Math.round(n).toLocaleString('en-US');
