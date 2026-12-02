import { useRef, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from './Icons';

/**
 * Horizontal scroller used by product and category rails. Native overflow scroll
 * (works with touch and trackpads) plus arrow buttons that scroll one "page".
 */
export function Rail({ children, label, className = '' }: { children: ReactNode; label: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: 'smooth' });
  };
  return (
    <div className={`rail ${className}`}>
      <button className="rail__arrow rail__arrow--left" aria-label={`Scroll ${label} left`} onClick={() => scroll(-1)}>
        <ChevronLeft />
      </button>
      <div className="rail__track" ref={ref} role="region" aria-label={label} tabIndex={0}>
        {children}
      </div>
      <button className="rail__arrow rail__arrow--right" aria-label={`Scroll ${label} right`} onClick={() => scroll(1)}>
        <ChevronRight />
      </button>
    </div>
  );
}
