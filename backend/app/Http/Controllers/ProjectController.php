<?php

namespace App\Http\Controllers;

use App\Models\Organization;
use App\Models\Project;
use App\Services\AuditService;
use App\Support\Paginates;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class ProjectController
{
    use Paginates;

    public function index(Request $request): JsonResponse
    {
        $query = Project::with('owner:id,name,email')->withCount(['tasks', 'tasks as completed_tasks_count' => fn ($q) => $q->where('status', 'done')]);
        if ($request->filled('search')) {
            $term = '%'.strtolower($request->string('search')).'%';
            $query->where(function ($q) use ($term): void {
                $q->whereRaw('LOWER(name) LIKE ?', [$term])
                    ->orWhereRaw("LOWER(COALESCE(description, '')) LIKE ?", [$term]);
            });
        }
        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        return $this->paged($query->latest(), $request);
    }

    public function show(Organization $organization, Project $project): JsonResponse
    {
        return response()->json(['data' => $project->load('owner:id,name,email')->loadCount(['tasks', 'tasks as completed_tasks_count' => fn ($q) => $q->where('status', 'done')])]);
    }

    public function store(Request $request, Organization $organization, AuditService $audit): JsonResponse
    {
        Gate::authorize('manageProjects', $organization);
        $data = $this->validated($request);
        $project = DB::transaction(function () use ($data, $request, $organization, $audit) {
            $project = Project::create([...$data, 'organization_id' => $organization->id, 'owner_id' => $request->user()->id]);
            $audit->record($organization, $request->user(), 'project.created', $project, ['title' => $project->name]);

            return $project;
        });

        return response()->json(['data' => $project->load('owner:id,name,email')], 201);
    }

    public function update(Request $request, Organization $organization, Project $project, AuditService $audit): JsonResponse
    {
        Gate::authorize('manageProjects', $organization);
        $data = $this->validated($request, true);
        DB::transaction(function () use ($data, $project, $request, $organization, $audit) {
            $project->update($data);
            $audit->record($organization, $request->user(), 'project.updated', $project, ['title' => $project->name]);
        });

        return $this->show($organization, $project);
    }

    public function destroy(Request $request, Organization $organization, Project $project, AuditService $audit): JsonResponse
    {
        Gate::authorize('manageProjects', $organization);
        DB::transaction(function () use ($project, $request, $organization, $audit) {
            $audit->record($organization, $request->user(), 'project.deleted', $project, ['title' => $project->name]);
            $project->delete();
        });

        return response()->json(['message' => 'Project deleted.']);
    }

    private function validated(Request $request, bool $partial = false): array
    {
        $prefix = $partial ? 'sometimes|' : '';

        return $request->validate(['name' => $prefix.'required|string|max:150', 'description' => 'nullable|string|max:3000', 'status' => $prefix.Rule::in(['active', 'on_hold', 'completed', 'archived']), 'color' => 'nullable|string|max:20', 'due_date' => 'nullable|date']);
    }
}
