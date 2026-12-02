import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthContext } from './AuthContext';
import { RequireAuth, safeNext } from './RequireAuth';

function LoginProbe() {
  const loc = useLocation();
  return <p>login page {loc.search}</p>;
}

function renderAt(path: string, user: { id: number; email: string; displayName: string } | null, loading = false) {
  const value = { user, loading, login: async () => {}, register: async () => {}, logout: async () => {} };
  return render(
    <AuthContext.Provider value={value}>
      <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/login" element={<LoginProbe />} />
          <Route path="/checkout" element={<RequireAuth><p>secret checkout</p></RequireAuth>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('RequireAuth', () => {
  it('redirects guests to /login keeping next', () => {
    renderAt('/checkout?x=1', null);
    expect(screen.getByText(`login page ?next=${encodeURIComponent('/checkout?x=1')}`)).toBeInTheDocument();
  });

  it('renders the page for a signed-in user', () => {
    renderAt('/checkout', { id: 1, email: 'a@b.c', displayName: 'A' });
    expect(screen.getByText('secret checkout')).toBeInTheDocument();
  });

  it('waits while the session is being checked', () => {
    renderAt('/checkout', null, true);
    expect(screen.queryByText(/login page/)).not.toBeInTheDocument();
  });
});

describe('safeNext', () => {
  it('only allows local paths', () => {
    expect(safeNext('/checkout')).toBe('/checkout');
    expect(safeNext('https://evil.com')).toBe('/');
    expect(safeNext('//evil.com')).toBe('/');
    expect(safeNext(null, '/orders')).toBe('/orders');
    expect(safeNext('/\\evil.com')).toBe('/');
    expect(safeNext('/orders\\x')).toBe('/');
    expect(safeNext('/a\nb')).toBe('/');
    expect(safeNext('/orders/12?x=1')).toBe('/orders/12?x=1');
  });
});
