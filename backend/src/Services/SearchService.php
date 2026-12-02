<?php

declare(strict_types=1);

namespace App\Services;

use PDO;

/**
 * Typo-tolerant product search on top of PostgreSQL pg_trgm.
 *
 * Both the query and product names go through search_norm() (lower case,
 * accents removed). A product matches when
 *   - the normalised name contains the query (covers prefix and substring), or
 *   - word_similarity(query, name) >= 0.3, i.e. the query is close to some
 *     part of the name when both are cut into 3-letter chunks (trigrams).
 *     "eldn ring" shares most trigrams with "elden ring", so it still matches.
 * Results are ranked by that similarity, then by popularity.
 */
final class SearchService
{
    public const MIN_SIMILARITY = 0.3;

    public function __construct(private PDO $db)
    {
    }

    /** SQL condition "this product matches $q" (expects products aliased as p). */
    public function matchCondition(string $q, Sql $sql): string
    {
        $like = $sql->bind('%' . self::escapeLike($q) . '%');
        $q1 = $sql->bind($q);
        $min = $sql->bind(self::MIN_SIMILARITY);
        return "(search_norm(p.name) LIKE search_norm($like)
                 OR word_similarity(search_norm($q1), search_norm(p.name)) >= $min)";
    }

    /**
     * Relevance score for ORDER BY: the exact name beats a prefix, which beats
     * a substring, which beats a fuzzy (trigram) match.
     */
    public function scoreExpression(string $q, Sql $sql): string
    {
        $exact = $sql->bind($q);
        $prefix = $sql->bind(self::escapeLike($q) . '%');
        $like = $sql->bind('%' . self::escapeLike($q) . '%');
        $q1 = $sql->bind($q);
        return "(CASE WHEN search_norm(p.name) = search_norm($exact) THEN 1.1
                      WHEN search_norm(p.name) LIKE search_norm($prefix) THEN 1.0
                      WHEN search_norm(p.name) LIKE search_norm($like) THEN 0.9
                      ELSE word_similarity(search_norm($q1), search_norm(p.name)) * 0.85 END)";
    }

    /** GET /api/search: short autocomplete list. */
    public function autocomplete(string $q, int $limit): array
    {
        $q = trim($q);
        $result = ['query' => $q, 'items' => []];
        if (mb_strlen($q) < 2) {
            return $result;
        }
        $sql = new Sql();
        $where = $this->matchCondition($q, $sql);
        $score = $this->scoreExpression($q, $sql);
        $lim = $sql->bind($limit);
        $stmt = $this->db->prepare(
            'SELECT ' . CatalogService::CARD_COLUMNS . ' FROM ' . CatalogService::CARD_FROM .
            " WHERE $where ORDER BY $score DESC, p.popularity DESC, p.id LIMIT $lim"
        );
        $stmt->execute($sql->params);
        $result['items'] = array_map([CatalogService::class, 'cardFrom'], $stmt->fetchAll());

        $suggestion = $this->didYouMean($q);
        if ($suggestion !== null) {
            $result['didYouMean'] = $suggestion;
        }
        return $result;
    }

    /**
     * "Did you mean": only when the query looks misspelled, i.e. no product
     * name literally contains it. Then we suggest the closest product name.
     * "witcher" -> no suggestion (exact hits exist); "cyberpnk" -> "Cyberpunk 2077".
     */
    public function didYouMean(string $q): ?string
    {
        $q = trim($q);
        if (mb_strlen($q) < 2) {
            return null;
        }
        $stmt = $this->db->prepare(
            "SELECT EXISTS (SELECT 1 FROM products WHERE search_norm(name) LIKE search_norm(:like))"
        );
        $stmt->execute([':like' => '%' . self::escapeLike($q) . '%']);
        if ($stmt->fetchColumn()) {
            return null;
        }

        // Closest name: best partial match first, whole-string similarity
        // breaks ties ("Elden Ring" beats "Elden Ring Shadow of the Erdtree").
        $stmt = $this->db->prepare(
            "SELECT name FROM products
             WHERE word_similarity(search_norm(:q1), search_norm(name)) >= :min
             ORDER BY word_similarity(search_norm(:q2), search_norm(name)) DESC,
                      similarity(search_norm(:q3), search_norm(name)) DESC,
                      popularity DESC
             LIMIT 1"
        );
        $stmt->execute([':q1' => $q, ':q2' => $q, ':q3' => $q, ':min' => self::MIN_SIMILARITY]);
        $name = $stmt->fetchColumn();
        return $name === false ? null : $name;
    }

    /** % and _ typed by the user must be literal characters in LIKE. */
    private static function escapeLike(string $s): string
    {
        return addcslashes($s, '%_\\');
    }
}
