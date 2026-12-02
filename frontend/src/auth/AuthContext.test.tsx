import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getToken, setToken, TOKEN_KEY } from '../api/client';
import { AuthProvider, useAuth } from './AuthContext';

function Who() {
  const { user, loading } = useAuth();
  return <p>{loading ? 'loading' : user ? `user:${user.displayName}` : 'guest'}</p>;
}

function renderAuth() {
  const qc = new QueryClient();
  qc.setQueryData(['orders'], { items: [{ id: 1 }] }); // pretend a previous account's data
  render(
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <Who />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return qc;
}

const me = { user: { id: 1, email: 'a@b.c', displayName: 'Ann' } };

afterEach(() => vi.unstubAllGlobals());

describe('AuthProvider', () => {
  it('restores the user from a saved token', async () => {
    setToken('good');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(me), { status: 200 })));
    renderAuth();
    expect(await screen.findByText('user:Ann')).toBeInTheDocument();
  });

  it('drops the token when /auth/me says 401', async () => {
    setToken('expired');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: { code: 'unauthorized', message: 'x' } }), { status: 401 })));
    renderAuth();
    expect(await screen.findByText('guest')).toBeInTheDocument();
    expect(getToken()).toBeNull();
  });

  it('keeps the token on a network error', async () => {
    setToken('good');
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    renderAuth();
    expect(await screen.findByText('guest')).toBeInTheDocument();
    expect(getToken()).toBe('good');
  });

  it('logs out when another tab removes the token, and forgets cached orders', async () => {
    setToken('good');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(me), { status: 200 })));
    const qc = renderAuth();
    await screen.findByText('user:Ann');
    act(() => {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new StorageEvent('storage', { key: TOKEN_KEY, newValue: null }));
    });
    await waitFor(() => expect(screen.getByText('guest')).toBeInTheDocument());
    expect(qc.getQueryData(['orders'])).toBeUndefined();
  });
});
