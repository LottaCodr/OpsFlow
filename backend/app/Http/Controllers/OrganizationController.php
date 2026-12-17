<?php

namespace App\Http\Controllers;

use App\Models\Membership;
use App\Models\Organization;
use App\Services\AuditService;
use App\Support\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

class OrganizationController
{
    public function index(Request $request): JsonResponse
    {
        return response()->json(['data' => $request->user()->organizations]);
    }

    public function show(Organization $organization): JsonResponse
    {
        return response()->json(['data' => $organization->setAttribute('role', app(TenantContext::class)->role())]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['name' => 'required|string|max:100']);
        $organization = DB::transaction(function () use ($data, $request) {
            $organization = Organization::create(['name' => $data['name'], 'slug' => Str::slug($data['name']).'-'.Str::lower(Str::random(8))]);
            Membership::create(['organization_id' => $organization->id, 'user_id' => $request->user()->id, 'role' => 'owner']);

            return $organization;
        });

        return response()->json(['data' => $organization], 201);
    }

    public function update(Request $request, Organization $organization, AuditService $audit): JsonResponse
    {
        Gate::authorize('settings', $organization);
        $data = $request->validate(['name' => 'required|string|max:100']);
        DB::transaction(function () use ($data, $organization, $request, $audit) {
            $organization->update($data);
            $audit->record($organization, $request->user(), 'organization.updated', $organization, $data);
        });

        return $this->show($organization);
    }
}
