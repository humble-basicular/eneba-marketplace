-- Eneba-style marketplace schema (PostgreSQL 15+, works on Neon).
-- Idempotent: drops everything and recreates it, so `psql -f schema.sql` always
-- gives a clean database. Run seed.php afterwards for demo data.

CREATE EXTENSION IF NOT EXISTS pg_trgm;   -- trigram similarity for typo-tolerant search
CREATE EXTENSION IF NOT EXISTS unaccent;  -- "Pokémon" matches "pokemon"

DROP VIEW IF EXISTS product_stats;
DROP VIEW IF EXISTS offer_stock;
DROP TABLE IF EXISTS keys, order_items, orders, deals, banners, home_blocks,
    offers, sellers, product_genres, products, genres, regions, platforms,
    product_types, auth_tokens, login_attempts, users CASCADE;

-- unaccent() is only STABLE, so it cannot be used in an index. This wrapper
-- pins the dictionary and is declared IMMUTABLE (the standard workaround),
-- which lets us build a trigram index on the normalised product name.
CREATE OR REPLACE FUNCTION search_norm(t text) RETURNS text
    LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
    AS $$ SELECT lower(public.unaccent('public.unaccent'::regdictionary, t)) $$;

-- ---------------------------------------------------------------- users / auth

CREATE TABLE users (
    id            bigserial PRIMARY KEY,
    email         text NOT NULL UNIQUE,          -- stored lower-cased
    password_hash text NOT NULL,                 -- password_hash() output (bcrypt/argon)
    display_name  text NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now()
);

-- We never store the raw token: only its sha256. A DB leak then does not leak
-- working sessions.
CREATE TABLE auth_tokens (
    id          bigserial PRIMARY KEY,
    user_id     bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  char(64) NOT NULL UNIQUE,
    expires_at  timestamptz NOT NULL,
    revoked_at  timestamptz,
    created_at  timestamptz NOT NULL DEFAULT now()
);

-- Failed logins, for throttling password guessing (see AuthService::login).
-- Same statement as db/migrations/001_login_attempts.sql.
CREATE TABLE IF NOT EXISTS login_attempts (
    id         bigserial PRIMARY KEY,
    email      text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS login_attempts_email_idx ON login_attempts(email, created_at);

-- ---------------------------------------------------------------- catalog

CREATE TABLE product_types (
    id       serial PRIMARY KEY,
    slug     text NOT NULL UNIQUE,
    name     text NOT NULL,
    icon     text NOT NULL,
    position int NOT NULL DEFAULT 0
);

CREATE TABLE platforms (
    id       serial PRIMARY KEY,
    slug     text NOT NULL UNIQUE,
    name     text NOT NULL,
    icon     text NOT NULL,
    position int NOT NULL DEFAULT 0
);

CREATE TABLE regions (
    id       serial PRIMARY KEY,
    slug     text NOT NULL UNIQUE,
    name     text NOT NULL,
    position int NOT NULL DEFAULT 0
);

CREATE TABLE genres (
    id   serial PRIMARY KEY,
    slug text NOT NULL UNIQUE,
    name text NOT NULL
);

CREATE TABLE products (
    id            bigserial PRIMARY KEY,
    slug          text NOT NULL UNIQUE,
    name          text NOT NULL,
    type_id       int NOT NULL REFERENCES product_types(id),
    platform_id   int NOT NULL REFERENCES platforms(id),
    region_id     int NOT NULL REFERENCES regions(id),
    description   text NOT NULL DEFAULT '',
    developer     text,
    publisher     text,
    release_date  date,
    cover_url     text,
    screenshots   jsonb NOT NULL DEFAULT '[]'::jsonb,
    msrp_cents    int CHECK (msrp_cents > 0),
    popularity    int NOT NULL DEFAULT 0,        -- seeded "how much people want it" score
    rating        numeric(2,1) CHECK (rating BETWEEN 0 AND 5),
    ratings_count int NOT NULL DEFAULT 0,
    created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX products_type_idx ON products(type_id);
CREATE INDEX products_platform_idx ON products(platform_id);
CREATE INDEX products_region_idx ON products(region_id);
CREATE INDEX products_popularity_idx ON products(popularity DESC);
-- GIN trigram index makes LIKE '%x%' and similarity searches index-assisted.
CREATE INDEX products_name_trgm_idx ON products USING gin (search_norm(name) gin_trgm_ops);

CREATE TABLE product_genres (
    product_id bigint NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    genre_id   int NOT NULL REFERENCES genres(id) ON DELETE CASCADE,
    PRIMARY KEY (product_id, genre_id)
);
CREATE INDEX product_genres_genre_idx ON product_genres(genre_id);

-- ---------------------------------------------------------------- marketplace

CREATE TABLE sellers (
    id            bigserial PRIMARY KEY,
    name          text NOT NULL UNIQUE,
    rating        int NOT NULL CHECK (rating BETWEEN 0 AND 100),  -- % positive
    ratings_count int NOT NULL DEFAULT 0,
    country       char(2) NOT NULL
);

-- One seller selling one product at one price. Stock is not a column: it is
-- the number of keys that can currently be bought (see offer_stock view).
CREATE TABLE offers (
    id          bigserial PRIMARY KEY,
    product_id  bigint NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    seller_id   bigint NOT NULL REFERENCES sellers(id),
    price_cents int NOT NULL CHECK (price_cents > 0),
    created_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (product_id, seller_id)
);
CREATE INDEX offers_product_idx ON offers(product_id);

CREATE TABLE orders (
    id             bigserial PRIMARY KEY,
    user_id        bigint NOT NULL REFERENCES users(id),
    status         text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'cancelled')),
    total_cents    int NOT NULL,
    reserved_until timestamptz NOT NULL,          -- keys are held for the buyer until then
    payment_last4  char(4),
    created_at     timestamptz NOT NULL DEFAULT now(),
    paid_at        timestamptz
);
CREATE INDEX orders_user_idx ON orders(user_id, created_at DESC);

-- Price and seller are copied at order time so later price changes do not
-- rewrite history.
CREATE TABLE order_items (
    id               bigserial PRIMARY KEY,
    order_id         bigint NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    offer_id         bigint NOT NULL REFERENCES offers(id),
    product_id       bigint NOT NULL REFERENCES products(id),
    seller_id        bigint NOT NULL REFERENCES sellers(id),
    unit_price_cents int NOT NULL,
    quantity         int NOT NULL CHECK (quantity BETWEEN 1 AND 10),
    created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_items_order_idx ON order_items(order_id);
CREATE INDEX order_items_product_created_idx ON order_items(product_id, created_at);

-- Every key is one sellable unit. Lifecycle: available -> reserved (by an
-- order item, until reserved_until) -> sold. A reserved key whose time ran out
-- counts as available again; we do not need a cron job to "free" it.
CREATE TABLE keys (
    id             bigserial PRIMARY KEY,
    offer_id       bigint NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
    code           text NOT NULL UNIQUE,
    status         text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'reserved', 'sold')),
    reserved_until timestamptz,
    order_item_id  bigint REFERENCES order_items(id) ON DELETE SET NULL,
    sold_at        timestamptz
);
CREATE INDEX keys_offer_status_idx ON keys(offer_id, status);
CREATE INDEX keys_order_item_idx ON keys(order_item_id);

-- ---------------------------------------------------------------- homepage

-- The homepage is data: the frontend renders these rows in order and fetches
-- each block from its `source` endpoint.
CREATE TABLE home_blocks (
    id       text PRIMARY KEY,
    type     text NOT NULL CHECK (type IN ('banner', 'product_rail', 'deals', 'category_tiles')),
    title    text NOT NULL,
    source   text NOT NULL,
    position int NOT NULL,
    enabled  boolean NOT NULL DEFAULT true
);

CREATE TABLE banners (
    id         serial PRIMARY KEY,
    variant    text NOT NULL DEFAULT 'wide' CHECK (variant IN ('wide', 'tall')),  -- landscape hero or portrait tile
    title      text NOT NULL,
    subtitle   text NOT NULL DEFAULT '',
    image_url  text NOT NULL,
    cta_label  text NOT NULL,
    cta_href   text NOT NULL,
    position   int NOT NULL DEFAULT 0,
    enabled    boolean NOT NULL DEFAULT true
);

CREATE TABLE deals (
    id         serial PRIMARY KEY,
    product_id bigint NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    starts_at  timestamptz NOT NULL DEFAULT now(),
    ends_at    timestamptz NOT NULL,
    position   int NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------- views

-- Keys you can buy right now: free ones plus reservations that expired.
CREATE VIEW offer_stock AS
SELECT o.id AS offer_id,
       o.product_id,
       o.seller_id,
       o.price_cents,
       count(k.id) FILTER (
           WHERE k.status = 'available'
              OR (k.status = 'reserved' AND k.reserved_until < now())
       )::int AS stock
FROM offers o
LEFT JOIN keys k ON k.offer_id = o.id
GROUP BY o.id;

-- Per-product numbers shown on every product card.
CREATE VIEW product_stats AS
SELECT product_id,
       min(price_cents) FILTER (WHERE stock > 0) AS from_price_cents,
       count(*) FILTER (WHERE stock > 0)::int     AS offers_count
FROM offer_stock
GROUP BY product_id;
