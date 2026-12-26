<?php

namespace App\Modules\Matching;

use Illuminate\Database\Eloquent\Model;

/** Has no key of its own (the pair is the key), so rows are written with query builder upserts. */
class Like extends Model
{
    public $incrementing = false;

    public $timestamps = false;

    protected $guarded = [];

    protected $casts = ['note' => 'encrypted', 'created_at' => 'datetime'];
}
