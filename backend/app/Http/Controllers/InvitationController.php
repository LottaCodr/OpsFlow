<?php

namespace App\Http\Controllers;

use App\Models\Invitation;
use App\Models\Membership;
use App\Models\Organization;
use App\Services\AuditService;
use App\Support\Paginates;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class InvitationController
{
    use Paginates;

    public function index(Request $request, Organization $organization): JsonResponse
    {
        Gate::authorize('manageMembers', $organization);
        $query = Invitation::with('inviter:id,name')->whereNull('accepted_at')->where('expires_at', '>', now());

        return $this->paged($query->latest(), $request);
    }

    public function resend(Request $request, Organization $organization, Invitation $invitation, AuditService $audit): JsonResponse
    {
        Gate::authorize('manageMembers', $organization);
        if ($invitation->accepted_at) {
            throw ValidationException::withMessages(['invitation' => 'This invitation has already been accepted.']);
        }
        $token = Str::random(64);
        DB::transaction(function () use ($invitation, $token, $organization, $request, $audit): void {
            $invitation->update(['token_hash' => hash('sha256', $token), 'expires_at' => now()->addDays(7)]);
            $audit->record($organization, $request->user(), 'invitation.resent', $invitation, ['email' => $invitation->email]);
        });

        return response()->json(['data' => $invitation->fresh(), 'token' => $token]);
    }

    public function store(Request $request, Organization $organization, AuditService $audit): JsonResponse
    {
        Gate::authorize('manageMembers', $organization);
        $data = $request->validate(['email' => 'required|email|max:255', 'role' => ['required', Rule::in(['admin', 'member', 'viewer'])]]);
        $data['email'] = strtolower($data['email']);
        if (Membership::where('organization_id', $organization->id)->whereHas('user', fn ($q) => $q->where('email', $data['email']))->exists()) {
            throw ValidationException::withMessages(['email' => 'This person is already a member.']);
        }
        $token = Str::random(64);
        $invitation = DB::transaction(function () use ($data, $request, $organization, $audit, $token) {
            $invitation = Invitation::updateOrCreate(['organization_id' => $organization->id, 'email' => $data['email']], ['invited_by' => $request->user()->id, 'role' => $data['role'], 'token_hash' => hash('sha256', $token), 'expires_at' => now()->addDays(7), 'accepted_at' => null]);
            $audit->record($organization, $request->user(), 'invitation.sent', $invitation, ['email' => $data['email']]);

            return $invitation;
        });

        return response()->json(['data' => $invitation, 'token' => $token], 201);
    }

    public function destroy(Request $request, Organization $organization, Invitation $invitation): JsonResponse
    {
        Gate::authorize('manageMembers', $organization);
        $invitation->delete();

        return response()->json(['message' => 'Invitation revoked.']);
    }

    public function accept(Request $request, AuditService $audit): JsonResponse
    {
        $data = $request->validate(['token' => 'required|string|size:64']);
        $organization = DB::transaction(function () use ($data, $request, $audit) {
            $invitation = Invitation::withoutGlobalScope('tenant')->where('token_hash', hash('sha256', $data['token']))->lockForUpdate()->first();
            if (! $invitation || $invitation->accepted_at || $invitation->expires_at->isPast() || strtolower($request->user()->email) !== strtolower($invitation->email)) {
                throw ValidationException::withMessages(['token' => 'This invitation is invalid, expired, or belongs to a different email address.']);
            }
            $organization = Organization::findOrFail($invitation->organization_id);
            Membership::firstOrCreate(['organization_id' => $organization->id, 'user_id' => $request->user()->id], ['role' => $invitation->role]);
            $invitation->update(['accepted_at' => now()]);
            $audit->record($organization, $request->user(), 'invitation.accepted', $invitation, ['email' => $request->user()->email]);

            return $organization;
        });

        return response()->json(['data' => $organization]);
    }
}
