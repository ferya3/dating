<?php

namespace App\Modules\Authentication;

use App\Modules\Users\User;
use App\Shared\ApiError;
use App\Shared\Audit;
use App\Shared\Identifier;
use App\Shared\Lock;
use App\Shared\Text;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;

class AuthController
{
    /** The answer is the same whether or not the account exists, so nobody can test who is a member. */
    public function requestCode(Request $request, CodeSender $sender)
    {
        $id = Identifier::parseOrFail($request->validate(['identifier' => 'required|string|max:190'])['identifier']);
        $hash = $id->hash();
        if (RateLimiter::attempts("otp-gap:$hash") > 0) {
            throw new ApiError(429, 'wait', 'کد را تازه فرستادیم. یک دقیقه صبر کن.', ['retry_after' => RateLimiter::availableIn("otp-gap:$hash")]);
        }
        $caps = ["otp:$hash" => ['per_hour', 3600], 'otp-ip:'.Identifier::keyed($request->ip()) => ['per_ip_hour', 3600], 'otp-all' => ['per_day_total', 86400]];
        foreach ($caps as $key => [$cap]) {
            if (RateLimiter::tooManyAttempts($key, config("noble.otp.$cap"))) {
                throw new ApiError(429, 'too_many', 'تعداد درخواست‌ها زیاد بود. بعداً دوباره امتحان کن.', ['retry_after' => RateLimiter::availableIn($key)]);
            }
        }
        RateLimiter::hit("otp-gap:$hash", 60);
        foreach ($caps as $key => [, $seconds]) {
            RateLimiter::hit($key, $seconds);
        }
        $code = str_pad((string) random_int(0, 999_999), 6, '0', STR_PAD_LEFT);
        DB::table('one_time_codes')->upsert([
            'identifier_hash' => $hash, 'code_hash' => Identifier::keyed("code:$hash:$code"), 'attempts' => 0,
            'expires_at' => now()->addMinutes(config('noble.otp.ttl_minutes')),
        ], 'identifier_hash');
        $sender->send($id, $code);

        return response()->json(['retry_after' => 60]);
    }

    public function verify(Request $request)
    {
        $in = $request->validate(['identifier' => 'required|string|max:190', 'code' => 'required|string|max:20', 'device' => 'nullable|string|max:80']);
        $id = Identifier::parseOrFail($in['identifier']);
        $hash = $id->hash();
        $wrong = new ApiError(422, 'wrong_code', 'کد درست نیست یا وقتش گذشته.');
        // The attempt is counted and committed before the code is compared, so parallel guesses cannot slip past the limit.
        $row = DB::selectOne('update one_time_codes set attempts = attempts + 1 where identifier_hash = ? and expires_at > now() and attempts < ? returning code_hash',
            [$hash, config('noble.otp.attempts')]) ?? throw $wrong;
        if (! hash_equals($row->code_hash, Identifier::keyed("code:$hash:".Text::normalize(trim($in['code']))))) {
            throw $wrong;
        }

        return DB::transaction(function () use ($id, $hash, $in, $wrong) {
            Lock::on("identifier:$hash");
            if (! DB::table('one_time_codes')->where('identifier_hash', $hash)->delete()) {
                throw $wrong; // used by a parallel request
            }
            if (DB::table('banned_identifiers')->where('identifier_hash', $hash)->exists()) {
                throw new ApiError(403, 'banned', 'این حساب به‌خاطر نقض قوانین بسته شده است.');
            }
            $user = User::firstOrCreate(["{$id->kind}_hash" => $hash], [$id->kind => $id->value]);
            Users::assertAllowed($user);
            $token = $user->createToken(Text::clean($in['device'] ?? '') ?: 'دستگاه ناشناس', ['*'], now()->addDays(30));
            Audit::log('signed_in', $user->id);

            return response()->json(['token' => $token->plainTextToken, 'new' => ! $user->profile()->exists()]);
        });
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->noContent();
    }

    public function devices(Request $request)
    {
        $current = $request->user()->currentAccessToken()->getKey();

        return $request->user()->tokens()->where('expires_at', '>', now())->latest('last_used_at')->get()
            ->map(fn ($t) => ['id' => $t->id, 'device' => $t->name, 'last_used_at' => $t->last_used_at ?? $t->created_at, 'current' => $t->id === $current]);
    }

    public function revoke(Request $request, int $id)
    {
        $request->user()->tokens()->whereKey($id)->delete();

        return response()->noContent();
    }
}
