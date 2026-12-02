<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Http\HttpException;
use App\Http\Request;
use App\Http\Response;
use App\Services\CatalogService;
use App\Services\SearchService;

/** Store listing, product page and header search. Thin: parse input, call a service, wrap in JSON. */
final class CatalogController
{
    public function __construct(private CatalogService $catalog, private SearchService $search)
    {
    }

    /** GET /api/products */
    public function index(Request $request): Response
    {
        return Response::json($this->catalog->listProducts($request->query));
    }

    /** GET /api/products/{slug} */
    public function show(Request $request): Response
    {
        $detail = $this->catalog->productDetail($request->params['slug']);
        if ($detail === null) {
            throw HttpException::notFound('Product not found.');
        }
        return Response::json($detail);
    }

    /** GET /api/search?q=&limit= */
    public function search(Request $request): Response
    {
        $limit = min(20, max(1, (int) $request->query('limit', '8')));
        return Response::json($this->search->autocomplete($request->query('q', '') ?? '', $limit));
    }
}
