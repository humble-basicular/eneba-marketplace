// Small inline line icons (own drawings, stroke = currentColor so CSS sets the colour).
// Inline SVG avoids an icon font or extra HTTP requests and keeps them themeable.
import type { SVGProps } from 'react';
import { hasPlatformIcon, PlatformIcon } from './PlatformIcon';

type P = SVGProps<SVGSVGElement>;
const base = (p: P): P => ({
  width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, ...p,
});

export const SearchIcon = (p: P) => <svg {...base(p)}><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>;
export const CartIcon = (p: P) => <svg {...base(p)}><path d="M2.5 3.5h3l2.2 11h11l2-8H7" /><circle cx="9" cy="19" r="1.3" /><circle cx="17" cy="19" r="1.3" /></svg>;
export const UserIcon = (p: P) => <svg {...base(p)}><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4.5 4.2-6.5 8-6.5s7 2 8 6.5" /></svg>;
export const HeartIcon = (p: P) => <svg {...base(p)}><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z" /></svg>;
export const MenuIcon = (p: P) => <svg {...base(p)}><path d="M3 6h18M3 12h18M3 18h18" /></svg>;
export const CloseIcon = (p: P) => <svg {...base(p)}><path d="m5 5 14 14M19 5 5 19" /></svg>;
export const ChevronDown = (p: P) => <svg {...base(p)}><path d="m6 9 6 6 6-6" /></svg>;
export const ChevronUp = (p: P) => <svg {...base(p)}><path d="m6 15 6-6 6 6" /></svg>;
export const ChevronLeft = (p: P) => <svg {...base(p)}><path d="m15 6-6 6 6 6" /></svg>;
export const ChevronRight = (p: P) => <svg {...base(p)}><path d="m9 6 6 6-6 6" /></svg>;
export const InfoIcon = (p: P) => <svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></svg>;
export const CheckCircle = (p: P) => <svg {...base(p)}><circle cx="12" cy="12" r="9.5" /><path d="m7.5 12.5 3 3 6-7" /></svg>;
export const KeyIcon = (p: P) => <svg {...base(p)}><circle cx="16" cy="8" r="4.5" /><path d="m12.8 11.2-8.3 8.3M7 17l2 2M9.5 14.5l2 2" /></svg>;
export const BoltIcon = (p: P) => <svg {...base(p)}><path d="M13 2.5 5 13.5h6l-1 8 8-11h-6l1-8Z" /></svg>;
export const MonitorIcon = (p: P) => <svg {...base(p)}><rect x="3" y="4" width="18" height="12" /><path d="M8 20h8M12 16v4" /></svg>;
export const GamepadIcon = (p: P) => <svg {...base(p)}><path d="M7 8h10a4 4 0 0 1 4 4v1.5a3 3 0 0 1-5.4 1.8L14.5 14h-5l-1.1 1.3A3 3 0 0 1 3 13.5V12a4 4 0 0 1 4-4Z" /><path d="M8 10.5v3M6.5 12h3M15.5 11.5h.01M17.5 13h.01" /></svg>;
export const CardIcon = (p: P) => <svg {...base(p)}><rect x="3" y="6" width="18" height="13" /><path d="M3 10h18M7 15h4" /></svg>;
export const GiftIcon = (p: P) => <svg {...base(p)}><rect x="4" y="9" width="16" height="11" /><path d="M3 9h18M12 9v11M12 9S9 4 7 5.5 9 9 12 9Zm0 0s3-5 5-3.5S15 9 12 9Z" /></svg>;
export const CoinIcon = (p: P) => <svg {...base(p)}><ellipse cx="12" cy="7" rx="7" ry="3" /><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5" /></svg>;
export const BoxIcon = (p: P) => <svg {...base(p)}><path d="m3 7.5 9-4.5 9 4.5v9L12 21l-9-4.5v-9Z" /><path d="m3 7.5 9 4.5 9-4.5M12 12v9" /></svg>;
export const RepeatIcon = (p: P) => <svg {...base(p)}><path d="M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3" /></svg>;
export const CopyIcon = (p: P) => <svg {...base(p)}><rect x="8" y="8" width="12" height="12" /><path d="M16 8V4H4v12h4" /></svg>;
export const TrashIcon = (p: P) => <svg {...base(p)}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>;
export const FilterIcon = (p: P) => <svg {...base(p)}><path d="M4 6h10M18 6h2M4 12h3M11 12h9M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></svg>;
export const SortIcon = (p: P) => <svg {...base(p)}><path d="M7 4v16M4 17l3 3 3-3M13 6h8M13 11h6M13 16h4" /></svg>;

const ICONS: Record<string, (p: P) => JSX.Element> = {
  game: GamepadIcon, games: GamepadIcon, gamepad: GamepadIcon,
  'gift-card': GiftIcon, gift: GiftIcon, giftcard: GiftIcon,
  'game-points': CoinIcon, coins: CoinIcon, coin: CoinIcon,
  software: MonitorIcon, monitor: MonitorIcon,
  subscription: RepeatIcon, dlc: BoxIcon, card: CardIcon,
};

/**
 * Picks an icon for a category tile from the API's `icon` string: platform logos
 * (simple-icons) for stores, our line icons for product types, and an outlined
 * monogram as a last resort for names we don't know.
 */
export function CategoryIcon({ name, label, ...p }: P & { name: string; label: string }) {
  if (hasPlatformIcon(name)) return <PlatformIcon slug={name} {...p} />;
  const Icon = ICONS[name];
  if (Icon) return <Icon {...p} />;
  const initials = label.split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase();
  return (
    <svg {...base(p)}>
      <circle cx="12" cy="12" r="10" />
      <text x="12" y="15.5" textAnchor="middle" fontSize={initials.length > 2 ? 7 : 9} fontWeight={800} fill="currentColor" stroke="none" fontFamily="inherit">
        {initials}
      </text>
    </svg>
  );
}
