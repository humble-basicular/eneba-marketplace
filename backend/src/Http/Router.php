<?php

declare(strict_types=1);

namespace App\Http;

/**
 * Minimal router: method + path pattern -> handler.
 *
 * Patterns use {name} placeholders ("/api/products/{slug}"). Each pattern is
 * compiled once into a regex. A path that exists with another method gives
 * 405, an unknown path gives 404 - both in the contract's error shape.
 */
final class Router
{
    /** @var list<array{method:string, regex:string, names:list<string>, handler:callable}> */
    private array $routes = [];

    public function get(string $pattern, callable $handler): void
    {
        $this->add('GET', $pattern, $handler);
    }

    public function post(string $pattern, callable $handler): void
    {
        $this->add('POST', $pattern, $handler);
    }

    public function add(string $method, string $pattern, callable $handler): void
    {
        preg_match_all('/\{(\w+)\}/', $pattern, $m);
        // {slug} matches one path segment; everything else is literal.
        $regex = '#^' . preg_replace('/\\\\\{\w+\\\\\}/', '([^/]+)', preg_quote($pattern, '#')) . '$#';
        $this->routes[] = ['method' => $method, 'regex' => $regex, 'names' => $m[1], 'handler' => $handler];
    }

    public function dispatch(Request $request): Response
    {
        $path = rtrim($request->path, '/') ?: '/';
        $pathMatched = false;

        foreach ($this->routes as $route) {
            if (!preg_match($route['regex'], $path, $m)) {
                continue;
            }
            $pathMatched = true;
            if ($route['method'] !== $request->method) {
                continue;
            }
            $request->params = array_combine($route['names'], array_map('rawurldecode', array_slice($m, 1)));
            return ($route['handler'])($request);
        }

        if ($pathMatched) {
            return Response::error(405, 'method_not_allowed', 'Method not allowed.');
        }
        return Response::error(404, 'not_found', 'Endpoint not found.');
    }
}
