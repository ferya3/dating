<?php

namespace App\Modules\Authentication;

use App\Shared\ApiError;
use Closure;
use Illuminate\Http\Request;

/** Runs after auth:sanctum. A ban works at once, not when the token expires. */
class ActiveMember
{
    public function handle(Request $request, Closure $next, string $need = '')
    {
        $user = $request->user();
        Users::assertAllowed($user);
        // A session of the panel opens the panel and nothing else.
        if (! $request->is('api/v1/admin/*') && ! $user->tokenCan('app')) {
            throw ApiError::notFound();
        }
        if ($user->last_active_at->lt(now()->subMinutes(5))) {
            $user->forceFill(['last_active_at' => now()])->saveQuietly();
        }
        if ($need === 'profile' && ! $user->profile) {
            throw new ApiError(409, 'no_profile', 'اول پروفایلت را کامل کن.');
        }

        return $next($request);
    }
}
