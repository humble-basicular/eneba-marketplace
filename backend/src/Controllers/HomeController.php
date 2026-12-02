<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Http\Response;
use App\Services\HomeService;

/** Homepage layout and its independent blocks (one endpoint per block). */
final class HomeController
{
    public function __construct(private HomeService $home)
    {
    }

    public function layout(): Response
    {
        return Response::json($this->home->layout());
    }

    public function banners(): Response
    {
        return Response::json($this->home->banners());
    }

    public function bestsellers(): Response
    {
        return Response::json($this->home->bestsellers());
    }

    public function deals(): Response
    {
        return Response::json($this->home->deals());
    }

    public function newReleases(): Response
    {
        return Response::json($this->home->newReleases());
    }

    public function categories(): Response
    {
        return Response::json($this->home->categories());
    }
}
