<?php

namespace App\Modules\Moderation;

use App\Shared\ApiError;
use Closure;
use Illuminate\Http\Request;

/** Staff role, plus a second factor confirmed on this device in the last hours. */
class StaffOnly
{
    public function handle(Request $request, Closure $next, string $need = 'confirmed')
    {
        if (! $request->user()->isStaff()) {
            throw ApiError::notFound(); // members are not told that the panel exists
        }
        if ($need === 'confirmed' && ! $request->user()->currentAccessToken()->admin_until?->isFuture()) {
            throw new ApiError(403, 'totp', 'کد برنامه‌ی تأیید دومرحله‌ای را وارد کن.');
        }

        return $next($request);
    }
}
