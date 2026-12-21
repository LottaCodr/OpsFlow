<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Organization;
use App\Support\Paginates;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ActivityController
{
    use Paginates;

    public function index(Request $request, Organization $organization): JsonResponse
    {
        $query = ActivityLog::with('user:id,name,email');
        if ($request->filled('action')) {
            $query->where('action', 'like', $request->string('action').'%');
        }
        if ($request->filled('user_id')) {
            $query->where('user_id', $request->integer('user_id'));
        }
        if ($request->filled('from')) {
            $query->whereDate('created_at', '>=', $request->string('from'));
        }
        if ($request->filled('to')) {
            $query->whereDate('created_at', '<=', $request->string('to'));
        }

        return $this->paged($query->latest(), $request, 50);
    }
}
