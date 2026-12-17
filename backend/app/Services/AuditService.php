<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\Notification;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

class AuditService
{
    public function record(Organization $organization, User $user, string $action, ?Model $subject = null, array $metadata = []): void
    {
        ActivityLog::create(['organization_id' => $organization->id, 'user_id' => $user->id, 'action' => $action, 'subject_type' => $subject ? class_basename($subject) : null, 'subject_id' => $subject?->id, 'metadata' => $metadata]);
    }

    public function notify(Organization $organization, int $userId, string $title, ?string $body = null): void
    {
        Notification::create(['organization_id' => $organization->id, 'user_id' => $userId, 'title' => $title, 'body' => $body]);
    }
}
