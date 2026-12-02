import type { SVGProps } from 'react';
import { siBattledotnet, siEa, siEpicgames, siPlaystation, siRockstargames, siSteam, siUbisoft } from 'simple-icons';

// Store/platform logos from the `simple-icons` package (CC0 licence). Named imports
// keep the bundle small: only these few paths are included, not all 3000+ icons.
// simple-icons no longer ships Xbox or Nintendo logos (removed at the brands' request),
// so those two are our own simple drawings, not the real marks.
const PATHS: Record<string, string> = {
  steam: siSteam.path,
  psn: siPlaystation.path,
  playstation: siPlaystation.path,
  'ea-app': siEa.path,
  ea: siEa.path,
  'ubisoft-connect': siUbisoft.path,
  ubisoft: siUbisoft.path,
  epic: siEpicgames.path,
  epicgames: siEpicgames.path,
  rockstar: siRockstargames.path,
  'battle-net': siBattledotnet.path,
};

export function hasPlatformIcon(slug: string): boolean {
  return slug in PATHS || slug === 'xbox' || slug === 'nintendo';
}

type P = SVGProps<SVGSVGElement> & { slug: string };

export function PlatformIcon({ slug, ...p }: P) {
  const common = { viewBox: '0 0 24 24', width: 24, height: 24, 'aria-hidden': true as const, ...p };
  if (slug === 'xbox') {
    // Own drawing: a ring with a crossed "X".
    return (
      <svg {...common} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
        <circle cx="12" cy="12" r="10" />
        <path d="M7 6.5c3 2 7.5 8 10 11M17 6.5c-3 2-7.5 8-10 11" />
      </svg>
    );
  }
  if (slug === 'nintendo') {
    // Own drawing: two joined controller halves (handheld console outline).
    return (
      <svg {...common} fill="none" stroke="currentColor" strokeWidth={1.8}>
        <path d="M10 3H7a4 4 0 0 0-4 4v10a4 4 0 0 0 4 4h3Z" />
        <path d="M14 3h3a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4h-3Z" />
        <circle cx="7" cy="8" r="1.5" fill="currentColor" />
        <circle cx="17" cy="15" r="1.5" fill="currentColor" />
      </svg>
    );
  }
  const d = PATHS[slug];
  if (!d) return null;
  return (
    <svg {...common} fill="currentColor">
      <path d={d} />
    </svg>
  );
}
