<?php

declare(strict_types=1);

namespace App;

use PDO;

/**
 * Creates the PDO connection from a DATABASE_URL.
 *
 * Hosting providers (Neon, Heroku, Vercel Postgres) hand out URLs like
 * postgres://user:pass@host:5432/db?sslmode=require, but PDO wants a DSN
 * string plus separate user/password, so we translate.
 */
final class Database
{
    public const DEFAULT_URL = 'postgresql://localhost/eneba';

    public static function connect(?string $url = null): PDO
    {
        // Prefer Neon's direct (unpooled) URL when present. Through the PgBouncer
        // pooler, PHP 8.3's pdo_pgsql frees statements with a SQL-level
        // DEALLOCATE that PgBouncer cannot map; it fails silently and aborts the
        // surrounding transaction (seen in production as SQLSTATE 25P02 on
        // checkout). Our traffic is tiny, so direct connections are fine.
        $url ??= getenv('DATABASE_URL_UNPOOLED') ?: getenv('DATABASE_URL') ?: self::DEFAULT_URL;
        [$dsn, $user, $password] = self::dsnFromUrl($url);

        return new PDO($dsn, $user, $password, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            // Real server-side prepares: values never get spliced into SQL text.
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    }

    /** @return array{0:string,1:?string,2:?string} */
    public static function dsnFromUrl(string $url): array
    {
        $parts = parse_url($url);
        if ($parts === false || !in_array($parts['scheme'] ?? '', ['postgres', 'postgresql'], true)) {
            throw new \InvalidArgumentException('DATABASE_URL must look like postgres://user:pass@host/db');
        }

        $dsn = ['host=' . ($parts['host'] ?? 'localhost')];
        if (isset($parts['port'])) {
            $dsn[] = 'port=' . $parts['port'];
        }
        $dsn[] = 'dbname=' . ltrim(rawurldecode($parts['path'] ?? '/postgres'), '/');

        // Pass through the libpq options that matter for hosted Postgres
        // (Neon requires sslmode=require).
        parse_str($parts['query'] ?? '', $query);
        foreach (['sslmode', 'options', 'channel_binding', 'connect_timeout'] as $key) {
            if (isset($query[$key]) && is_string($query[$key])) {
                $dsn[] = $key . '=' . $query[$key];
            }
        }

        return [
            'pgsql:' . implode(';', $dsn),
            isset($parts['user']) ? rawurldecode($parts['user']) : null,
            isset($parts['pass']) ? rawurldecode($parts['pass']) : null,
        ];
    }
}
