# API contract (v1)

Base path: `/api`. JSON in, JSON out. Money is always integer **cents** (EUR). Dates ISO 8601 UTC.
Errors: HTTP status + `{"error": {"code": "string", "message": "human text", "fields"?: {"field": "msg"}}}`.
Auth: `Authorization: Bearer <token>` (opaque random token, stored hashed in DB, 30-day expiry).

## Shared shapes

```ts
type ProductCard = {
  id: number; slug: string; name: string;
  title: string;                   // Eneba-style listing title, e.g. "Elden Ring (PC) Steam Key GLOBAL"; shown on cards, search, product H1
  type: { slug: string; name: string };        // game, dlc, gift-card, subscription, software, game-points
  platform: { slug: string; name: string };    // steam, psn, xbox, nintendo, ea-app, ubisoft-connect, rockstar, battle-net, epic
  region: { slug: string; name: string };      // global, europe, north-america, united-kingdom, ...
  coverUrl: string | null;         // portrait box art (Steam library_600x900, ~2:3); null for gift cards etc.
  fromPriceCents: number | null;   // cheapest in-stock offer, null = sold out
  msrpCents: number | null;        // list price, used for "-49%" display
  discountPercent: number | null;  // round((msrp - from) / msrp * 100) when > 0
  offersCount: number;             // in-stock offers
};
type Seller = { id: number; name: string; rating: number /*0-100 %*/; ratingsCount: number; country: string };
type Offer  = { id: number; seller: Seller; priceCents: number; stock: number /* available keys */ };
type User   = { id: number; email: string; displayName: string };
```

## Catalog

`GET /api/products` — store listing.
Query: `q`, `platform` (comma list of slugs), `region` (comma), `type` (comma), `genre` (comma), `minPrice`, `maxPrice` (cents), `inStock` (`1`), `sort` = `popularity` (default) | `price_asc` | `price_desc` | `newest` | `discount` | `relevance` (default when `q` set), `page` (1-based), `perPage` (default 24, max 60).
Response:
```ts
{ items: ProductCard[]; total: number; page: number; perPage: number;
  facets: { platform: Facet[]; region: Facet[]; type: Facet[]; genre: Facet[] };   // counts reflect the other active filters
  priceRange: { minCents: number; maxCents: number };
  didYouMean?: string }   // when q given and a closer product name exists
type Facet = { slug: string; name: string; count: number };
```

`GET /api/products/{slug}` →
```ts
{ product: ProductCard & { description: string; genres: {slug,name}[]; developer: string|null; publisher: string|null;
    releaseDate: string|null; rating: number|null /*0-5*/; ratingsCount: number; screenshots: string[] };
  offers: Offer[];            // in-stock first, then by price asc
  similar: ProductCard[] }    // up to 8, same genre/platform
```
404 `not_found` if unknown slug.

## Search (typo tolerant)

`GET /api/search?q=elden rng&limit=8` → `{ query: string; items: ProductCard[]; didYouMean?: string }`
Used by the header autocomplete. Matching = case/accent-insensitive substring OR prefix OR trigram similarity (`pg_trgm`, word_similarity ≥ 0.3), ranked by similarity then popularity. Empty/short `q` (< 2 chars) → `items: []`.
The full results page uses `GET /api/products?q=...&sort=relevance`.

## Homepage (every block from its own service)

`GET /api/home/layout` → `{ blocks: { id: string; type: "banner" | "product_rail" | "deals" | "category_tiles"; title: string; source: string }[] }`
Layout rows live in table `home_blocks` (position, enabled). `source` is the API path the frontend fetches for that block; the frontend never hardcodes block content or order.

Block services (each reads its own table/query, independent; one failing must not break others):
- `GET /api/blocks/banners` → `{ items: { id, variant: "wide" | "tall", title, subtitle, imageUrl, ctaLabel, ctaHref }[] }` (table `banners`, ordered by position). The first `wide` banner is the big hero (landscape art, e.g. Steam `library_hero.jpg`); `tall` banners are portrait tiles (Steam `library_600x900.jpg`) that fill the rest of the full-width hero row.
- `GET /api/blocks/bestsellers` → `{ items: ProductCard[] }` (sales from `order_items` in last 30 days + seeded `popularity`)
- `GET /api/blocks/deals` → `{ items: (ProductCard & { dealEndsAt: string })[] }` (table `deals`, active now)
- `GET /api/blocks/new-releases` → `{ items: ProductCard[] }` (products by release_date desc, released already)
- `GET /api/blocks/categories` → `{ items: { slug, name, icon, href, count }[] }` (product types + platforms with counts)

## Auth

- `POST /api/auth/register` `{ email, password (>= 8 chars), displayName }` → 201 `{ token, user }`; 409 `email_taken`; 422 validation.
- `POST /api/auth/login` `{ email, password }` → `{ token, user }`; 401 `invalid_credentials`; 429 `too_many_attempts` after 10 failed logins for one email within 15 minutes (a successful login resets it).
- `GET /api/auth/me` → `{ user }`; 401 if no/expired token.
- `POST /api/auth/logout` → 204 (revokes the token).

## Orders, checkout, payment (signed-in only → 401 `unauthorized` otherwise)

The cart lives in the browser (localStorage) so guests can fill it; checkout re-prices everything on the server.

- `POST /api/orders` `{ items: { offerId: number; quantity: number }[] }` → 201 `{ order: Order }`.
  Server re-reads prices, reserves keys (status `reserved`, 15 min) inside one transaction (`FOR UPDATE SKIP LOCKED`). 409 `out_of_stock` with `fields` keyed by offer id if not enough keys. Quantity 1–10 per line and at most 10 keys per order (422 `fields.items` otherwise); unknown offer → 422 keyed by offer id; repeated offers are merged. A user holds at most one pending order: creating a new one cancels the previous pending order and releases its keys (restored if the new one fails).
- `POST /api/orders/{id}/pay` `{ cardNumber, expiry: "MM/YY", cvc, cardholder }` → `{ order: Order }` (status `paid`, keys revealed).
  Simulated provider: `4242 4242 4242 4242` = success, `4000 0000 0000 0002` = declined (402 `card_declined`, order stays `pending`, can retry), Luhn-invalid / expired → 422. Idempotent: paying a paid order returns it unchanged. Expired reservation → 409 `reservation_expired`.
- `GET /api/orders` → `{ items: OrderSummary[] }` newest first.
- `GET /api/orders/{id}` → `{ order: Order }` (404 if it is not the caller's order, so ids of other users' orders are not confirmed).

```ts
type Order = { id: number; status: "pending" | "paid" | "cancelled"; totalCents: number; createdAt: string; paidAt: string | null;
  reservedUntil: string | null;   // pending orders: when the reserved keys are released
  paymentLast4: string | null;
  items: { id: number; product: ProductCard; seller: Seller; unitPriceCents: number; quantity: number;
           keys: string[] /* only when paid, e.g. "7KQ2M-XXXXX-XXXXX" */ }[] };
type OrderSummary = { id: number; status: Order["status"]; totalCents: number; createdAt: string; itemsCount: number };
```

## Health
`GET /api/health` → `{ ok: true, db: true }`.
