<?php

namespace App\Services;

use Illuminate\Validation\ValidationException;

class TaskWorkflow
{
    private const TRANSITIONS = ['todo' => ['in_progress', 'blocked'], 'in_progress' => ['todo', 'in_review', 'blocked'], 'in_review' => ['in_progress', 'done', 'blocked'], 'done' => ['in_progress'], 'blocked' => ['todo', 'in_progress', 'in_review']];

    public function ensure(string $from, string $to): void
    {
        if ($from !== $to && ! in_array($to, self::TRANSITIONS[$from] ?? [], true)) {
            throw ValidationException::withMessages(['status' => 'This task status transition is not allowed.']);
        }
    }
}
