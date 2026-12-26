<?php

namespace App\Shared;

use Illuminate\Support\Facades\DB;

class Lock
{
    /** Held until the surrounding transaction ends. */
    public static function on(string $key): void
    {
        DB::select('select pg_advisory_xact_lock(hashtextextended(?, 0))', [$key]);
    }
}
