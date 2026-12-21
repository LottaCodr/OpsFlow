<?php

namespace App\Http\Controllers;

use App\Models\Approval;
use App\Models\Organization;
use App\Models\Project;
use App\Services\AuditService;
use App\Support\Paginates;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ApprovalController
{
    use Paginates;

    public function index(Request $request): JsonResponse
    {
        $query = Approval::with(['project:id,name,color', 'requester:id,name,email', 'reviewer:id,name,email']);
        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        return $this->paged($query->latest(), $request);
    }

    public function store(Request $request, Organization $organization, AuditService $audit): JsonResponse
    {
        Gate::authorize('write', $organization);
        $data = $request->validate(['title' => 'required|string|max:200', 'description' => 'nullable|string|max:5000', 'project_id' => 'nullable|integer']);
        if (isset($data['project_id']) && ! Project::whereKey($data['project_id'])->exists()) {
            throw ValidationException::withMessages(['project_id' => 'The project must belong to this organization.']);
        }
        $approval = DB::transaction(function () use ($data, $request, $organization, $audit) {
            $approval = Approval::create([...$data, 'organization_id' => $organization->id, 'requester_id' => $request->user()->id]);
            $audit->record($organization, $request->user(), 'approval.requested', $approval, ['title' => $approval->title]);
            foreach ($organization->memberships()->whereIn('role', ['owner', 'admin'])->where('user_id', '!=', $request->user()->id)->pluck('user_id') as $id) {
                $audit->notify($organization, $id, 'An approval needs your review', $approval->title);
            }

            return $approval;
        });

        return response()->json(['data' => $approval->load(['project:id,name,color', 'requester:id,name,email'])], 201);
    }

    public function decision(Request $request, Organization $organization, Approval $approval, AuditService $audit): JsonResponse
    {
        Gate::authorize('decideApprovals', $organization);
        $data = $request->validate(['status' => ['required', Rule::in(['approved', 'rejected'])], 'decision_note' => 'nullable|string|max:2000']);
        $approval = DB::transaction(function () use ($data, $request, $organization, $approval, $audit) {
            $approval = Approval::lockForUpdate()->findOrFail($approval->id);
            if ($approval->status !== 'pending') {
                throw ValidationException::withMessages(['status' => 'This approval has already been decided.']);
            }
            if ($approval->requester_id === $request->user()->id) {
                throw ValidationException::withMessages(['status' => 'You cannot decide your own approval request.']);
            }
            $approval->update([...$data, 'reviewer_id' => $request->user()->id, 'decided_at' => now()]);
            $audit->record($organization, $request->user(), 'approval.'.$data['status'], $approval, ['title' => $approval->title]);
            $audit->notify($organization, $approval->requester_id, 'Your approval was '.$data['status'], $approval->title);

            return $approval;
        });

        return response()->json(['data' => $approval->load(['project:id,name,color', 'requester:id,name,email', 'reviewer:id,name,email'])]);
    }
}
