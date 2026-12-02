<?php

/**
 * Front controller: every /api/* request ends up here.
 *
 * Local:  php -S localhost:8080 -t backend/public backend/public/index.php
 * Vercel: api/index.php (repo root) requires this file.
 */

declare(strict_types=1);

use App\App;
use App\Http\Request;

$root = dirname(__DIR__);

// Composer's autoloader when installed; otherwise a tiny PSR-4 loader so the
// app runs on hosts where `composer install` did not run (we have no runtime
// dependencies, Composer is only needed for PHPUnit).
if (is_file($root . '/vendor/autoload.php')) {
    require $root . '/vendor/autoload.php';
} else {
    spl_autoload_register(static function (string $class) use ($root): void {
        if (str_starts_with($class, 'App\\')) {
            $file = $root . '/src/' . str_replace('\\', '/', substr($class, 4)) . '.php';
            if (is_file($file)) {
                require $file;
            }
        }
    });
}

// Local .env support for DATABASE_URL (production sets real env vars).
if (getenv('DATABASE_URL') === false && is_file($root . '/.env')) {
    foreach (file($root . '/.env', FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
        if (preg_match('/^\s*([A-Z_]+)\s*=\s*"?([^"]*)"?\s*$/', $line, $m)) {
            putenv("{$m[1]}={$m[2]}");
        }
    }
}

// CORS: the Vite dev server runs on another port, so the browser needs these.
// In production the frontend and /api share one origin and CORS is not used.
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowed = array_filter(array_map('trim', explode(',', getenv('CORS_ORIGINS') ?: '')));
if ($origin !== '' && (preg_match('#^https?://(localhost|127\.0\.0\.1)(:\d+)?$#', $origin) || in_array($origin, $allowed, true))) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
    header('Access-Control-Allow-Headers: Authorization, Content-Type');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Max-Age: 600');
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    return;
}

(new App())->handle(Request::fromGlobals())->send();
