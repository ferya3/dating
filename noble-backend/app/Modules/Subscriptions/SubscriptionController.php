<?php

namespace App\Modules\Subscriptions;

use App\Shared\Lock;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SubscriptionController
{
    public function plans()
    {
        $currency = config('noble.payments.currency');

        return ['currency' => $currency, 'tiers' => config('noble.tiers'), 'plans' => collect(config('noble.payments.plans'))
            ->map(fn ($p, $id) => ['id' => $id, 'tier' => $p['tier'], 'months' => $p['months'], 'amount' => $p['prices'][$currency]])->values()];
    }

    /** Buying the same tier again adds to the end of it. Call inside a transaction. */
    public static function extend(string $userId, string $tier, int $months): string
    {
        Lock::on("subscription:$userId");
        $end = DB::table('subscriptions')->where(['user_id' => $userId, 'tier' => $tier])->where('ends_at', '>', now())->max('ends_at');
        $start = $end ? CarbonImmutable::parse($end) : CarbonImmutable::now();
        $id = (string) Str::uuid();
        DB::table('subscriptions')->insert(['id' => $id, 'user_id' => $userId, 'tier' => $tier, 'starts_at' => $start, 'ends_at' => $start->addMonthsNoOverflow($months), 'created_at' => now(), 'updated_at' => now()]);

        return $id;
    }
}
