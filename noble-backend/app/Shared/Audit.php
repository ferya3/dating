<?php

namespace App\Shared;

use Illuminate\Support\Facades\DB;

class Audit
{
    /** Never put phone numbers, message text or other personal data in $data. */
    public static function log(string $event, ?string $userId = null, array $data = []): void
    {
        DB::table('audit_logs')->insert(['event' => $event, 'user_id' => $userId, 'data' => json_encode((object) $data)]);
    }
}
