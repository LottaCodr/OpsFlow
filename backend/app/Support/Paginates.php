<?php

namespace App\Support;

use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

trait Paginates
{
    /**
     * Clamp the requested page size: default 50, minimum 1, maximum 200.
     */
    protected function perPage(Request $request, int $default = 50): int
    {
        return min(max((int) $request->input('per_page', $default), 1), 200);
    }

    /**
     * Paginate an Eloquent query and keep the shared { data, meta } envelope.
     */
    protected function paged(Builder|Relation $query, Request $request, int $default = 50): JsonResponse
    {
        /** @var LengthAwarePaginator $paginator */
        $paginator = $query->paginate($this->perPage($request, $default))->withQueryString();

        return response()->json([
            'data' => $paginator->items(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }
}
