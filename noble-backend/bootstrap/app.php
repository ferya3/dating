<?php

use App\Modules\Authentication\ActiveMember;
use App\Modules\Moderation\StaffOnly;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(api: __DIR__.'/../routes/api.php', commands: __DIR__.'/../routes/console.php', health: '/up')
    ->withBroadcasting(__DIR__.'/../routes/channels.php', ['middleware' => ['api', 'auth:sanctum', 'member']])
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias(['member' => ActiveMember::class, 'staff' => StaffOnly::class]);
        // Only the proxies named here may say what the client's address is; rate limits depend on it.
        $middleware->trustProxies(at: array_filter(explode(',', (string) env('TRUSTED_PROXIES', ''))));
        $middleware->redirectGuestsTo(fn () => null);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(fn () => true);
        $exceptions->dontFlash(['code', 'identifier']);
    })->create();
