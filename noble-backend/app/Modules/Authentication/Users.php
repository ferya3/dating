<?php

namespace App\Modules\Authentication;

use App\Modules\Users\User;
use App\Shared\ApiError;

class Users
{
    public static function assertAllowed(User $user): void
    {
        if ($user->status === 'banned') {
            throw new ApiError(403, 'banned', 'این حساب به‌خاطر نقض قوانین بسته شده است.');
        }
        if ($user->underage_until?->isFuture()) {
            throw new ApiError(403, 'underage', 'NOBLE فقط برای افراد ۱۸ سال به بالاست.');
        }
    }
}
