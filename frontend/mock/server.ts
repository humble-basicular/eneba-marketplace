// DEV-ONLY mock of docs/API.md, served by Vite when MOCK_API=1 (see vite.config.ts).
// It is a rough stand-in for the PHP backend so the UI can be built and screenshotted
// without it. In-memory only; restarting the dev server resets users and orders.
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Facet, Order, ProductCard } from '../src/api/types';
import { BANNERS, PRODUCTS, type MockProduct } from './data';

type Res = ServerResponse;
const json = (res: Res, status: number, body: unknown) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(body === undefined ? '' : JSON.stringify(body));
};
const fail = (res: Res, status: number, code: string, message: string, fields?: Record<string, string>) =>
  json(res, status, { error: { code, message, ...(fields ? { fields } : {}) } });

const readBody = (req: IncomingMessage) =>
  new Promise<Record<string, unknown>>((resolve) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); }
    });
  });

const toCard = (p: MockProduct): ProductCard => ({
  id: p.id, slug: p.slug, name: p.name, title: p.title, type: p.type, platform: p.platform, region: p.region, coverUrl: p.coverUrl,
  fromPriceCents: p.fromPriceCents, msrpCents: p.msrpCents, discountPercent: p.discountPercent, offersCount: p.offersCount,
});

// --- tiny fuzzy matching (the real backend uses pg_trgm) ---
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const trigrams = (s: string) => {
  const t = new Set<string>();
  const p = `  ${norm(s)} `;
  for (let i = 0; i < p.length - 2; i++) t.add(p.slice(i, i + 3));
  return t;
};
function wordSimilarity(q: string, name: string): number {
  const a = trigrams(q);
  let best = 0;
  for (const w of norm(name).split(/[^a-z0-9]+/).filter(Boolean)) {
    const b = trigrams(w);
    const inter = [...a].filter((x) => b.has(x)).length;
    best = Math.max(best, inter / Math.min(a.size, b.size + a.size - inter));
  }
  // also compare against whole name for multi-word queries
  const b = trigrams(name);
  const inter = [...a].filter((x) => b.has(x)).length;
  return Math.max(best, inter / a.size);
}
function matches(q: string, p: MockProduct) {
  const n = norm(p.name);
  const nq = norm(q);
  if (n.includes(nq)) return 1;
  const sim = wordSimilarity(q, p.name);
  return sim >= 0.45 ? sim : 0;
}
function didYouMean(q: string): string | undefined {
  let best: { name: string; s: number } | undefined;
  for (const p of PRODUCTS) {
    const s = wordSimilarity(q, p.name);
    if (!best || s > best.s) best = { name: p.name.replace(/\s*\(.*$/, ''), s };
  }
  return best && best.s > 0.25 && norm(best.name) !== norm(q) ? best.name : undefined;
}

// --- catalog ---
function listProducts(url: URL) {
  const sp = url.searchParams;
  const list = (k: string) => (sp.get(k) ?? '').split(',').filter(Boolean);
  const q = sp.get('q')?.trim() ?? '';
  const sel = { platform: list('platform'), region: list('region'), type: list('type'), genre: list('genre') };
  const minP = sp.get('minPrice') ? Number(sp.get('minPrice')) : null;
  const maxP = sp.get('maxPrice') ? Number(sp.get('maxPrice')) : null;
  const inStock = sp.get('inStock') === '1';

  const facetOf = (p: MockProduct, k: keyof typeof sel) => (k === 'genre' ? p.genres.map((g) => g.slug) : [p[k].slug]);
  const passes = (p: MockProduct, except?: keyof typeof sel) => {
    if (q && !matches(q, p)) return false;
    if (inStock && p.fromPriceCents === null) return false;
    if (minP !== null && (p.fromPriceCents ?? -1) < minP) return false;
    if (maxP !== null && (p.fromPriceCents ?? Infinity) > maxP) return false;
    for (const k of Object.keys(sel) as (keyof typeof sel)[]) {
      if (k === except || sel[k].length === 0) continue;
      if (!facetOf(p, k).some((v) => sel[k].includes(v))) return false;
    }
    return true;
  };

  // Facet counts ignore their own filter (so you can still tick a second platform).
  const facets = {} as Record<keyof typeof sel, Facet[]>;
  for (const k of Object.keys(sel) as (keyof typeof sel)[]) {
    const counts = new Map<string, Facet>();
    for (const p of PRODUCTS) {
      const vals = k === 'genre' ? p.genres : [p[k]];
      for (const v of vals) if (!counts.has(v.slug)) counts.set(v.slug, { slug: v.slug, name: v.name, count: 0 });
      if (passes(p, k)) for (const v of vals) counts.get(v.slug)!.count++;
    }
    facets[k] = [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }

  let items = PRODUCTS.filter((p) => passes(p));
  const sort = sp.get('sort') ?? (q ? 'relevance' : 'popularity');
  const price = (p: MockProduct) => p.fromPriceCents ?? Number.MAX_SAFE_INTEGER;
  const sorters: Record<string, (a: MockProduct, b: MockProduct) => number> = {
    popularity: (a, b) => b.popularity - a.popularity,
    relevance: (a, b) => matches(q, b) - matches(q, a) || b.popularity - a.popularity,
    price_asc: (a, b) => price(a) - price(b),
    price_desc: (a, b) => (b.fromPriceCents ?? -1) - (a.fromPriceCents ?? -1),
    newest: (a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''),
    discount: (a, b) => (b.discountPercent ?? 0) - (a.discountPercent ?? 0),
  };
  items = [...items].sort(sorters[sort] ?? sorters.popularity);

  const perPage = Math.min(60, Number(sp.get('perPage')) || 24);
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const prices = PRODUCTS.map((p) => p.fromPriceCents).filter((x): x is number => x !== null);
  return {
    items: items.slice((page - 1) * perPage, page * perPage).map(toCard),
    total: items.length, page, perPage, facets,
    priceRange: { minCents: Math.min(...prices), maxCents: Math.max(...prices) },
    ...(q && items.length < 3 ? { didYouMean: didYouMean(q) } : {}),
  };
}

// --- auth + orders (in memory) ---
type MockUser = { id: number; email: string; displayName: string; password: string };
const users: MockUser[] = [{ id: 1, email: 'demo@example.com', displayName: 'Demo', password: 'password123' }];
const tokens = new Map<string, number>();
const orders: (Order & { userId: number; reservedUntil: string })[] = [];
const newToken = () => Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
const publicUser = (u: MockUser) => ({ id: u.id, email: u.email, displayName: u.displayName });
const randomKey = () => Array.from({ length: 3 }, () => Math.random().toString(36).slice(2, 7).toUpperCase().padEnd(5, 'X')).join('-');

function currentUser(req: IncomingMessage) {
  const token = (req.headers.authorization ?? '').replace(/^Bearer /, '');
  const id = tokens.get(token);
  return users.find((u) => u.id === id);
}

function luhn(num: string) {
  let sum = 0;
  for (let i = 0; i < num.length; i++) {
    let d = Number(num[num.length - 1 - i]);
    if (i % 2) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return num.length >= 12 && sum % 10 === 0;
}

const publicOrder = ({ userId: _u, ...o }: (typeof orders)[number]) => ({ ...o, reservedUntil: o.status === 'pending' ? o.reservedUntil : null });

// Simulated latency so loading skeletons are visible during development.
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function mockApiMiddleware(req: IncomingMessage, res: Res, next: () => void) {
  const url = new URL(req.url ?? '/', 'http://mock');
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = req.method ?? 'GET';
  await delay(150 + Math.random() * 200);

  try {
    if (path === '/health') return json(res, 200, { ok: true, db: true, mock: true });

    // catalog
    if (path === '/products' && method === 'GET') return json(res, 200, listProducts(url));
    let m = path.match(/^\/products\/([^/]+)$/);
    if (m && method === 'GET') {
      const p = PRODUCTS.find((x) => x.slug === decodeURIComponent(m![1]!));
      if (!p) return fail(res, 404, 'not_found', 'Product not found');
      const { offers, popularity: _p, ...product } = p;
      const similar = PRODUCTS.filter((x) => x.id !== p.id && (x.genres.some((g) => p.genres.some((h) => h.slug === g.slug)) || x.platform.slug === p.platform.slug))
        .sort((a, b) => b.popularity - a.popularity).slice(0, 8).map(toCard);
      return json(res, 200, { product, offers: [...offers].sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || a.priceCents - b.priceCents), similar });
    }
    if (path === '/search') {
      const q = url.searchParams.get('q')?.trim() ?? '';
      const limit = Number(url.searchParams.get('limit')) || 8;
      if (q.length < 2) return json(res, 200, { query: q, items: [] });
      const items = PRODUCTS.map((p) => ({ p, s: matches(q, p) })).filter((x) => x.s > 0)
        .sort((a, b) => b.s - a.s || b.p.popularity - a.p.popularity).slice(0, limit).map((x) => toCard(x.p));
      return json(res, 200, { query: q, items, ...(items.length < 3 ? { didYouMean: didYouMean(q) } : {}) });
    }

    // home
    if (path === '/home/layout') {
      return json(res, 200, {
        blocks: [
          { id: 'hero', type: 'banner', title: 'Featured', source: '/api/blocks/banners' },
          { id: 'cats', type: 'category_tiles', title: 'Categories', source: '/api/blocks/categories' },
          { id: 'best', type: 'product_rail', title: 'Best sellers', source: '/api/blocks/bestsellers' },
          { id: 'deals', type: 'deals', title: 'Deals of the week', source: '/api/blocks/deals' },
          { id: 'video', type: 'video_teaser', title: 'Unknown block type (must be skipped)', source: '/api/blocks/video' },
          { id: 'new', type: 'product_rail', title: 'New releases', source: '/api/blocks/new-releases' },
        ],
      });
    }
    if (path === '/blocks/banners') return json(res, 200, { items: BANNERS });
    if (path === '/blocks/bestsellers')
      return json(res, 200, { items: [...PRODUCTS].sort((a, b) => b.popularity - a.popularity).slice(0, 12).map(toCard) });
    if (path === '/blocks/new-releases')
      return json(res, 200, { items: [...PRODUCTS].filter((p) => p.type.slug === 'game').sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? '')).slice(0, 12).map(toCard) });
    if (path === '/blocks/deals') {
      const now = Date.now();
      return json(res, 200, {
        items: [...PRODUCTS].filter((p) => (p.discountPercent ?? 0) > 40).slice(0, 10)
          .map((p, i) => ({ ...toCard(p), dealEndsAt: new Date(now + (i + 1) * 5.5 * 3600_000).toISOString() })),
      });
    }
    if (path === '/blocks/categories') {
      const count = (f: (p: MockProduct) => boolean) => PRODUCTS.filter(f).length;
      return json(res, 200, {
        items: [
          { slug: 'game', name: 'Games', icon: 'game', href: '/store?type=game', count: count((p) => p.type.slug === 'game') },
          { slug: 'gift-card', name: 'eGift Cards', icon: 'gift-card', href: '/store?type=gift-card', count: count((p) => p.type.slug === 'gift-card') },
          { slug: 'game-points', name: 'Game Points', icon: 'game-points', href: '/store?type=game-points', count: 1 },
          { slug: 'software', name: 'Software', icon: 'software', href: '/store?type=software', count: 1 },
          { slug: 'subscription', name: 'Subscriptions', icon: 'subscription', href: '/store?type=subscription', count: 2 },
          { slug: 'dlc', name: 'DLC', icon: 'dlc', href: '/store?type=dlc', count: 2 },
          { slug: 'steam', name: 'Steam', icon: 'steam', href: '/store?platform=steam', count: count((p) => p.platform.slug === 'steam') },
          { slug: 'psn', name: 'PSN', icon: 'psn', href: '/store?platform=psn', count: 3 },
          { slug: 'xbox', name: 'Xbox', icon: 'xbox', href: '/store?platform=xbox', count: 5 },
          { slug: 'nintendo', name: 'Nintendo', icon: 'nintendo', href: '/store?platform=nintendo', count: 1 },
          { slug: 'ea-app', name: 'EA App', icon: 'ea-app', href: '/store?platform=ea-app', count: 2 },
          { slug: 'epic', name: 'Epic Games', icon: 'epic', href: '/store?platform=epic', count: 2 },
        ],
      });
    }

    // auth
    if (path === '/auth/register' && method === 'POST') {
      const b = await readBody(req);
      const fields: Record<string, string> = {};
      const email = String(b.email ?? '').trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(email)) fields.email = 'Enter a valid email address.';
      if (String(b.password ?? '').length < 8) fields.password = 'Password must be at least 8 characters.';
      if (!String(b.displayName ?? '').trim()) fields.displayName = 'Display name is required.';
      if (Object.keys(fields).length) return fail(res, 422, 'validation', 'Please fix the highlighted fields.', fields);
      if (users.some((u) => u.email === email)) return fail(res, 409, 'email_taken', 'Email already registered', { email: 'This email is already registered.' });
      const u = { id: users.length + 1, email, displayName: String(b.displayName).trim(), password: String(b.password) };
      users.push(u);
      const token = newToken();
      tokens.set(token, u.id);
      return json(res, 201, { token, user: publicUser(u) });
    }
    if (path === '/auth/login' && method === 'POST') {
      const b = await readBody(req);
      const u = users.find((x) => x.email === String(b.email ?? '').trim().toLowerCase() && x.password === b.password);
      if (!u) return fail(res, 401, 'invalid_credentials', 'Wrong email or password');
      const token = newToken();
      tokens.set(token, u.id);
      return json(res, 200, { token, user: publicUser(u) });
    }

    const user = currentUser(req);
    if (path === '/auth/me') return user ? json(res, 200, { user: publicUser(user) }) : fail(res, 401, 'unauthorized', 'Sign in required');
    if (path === '/auth/logout' && method === 'POST') {
      tokens.delete((req.headers.authorization ?? '').replace(/^Bearer /, ''));
      return json(res, 204, undefined);
    }

    // orders
    if (path.startsWith('/orders')) {
      if (!user) return fail(res, 401, 'unauthorized', 'Sign in required');
      if (path === '/orders' && method === 'POST') {
        const b = await readBody(req);
        const lines = (Array.isArray(b.items) ? b.items : []) as { offerId: number; quantity: number }[];
        const fields: Record<string, string> = {};
        const items: Order['items'] = [];
        for (const line of lines) {
          const p = PRODUCTS.find((x) => x.offers.some((o) => o.id === line.offerId));
          const offer = p?.offers.find((o) => o.id === line.offerId);
          if (!p || !offer) { fields[String(line.offerId)] = 'Offer no longer exists.'; continue; }
          if (offer.stock < line.quantity) { fields[String(line.offerId)] = offer.stock ? `Only ${offer.stock} left.` : 'Out of stock.'; continue; }
          items.push({ id: items.length + 1, product: toCard(p), seller: offer.seller, unitPriceCents: offer.priceCents, quantity: line.quantity, keys: [] });
        }
        if (!lines.length) return fail(res, 422, 'validation', 'Cart is empty', { items: 'Cart is empty.' });
        if (Object.keys(fields).length) return fail(res, 409, 'out_of_stock', 'Not enough keys', fields);
        const order = {
          id: 100 + orders.length + 1, status: 'pending' as const, createdAt: new Date().toISOString(), paidAt: null, paymentLast4: null,
          totalCents: items.reduce((s, i) => s + i.unitPriceCents * i.quantity, 0), items, userId: user.id, reservedUntil: new Date(Date.now() + 15 * 60_000).toISOString(),
        };
        // Like the real backend: a new order cancels this user's older unpaid ones.
        for (const o of orders) if (o.userId === user.id && o.status === 'pending') o.status = 'cancelled';
        orders.push(order);
        return json(res, 201, { order: publicOrder(order) });
      }
      if (path === '/orders' && method === 'GET') {
        return json(res, 200, {
          items: orders.filter((o) => o.userId === user.id).reverse()
            .map((o) => ({ id: o.id, status: o.status, totalCents: o.totalCents, createdAt: o.createdAt, itemsCount: o.items.reduce((n, i) => n + i.quantity, 0) })),
        });
      }
      m = path.match(/^\/orders\/(\d+)(\/pay)?$/);
      const order = m ? orders.find((o) => o.id === Number(m![1])) : undefined;
      if (!order) return fail(res, 404, 'not_found', 'Order not found');
      if (order.userId !== user.id) return fail(res, 403, 'forbidden', 'Not your order');
      if (!m![2]) return json(res, 200, { order: publicOrder(order) });

      if (order.status === 'paid') return json(res, 200, { order: publicOrder(order) });
      if (order.status === 'cancelled') return fail(res, 409, 'order_cancelled', 'Order was cancelled');
      if (Date.now() > Date.parse(order.reservedUntil)) return fail(res, 409, 'reservation_expired', 'Reservation expired');
      const b = await readBody(req);
      const num = String(b.cardNumber ?? '').replace(/\s/g, '');
      const fields: Record<string, string> = {};
      if (!luhn(num)) fields.cardNumber = 'Card number is not valid.';
      const exp = String(b.expiry ?? '').match(/^(\d{2})\/(\d{2})$/);
      if (!exp || new Date(2000 + Number(exp[2]), Number(exp[1])) < new Date()) fields.expiry = 'Card has expired or the date is invalid.';
      if (!/^\d{3,4}$/.test(String(b.cvc ?? ''))) fields.cvc = 'CVC must be 3 or 4 digits.';
      if (!String(b.cardholder ?? '').trim()) fields.cardholder = 'Cardholder name is required.';
      if (Object.keys(fields).length) return fail(res, 422, 'validation', 'Invalid card details', fields);
      if (num === '4000000000000002') return fail(res, 402, 'card_declined', 'Card declined');
      order.status = 'paid';
      order.paidAt = new Date().toISOString();
      order.paymentLast4 = num.slice(-4);
      for (const it of order.items) it.keys = Array.from({ length: it.quantity }, randomKey);
      return json(res, 200, { order: publicOrder(order) });
    }

    return next();
  } catch (e) {
    console.error('[mock api]', e);
    return fail(res, 500, 'server_error', 'Mock server error');
  }
}
