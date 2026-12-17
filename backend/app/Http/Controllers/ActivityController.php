<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Organization;
use Illuminate\Http\JsonResponse;

class ActivityController
{
    public function index(Organization $organization): JsonResponse
    {
        return response()->json(['data' => ActivityLog::with('user:id,name,email')->latest()->limit(100)->get()]);
    }
}
