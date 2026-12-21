<?php

namespace App\Http\Controllers;

use App\Models\Membership;
use App\Models\Organization;
use App\Services\AuditService;
use App\Support\Paginates;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class TeamController
{
    use Paginates;

    public function index(Request $request, Organization $organization): JsonResponse
    {
        return $this->paged($organization->memberships()->with('user:id,name,email'), $request);
    }

    public function update(Request $request, Organization $organization, Membership $member, AuditService $audit): JsonResponse
    {
        Gate::authorize('manageMembers', $organization);
        $member = $organization->memberships()->findOrFail($member->id);
        $data = $request->validate(['role' => ['required', Rule::in(['admin', 'member', 'viewer'])]]);
        if ($member->role === 'owner' || $member->user_id === $request->user()->id) {
            throw ValidationException::withMessages(['role' => 'You cannot change your own role or the owner role.']);
        }
        DB::transaction(function () use ($member, $data, $request, $organization, $audit) {
            $member->update($data);
            $audit->record($organization, $request->user(), 'member.role_changed', $member, ['role' => $data['role']]);
        });

        return response()->json(['data' => $member->load('user:id,name,email')]);
    }

    public function destroy(Request $request, Organization $organization, Membership $member, AuditService $audit): JsonResponse
    {
        Gate::authorize('manageMembers', $organization);
        $member = $organization->memberships()->findOrFail($member->id);
        if ($member->role === 'owner' || $member->user_id === $request->user()->id) {
            throw ValidationException::withMessages(['role' => 'You cannot remove yourself or the owner.']);
        }
        DB::transaction(function () use ($member, $request, $organization, $audit) {
            $audit->record($organization, $request->user(), 'member.removed', $member, ['user_id' => $member->user_id]);
            $member->delete();
        });

        return response()->json(['message' => 'Member removed.']);
    }
}
