<?php

namespace App\Modules\Notifications;

use Illuminate\Support\Facades\DB;

class Notify
{
    /** Kept in the list of notifications and pushed to open clients. */
    public static function send(string $userId, string $type, array $data = []): void
    {
        DB::table('notifications')->insert(['user_id' => $userId, 'type' => $type, 'data' => json_encode((object) $data)]);
        UserEvent::dispatch($userId, 'notification', ['type' => $type, ...$data]);
    }
}
