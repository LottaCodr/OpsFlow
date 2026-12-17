<?php

namespace App\Http\Middleware;

use App\Models\Membership;
use App\Models\Organization;
use App\Support\TenantContext;
use Closure;
use Illuminate\Http\Request;

class SetOrganization
{
    public function handle(Request $request, Closure $next): mixed
    {
        $id = $request->route('organization');
        $organization = Organization::find($id instanceof Organization ? $id->id : $id);
        abort_unless($organization, 404);
        $membership = Membership::where('organization_id', $organization->id)->where('user_id', $request->user()->id)->first();
        abort_unless($membership, 404);
        app(TenantContext::class)->set($organization, $membership);
        $request->route()->setParameter('organization', $organization);

        return $next($request);
    }
}
