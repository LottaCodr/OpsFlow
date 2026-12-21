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
        $approvals = Approval::with(['project:id,name,color', 'requester:id,name,email'])->where('status', 'pending')->latest()->limit(5)->get();
        $activity = ActivityLog::with('user:id,name,email')->latest()->limit(6)->get();
        $chart = [];
        for ($i = 6; $i >= 0; $i--) {
            $start = now()->subDays($i)->startOfDay();
            $end = $start->copy()->endOfDay();
            $chart[] = [
                'name' => $start->format('D'),
                'date' => $start->toDateString(),
                'created' => Task::whereBetween('created_at', [$start, $end])->count(),
                'completed' => Task::where('status', 'done')->whereBetween('updated_at', [$start, $end])->count(),
            ];
        }
        $upcoming = Task::with(['project:id,name,color', 'assignee:id,name,email'])
            ->where('status', '!=', 'done')
            ->orderByRaw('CASE WHEN due_date IS NULL THEN 1 ELSE 0 END')
            ->orderBy('due_date')
            ->orderBy('id')
            ->limit(6)
            ->get();
        $stats = [
            'projects' => Project::where('status', 'active')->count(),
            'completed' => Task::where('status', 'done')->count(),
            'pending' => Approval::where('status', 'pending')->count(),
            'members' => $organization->memberships()->count(),
            'total_tasks' => Task::count(),
        ];

        return response()->json(['data' => ['stats' => $stats, 'projects' => $projects, 'tasks' => $upcoming, 'approvals' => $approvals, 'activity' => $activity, 'chart' => $chart]]);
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
