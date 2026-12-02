<?php

declare(strict_types=1);

namespace App\Services;

use PDO;

/**
 * Homepage data. The layout (which blocks, in what order) is a table, and
 * every block has its own small query behind its own endpoint, so one broken
 * block cannot take the whole homepage down and blocks can be reordered or
 * switched off without a frontend deploy.
 */
final class HomeService
{
    private const RAIL_SIZE = 12;

    public function __construct(private PDO $db)
    {
    }

    public function layout(): array
    {
        $rows = $this->db->query(
            'SELECT id, type, title, source FROM home_blocks WHERE enabled ORDER BY position, id'
        )->fetchAll();
        return ['blocks' => $rows];
    }

    public function banners(): array
    {
        $rows = $this->db->query(
            'SELECT id, variant, title, subtitle, image_url, cta_label, cta_href
             FROM banners WHERE enabled ORDER BY position, id'
        )->fetchAll();
        return ['items' => array_map(static fn (array $r) => [
            'id' => (int) $r['id'],
            'variant' => $r['variant'],
            'title' => $r['title'],
            'subtitle' => $r['subtitle'],
            'imageUrl' => $r['image_url'],
            'ctaLabel' => $r['cta_label'],
            'ctaHref' => $r['cta_href'],
        ], $rows)];
    }

    /**
     * Bestsellers = units sold in paid orders over the last 30 days, blended
     * with the seeded popularity score (so a fresh database is not empty).
     * One sale weighs as much as 50 popularity points.
     */
    public function bestsellers(): array
    {
        $stmt = $this->db->prepare(
            'SELECT ' . CatalogService::CARD_COLUMNS . '
             FROM ' . CatalogService::CARD_FROM . '
             LEFT JOIN (
                 SELECT oi.product_id, sum(oi.quantity) AS sold
                 FROM order_items oi JOIN orders o ON o.id = oi.order_id
                 WHERE o.status = \'paid\' AND o.paid_at > now() - interval \'30 days\'
                 GROUP BY oi.product_id
             ) sales ON sales.product_id = p.id
             WHERE COALESCE(s.offers_count, 0) > 0
             ORDER BY p.popularity + COALESCE(sales.sold, 0) * 50 DESC, p.id
             LIMIT ' . self::RAIL_SIZE
        );
        $stmt->execute();
        return ['items' => array_map([CatalogService::class, 'cardFrom'], $stmt->fetchAll())];
    }

    /** Deals running right now, with their end time for the countdown. */
    public function deals(): array
    {
        $stmt = $this->db->prepare(
            'SELECT ' . CatalogService::CARD_COLUMNS . ', d.ends_at
             FROM ' . CatalogService::CARD_FROM . '
             JOIN deals d ON d.product_id = p.id
             WHERE d.starts_at <= now() AND d.ends_at > now()
             ORDER BY d.position, d.ends_at'
        );
        $stmt->execute();
        return ['items' => array_map(static fn (array $r) => CatalogService::cardFrom($r) + [
            'dealEndsAt' => self::isoUtc($r['ends_at']),
        ], $stmt->fetchAll())];
    }

    /** Already released products, newest first. */
    public function newReleases(): array
    {
        $stmt = $this->db->prepare(
            'SELECT ' . CatalogService::CARD_COLUMNS . '
             FROM ' . CatalogService::CARD_FROM . '
             WHERE p.release_date <= current_date
             ORDER BY p.release_date DESC, p.popularity DESC, p.id
             LIMIT ' . self::RAIL_SIZE
        );
        $stmt->execute();
        return ['items' => array_map([CatalogService::class, 'cardFrom'], $stmt->fetchAll())];
    }

    /** Category tiles: product types first, then platforms, with product counts. */
    public function categories(): array
    {
        $rows = $this->db->query(
            "SELECT 'type' AS kind, t.slug, t.name, t.icon, count(p.id)::int AS count, 0 AS grp, t.position
             FROM product_types t JOIN products p ON p.type_id = t.id GROUP BY t.id
             UNION ALL
             SELECT 'platform', pl.slug, pl.name, pl.icon, count(p.id)::int, 1, pl.position
             FROM platforms pl JOIN products p ON p.platform_id = pl.id GROUP BY pl.id
             ORDER BY grp, position"
        )->fetchAll();
        return ['items' => array_map(static fn (array $r) => [
            'slug' => $r['slug'],
            'name' => $r['name'],
            'icon' => $r['icon'],
            'href' => '/store?' . $r['kind'] . '=' . rawurlencode($r['slug']),
            'count' => (int) $r['count'],
        ], $rows)];
    }

    public static function isoUtc(string $timestamp): string
    {
        return (new \DateTimeImmutable($timestamp))
            ->setTimezone(new \DateTimeZone('UTC'))
            ->format('Y-m-d\TH:i:s\Z');
    }
}
