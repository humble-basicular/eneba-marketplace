# Eneba-style marketplace

Homework for the Eneba Software Engineer Intern 2027 assignment. Not affiliated with Eneba.

**Live:** https://eneba-intern-marketplace.vercel.app
Test card `4242 4242 4242 4242` (any future expiry, any CVC) pays; `4000 0000 0000 0002` is declined.

| Part | What it does |
|---|---|
| Store `/store` | Every product, with filters (price range, platform, region, product type, genre, in stock), facet counts, 6 sort orders, search inside results, pagination. All filter state lives in the URL, so a filtered view is shareable and the back button works. |
| Homepage `/` | The page asks the API for its layout (`/api/home/layout`, rows in table `home_blocks`), then each block loads from its own endpoint and table: banners, category tiles, bestsellers (real sales from the last 30 days + popularity), deals with countdowns, new releases. The frontend has no block content or order hardcoded; each block has its own loading and error state, and an unknown block type is skipped. |
| Search | Header search on every page with autocomplete (debounced, keyboard ↑ ↓ Enter Esc). Typo and partial-name tolerant: PostgreSQL `pg_trgm` trigram similarity + accent-insensitive substring/prefix matching, plus "Did you mean …". `eldn ring` → Elden Ring, `cyberpnk` → Cyberpunk 2077. |
| Product page | Details, screenshots, genres, and the offers of every seller (rating, stock, price) so the buyer can compare; the cheapest in-stock offer is in the buy box. Similar products below. |
| Cart and checkout | Cart in localStorage (guests can fill it). Checkout requires sign-in, re-prices everything on the server, reserves the exact keys for 15 minutes, takes a simulated card payment, then reveals the keys. |
| Auth | Register, log in, log out; checkout and order history are protected routes. Passwords hashed with bcrypt, random bearer tokens stored as SHA-256 hashes, failed-login throttling. |
| Styling | Colours, Metropolis font, square corners, card anatomy, two-row header and section bands measured from eneba.com (`docs/DESIGN.md`, screenshots in `docs/design-ref/`). |

## Stack and architecture

```
React 18 + TypeScript (Vite, React Router, TanStack Query, plain CSS)      frontend/
        │  fetch /api/*  (same origin in production)
PHP 8.3, no framework: Router → Controller → Service → PDO (REST, JSON)   backend/
        │
PostgreSQL (Neon free tier in production, local Postgres 17 in dev)
```

Deployed as one Vercel project: the frontend is a static build, `/api/*` goes to a PHP serverless function (`vercel-php` runtime, `api/index.php` → `backend/public/index.php`), and the database is a free Neon Postgres in Frankfurt.

- API contract: [`docs/API.md`](docs/API.md)
- Backend internals (request flow, search, stock and key reservation): [`backend/README.md`](backend/README.md)
- Design reference: [`docs/DESIGN.md`](docs/DESIGN.md)
- Full AI conversation log: [`docs/AI_LOG.md`](docs/AI_LOG.md)

## Scope decisions

The brief says a few features done well beat many minimal ones, so I chose:

- **Done in depth:** the purchase path (server-side pricing, key reservation that cannot double-sell under concurrency (`SELECT … FOR UPDATE SKIP LOCKED`, tested with parallel buyers), reservation expiry, idempotent payment, declined cards), search quality, the data-driven homepage, and the store filters with correct facet counts.
- **Stock is computed from the keys themselves** (a view counts available keys), so "sold out" and "from" prices cannot drift from reality.
- **Shortcuts, on purpose:** payment is a fake provider with test cards (the brief allows this); one currency (EUR); no wishlist, reviews, cashback or language switcher; seller accounts are seed data, not a seller dashboard; game art comes from Steam's public CDN.
- **Why plain PHP:** about 20 endpoints. A 60-line router and PDO keep every step visible, there are no runtime dependencies, and the SQL features this needs (facets, trigram search, row locks) are easier written directly.

## Run locally

Requirements: PHP 8.3+, Composer, PostgreSQL 15+ with `pg_trgm` and `unaccent`, Node 20+.

```bash
createdb eneba && createdb eneba_test
cd backend && composer install && php db/seed.php && composer serve   # API on :8080
cd frontend && npm ci && npm run dev                                    # app on :5173, proxies /api
```

## Tests

- `cd backend && composer test`: 54 PHPUnit integration tests against a real database (filters, facets, search typos, auth, throttling, ordering, paying, declined cards, concurrency and expiry of reservations).
- `cd frontend && npm test && npm run typecheck`: 47 Vitest tests (money formatting, cart, search keyboard behaviour, URL ↔ filters, route guard, 401 handling, checkout resume).
- End-to-end: a headless-Chrome script ran the whole journey (home → typo search → filter → product → cart → login redirect → register → declined card → paid → key shown → order history) against the live deployment.

## How I used AI

Built with Claude Code (Opus 5.5) as the lead agent: it read the assignment email and PDF, measured eneba.com's styles, wrote the spec (`docs/API.md`, `docs/DESIGN.md`), then ran two sub-agents in parallel (backend and frontend) against that contract. A third agent did an independent code review (two rounds); its findings were fixed before release. The lead agent deployed, found and fixed a production-only bug (PHP 8.3's `pdo_pgsql` sending `DEALLOCATE` through Neon's PgBouncer aborted transactions → switched to Neon's direct connection), and ran the end-to-end checks. The complete log, with every prompt, reply and tool call, is in [`docs/AI_LOG.md`](docs/AI_LOG.md), exported by `tools/export_ai_log.py`.
