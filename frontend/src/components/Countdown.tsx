import { useEffect, useState } from 'react';

/** "2d 04:12:33" until `endsAt`, ticking every second. Shows "Ended" after the deadline. */
export function formatRemaining(ms: number): string {
  if (ms <= 0) return 'Ended';
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const hh = String(Math.floor((s % 86400) / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${d > 0 ? `${d}d ` : ''}${hh}:${mm}:${ss}`;
}

export function Countdown({ endsAt }: { endsAt: string }) {
  const end = new Date(endsAt).getTime();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = end - now;
  return (
    // aria-live off: a screen reader announcing every second would be unbearable.
    <span className="countdown" aria-live="off">
      {left > 0 ? <>Ends in <time dateTime={endsAt}>{formatRemaining(left)}</time></> : 'Deal ended'}
    </span>
  );
}
