import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, getToken, setToken, setUnauthorizedHandler } from './client';

const reply = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

afterEach(() => {
  vi.unstubAllGlobals();
  setUnauthorizedHandler(null);
});

describe('api client', () => {
  it('sends the bearer token', async () => {
    setToken('t1');
    const f = reply(200, { ok: true });
    vi.stubGlobal('fetch', f);
    await api('/orders');
    const init = (f.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer t1');
  });

  it('on 401 with a token: clears it and notifies the app', async () => {
    setToken('old');
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    vi.stubGlobal('fetch', reply(401, { error: { code: 'unauthorized', message: 'Sign in' } }));
    await expect(api('/orders')).rejects.toMatchObject({ status: 401, code: 'unauthorized' });
    expect(getToken()).toBeNull();
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('a 401 without a token (wrong password) does not trigger sign-out', async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    vi.stubGlobal('fetch', reply(401, { error: { code: 'invalid_credentials', message: 'Wrong' } }));
    await expect(api('/auth/login', { method: 'POST', body: {} })).rejects.toBeInstanceOf(ApiError);
    expect(handler).not.toHaveBeenCalled();
  });

  it('maps error fields', async () => {
    vi.stubGlobal('fetch', reply(409, { error: { code: 'out_of_stock', message: 'No keys', fields: { '12': 'Only 1 left' } } }));
    await expect(api('/orders', { method: 'POST', body: {} })).rejects.toMatchObject({ code: 'out_of_stock', fields: { '12': 'Only 1 left' } });
  });
});
