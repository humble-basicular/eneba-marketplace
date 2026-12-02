import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from './Icons';

/**
 * Horizontal scroller used by product, category and screenshot rails. Native
 * overflow scroll (works with touch and trackpads) plus arrow buttons that scroll
 * one "page". An arrow is only shown when there is something to scroll to in that
 * direction, so a rail whose items all fit has no arrows at all.
 */
export function Rail({ children, label, className = '' }: { children: ReactNode; label: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 1);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  }, []);

  // Re-check when the rail is resized (window width) or its content changes.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    update();
    if (typeof ResizeObserver === 'undefined') return; // old browsers / test DOM
    const ro = new ResizeObserver(update);
    ro.observe(el);
    for (const child of Array.from(el.children)) ro.observe(child);
    return () => ro.disconnect();
  }, [update, children]);

  const scroll = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth, behavior: 'smooth' }); // one full page; scroll-snap aligns it
  };

  return (
    <div className={`rail ${className}`}>
      {canLeft && (
        <button className="rail__arrow rail__arrow--left" aria-label={`Scroll ${label} left`} onClick={() => scroll(-1)}>
          <ChevronLeft />
        </button>
      )}
      <div className="rail__track" ref={ref} role="region" aria-label={label} tabIndex={0} onScroll={update}>
        {children}
      </div>
      {canRight && (
        <button className="rail__arrow rail__arrow--right" aria-label={`Scroll ${label} right`} onClick={() => scroll(1)}>
          <ChevronRight />
        </button>
      )}
    </div>
  );
}
