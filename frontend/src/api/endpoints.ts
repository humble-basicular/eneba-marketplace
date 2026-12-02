// Typed functions for each endpoint in docs/API.md, grouped by area.
import { api } from './client';
import type {
  AuthResponse, HomeLayout, Order, OrderSummary, PaymentInput, ProductListResponse,
  ProductResponse, SearchResponse, User,
} from './types';

export const catalogApi = {
  /** `query` is the already-built query string (see store/filters.ts). */
  list: (query: string, signal?: AbortSignal) =>
    api<ProductListResponse>(`/products${query ? `?${query}` : ''}`, { signal }),
  product: (slug: string) => api<ProductResponse>(`/products/${encodeURIComponent(slug)}`),
  search: (q: string, signal?: AbortSignal) =>
    api<SearchResponse>(`/search?q=${encodeURIComponent(q)}&limit=8`, { signal }),
};

export const homeApi = {
  layout: () => api<HomeLayout>('/home/layout'),
  /** Block content comes from whatever path the layout says. */
  block: <T>(source: string) => api<T>(source),
};

export const authApi = {
  login: (email: string, password: string) =>
    api<AuthResponse>('/auth/login', { method: 'POST', body: { email, password } }),
  register: (email: string, password: string, displayName: string) =>
    api<AuthResponse>('/auth/register', { method: 'POST', body: { email, password, displayName } }),
  me: () => api<{ user: User }>('/auth/me'),
  logout: () => api<void>('/auth/logout', { method: 'POST' }),
};

export const ordersApi = {
  create: (items: { offerId: number; quantity: number }[]) =>
    api<{ order: Order }>('/orders', { method: 'POST', body: { items } }),
  pay: (id: number, payment: PaymentInput) =>
    api<{ order: Order }>(`/orders/${id}/pay`, { method: 'POST', body: payment }),
  list: () => api<{ items: OrderSummary[] }>('/orders'),
  get: (id: number) => api<{ order: Order }>(`/orders/${id}`),
};
