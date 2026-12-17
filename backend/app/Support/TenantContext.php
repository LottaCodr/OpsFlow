<?php

namespace App\Support;

use App\Models\Membership;
use App\Models\Organization;

class TenantContext
{
    public ?Organization $organization = null;

    public ?Membership $membership = null;

    public function set(Organization $organization, Membership $membership): void
    {
        $this->organization = $organization;
        $this->membership = $membership;
    }

    public function role(): ?string
    {
        return $this->membership?->role;
    }

    public function canManage(): bool
    {
        return in_array($this->role(), ['owner', 'admin'], true);
    }
}
