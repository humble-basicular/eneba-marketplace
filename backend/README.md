# Backend: plain-PHP REST API

The JSON API behind the Eneba-style store. The contract it implements is `docs/API.md`.
PHP 8.3+, PostgreSQL 15+ (with the `pg_trgm` and `unaccent` extensions), no framework.

## Run locally

```bash
cd backend
composer install                       # only PHPUnit; the app itself has no dependencies

createdb eneba                         # dev database
createdb eneba_test                    # used (and wiped) by the tests

php db/seed.php                        # applies db/schema.sql, then loads demo data
composer serve                         # = php -S localhost:8080 -t public
curl localhost:8080/api/health         # {"ok":true,"db":true}

composer test                          # integration tests against eneba_test
```

Connection string: `DATABASE_URL` (default `postgresql://localhost/eneba`, current OS user).
Hosted databases use the usual URL form, e.g. Neon:
`DATABASE_URL='postgres://user:pass@ep-xxx.eu-central-1.aws.neon.tech/eneba?sslmode=require' php db/seed.php`.
Tests use `TEST_DATABASE_URL` (default `postgresql://localhost/eneba_test`, see `phpunit.xml`).
`schema.sql` drops and recreates everything, so re-running the seed always gives the same clean data.

The Vite dev server calls the API from another port; CORS is allowed for any `localhost` /
`127.0.0.1` origin (more origins: `CORS_ORIGINS=https://a.com,https://b.com`).

On Vercel, `api/index.php` (repo root) just requires `public/index.php`; `vercel.json` sends `/api/*` to it.

## Layout

```
public/index.php      front controller: autoload, CORS, App::handle(Request::fromGlobals())->send()
src/App.php           wires services into controllers and lists every route
src/Http/             Request, Response, Router, HttpException (error JSON)
src/Controllers/      thin: read input, call a service, return a Response
src/Services/         the real work, plain SQL through PDO
  CatalogService      store listing (filters, facets, sort, paging), product page, ProductCard mapping
  SearchService       typo-tolerant matching, ranking, "did you mean"
  HomeService         homepage layout + one method per block
  AuthService         register/login, hashed bearer tokens
  OrderService        create (reserve keys), pay, read orders
  PaymentGateway      fake card processor (Luhn, expiry, 4242 / 4000...0002)
src/Database.php      DATABASE_URL -> PDO
src/Seeder.php        deterministic demo data (db/data/*.php)
db/schema.sql         tables, indexes, views
tests/                PHPUnit integration tests (real database, in-process requests)
```

## How it works

**Request flow.** `index.php` builds a `Request` from the superglobals and hands it to `App`.
The `Router` matches method + path (`/api/products/{slug}`), the controller validates input and
calls a service, the service runs prepared SQL and returns plain arrays, and `Response` encodes
JSON. Any `HttpException` (404, 409 `out_of_stock`, 422 with `fields`, ...) becomes the contract's
`{"error": {"code", "message", "fields"?}}`; unexpected exceptions become a generic 500 and are
logged. Tests call `App::handle()` directly with hand-made requests, so they cover everything except
the few lines in `index.php`.

**Why plain PHP.** The task is small: about 20 endpoints. A small router plus PDO keeps every
step visible (no hidden ORM queries, no container magic) and has zero runtime dependencies, which
also makes the Vercel PHP runtime trivial. The cost is writing SQL by hand, which here is a benefit:
facets, stock and key locking are all SQL features.

**Stock is computed, not stored.** Every key is a row (`available` / `reserved` / `sold`).
The `offer_stock` view counts keys that can be bought now: available ones plus reserved ones whose
`reserved_until` has passed. `product_stats` derives each card's `fromPriceCents` (cheapest
in-stock offer) and `offersCount`. So a price or "sold out" label can never drift from the keys.

**Listing and facets.** Filters are turned into one `WHERE` clause with bound parameters. Each facet
(platform, region, type, genre) is counted with all filters *except its own*, so ticking "Steam"
still shows how many PSN products there are. `priceRange` likewise ignores the price filter.

**Search.** Names are compared through `search_norm()` = `lower(unaccent(name))`, indexed with a
trigram GIN index. A product matches when the normalised name contains the query, or when
`word_similarity(query, name) >= 0.3` (pg_trgm splits text into 3-letter chunks; "eldn ring" shares
most chunks with "elden ring"). Ranking: exact name > prefix > substring > trigram similarity, then
popularity. "Did you mean" appears only when no name literally contains the query; it suggests the
closest name.

**Key reservation (no double selling).** `POST /api/orders` runs in one transaction. For each line it
selects the needed keys with `SELECT ... FOR UPDATE SKIP LOCKED`: the rows are locked until commit,
and a concurrent checkout skips locked rows instead of waiting, so two buyers can never get the same
key. Fewer rows than requested means `409 out_of_stock` and a rollback. The keys are marked
`reserved` for 15 minutes. Paying locks the order row (`FOR UPDATE`) so double clicks run one after
the other: the second sees `paid` and returns the same order (idempotent). If the reservation ran
out, or another buyer already took an expired key, the order is cancelled, its remaining keys are
released and the API answers `409 reservation_expired`. A declined card changes nothing, so the
buyer can retry while the reservation lasts. Prices always come from the database; the cart in the
browser only sends offer ids and quantities.

**Auth.** `password_hash()` (bcrypt) for passwords. Tokens are 32 random bytes sent to the client
as hex; the database stores only `sha256(token)`, with a 30-day expiry. Logout sets `revoked_at`.

**Homepage.** `home_blocks` rows (position, enabled) define which blocks appear and where; each
block has its own endpoint and query, so one failing block does not break the page.
