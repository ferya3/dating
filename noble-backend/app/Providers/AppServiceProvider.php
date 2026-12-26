<?php

namespace App\Providers;

use App\Modules\Authentication\AccessToken;
use App\Shared\Identifier;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use Laravel\Sanctum\Sanctum;
use RuntimeException;

class AppServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        Sanctum::usePersonalAccessTokenModel(AccessToken::class);
        foreach (['api' => 240, 'messages' => 40, 'uploads' => 15] as $name => $perMinute) {
            RateLimiter::for($name, fn (Request $r) => Limit::perMinute($perMinute)->by("$name:".($r->user()?->id ?? $r->ip())));
        }
        RateLimiter::for('panel', fn (Request $r) => [Limit::perMinutes(10, 10)->by('panel:'.$r->ip()), Limit::perHour(40)->by('panel-id:'.Identifier::parse((string) $r->string('identifier'))?->hash())]);
        // Links we hand out never depend on the Host header of whoever is asking.
        URL::forceRootUrl(config('app.url'));
        URL::forceScheme(parse_url(config('app.url'), PHP_URL_SCHEME) ?: 'http');
        if ($this->app->isProduction()) {
            $this->refuseUnsafeSettings();
        }
    }

    /** Better not to start than to print sign-in codes in a log or hand out free subscriptions. */
    private function refuseUnsafeSettings(): void
    {
        $problems = array_keys(array_filter([
            'HASH_KEY must be at least 32 characters' => strlen((string) config('noble.hash_key')) < 32,
            'SMS_DRIVER must be a real provider' => config('noble.sms.driver') === 'log',
            'MAIL_MAILER must be a real mailer' => in_array(config('mail.default'), ['log', 'array'], true),
            'PAYMENT_GATEWAY must be a real gateway' => config('noble.payments.gateway') === 'fake',
            'APP_DEBUG must be false' => (bool) config('app.debug'),
        ]));
        if ($problems) {
            throw new RuntimeException('Refusing to run in production: '.implode('; ', $problems));
        }
    }
}
