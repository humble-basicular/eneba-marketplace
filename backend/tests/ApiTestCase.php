<?php

declare(strict_types=1);

namespace Tests;

use App\App;
use App\Database;
use App\Http\Request;
use App\Http\Response;
use App\Seeder;
use PDO;
use PHPUnit\Framework\TestCase;

/**
 * Base class for integration tests: real PostgreSQL (eneba_test), real SQL,
 * real routing. Requests are dispatched in-process through App::handle(), so
 * no web server is needed but everything below index.php is exercised.
 *
 * Each test class starts from a freshly seeded database.
 */
abstract class ApiTestCase extends TestCase
{
    protected static PDO $db;

    public static function setUpBeforeClass(): void
    {
        $url = getenv('TEST_DATABASE_URL') ?: 'postgresql://localhost/eneba_test';
        self::$db = Database::connect($url);
        // Silence "drop does not exist, skipping" notices from schema.sql.
        self::$db->exec('SET client_min_messages = warning');
        (new Seeder(self::$db, dirname(__DIR__) . '/db/data'))->run();
    }

    /** Sends one request through the app and returns the response. */
    protected function call(string $method, string $path, array $query = [], ?array $body = null, ?string $token = null): Response
    {
        $headers = ['content-type' => 'application/json'];
        if ($token !== null) {
            $headers['authorization'] = 'Bearer ' . $token;
        }
        $request = new Request($method, $path, array_map('strval', $query), $headers, $body === null ? '' : json_encode($body));
        $db = self::$db;
        return (new App(fn () => $db))->handle($request);
    }

    protected function get(string $path, array $query = [], ?string $token = null): Response
    {
        return $this->call('GET', $path, $query, null, $token);
    }

    protected function post(string $path, ?array $body = [], ?string $token = null): Response
    {
        return $this->call('POST', $path, [], $body, $token);
    }

    protected function assertStatus(int $expected, Response $response): void
    {
        $this->assertSame($expected, $response->status, json_encode($response->body));
    }

    protected function assertError(int $status, string $code, Response $response): void
    {
        $this->assertStatus($status, $response);
        $this->assertSame($code, $response->data()['error']['code'] ?? null);
        $this->assertIsString($response->data()['error']['message']);
    }

    /** Registers a fresh user and returns its token. */
    protected function signUp(string $name = 'Tester'): string
    {
        $res = $this->post('/api/auth/register', [
            'email' => uniqid('user', true) . '@example.com',
            'password' => 'correct horse',
            'displayName' => $name,
        ]);
        $this->assertStatus(201, $res);
        return $res->data()['token'];
    }

    protected function scalar(string $sql, array $params = []): mixed
    {
        $stmt = self::$db->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchColumn();
    }

    /** Asserts the ProductCard shape from docs/API.md. */
    protected function assertProductCard(array $card): void
    {
        foreach (['id', 'slug', 'name', 'title', 'type', 'platform', 'region', 'coverUrl', 'fromPriceCents', 'msrpCents', 'discountPercent', 'offersCount'] as $key) {
            $this->assertArrayHasKey($key, $card);
        }
        $this->assertIsInt($card['id']);
        $this->assertIsInt($card['offersCount']);
        $this->assertStringStartsWith($card['name'], $card['title']);
        $this->assertStringEndsWith(mb_strtoupper($card['region']['name']), $card['title']);
        foreach (['type', 'platform', 'region'] as $named) {
            $this->assertSame(['slug', 'name'], array_keys($card[$named]));
        }
        if ($card['fromPriceCents'] === null) {
            $this->assertSame(0, $card['offersCount']);
            $this->assertNull($card['discountPercent']);
        }
    }
}
