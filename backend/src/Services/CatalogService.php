<?php

declare(strict_types=1);

namespace App\Services;

use PDO;

/**
 * Everything about reading products: the store listing (filters, facets,
 * sort, paging), product cards for other services, and the product page.
 *
 * All price/stock numbers come from the product_stats / offer_stock views, so
 * a card always reflects keys that can really be bought right now.
 */
final class CatalogService
{
    public const SORTS = ['popularity', 'price_asc', 'price_desc', 'newest', 'discount', 'relevance'];
    private const FACETS = ['platform', 'region', 'type', 'genre'];
    public const MAX_PAGE = 10000;

    /** Columns needed to build a ProductCard. Used with cardFrom(). */
    public const CARD_COLUMNS = <<<SQL
        p.id, p.slug, p.name, p.cover_url, p.msrp_cents, p.popularity, p.release_date,
        t.slug AS type_slug, t.name AS type_name,
        pl.slug AS platform_slug, pl.name AS platform_name,
        r.slug AS region_slug, r.name AS region_name,
        s.from_price_cents, COALESCE(s.offers_count, 0) AS offers_count
        SQL;

    /** Joins that go with CARD_COLUMNS. */
    public const CARD_FROM = <<<SQL
        products p
        JOIN product_types t ON t.id = p.type_id
        JOIN platforms pl ON pl.id = p.platform_id
        JOIN regions r ON r.id = p.region_id
        LEFT JOIN product_stats s ON s.product_id = p.id
        SQL;

    /** Discount in whole percent, same formula as the contract, for ORDER BY. */
    private const DISCOUNT_SQL = 'CASE WHEN p.msrp_cents > s.from_price_cents
        THEN round((p.msrp_cents - s.from_price_cents) * 100.0 / p.msrp_cents) END';

    public function __construct(private PDO $db, private SearchService $search)
    {
    }

    // ------------------------------------------------------------ listing

    /**
     * GET /api/products. $filters are the raw query-string values.
     */
    public function listProducts(array $q): array
    {
        $filters = $this->parseFilters($q);
        // Clamped: (int) of a huge number saturates at PHP_INT_MAX, which would
        // overflow the OFFSET maths below (and nobody pages that far anyway).
        $page = min(self::MAX_PAGE, max(1, (int) ($q['page'] ?? 1)));
        $perPage = min(60, max(1, (int) ($q['perPage'] ?? 24)));
        $sort = $q['sort'] ?? null;
        if (!in_array($sort, self::SORTS, true)) {
            // Contract: relevance is the default when searching, popularity otherwise.
            $sort = $filters['q'] !== null ? 'relevance' : 'popularity';
        }

        $sql = new Sql();
        $where = $this->where($filters, $sql);

        $total = (int) $this->fetchValue("SELECT count(*) FROM " . self::CARD_FROM . " WHERE $where", $sql->params);

        $orderBy = $this->orderBy($sort, $filters['q'], $sql);
        $limit = $sql->bind($perPage);
        $offset = $sql->bind(($page - 1) * $perPage);
        $rows = $this->fetchAll(
            "SELECT " . self::CARD_COLUMNS . " FROM " . self::CARD_FROM .
            " WHERE $where ORDER BY $orderBy LIMIT $limit OFFSET $offset",
            $sql->params
        );

        $result = [
            'items' => array_map([self::class, 'cardFrom'], $rows),
            'total' => $total,
            'page' => $page,
            'perPage' => $perPage,
            'facets' => $this->facets($filters),
            'priceRange' => $this->priceRange($filters),
        ];

        if ($filters['q'] !== null) {
            $suggestion = $this->search->didYouMean($filters['q']);
            if ($suggestion !== null) {
                $result['didYouMean'] = $suggestion;
            }
        }
        return $result;
    }

    /** Normalises the query string into typed filters. Unknown values are simply ignored. */
    private function parseFilters(array $q): array
    {
        $list = static function ($value): array {
            if (!is_string($value) || trim($value) === '') {
                return [];
            }
            return array_values(array_unique(array_filter(array_map('trim', explode(',', $value)), 'strlen')));
        };
        $cents = static fn ($v) => is_string($v) && ctype_digit($v) ? (int) $v : null;
        $text = is_string($q['q'] ?? null) ? trim($q['q']) : '';

        return [
            'q' => $text === '' ? null : $text,
            'platform' => $list($q['platform'] ?? null),
            'region' => $list($q['region'] ?? null),
            'type' => $list($q['type'] ?? null),
            'genre' => $list($q['genre'] ?? null),
            'minPrice' => $cents($q['minPrice'] ?? null),
            'maxPrice' => $cents($q['maxPrice'] ?? null),
            'inStock' => ($q['inStock'] ?? null) === '1',
        ];
    }

    /**
     * Builds the WHERE clause. $except skips one filter group: facet counts
     * for "platform" must ignore the platform filter itself, otherwise ticking
     * Steam would make every other platform show 0.
     */
    private function where(array $f, Sql $sql, ?string $except = null): string
    {
        $parts = ['TRUE'];

        if ($f['q'] !== null) {
            $parts[] = $this->search->matchCondition($f['q'], $sql);
        }
        if ($f['platform'] && $except !== 'platform') {
            $parts[] = 'pl.slug IN (' . $sql->bindList($f['platform']) . ')';
        }
        if ($f['region'] && $except !== 'region') {
            $parts[] = 'r.slug IN (' . $sql->bindList($f['region']) . ')';
        }
        if ($f['type'] && $except !== 'type') {
            $parts[] = 't.slug IN (' . $sql->bindList($f['type']) . ')';
        }
        if ($f['genre'] && $except !== 'genre') {
            $parts[] = 'EXISTS (SELECT 1 FROM product_genres pg JOIN genres g ON g.id = pg.genre_id
                WHERE pg.product_id = p.id AND g.slug IN (' . $sql->bindList($f['genre']) . '))';
        }
        if ($except !== 'price') {
            if ($f['minPrice'] !== null) {
                $parts[] = 's.from_price_cents >= ' . $sql->bind($f['minPrice']);
            }
            if ($f['maxPrice'] !== null) {
                $parts[] = 's.from_price_cents <= ' . $sql->bind($f['maxPrice']);
            }
        }
        if ($f['inStock']) {
            $parts[] = 's.offers_count > 0';
        }
        return implode(' AND ', $parts);
    }

    private function orderBy(string $sort, ?string $q, Sql $sql): string
    {
        // p.id at the end keeps paging stable when two rows tie.
        return match ($sort) {
            'price_asc' => 's.from_price_cents ASC NULLS LAST, p.popularity DESC, p.id',
            'price_desc' => 's.from_price_cents DESC NULLS LAST, p.popularity DESC, p.id',
            'newest' => 'p.release_date DESC NULLS LAST, p.id',
            'discount' => self::DISCOUNT_SQL . ' DESC NULLS LAST, p.popularity DESC, p.id',
            'relevance' => $q !== null
                ? $this->search->scoreExpression($q, $sql) . ' DESC, p.popularity DESC, p.id'
                : 'p.popularity DESC, p.id',
            default => 'p.popularity DESC, p.id',
        };
    }

    /** One small grouped query per facet; every value is listed, even with count 0. */
    private function facets(array $filters): array
    {
        $tables = ['platform' => 'platforms', 'region' => 'regions', 'type' => 'product_types'];
        $out = [];
        foreach (self::FACETS as $facet) {
            $sql = new Sql();
            $where = $this->where($filters, $sql, $facet);
            if ($facet === 'genre') {
                $query = "SELECT d.slug, d.name, count(m.id)::int AS count
                    FROM genres d
                    LEFT JOIN product_genres pg ON pg.genre_id = d.id
                    LEFT JOIN (SELECT p.id FROM " . self::CARD_FROM . " WHERE $where) m ON m.id = pg.product_id
                    GROUP BY d.id ORDER BY count(m.id) DESC, d.name";
            } else {
                $column = ['platform' => 'platform_id', 'region' => 'region_id', 'type' => 'type_id'][$facet];
                $query = "SELECT d.slug, d.name, count(m.id)::int AS count
                    FROM {$tables[$facet]} d
                    LEFT JOIN (SELECT p.id, p.$column AS ref FROM " . self::CARD_FROM . " WHERE $where) m ON m.ref = d.id
                    GROUP BY d.id ORDER BY d.position, d.name";
            }
            $out[$facet] = $this->fetchAll($query, $sql->params);
        }
        return $out;
    }

    /** Cheapest and dearest "from" price among results, ignoring the price filter itself. */
    private function priceRange(array $filters): array
    {
        $sql = new Sql();
        $where = $this->where($filters, $sql, 'price');
        $row = $this->fetchAll(
            "SELECT COALESCE(min(s.from_price_cents), 0) AS min, COALESCE(max(s.from_price_cents), 0) AS max
             FROM " . self::CARD_FROM . " WHERE $where",
            $sql->params
        )[0];
        return ['minCents' => (int) $row['min'], 'maxCents' => (int) $row['max']];
    }

    // ------------------------------------------------------------ product page

    public function productDetail(string $slug): ?array
    {
        $rows = $this->fetchAll(
            "SELECT " . self::CARD_COLUMNS . ", p.description, p.developer, p.publisher,
                    p.rating, p.ratings_count, p.screenshots
             FROM " . self::CARD_FROM . " WHERE p.slug = :slug",
            [':slug' => $slug]
        );
        if (!$rows) {
            return null;
        }
        $row = $rows[0];
        $id = (int) $row['id'];

        $genres = $this->fetchAll(
            'SELECT g.slug, g.name FROM product_genres pg JOIN genres g ON g.id = pg.genre_id
             WHERE pg.product_id = :id ORDER BY g.name',
            [':id' => $id]
        );

        $product = self::cardFrom($row) + [
            'description' => $row['description'],
            'genres' => $genres,
            'developer' => $row['developer'],
            'publisher' => $row['publisher'],
            'releaseDate' => $row['release_date'],
            'rating' => $row['rating'] !== null ? (float) $row['rating'] : null,
            'ratingsCount' => (int) $row['ratings_count'],
            'screenshots' => json_decode($row['screenshots'], true) ?: [],
        ];

        return [
            'product' => $product,
            'offers' => $this->offersFor($id),
            'similar' => $this->similar($id),
        ];
    }

    /** Offers with live stock: in-stock first, then cheapest first. */
    private function offersFor(int $productId): array
    {
        $rows = $this->fetchAll(
            'SELECT os.offer_id, os.price_cents, os.stock,
                    se.id AS seller_id, se.name AS seller_name, se.rating AS seller_rating,
                    se.ratings_count AS seller_ratings_count, se.country AS seller_country
             FROM offer_stock os JOIN sellers se ON se.id = os.seller_id
             WHERE os.product_id = :id
             ORDER BY (os.stock > 0) DESC, os.price_cents ASC, os.offer_id',
            [':id' => $productId]
        );
        return array_map(static fn (array $r) => [
            'id' => (int) $r['offer_id'],
            'seller' => self::sellerFrom($r),
            'priceCents' => (int) $r['price_cents'],
            'stock' => (int) $r['stock'],
        ], $rows);
    }

    /** Up to 8 products sharing genres or platform; more shared genres rank higher. */
    private function similar(int $productId): array
    {
        $rows = $this->fetchAll(
            "SELECT " . self::CARD_COLUMNS . "
             FROM " . self::CARD_FROM . "
             JOIN products me ON me.id = :id
             LEFT JOIN LATERAL (
                 SELECT count(*) AS shared FROM product_genres a
                 JOIN product_genres b ON b.genre_id = a.genre_id AND b.product_id = me.id
                 WHERE a.product_id = p.id
             ) g ON TRUE
             WHERE p.id <> me.id AND (g.shared > 0 OR p.platform_id = me.platform_id)
             ORDER BY (COALESCE(s.offers_count, 0) > 0) DESC,
                      g.shared * 2 + (p.platform_id = me.platform_id)::int DESC,
                      p.popularity DESC, p.id
             LIMIT 8",
            [':id' => $productId]
        );
        return array_map([self::class, 'cardFrom'], $rows);
    }

    /**
     * Cards for a list of product ids, keyed by id (used by orders).
     * @param list<int> $ids
     * @return array<int,array>
     */
    public function cardsByIds(array $ids): array
    {
        if (!$ids) {
            return [];
        }
        $sql = new Sql();
        $rows = $this->fetchAll(
            "SELECT " . self::CARD_COLUMNS . " FROM " . self::CARD_FROM .
            " WHERE p.id IN (" . $sql->bindList(array_unique($ids)) . ")",
            $sql->params
        );
        $out = [];
        foreach ($rows as $row) {
            $out[(int) $row['id']] = self::cardFrom($row);
        }
        return $out;
    }

    // ------------------------------------------------------------ mapping

    /** DB row (CARD_COLUMNS) -> ProductCard shape from the contract. */
    public static function cardFrom(array $r): array
    {
        $from = $r['from_price_cents'] !== null ? (int) $r['from_price_cents'] : null;
        $msrp = $r['msrp_cents'] !== null ? (int) $r['msrp_cents'] : null;
        $discount = null;
        if ($from !== null && $msrp !== null && $msrp > $from) {
            $discount = (int) round(($msrp - $from) / $msrp * 100);
            if ($discount <= 0) {
                $discount = null;
            }
        }
        return [
            'id' => (int) $r['id'],
            'slug' => $r['slug'],
            'name' => $r['name'],
            'title' => self::listingTitle($r['name'], $r['type_slug'], $r['platform_slug'], $r['region_name']),
            'type' => ['slug' => $r['type_slug'], 'name' => $r['type_name']],
            'platform' => ['slug' => $r['platform_slug'], 'name' => $r['platform_name']],
            'region' => ['slug' => $r['region_slug'], 'name' => $r['region_name']],
            'coverUrl' => $r['cover_url'],
            'fromPriceCents' => $from,
            'msrpCents' => $msrp,
            'discountPercent' => $discount,
            'offersCount' => (int) $r['offers_count'],
        ];
    }

    /** Device shown in brackets and the store word before "Key", per platform. */
    private const LISTING = [
        'steam' => ['PC', 'Steam'],
        'epic' => ['PC', 'Epic Games'],
        'ea-app' => ['PC', 'EA App'],
        'ubisoft-connect' => ['PC', 'Ubisoft Connect'],
        'rockstar' => ['PC', 'Rockstar'],
        'battle-net' => ['PC', 'Battle.net'],
        'psn' => ['PS5', 'PSN'],
        'xbox' => ['PC/Xbox Series X|S', 'Xbox Live'],
        'nintendo' => ['Nintendo Switch', 'eShop'],
    ];

    /**
     * Eneba-style listing title, built in one place for every ProductCard:
     *   game/DLC:  "Elden Ring (PC) Steam Key GLOBAL", "... (DLC) (PC) Steam Key GLOBAL"
     *   others:    "Steam Gift Card 20 EUR EUROPE" (the name already says what it is)
     */
    public static function listingTitle(string $name, string $type, string $platform, string $region): string
    {
        $region = mb_strtoupper($region);
        if (!in_array($type, ['game', 'dlc'], true) || !isset(self::LISTING[$platform])) {
            return "$name $region";
        }
        [$device, $store] = self::LISTING[$platform];
        $dlc = $type === 'dlc' ? ' (DLC)' : '';
        return "$name$dlc ($device) $store Key $region";
    }

    /** Row with seller_* columns -> Seller shape. */
    public static function sellerFrom(array $r): array
    {
        return [
            'id' => (int) $r['seller_id'],
            'name' => $r['seller_name'],
            'rating' => (int) $r['seller_rating'],
            'ratingsCount' => (int) $r['seller_ratings_count'],
            'country' => $r['seller_country'],
        ];
    }

    // ------------------------------------------------------------ helpers

    private function fetchAll(string $query, array $params = []): array
    {
        $stmt = $this->db->prepare($query);
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    private function fetchValue(string $query, array $params = []): mixed
    {
        $stmt = $this->db->prepare($query);
        $stmt->execute($params);
        return $stmt->fetchColumn();
    }
}
