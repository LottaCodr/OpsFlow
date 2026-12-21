<?php

namespace App\Http\Controllers;

use App\Models\Comment;
use App\Models\Organization;
use App\Models\Project;
use App\Models\Task;
use App\Services\AuditService;
use App\Services\TaskWorkflow;
use App\Support\Paginates;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class TaskController
{
    use Paginates;

    public function index(Request $request): JsonResponse
    {
        $query = Task::with(['project:id,name,color', 'assignee:id,name,email']);
        if ($request->filled('project_id')) {
            $query->where('project_id', $request->integer('project_id'));
        }
        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }
        if ($request->filled('priority')) {
            $query->where('priority', $request->string('priority'));
        }
        if ($request->filled('assignee')) {
            $query->where('assignee_id', $request->boolean('mine') ? $request->user()->id : $request->integer('assignee'));
        }
        if ($request->boolean('mine')) {
            $query->where('assignee_id', $request->user()->id);
        }
        if ($request->filled('search')) {
            $term = '%'.strtolower($request->string('search')).'%';
            $query->where(function ($q) use ($term): void {
                $q->whereRaw('LOWER(title) LIKE ?', [$term])
                    ->orWhereRaw("LOWER(COALESCE(description, '')) LIKE ?", [$term]);
            });
        }

        return $this->paged($query->latest(), $request);
    }

    public function show(Organization $organization, Task $task): JsonResponse
    {
        return response()->json(['data' => $task->load(['project:id,name,color', 'assignee:id,name,email', 'comments.user:id,name,email'])]);
    }

    public function store(Request $request, Organization $organization, AuditService $audit): JsonResponse
    {
        Gate::authorize('write', $organization);
        $data = $this->validated($request, $organization);
        $task = DB::transaction(function () use ($data, $request, $organization, $audit) {
            $task = Task::create([...$data, 'organization_id' => $organization->id]);
            $audit->record($organization, $request->user(), 'task.created', $task, ['title' => $task->title]);
            if ($task->assignee_id && $task->assignee_id !== $request->user()->id) {
                $audit->notify($organization, $task->assignee_id, 'A task was assigned to you', $task->title);
            }

            return $task;
        });

        return response()->json(['data' => $task->load(['project:id,name,color', 'assignee:id,name,email'])], 201);
    }

    public function update(Request $request, Organization $organization, Task $task, AuditService $audit, TaskWorkflow $workflow): JsonResponse
    {
        Gate::authorize('write', $organization);
        $data = $this->validated($request, $organization, true);
        DB::transaction(function () use ($data, $task, $request, $organization, $audit, $workflow) {
            $task = Task::lockForUpdate()->findOrFail($task->id);
            $oldStatus = $task->status;
            if (isset($data['status'])) {
                $workflow->ensure($oldStatus, $data['status']);
            }
            $task->update($data);
            $audit->record($organization, $request->user(), isset($data['status']) && $data['status'] !== $oldStatus ? 'task.status_changed' : 'task.updated', $task, ['title' => $task->title, 'from' => $oldStatus, 'to' => $task->status]);
            if (isset($data['assignee_id']) && $data['assignee_id'] && $data['assignee_id'] !== $request->user()->id) {
                $audit->notify($organization, $data['assignee_id'], 'A task was assigned to you', $task->title);
            }
        });

        return $this->show($organization, $task->fresh());
    }

    public function destroy(Request $request, Organization $organization, Task $task, AuditService $audit): JsonResponse
    {
        Gate::authorize('write', $organization);
        DB::transaction(function () use ($task, $request, $organization, $audit) {
            $audit->record($organization, $request->user(), 'task.deleted', $task, ['title' => $task->title]);
            $task->delete();
        });

        return response()->json(['message' => 'Task deleted.']);
    }

    public function comments(Organization $organization, Task $task): JsonResponse
    {
        return response()->json(['data' => $task->comments()->with('user:id,name,email')->latest()->get()]);
    }

    public function comment(Request $request, Organization $organization, Task $task, AuditService $audit): JsonResponse
    {
        Gate::authorize('write', $organization);
        $data = $request->validate(['body' => 'required|string|max:3000']);
        $comment = DB::transaction(function () use ($data, $task, $request, $organization, $audit) {
            $comment = Comment::create(['organization_id' => $organization->id, 'task_id' => $task->id, 'user_id' => $request->user()->id, 'body' => $data['body']]);
            $audit->record($organization, $request->user(), 'comment.created', $task, ['title' => $task->title]);

            return $comment;
        });

        return response()->json(['data' => $comment->load('user:id,name,email')], 201);
    }

    public function updateComment(Request $request, Organization $organization, Task $task, Comment $comment, AuditService $audit): JsonResponse
    {
        Gate::authorize('write', $organization);
        abort_unless($comment->task_id === $task->id, 404);
        if ($comment->user_id !== $request->user()->id) {
            throw new \Illuminate\Auth\Access\AuthorizationException('You can only edit your own comments.');
        }
        $data = $request->validate(['body' => 'required|string|max:3000']);
        $comment = DB::transaction(function () use ($data, $comment, $task, $request, $organization, $audit): Comment {
            $comment->update($data);
            $audit->record($organization, $request->user(), 'comment.updated', $task, ['title' => $task->title]);

            return $comment;
        });

        return response()->json(['data' => $comment->fresh()->load('user:id,name,email')]);
    }

    public function destroyComment(Request $request, Organization $organization, Task $task, Comment $comment, AuditService $audit): JsonResponse
    {
        Gate::authorize('write', $organization);
        abort_unless($comment->task_id === $task->id, 404);
        if ($comment->user_id !== $request->user()->id && ! Gate::allows('manageMembers', $organization)) {
            throw new \Illuminate\Auth\Access\AuthorizationException('You can only delete your own comments.');
        }
        DB::transaction(function () use ($comment, $task, $request, $organization, $audit): void {
            $audit->record($organization, $request->user(), 'comment.deleted', $task, ['title' => $task->title]);
            $comment->delete();
        });

        return response()->json(['message' => 'Comment deleted.']);
    }

    private function validated(Request $request, Organization $organization, bool $partial = false): array
    {
        $prefix = $partial ? 'sometimes|' : '';
        $data = $request->validate(['project_id' => $prefix.'required|integer', 'title' => $prefix.'required|string|max:200', 'description' => 'nullable|string|max:5000', 'status' => $prefix.Rule::in(['todo', 'in_progress', 'in_review', 'done', 'blocked']), 'priority' => $prefix.Rule::in(['low', 'medium', 'high', 'urgent']), 'due_date' => 'nullable|date', 'assignee_id' => 'nullable|integer']);
        if (isset($data['project_id']) && ! Project::whereKey($data['project_id'])->exists()) {
            throw ValidationException::withMessages(['project_id' => 'The project must belong to this organization.']);
        }
        if (isset($data['assignee_id']) && ! $organization->memberships()->where('user_id', $data['assignee_id'])->exists()) {
            throw ValidationException::withMessages(['assignee_id' => 'The assignee must belong to this organization.']);
        }

        return $data;
    }
}
