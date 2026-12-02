-- Banner variants: one wide hero + portrait tiles. Replaces all banner rows (no FKs point at banners).
-- Idempotent:
--   psql "$DATABASE_URL_UNPOOLED" -v ON_ERROR_STOP=1 -f db/migrations/003_banner_variants.sql
BEGIN;
ALTER TABLE banners ADD COLUMN IF NOT EXISTS variant text NOT NULL DEFAULT 'wide';
ALTER TABLE banners DROP CONSTRAINT IF EXISTS banners_variant_check;
ALTER TABLE banners ADD CONSTRAINT banners_variant_check CHECK (variant IN ('wide', 'tall'));
DELETE FROM banners;
INSERT INTO banners (id, variant, title, subtitle, image_url, cta_label, cta_href, position) VALUES (1, 'wide', 'Mega Winter Sale', 'Up to -70% on thousands of games, gift cards and top-ups', 'https://cdn.cloudflare.steamstatic.com/steam/apps/1091500/library_hero.jpg', 'Shop the sale', '/store?sort=discount', 1);
INSERT INTO banners (id, variant, title, subtitle, image_url, cta_label, cta_href, position) VALUES (2, 'tall', 'Elden Ring', 'Rise, Tarnished', 'https://cdn.cloudflare.steamstatic.com/steam/apps/1245620/library_600x900.jpg', 'Buy now', '/product/elden-ring-steam-global', 2);
INSERT INTO banners (id, variant, title, subtitle, image_url, cta_label, cta_href, position) VALUES (3, 'tall', 'Baldur''s Gate 3', 'Roll for initiative', 'https://cdn.cloudflare.steamstatic.com/steam/apps/1086940/library_600x900.jpg', 'Buy now', '/product/baldurs-gate-3-steam-global', 3);
INSERT INTO banners (id, variant, title, subtitle, image_url, cta_label, cta_href, position) VALUES (4, 'tall', 'Black Myth: Wukong', 'Become the Destined One', 'https://cdn.cloudflare.steamstatic.com/steam/apps/2358720/library_600x900.jpg', 'Buy now', '/product/black-myth-wukong-steam-global', 4);
INSERT INTO banners (id, variant, title, subtitle, image_url, cta_label, cta_href, position) VALUES (5, 'tall', 'Hollow Knight: Silksong', 'Hornet''s journey begins', 'https://cdn.cloudflare.steamstatic.com/steam/apps/1030300/library_600x900.jpg', 'Buy now', '/product/hollow-knight-silksong-nintendo-europe', 5);
INSERT INTO banners (id, variant, title, subtitle, image_url, cta_label, cta_href, position) VALUES (6, 'tall', 'Monster Hunter Wilds', 'Hunt together, pay less', 'https://cdn.cloudflare.steamstatic.com/steam/apps/2246340/library_600x900.jpg', 'See offers', '/product/monster-hunter-wilds-steam-global', 6);
INSERT INTO banners (id, variant, title, subtitle, image_url, cta_label, cta_href, position) VALUES (7, 'tall', 'Kingdom Come: Deliverance II', 'Medieval, brutal, real', 'https://cdn.cloudflare.steamstatic.com/steam/apps/1771300/library_600x900.jpg', 'Buy now', '/product/kingdom-come-deliverance-ii-steam-global', 7);
SELECT setval(pg_get_serial_sequence('banners', 'id'), (SELECT max(id) FROM banners));
COMMIT;
