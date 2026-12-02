<?php

declare(strict_types=1);

namespace Tests;

final class CatalogTest extends ApiTestCase
{
    public function testListingHasContractShape(): void
    {
        $res = $this->get('/api/products');
        $this->assertStatus(200, $res);
        $data = $res->data();

        $this->assertSame(['items', 'total', 'page', 'perPage', 'facets', 'priceRange'], array_keys($data));
        $this->assertSame(1, $data['page']);
        $this->assertSame(24, $data['perPage']);
        $this->assertCount(24, $data['items']);
        $this->assertGreaterThan(80, $data['total']);
        foreach ($data['items'] as $card) {
            $this->assertProductCard($card);
        }
        $this->assertSame(['platform', 'region', 'type', 'genre'], array_keys($data['facets']));
        $this->assertSame(['slug', 'name', 'count'], array_keys($data['facets']['platform'][0]));
        $this->assertLessThanOrEqual($data['priceRange']['maxCents'], $data['priceRange']['minCents']);
        $this->assertArrayNotHasKey('didYouMean', $data);
    }

    public function testDefaultSortIsPopularity(): void
    {
        $slugs = array_column($this->get('/api/products', ['perPage' => 3])->data()['items'], 'slug');
        $expected = self::$db->query('SELECT slug FROM products ORDER BY popularity DESC, id LIMIT 3')->fetchAll(\PDO::FETCH_COLUMN);
        $this->assertSame($expected, $slugs);
    }

    public function testPlatformAndTypeFilters(): void
    {
        $data = $this->get('/api/products', ['platform' => 'steam,epic', 'type' => 'game', 'perPage' => 60])->data();
        $this->assertNotEmpty($data['items']);
        foreach ($data['items'] as $card) {
            $this->assertContains($card['platform']['slug'], ['steam', 'epic']);
            $this->assertSame('game', $card['type']['slug']);
        }
        $expected = (int) $this->scalar(
            "SELECT count(*) FROM products p JOIN platforms pl ON pl.id = p.platform_id JOIN product_types t ON t.id = p.type_id
             WHERE pl.slug IN ('steam', 'epic') AND t.slug = 'game'"
        );
        $this->assertSame($expected, $data['total']);
    }

    public function testFacetCountsIgnoreTheirOwnFilterButRespectOthers(): void
    {
        $all = $this->get('/api/products')->data()['facets'];
        $filtered = $this->get('/api/products', ['platform' => 'steam'])->data();

        // Ticking Steam must not zero out the other platform options.
        $this->assertSame($all['platform'], $filtered['facets']['platform']);

        // Other facets are narrowed to Steam products: type counts add up to the result total.
        $typeSum = array_sum(array_column($filtered['facets']['type'], 'count'));
        $this->assertSame($filtered['total'], $typeSum);
        $steamCount = array_column($all['platform'], 'count', 'slug')['steam'];
        $this->assertSame($steamCount, $filtered['total']);
    }

    public function testGenreRegionAndInStockFilters(): void
    {
        $data = $this->get('/api/products', ['genre' => 'horror', 'region' => 'global', 'inStock' => '1', 'perPage' => 60])->data();
        $this->assertNotEmpty($data['items']);
        foreach ($data['items'] as $card) {
            $this->assertSame('global', $card['region']['slug']);
            $this->assertGreaterThan(0, $card['offersCount']);
            $detail = $this->get('/api/products/' . $card['slug'])->data();
            $this->assertContains('horror', array_column($detail['product']['genres'], 'slug'));
        }
    }

    public function testPriceFilterAndRange(): void
    {
        $data = $this->get('/api/products', ['minPrice' => '1000', 'maxPrice' => '2000', 'perPage' => 60])->data();
        $this->assertNotEmpty($data['items']);
        foreach ($data['items'] as $card) {
            $this->assertGreaterThanOrEqual(1000, $card['fromPriceCents']);
            $this->assertLessThanOrEqual(2000, $card['fromPriceCents']);
        }
        // The range ignores the price filter itself, so the slider keeps its full width.
        $this->assertSame($this->get('/api/products')->data()['priceRange'], $data['priceRange']);
    }

    public function testSortByPrice(): void
    {
        $asc = array_column($this->get('/api/products', ['sort' => 'price_asc', 'inStock' => '1', 'perPage' => 60])->data()['items'], 'fromPriceCents');
        $sorted = $asc;
        sort($sorted);
        $this->assertSame($sorted, $asc);

        $desc = array_column($this->get('/api/products', ['sort' => 'price_desc', 'inStock' => '1', 'perPage' => 60])->data()['items'], 'fromPriceCents');
        $sorted = $desc;
        rsort($sorted);
        $this->assertSame($sorted, $desc);
    }

    public function testSortByDiscountAndNewest(): void
    {
        $discounts = array_column($this->get('/api/products', ['sort' => 'discount', 'perPage' => 10])->data()['items'], 'discountPercent');
        $sorted = $discounts;
        rsort($sorted);
        $this->assertSame($sorted, $discounts);
        $this->assertGreaterThan(0, $discounts[0]);

        $items = $this->get('/api/products', ['sort' => 'newest', 'perPage' => 10])->data()['items'];
        $dates = array_map(fn ($c) => $this->get('/api/products/' . $c['slug'])->data()['product']['releaseDate'], $items);
        $sorted = $dates;
        rsort($sorted);
        $this->assertSame($sorted, $dates);
    }

    public function testPagination(): void
    {
        $page1 = $this->get('/api/products', ['perPage' => 5, 'page' => 1])->data();
        $page2 = $this->get('/api/products', ['perPage' => 5, 'page' => 2])->data();
        $this->assertSame(2, $page2['page']);
        $this->assertCount(5, $page2['items']);
        $this->assertSame($page1['total'], $page2['total']);
        $this->assertEmpty(array_intersect(array_column($page1['items'], 'id'), array_column($page2['items'], 'id')));

        $last = $this->get('/api/products', ['perPage' => 60, 'page' => 99])->data();
        $this->assertSame([], $last['items']);
        $this->assertSame(60, $this->get('/api/products', ['perPage' => 500])->data()['perPage']);

        // Absurd page numbers are clamped instead of overflowing into a 500.
        $huge = $this->get('/api/products', ['page' => '99999999999999999999']);
        $this->assertStatus(200, $huge);
        $this->assertSame(10000, $huge->data()['page']);
        $this->assertSame([], $huge->data()['items']);
        $this->assertSame(1, $this->get('/api/products', ['page' => '-3'])->data()['page']);
    }

    public function testProductDetail(): void
    {
        $res = $this->get('/api/products/elden-ring-steam-global');
        $this->assertStatus(200, $res);
        $data = $res->data();
        $product = $data['product'];
        $this->assertProductCard($product);
        $this->assertSame('Elden Ring', $product['name']);
        foreach (['description', 'genres', 'developer', 'publisher', 'releaseDate', 'rating', 'ratingsCount', 'screenshots'] as $key) {
            $this->assertArrayHasKey($key, $product);
        }
        $this->assertMatchesRegularExpression('/^\d{4}-\d{2}-\d{2}$/', $product['releaseDate']);
        $this->assertNotEmpty($product['screenshots']);

        $offers = $data['offers'];
        $this->assertNotEmpty($offers);
        $this->assertSame(['id', 'seller', 'priceCents', 'stock'], array_keys($offers[0]));
        $this->assertSame(['id', 'name', 'rating', 'ratingsCount', 'country'], array_keys($offers[0]['seller']));
        // In-stock first, then cheapest first.
        $previous = null;
        foreach ($offers as $offer) {
            $key = [$offer['stock'] > 0 ? 0 : 1, $offer['priceCents']];
            if ($previous !== null) {
                $this->assertGreaterThanOrEqual($previous, $key);
            }
            $previous = $key;
        }
        $inStock = array_filter($offers, fn ($o) => $o['stock'] > 0);
        $this->assertSame(min(array_column($inStock, 'priceCents')), $product['fromPriceCents']);
        $this->assertSame(count($inStock), $product['offersCount']);

        $this->assertLessThanOrEqual(8, count($data['similar']));
        $this->assertNotContains($product['id'], array_column($data['similar'], 'id'));
    }

    public function testSoldOutProductHasNullPrice(): void
    {
        $slug = $this->scalar(
            'SELECT p.slug FROM products p LEFT JOIN product_stats s ON s.product_id = p.id
             WHERE COALESCE(s.offers_count, 0) = 0 ORDER BY p.id LIMIT 1'
        );
        $this->assertIsString($slug, 'seed should contain at least one sold-out product');
        $product = $this->get('/api/products/' . $slug)->data()['product'];
        $this->assertNull($product['fromPriceCents']);
        $this->assertSame(0, $product['offersCount']);
    }

    public function testListingTitles(): void
    {
        $title = fn (string $slug) => $this->get('/api/products/' . $slug)->data()['product']['title'];
        $this->assertSame('Elden Ring (PC) Steam Key GLOBAL', $title('elden-ring-steam-global'));
        $this->assertSame('Elden Ring (PS5) PSN Key EUROPE', $title('elden-ring-psn-europe'));
        $this->assertSame('Forza Horizon 5 (PC/Xbox Series X|S) Xbox Live Key GLOBAL', $title('forza-horizon-5-xbox-global'));
        $this->assertSame('Hollow Knight: Silksong (Nintendo Switch) eShop Key EUROPE', $title('hollow-knight-silksong-nintendo-europe'));
        $this->assertSame('Battlefield 2042 (PC) EA App Key TURKEY', $title('battlefield-2042-ea-app-turkey'));
        $this->assertSame('Elden Ring: Shadow of the Erdtree (DLC) (PC) Steam Key GLOBAL', $title('elden-ring-shadow-of-the-erdtree-steam-global'));
        $this->assertSame('Steam Gift Card 20 EUR EUROPE', $title('steam-gift-card-20-eur-steam-europe'));
        $this->assertSame('Xbox Game Pass Ultimate 3 Months TURKEY', $title('xbox-game-pass-ultimate-3-months-xbox-turkey'));
        $this->assertSame('Cuphead (Nintendo Switch) eShop Key NORTH AMERICA', $title('cuphead-nintendo-north-america'));
    }

    public function testCoversArePortraitWithHeaderFallback(): void
    {
        $covers = self::$db->query('SELECT cover_url FROM products WHERE cover_url IS NOT NULL')->fetchAll(\PDO::FETCH_COLUMN);
        $portrait = array_filter($covers, fn ($u) => str_ends_with($u, '/library_600x900.jpg'));
        $this->assertGreaterThan(100, count($portrait));
        foreach ($covers as $url) {
            $this->assertMatchesRegularExpression('#^https://cdn\.cloudflare\.steamstatic\.com/steam/apps/\d+/(library_600x900|header)\.jpg$#', $url);
        }
        $this->assertNull($this->get('/api/products/steam-gift-card-20-eur-steam-europe')->data()['product']['coverUrl']);
    }

    public function testUnknownProductIs404(): void
    {
        $this->assertError(404, 'not_found', $this->get('/api/products/does-not-exist'));
    }

    public function testUnknownRouteAndWrongMethod(): void
    {
        $this->assertError(404, 'not_found', $this->get('/api/nope'));
        $this->assertError(405, 'method_not_allowed', $this->post('/api/products'));
    }

    public function testHealth(): void
    {
        $res = $this->get('/api/health');
        $this->assertStatus(200, $res);
        $this->assertSame(['ok' => true, 'db' => true], $res->data());
    }
}
