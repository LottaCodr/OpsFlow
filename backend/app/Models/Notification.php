<?php

namespace App\Models;

use App\Models\Concerns\TenantScoped;
use Illuminate\Database\Eloquent\Model;

class Notification extends Model
{
    use TenantScoped;

    protected $fillable = ['organization_id', 'user_id', 'title', 'body', 'read_at'];

    protected $casts = ['read_at' => 'datetime'];
}
