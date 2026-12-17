<?php

namespace App\Policies;

use App\Models\Organization;
use App\Models\User;

class OrganizationPolicy
{
    public function view(User $user, Organization $organization): bool
    {
        return $organization->memberships()->where('user_id', $user->id)->exists();
    }

    public function manageProjects(User $user, Organization $organization): bool
    {
        return $this->role($user, $organization, ['owner', 'admin']);
    }

    public function manageMembers(User $user, Organization $organization): bool
    {
        return $this->role($user, $organization, ['owner', 'admin']);
    }

    public function decideApprovals(User $user, Organization $organization): bool
    {
        return $this->role($user, $organization, ['owner', 'admin']);
    }

    public function write(User $user, Organization $organization): bool
    {
        return $this->role($user, $organization, ['owner', 'admin', 'member']);
    }

    public function settings(User $user, Organization $organization): bool
    {
        return $this->role($user, $organization, ['owner', 'admin']);
    }

    private function role(User $user, Organization $organization, array $roles): bool
    {
        return $organization->memberships()->where('user_id', $user->id)->whereIn('role', $roles)->exists();
    }
}
