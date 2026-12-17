<?php

namespace App\Models\Concerns;

use App\Support\TenantContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

trait TenantScoped
{
    protected static function bootTenantScoped(): void
    {
        static::addGlobalScope('tenant', function (Builder $builder): void {
            $tenant = app(TenantContext::class)->organization;
            if ($tenant) {
                $builder->where($builder->getModel()->getTable().'.organization_id', $tenant->id);
            } elseif (! app()->runningInConsole()) {
                $builder->whereRaw('1 = 0');
            }
        });
        static::creating(function (Model $model): void {
            if (! $model->organization_id && ($tenant = app(TenantContext::class)->organization)) {
                $model->organization_id = $tenant->id;
            }
        });
    }
}
