<?php

declare(strict_types=1);

namespace App\Services;

/**
 * Collects bound values while a query is assembled from pieces.
 *
 * PDO with real prepared statements does not allow the same named
 * placeholder twice, so every value gets its own name (:p0, :p1, ...).
 * Values are always bound, never concatenated into SQL.
 */
final class Sql
{
    /** @var array<string,mixed> */
    public array $params = [];

    /** Adds a value and returns its placeholder. */
    public function bind(mixed $value): string
    {
        $name = ':p' . count($this->params);
        $this->params[$name] = $value;
        return $name;
    }

    /** "IN (:p0, :p1)" style list for an array of values. */
    public function bindList(array $values): string
    {
        return implode(', ', array_map(fn ($v) => $this->bind($v), array_values($values)));
    }
}
