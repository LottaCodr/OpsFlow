<?php

namespace App\Http\Controllers;

use App\Models\Notification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController
{
    public function index(Request $request): JsonResponse
    {
        return response()->json(['data' => Notification::where('user_id', $request->user()->id)->latest()->limit(50)->get()]);
    }

    public function read(Request $request): JsonResponse
    {
        $query = Notification::where('user_id', $request->user()->id)->whereNull('read_at');
        if ($request->filled('id')) {
            $query->where('id', $request->integer('id'));
        } $query->update(['read_at' => now()]);

        return response()->json(['message' => 'Notifications marked as read.']);
    }
}
