<?php

namespace App\Modules\Moderation;

use App\Shared\ApiError;
use Closure;
use Illuminate\Http\Request;

/** Only a session opened at the panel's own sign-in, and only for as long as its owner is on the staff. */
class StaffOnly
{
    public function handle(Request $request, Closure $next)
    {
        if (! $request->user()->isStaff() || ! $request->user()->currentAccessToken()->admin_until?->isFuture()) {
            throw new ApiError(401, 'panel', 'وارد پنل مدیریت شو.');
        }

        return $next($request);
    }
}
