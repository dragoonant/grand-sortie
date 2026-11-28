// BRD-4, BRD-5: pointer input on the canvas. Taps resolve to tiles only (rule 25); the camera mouse map is rule 27.
import type { Pos } from '../engine/types';
import type { Board } from './board';

export interface InputHandlers {
  onTap(tile: Pos | null): void;
  onBack(): void;
  onHover(tile: Pos | null): void;
  onFirstGesture(): void;
}

const DRAG = 7;

export function attachInput(canvas: HTMLCanvasElement, board: Board, h: InputHandlers): () => void {
  interface Ptr { x: number; y: number; sx: number; sy: number; button: number; moved: boolean; type: string }
  const ptrs = new Map<number, Ptr>();
  let pinch = 0;
  let lastHover = '';

  const hoverAt = (x: number, y: number): void => {
    const t = board.pick(x, y);
    const k = t ? `${t.x},${t.y}` : '';
    if (k !== lastHover) { lastHover = k; h.onHover(t); }
  };

  const down = (e: PointerEvent): void => {
    h.onFirstGesture();
    if (e.button === 1) e.preventDefault();
    canvas.setPointerCapture?.(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, button: e.button, moved: false, type: e.pointerType });
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      pinch = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      for (const p of ptrs.values()) p.moved = true;
    }
  };

  const move = (e: PointerEvent): void => {
    const p = ptrs.get(e.pointerId);
    if (!p) {
      if (e.pointerType === 'mouse') hoverAt(e.clientX, e.clientY);
      return;
    }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      if (pinch > 0 && d > 0) board.zoomAt((a!.x + b!.x) / 2, (a!.y + b!.y) / 2, d / pinch);
      pinch = d;
      board.panByScreen(dx / 2, dy / 2);
      return;
    }
    if (!p.moved && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > DRAG) p.moved = true;
    const pans = p.button === 1 || p.button === 2 || p.button === 0;
    if (p.moved && pans) board.panByScreen(dx, dy);
  };

  const up = (e: PointerEvent): void => {
    const p = ptrs.get(e.pointerId);
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = 0;
    if (!p) return;
    if (p.moved) return;
    if (p.button === 2) { h.onBack(); return; }
    if (p.button === 0) {
      h.onTap(board.pick(e.clientX, e.clientY));
      if (p.type !== 'mouse') { lastHover = ''; }
    }
  };

  const cancel = (e: PointerEvent): void => { ptrs.delete(e.pointerId); pinch = 0; };
  const wheel = (e: WheelEvent): void => {
    e.preventDefault();
    board.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0016));
  };
  const ctx = (e: Event): void => e.preventDefault();
  const leave = (): void => { lastHover = ''; h.onHover(null); };

  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('pointerleave', leave);
  canvas.addEventListener('wheel', wheel, { passive: false });
  canvas.addEventListener('contextmenu', ctx);
  canvas.style.touchAction = 'none';
  return () => {
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', up);
    canvas.removeEventListener('pointercancel', cancel);
    canvas.removeEventListener('pointerleave', leave);
    canvas.removeEventListener('wheel', wheel);
    canvas.removeEventListener('contextmenu', ctx);
  };
}
