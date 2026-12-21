<?php

namespace App\Http\Controllers;

use App\Models\Notification;
use App\Models\Organization;
use App\Support\Paginates;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController
{
    use Paginates;

    public function index(Request $request): JsonResponse
    {
        $query = Notification::where('user_id', $request->user()->id);
        if ($request->boolean('unread')) {
            $query->whereNull('read_at');
        }

        return $this->paged($query->latest(), $request);
    }

    public function unreadCount(Request $request): JsonResponse
    {
        return response()->json(['data' => ['count' => Notification::where('user_id', $request->user()->id)->whereNull('read_at')->count()]]);
    }

    public function read(Request $request): JsonResponse
    {
        $query = Notification::where('user_id', $request->user()->id)->whereNull('read_at');
        if ($request->filled('id')) {
            $query->where('id', $request->integer('id'));
        } $query->update(['read_at' => now()]);

        return response()->json(['message' => 'Notifications marked as read.']);
    }

    public function destroy(Request $request, Organization $organization, Notification $notification): JsonResponse
    {
        abort_unless($notification->user_id === $request->user()->id, 404);
        $notification->delete();

        return response()->json(['message' => 'Notification deleted.']);
    }
}
