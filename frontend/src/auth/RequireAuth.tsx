import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';

/**
 * Route guard: guests are sent to /login?next=<where they wanted to go>,
 * so after signing in they land back on the same page (e.g. /checkout).
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <p className="page-status">Checking your session…</p>;
  if (!user) {
    const next = location.pathname + location.search;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  return <>{children}</>;
}

/**
 * Only allow same-site paths as `next`, so ?next=https://evil.com can't redirect away.
 * Must start with exactly one "/"; "//host" and any backslash ("/\\host", which
 * browsers treat like "//host") are rejected, as are control characters.
 */
export function safeNext(next: string | null, fallback = '/'): string {
  if (!next || !/^\/(?![/\\])/.test(next) || /[\\\u0000-\u001f]/.test(next)) return fallback;
  return next;
}
