<?php

namespace App\Modules\Moderation;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Report extends Model
{
    use HasUuids;

    protected $guarded = [];

    protected $attributes = ['status' => 'open'];

    protected $casts = ['reported_hashes' => 'array', 'details' => 'encrypted', 'evidence' => 'encrypted:array', 'resolved_at' => 'datetime'];
}
