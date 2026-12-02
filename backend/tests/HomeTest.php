<?php

declare(strict_types=1);

namespace Tests;

final class HomeTest extends ApiTestCase
{
    public function testLayoutListsBlocksInOrderWithFetchableSources(): void
    {
        $blocks = $this->get('/api/home/layout')->data()['blocks'];
        $this->assertSame(['banner', 'category_tiles', 'product_rail', 'deals', 'product_rail'], array_column($blocks, 'type'));
        foreach ($blocks as $block) {
            $this->assertSame(['id', 'type', 'title', 'source'], array_keys($block));
            $res = $this->get($block['source']);
            $this->assertStatus(200, $res);
            $this->assertNotEmpty($res->data()['items'], $block['source']);
        }
    }

    public function testDisabledBlockIsHidden(): void
    {
        self::$db->exec("UPDATE home_blocks SET enabled = false WHERE id = 'deals'");
        try {
            $this->assertNotContains('deals', array_column($this->get('/api/home/layout')->data()['blocks'], 'id'));
        } finally {
            self::$db->exec("UPDATE home_blocks SET enabled = true WHERE id = 'deals'");
        }
    }

    public function testBlockShapes(): void
    {
        $banners = $this->get('/api/blocks/banners')->data()['items'];
        $this->assertSame(['id', 'variant', 'title', 'subtitle', 'imageUrl', 'ctaLabel', 'ctaHref'], array_keys($banners[0]));
        // Hero row: one wide landscape banner first, then portrait tiles.
        $this->assertSame('wide', $banners[0]['variant']);
        $this->assertStringEndsWith('library_hero.jpg', $banners[0]['imageUrl']);
        $this->assertSame(array_fill(0, 6, 'tall'), array_column(array_slice($banners, 1), 'variant'));
        foreach (array_slice($banners, 1) as $tile) {
            $this->assertStringEndsWith('library_600x900.jpg', $tile['imageUrl']);
            $this->assertStatus(200, $this->get('/api/products/' . substr($tile['ctaHref'], strlen('/product/'))));
        }

        foreach ($this->get('/api/blocks/deals')->data()['items'] as $deal) {
            $this->assertProductCard($deal);
            $this->assertMatchesRegularExpression('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/', $deal['dealEndsAt']);
            $this->assertGreaterThan(time(), strtotime($deal['dealEndsAt']));
        }

        $today = gmdate('Y-m-d');
        foreach ($this->get('/api/blocks/new-releases')->data()['items'] as $card) {
            $this->assertProductCard($card);
            $date = $this->get('/api/products/' . $card['slug'])->data()['product']['releaseDate'];
            $this->assertLessThanOrEqual($today, $date);
        }

        $category = $this->get('/api/blocks/categories')->data()['items'][0];
        $this->assertSame(['slug', 'name', 'icon', 'href', 'count'], array_keys($category));
        $this->assertSame('/store?type=game', $category['href']);
    }

    public function testBestsellersCountRecentSales(): void
    {
        // A low-popularity product jumps to the top after many paid sales.
        $before = array_column($this->get('/api/blocks/bestsellers')->data()['items'], 'slug');
        $productId = (int) $this->scalar(
            "SELECT p.id FROM products p JOIN product_stats s ON s.product_id = p.id
             WHERE s.offers_count > 0 ORDER BY p.popularity ASC, p.id LIMIT 1"
        );
        $slug = $this->scalar('SELECT slug FROM products WHERE id = :id', [':id' => $productId]);
        $this->assertNotContains($slug, $before);

        $userId = (int) $this->scalar("INSERT INTO users (email, password_hash, display_name) VALUES ('sales@example.com', 'x', 'S') RETURNING id");
        $orderId = (int) $this->scalar("INSERT INTO orders (user_id, status, total_cents, reserved_until, paid_at) VALUES (:u, 'paid', 100, now(), now()) RETURNING id", [':u' => $userId]);
        $offer = self::$db->query("SELECT id, seller_id FROM offers WHERE product_id = $productId LIMIT 1")->fetch();
        self::$db->prepare('INSERT INTO order_items (order_id, offer_id, product_id, seller_id, unit_price_cents, quantity) VALUES (?, ?, ?, ?, 100, 10)')
            ->execute([$orderId, $offer['id'], $productId, $offer['seller_id']]);
        self::$db->prepare('INSERT INTO order_items (order_id, offer_id, product_id, seller_id, unit_price_cents, quantity) VALUES (?, ?, ?, ?, 100, 10)')
            ->execute([$orderId, $offer['id'], $productId, $offer['seller_id']]);

        $after = array_column($this->get('/api/blocks/bestsellers')->data()['items'], 'slug');
        $this->assertSame($slug, $after[0]);
    }
}
