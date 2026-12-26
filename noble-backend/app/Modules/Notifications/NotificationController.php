<?php

namespace App\Modules\Notifications;

use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class NotificationController
{
    public function index(Request $request)
    {
        return DB::table('notifications')->where('user_id', $request->user()->id)->orderByDesc('id')->limit(50)->get(['id', 'type', 'data', 'read_at', 'created_at'])
            ->map(fn ($n) => [...(array) $n, 'data' => json_decode($n->data), 'created_at' => Carbon::parse($n->created_at)->toJSON()]);
    }

    public function read(Request $request)
    {
        DB::table('notifications')->where('user_id', $request->user()->id)->whereNull('read_at')->update(['read_at' => now()]);

        return response()->noContent();
    }
}
