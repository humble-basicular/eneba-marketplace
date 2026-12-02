<?php

/**
 * Recreates the schema and loads the demo catalogue.
 *
 *   php db/seed.php                      # uses DATABASE_URL or postgresql://localhost/eneba
 *   DATABASE_URL=postgres://... php db/seed.php
 *   php db/seed.php --no-schema          # keep tables, only insert (expects empty tables)
 */

declare(strict_types=1);

require dirname(__DIR__) . '/vendor/autoload.php';

use App\Database;
use App\Seeder;

$started = microtime(true);
$db = Database::connect();
$stats = (new Seeder($db, __DIR__ . '/data'))->run(!in_array('--no-schema', $argv, true));

printf(
    "Seeded %d products, %d offers, %d keys in %.1fs\n",
    $stats['products'],
    $stats['offers'],
    $stats['keys'],
    microtime(true) - $started
);
