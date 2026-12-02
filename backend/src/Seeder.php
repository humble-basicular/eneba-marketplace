<?php

declare(strict_types=1);

namespace App;

use PDO;

/**
 * Fills the database with demo data. Deterministic: a fixed random seed means
 * every run produces the same products, offers, prices and key codes (only
 * timestamps such as deal end dates are relative to "now").
 *
 * IDs are assigned here instead of by the sequences so that rows can be
 * inserted in a few large multi-row INSERTs (fast on a remote database like
 * Neon); the sequences are moved past the max id at the end.
 */
final class Seeder
{
    private const STEAM = 'https://cdn.cloudflare.steamstatic.com/steam/apps/';

    private const TYPES = [
        ['game', 'Games', 'game'],
        ['dlc', 'DLC', 'dlc'],
        ['gift-card', 'Gift Cards', 'gift-card'],
        ['subscription', 'Subscriptions', 'subscription'],
        ['game-points', 'Game Points', 'game-points'],
        ['software', 'Software', 'software'],
    ];
    private const PLATFORMS = [
        ['steam', 'Steam'], ['psn', 'PSN'], ['xbox', 'Xbox Live'], ['nintendo', 'Nintendo eShop'],
        ['ea-app', 'EA App'], ['ubisoft-connect', 'Ubisoft Connect'], ['rockstar', 'Rockstar Games Launcher'],
        ['battle-net', 'Battle.net'], ['epic', 'Epic Games'],
    ];
    private const REGIONS = [
        ['global', 'Global'], ['europe', 'Europe'], ['north-america', 'North America'],
        ['united-kingdom', 'United Kingdom'], ['turkey', 'Turkey'],
    ];
    private const GENRES = [
        'action' => 'Action', 'adventure' => 'Adventure', 'rpg' => 'RPG', 'shooter' => 'Shooter',
        'strategy' => 'Strategy', 'simulation' => 'Simulation', 'sports' => 'Sports', 'racing' => 'Racing',
        'horror' => 'Horror', 'indie' => 'Indie', 'survival' => 'Survival', 'fighting' => 'Fighting',
        'open-world' => 'Open World', 'multiplayer' => 'Multiplayer', 'co-op' => 'Co-op',
        'puzzle' => 'Puzzle', 'platformer' => 'Platformer',
    ];
    /** [name, rating %, ratings, country] */
    private const SELLERS = [
        ['KeyNest', 99, 182340, 'LT'], ['PixelVault', 98, 45120, 'PL'], ['GameDrop', 97, 23876, 'DE'],
        ['CodeHarbor', 95, 9311, 'NL'], ['LootLane', 94, 5120, 'LV'], ['NordKeys', 96, 15230, 'SE'],
        ['BudgetKeys', 89, 1640, 'ES'], ['RapidCodes', 91, 3870, 'EE'], ['QuestMart', 93, 7020, 'FR'],
        ['IstanbulPlay', 87, 980, 'TR'],
    ];

    /** Products that get no stock at all, to show "sold out" states. */
    private const SOLD_OUT_EVERY = 13;

    public function __construct(private PDO $db, private string $dataDir)
    {
    }

    /** Drops and recreates the schema, then inserts everything. */
    public function run(bool $applySchema = true): array
    {
        if ($applySchema) {
            $this->db->exec((string) file_get_contents(dirname($this->dataDir) . '/schema.sql'));
        }
        mt_srand(2026);

        $this->db->beginTransaction();
        $this->lookups();
        $productIds = $this->products();
        [$offerCount, $keyCount] = $this->offersAndKeys($productIds);
        $this->homepage($productIds);
        $this->syncSequences();
        $this->db->commit();

        return ['products' => count($productIds), 'offers' => $offerCount, 'keys' => $keyCount];
    }

    private function lookups(): void
    {
        $rows = [];
        foreach (self::TYPES as $i => [$slug, $name, $icon]) {
            $rows[] = [$i + 1, $slug, $name, $icon, $i];
        }
        $this->insert('product_types', ['id', 'slug', 'name', 'icon', 'position'], $rows);

        $rows = [];
        foreach (self::PLATFORMS as $i => [$slug, $name]) {
            $rows[] = [$i + 1, $slug, $name, $slug, $i];   // icon = slug; the UI maps it to a drawing
        }
        $this->insert('platforms', ['id', 'slug', 'name', 'icon', 'position'], $rows);

        $rows = [];
        foreach (self::REGIONS as $i => [$slug, $name]) {
            $rows[] = [$i + 1, $slug, $name, $i];
        }
        $this->insert('regions', ['id', 'slug', 'name', 'position'], $rows);

        $rows = [];
        $i = 1;
        foreach (self::GENRES as $slug => $name) {
            $rows[] = [$i++, $slug, $name];
        }
        $this->insert('genres', ['id', 'slug', 'name'], $rows);

        $rows = [];
        foreach (self::SELLERS as $i => [$name, $rating, $count, $country]) {
            $rows[] = [$i + 1, $name, $rating, $count, $country];
        }
        $this->insert('sellers', ['id', 'name', 'rating', 'ratings_count', 'country'], $rows);
    }

    /** @return array<string,int> slug => id */
    private function products(): array
    {
        $games = require $this->dataDir . '/games.php';
        $extras = require $this->dataDir . '/extras.php';
        $shots = require $this->dataDir . '/screenshots.php';

        $byAppId = [];
        $all = [];
        foreach ($games as $row) {
            $byAppId[$row[0]] = $row;
            $all[] = ['game', ...$row];
        }
        foreach ($extras['products'] as $row) {
            // extras rows carry the type in column 2; move it to the front.
            [$appId, $name, $type] = $row;
            $rest = array_slice($row, 3);
            $all[] = [$type, $appId, $name, ...$rest];
        }
        foreach ($extras['variants'] as [$appId, $platform, $region, $msrp]) {
            $base = $byAppId[$appId];
            $base[2] = $platform;
            $base[3] = $region;
            $base[8] = $msrp;
            $base[9] = (int) round($base[9] * 0.55);   // the main listing stays the most popular
            $base[11] = 0;                              // fresh listing: no ratings yet
            $base[10] = null;
            $all[] = ['game', ...$base];
        }

        $typeIds = $this->ids('product_types');
        $platformIds = $this->ids('platforms');
        $regionIds = $this->ids('regions');
        $genreIds = $this->ids('genres');

        $rows = [];
        $genreRows = [];
        $slugs = [];
        foreach ($all as $i => $r) {
            [$type, $appId, $name, $platform, $region, $genres, $dev, $pub, $release, $msrp, $pop, $rating, $ratingsCount, $desc] = $r;
            $id = $i + 1;
            $slug = self::slugify($name) . '-' . $platform . '-' . $region;
            $slugs[$slug] = $id;

            $screens = $appId ? ($shots[$appId] ?? []) : [];
            $rows[] = [
                $id, $slug, $name, $typeIds[$type], $platformIds[$platform], $regionIds[$region],
                $desc, $dev, $pub, $release,
                $appId ? self::STEAM . $appId . '/header.jpg' : null,
                json_encode($screens, JSON_UNESCAPED_SLASHES),
                $msrp, $pop, $rating, $ratingsCount,
            ];
            foreach (array_filter(explode(',', $genres)) as $g) {
                $genreRows[] = [$id, $genreIds[$g]];
            }
        }
        $this->insert('products', [
            'id', 'slug', 'name', 'type_id', 'platform_id', 'region_id', 'description', 'developer', 'publisher',
            'release_date', 'cover_url', 'screenshots', 'msrp_cents', 'popularity', 'rating', 'ratings_count',
        ], $rows);
        $this->insert('product_genres', ['product_id', 'genre_id'], $genreRows);

        return $slugs;
    }

    /** 1-6 offers per product from different sellers, each with 3-20 keys. */
    private function offersAndKeys(array $productIds): array
    {
        $stmt = $this->db->query(
            "SELECT p.id, p.msrp_cents, t.slug AS type, r.slug AS region,
                    (p.release_date > current_date OR (p.release_date IS NULL AND t.slug = 'game')) AS upcoming
             FROM products p JOIN product_types t ON t.id = p.type_id JOIN regions r ON r.id = p.region_id ORDER BY p.id"
        );
        $offers = [];
        $keys = [];
        $offerId = 0;
        $keyId = 0;
        $codes = [];
        $sellerCount = count(self::SELLERS);

        foreach ($stmt->fetchAll() as $p) {
            $msrp = (int) $p['msrp_cents'];
            $isCard = in_array($p['type'], ['gift-card', 'subscription', 'game-points'], true);
            $soldOut = (int) $p['id'] % self::SOLD_OUT_EVERY === 0;
            $n = $isCard ? mt_rand(2, 4) : [1, 2, 2, 3, 3, 4, 4, 5, 6][mt_rand(0, 8)];

            // Pick n distinct sellers; the Turkish seller mostly lists Turkey keys.
            $sellers = range(1, $sellerCount);
            shuffle($sellers);
            $sellers = array_slice($sellers, 0, $n);

            foreach ($sellers as $sellerId) {
                if ($isCard) {
                    $factor = mt_rand(92, 108) / 100;           // gift cards trade close to face value
                } elseif ($p['upcoming']) {
                    $factor = mt_rand(75, 95) / 100;            // pre-orders
                } elseif ($p['region'] === 'turkey') {
                    $factor = mt_rand(30, 55) / 100;            // region-locked keys are cheaper
                } else {
                    $factor = mt_rand(38, 100) / 100;
                }
                // Prices end in 9 like real shops (e.g. 2349 -> 23.49).
                $price = max(99, (int) (floor($msrp * $factor / 10) * 10 + 9));
                $offers[] = [++$offerId, $p['id'], $sellerId, $price];

                $keyTotal = $soldOut || mt_rand(1, 10) === 1 ? 0 : mt_rand(3, 20);
                for ($k = 0; $k < $keyTotal; $k++) {
                    do {
                        $code = self::keyCode();
                    } while (isset($codes[$code]));
                    $codes[$code] = true;
                    $keys[] = [++$keyId, $offerId, $code];
                }
            }
        }
        $this->insert('offers', ['id', 'product_id', 'seller_id', 'price_cents'], $offers);
        $this->insert('keys', ['id', 'offer_id', 'code'], $keys);
        return [count($offers), count($keys)];
    }

    private function homepage(array $productIds): void
    {
        $this->insert('home_blocks', ['id', 'type', 'title', 'source', 'position', 'enabled'], [
            ['hero', 'banner', 'Featured', '/api/blocks/banners', 1, 'true'],
            ['categories', 'category_tiles', 'Categories', '/api/blocks/categories', 2, 'true'],
            ['bestsellers', 'product_rail', 'Bestsellers', '/api/blocks/bestsellers', 3, 'true'],
            ['deals', 'deals', 'Deals ending soon', '/api/blocks/deals', 4, 'true'],
            ['new-releases', 'product_rail', 'New releases', '/api/blocks/new-releases', 5, 'true'],
        ]);

        $product = static fn (string $slug) => '/product/' . $slug;
        $this->insert('banners', ['id', 'title', 'subtitle', 'image_url', 'cta_label', 'cta_href', 'position'], [
            [1, 'Elden Ring: Shadow of the Erdtree', 'Return to the Lands Between for the biggest expansion yet',
                self::STEAM . '1245620/library_hero.jpg', 'Buy now',
                $product('elden-ring-shadow-of-the-erdtree-steam-global'), 1],
            [2, 'Up to -60% on RPGs', 'Keys from trusted sellers, delivered instantly',
                self::STEAM . '1086940/library_hero.jpg', 'Shop RPGs', '/store?genre=rpg', 2],
            [3, 'Monster Hunter Wilds', 'Hunt together, pay less',
                self::STEAM . '2246340/library_hero.jpg', 'See offers', $product('monster-hunter-wilds-steam-global'), 3],
            [4, 'Gift cards and top-ups', 'Steam, PSN, Xbox, Nintendo and more',
                self::STEAM . '1091500/library_hero.jpg', 'Browse gift cards', '/store?type=gift-card', 4],
        ]);
        foreach ([1 => 'elden-ring-shadow-of-the-erdtree-steam-global', 3 => 'monster-hunter-wilds-steam-global'] as $slug) {
            if (!isset($productIds[$slug])) {
                throw new \LogicException("Banner links to unknown product $slug");
            }
        }

        // Deals: well-known, in-stock products with a real discount, ending 1-10 days from now.
        $ids = $this->db->query(
            "SELECT p.id FROM products p JOIN product_stats s ON s.product_id = p.id
             WHERE s.offers_count > 0 AND p.msrp_cents > s.from_price_cents * 1.3
             ORDER BY p.popularity DESC, p.id LIMIT 10"
        )->fetchAll(PDO::FETCH_COLUMN);
        $rows = [];
        foreach ($ids as $i => $id) {
            $hours = 20 + $i * 22;   // deterministic spread: ~1 to ~9 days
            $rows[] = [$i + 1, $id, $hours, $i + 1];
        }
        // starts_at/ends_at relative to the seed time, so deals are always active after seeding.
        $this->insertRaw(
            'deals',
            ['id', 'product_id', 'starts_at', 'ends_at', 'position'],
            array_map(static fn ($r) => [$r[0], $r[1], "now() - interval '1 hour'", "now() + interval '{$r[2]} hours'", $r[3]], $rows)
        );
    }

    private function syncSequences(): void
    {
        foreach (['product_types', 'platforms', 'regions', 'genres', 'sellers', 'products', 'offers', 'keys', 'banners', 'deals'] as $t) {
            $this->db->exec("SELECT setval(pg_get_serial_sequence('$t', 'id'), (SELECT COALESCE(max(id), 1) FROM $t))");
        }
    }

    // ------------------------------------------------------------ helpers

    /** Multi-row INSERT in chunks; every value is a bound parameter. */
    private function insert(string $table, array $columns, array $rows): void
    {
        foreach (array_chunk($rows, 500) as $chunk) {
            $params = [];
            $tuples = [];
            foreach ($chunk as $row) {
                $marks = [];
                foreach ($row as $value) {
                    $params[] = is_bool($value) ? ($value ? 'true' : 'false') : $value;
                    $marks[] = '?';
                }
                $tuples[] = '(' . implode(', ', $marks) . ')';
            }
            $stmt = $this->db->prepare(
                "INSERT INTO $table (" . implode(', ', $columns) . ') VALUES ' . implode(', ', $tuples)
            );
            $stmt->execute($params);
        }
    }

    /** INSERT where some values are SQL expressions we wrote ourselves (no user input). */
    private function insertRaw(string $table, array $columns, array $rows): void
    {
        if (!$rows) {
            return;
        }
        $tuples = array_map(static fn ($r) => '(' . implode(', ', $r) . ')', $rows);
        $this->db->exec("INSERT INTO $table (" . implode(', ', $columns) . ') VALUES ' . implode(', ', $tuples));
    }

    /** @return array<string,int> */
    private function ids(string $table): array
    {
        return $this->db->query("SELECT slug, id FROM $table")->fetchAll(PDO::FETCH_KEY_PAIR);
    }

    public static function slugify(string $s): string
    {
        $s = strtolower((string) iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s));
        $s = str_replace("'", '', $s);
        return trim((string) preg_replace('/[^a-z0-9]+/', '-', $s), '-');
    }

    /** XXXXX-XXXXX-XXXXX without look-alike characters (0/O, 1/I). */
    private static function keyCode(): string
    {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        $parts = [];
        for ($p = 0; $p < 3; $p++) {
            $part = '';
            for ($i = 0; $i < 5; $i++) {
                $part .= $alphabet[mt_rand(0, 31)];
            }
            $parts[] = $part;
        }
        return implode('-', $parts);
    }
}
