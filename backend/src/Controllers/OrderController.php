<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Http\HttpException;
use App\Http\Request;
use App\Http\Response;
use App\Services\OrderService;

/** Orders are signed-in only; every action is scoped to the current user. */
final class OrderController
{
    public function __construct(private OrderService $orders, private AuthController $auth)
    {
    }

    /** POST /api/orders -> 201 {order} */
    public function create(Request $request): Response
    {
        $user = $this->auth->requireUser($request);
        return Response::json($this->orders->create($user['id'], $request->json()), 201);
    }

    /** POST /api/orders/{id}/pay -> {order} */
    public function pay(Request $request): Response
    {
        $user = $this->auth->requireUser($request);
        return Response::json($this->orders->pay($user['id'], $this->orderId($request), $request->json()));
    }

    /** GET /api/orders -> {items} */
    public function index(Request $request): Response
    {
        $user = $this->auth->requireUser($request);
        return Response::json($this->orders->list($user['id']));
    }

    /** GET /api/orders/{id} -> {order} */
    public function show(Request $request): Response
    {
        $user = $this->auth->requireUser($request);
        return Response::json($this->orders->get($user['id'], $this->orderId($request)));
    }

    private function orderId(Request $request): int
    {
        $id = $request->params['id'] ?? '';
        if (!ctype_digit($id) || strlen($id) > 18) {
            throw HttpException::notFound('Order not found.');
        }
        return (int) $id;
    }
}
