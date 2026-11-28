import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/** Custom hover card (no native title tooltips). Opens on hover, focus or tap; Esc closes. */
export function HoverCard({ card, children, block = false }: { card: ReactNode; children: ReactNode; block?: boolean }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ dx: 0, below: false });
  const el = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (!open) { setPos({ dx: 0, below: false }); return; }
    const c = el.current;
    if (!c) return;
    const r = c.getBoundingClientRect();
    let dx = 0;
    if (r.left < 8) dx = 8 - r.left;
    else if (r.right > window.innerWidth - 8) dx = window.innerWidth - 8 - r.right;
    setPos({ dx, below: r.top < 8 });
  }, [open]);

  return (
    <span className={`hc${block ? ' block' : ''}`} tabIndex={0}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOpen(true); }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') setOpen(false); }}
      onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
      onClick={() => setOpen((o) => !o)}
      onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); } }}>
      {children}
      {open && (
        <span ref={el} role="tooltip" className={`hc-card bracket${pos.below ? ' below' : ''}`} style={{ transform: `translateX(${pos.dx}px)` }}>
          {card}
        </span>
      )}
    </span>
  );
}
