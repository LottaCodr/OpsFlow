<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Approval;
use App\Models\Organization;
use App\Models\Project;
use App\Models\Task;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class DashboardController
{
    public function show(Organization $organization): JsonResponse
    {
        $projects = Project::with('owner:id,name,email')->withCount(['tasks', 'tasks as completed_tasks_count' => fn ($q) => $q->where('status', 'done')])->latest()->get();
        $tasks = Task::with(['project:id,name,color', 'assignee:id,name,email'])->get();
        $approvals = Approval::with(['project:id,name,color', 'requester:id,name,email'])->where('status', 'pending')->latest()->limit(5)->get();
        $activity = ActivityLog::with('user:id,name,email')->latest()->limit(6)->get();
        $chart = [];
        for ($i = 6; $i >= 0; $i--) {
            $date = now()->subDays($i)->startOfDay();
            $dayTasks = $tasks->filter(fn ($t) => $t->created_at->isSameDay($date));
            $chart[] = ['name' => $date->format('D'), 'date' => $date->toDateString(), 'created' => $dayTasks->count(), 'completed' => $tasks->filter(fn ($t) => $t->status === 'done' && $t->updated_at->isSameDay($date))->count()];
        }

        return response()->json(['data' => ['stats' => ['projects' => $projects->where('status', 'active')->count(), 'completed' => $tasks->where('status', 'done')->count(), 'pending' => Approval::where('status', 'pending')->count(), 'members' => $organization->memberships()->count(), 'total_tasks' => $tasks->count()], 'projects' => $projects, 'tasks' => $tasks->sortBy(fn ($t) => $t->due_date?->toDateString() ?? '9999-12-31')->where('status', '!=', 'done')->take(6)->values(), 'approvals' => $approvals, 'activity' => $activity, 'chart' => $chart]]);
    }

    public function export(Organization $organization): StreamedResponse
    {
        return response()->streamDownload(function () {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Task', 'Project', 'Status', 'Priority', 'Assignee', 'Due date']);
            foreach (Task::with(['project', 'assignee'])->orderBy('id')->cursor() as $task) {
                $safe = fn ($value) => preg_match('/^[=+@-]/', (string) $value) ? "'".$value : $value;
                fputcsv($out, [$safe($task->title), $safe($task->project?->name), $task->status, $task->priority, $safe($task->assignee?->name), $task->due_date?->toDateString()]);
            } fclose($out);
        }, 'opsflow-'.($organization->slug).'-tasks.csv', ['Content-Type' => 'text/csv']);
    }
}
