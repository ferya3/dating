<?php

namespace App\Modules\Authentication;

use App\Shared\ApiError;
use App\Shared\Identifier;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class CodeSender
{
    public function send(Identifier $to, string $code): void
    {
        if ($to->kind === 'email') {
            Mail::raw("کد ورود به NOBLE: $code\n\nاین کد تا سه دقیقه معتبر است. آن را به هیچ‌کس نده؛ ما هم هیچ‌وقت آن را نمی‌پرسیم.",
                fn ($m) => $m->to($to->value)->subject('کد ورود NOBLE'));

            return;
        }
        match (config('noble.sms.driver')) {
            'log' => Log::info("Sign-in code for {$to->value}: $code"), // refused in production, see AppServiceProvider
            'kavenegar' => $this->kavenegar($to->value, $code),
        };
    }

    private function kavenegar(string $phone, string $code): void
    {
        $r = Http::timeout(8)->asForm()->post('https://api.kavenegar.com/v1/'.config('noble.sms.kavenegar_key').'/verify/lookup.json', [
            'receptor' => str_replace('+', '00', $phone), 'token' => $code, 'template' => config('noble.sms.kavenegar_template'),
        ]);
        if (! $r->successful()) {
            Log::error('SMS provider refused a message', ['status' => $r->status()]);
            throw new ApiError(502, 'sms_failed', 'پیامک فرستاده نشد. چند دقیقه‌ی دیگر دوباره امتحان کن یا با ایمیل وارد شو.');
        }
    }
}
