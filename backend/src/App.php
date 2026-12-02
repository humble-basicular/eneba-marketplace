<?php

declare(strict_types=1);

namespace App;

use App\Controllers\AuthController;
use App\Controllers\CatalogController;
use App\Controllers\HomeController;
use App\Controllers\OrderController;
use App\Http\HttpException;
use App\Http\Request;
use App\Http\Response;
use App\Http\Router;
use App\Services\AuthService;
use App\Services\CatalogService;
use App\Services\HomeService;
use App\Services\OrderService;
use App\Services\PaymentGateway;
use App\Services\SearchService;
use PDO;
use Throwable;

/**
 * The application: wires services to controllers, registers routes and turns
 * every request into a JSON Response.
 *
 * Request flow: public/index.php -> App::handle() -> Router -> Controller ->
 * Service (SQL via PDO) -> array -> Response JSON. Errors thrown as
 * HttpException become contract-shaped error JSON; anything else becomes a
 * generic 500 (details only go to the error log).
 */
final class App
{
    private ?PDO $pdo = null;
    private Router $router;

    /** @param \Closure():PDO|null $connect lets tests inject the test database */
    public function __construct(private ?\Closure $connect = null)
    {
        $this->router = new Router();
        $this->routes();
    }

    /** Connect on first use, so routes that fail early never open a connection. */
    public function db(): PDO
    {
        return $this->pdo ??= ($this->connect ? ($this->connect)() : Database::connect());
    }

    private function routes(): void
    {
        $r = $this->router;

        // Controllers are created when a route runs (not up front): they need the DB.
        $catalog = fn () => new CatalogController($this->catalogService(), new SearchService($this->db()));
        $home = fn () => new HomeController(new HomeService($this->db()));
        $auth = fn () => new AuthController(new AuthService($this->db()));
        $orders = fn () => new OrderController(
            new OrderService($this->db(), $this->catalogService(), new PaymentGateway()),
            $auth(),
        );

        $r->get('/api/health', fn () => $this->health());

        $r->get('/api/products', fn (Request $q) => $catalog()->index($q));
        $r->get('/api/products/{slug}', fn (Request $q) => $catalog()->show($q));
        $r->get('/api/search', fn (Request $q) => $catalog()->search($q));

        $r->get('/api/home/layout', fn () => $home()->layout());
        $r->get('/api/blocks/banners', fn () => $home()->banners());
        $r->get('/api/blocks/bestsellers', fn () => $home()->bestsellers());
        $r->get('/api/blocks/deals', fn () => $home()->deals());
        $r->get('/api/blocks/new-releases', fn () => $home()->newReleases());
        $r->get('/api/blocks/categories', fn () => $home()->categories());

        $r->post('/api/auth/register', fn (Request $q) => $auth()->register($q));
        $r->post('/api/auth/login', fn (Request $q) => $auth()->login($q));
        $r->get('/api/auth/me', fn (Request $q) => $auth()->me($q));
        $r->post('/api/auth/logout', fn (Request $q) => $auth()->logout($q));

        $r->post('/api/orders', fn (Request $q) => $orders()->create($q));
        $r->get('/api/orders', fn (Request $q) => $orders()->index($q));
        $r->get('/api/orders/{id}', fn (Request $q) => $orders()->show($q));
        $r->post('/api/orders/{id}/pay', fn (Request $q) => $orders()->pay($q));
    }

    private function catalogService(): CatalogService
    {
        return new CatalogService($this->db(), new SearchService($this->db()));
    }

    private function health(): Response
    {
        try {
            $ok = $this->db()->query('SELECT 1')->fetchColumn() == 1;
        } catch (Throwable) {
            $ok = false;
        }
        return Response::json(['ok' => $ok, 'db' => $ok], $ok ? 200 : 503);
    }

    public function handle(Request $request): Response
    {
        try {
            return $this->router->dispatch($request);
        } catch (HttpException $e) {
            return $e->toResponse();
        } catch (Throwable $e) {
            error_log('[api] ' . $e::class . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
            return Response::error(500, 'server_error', 'Something went wrong. Please try again.');
        } finally {
            // A failed statement inside a transaction must not leak into the next request (tests reuse PDO).
            if ($this->pdo?->inTransaction()) {
                $this->pdo->rollBack();
            }
        }
    }
}
