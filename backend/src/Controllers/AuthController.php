<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Http\HttpException;
use App\Http\Request;
use App\Http\Response;
use App\Services\AuthService;

final class AuthController
{
    public function __construct(private AuthService $auth)
    {
    }

    /** POST /api/auth/register -> 201 {token, user} */
    public function register(Request $request): Response
    {
        return Response::json($this->auth->register($request->json()), 201);
    }

    /** POST /api/auth/login -> {token, user} */
    public function login(Request $request): Response
    {
        return Response::json($this->auth->login($request->json()));
    }

    /** GET /api/auth/me -> {user} */
    public function me(Request $request): Response
    {
        return Response::json(['user' => $this->requireUser($request)]);
    }

    /** POST /api/auth/logout -> 204 */
    public function logout(Request $request): Response
    {
        $this->requireUser($request);
        $this->auth->logout((string) $request->bearerToken());
        return Response::noContent();
    }

    /** Shared by every signed-in endpoint: the current user or 401. */
    public function requireUser(Request $request): array
    {
        $user = $this->auth->userForToken($request->bearerToken());
        if ($user === null) {
            throw HttpException::unauthorized();
        }
        return $user;
    }
}
