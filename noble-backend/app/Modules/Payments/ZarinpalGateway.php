<?php

namespace App\Modules\Payments;

use App\Shared\ApiError;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class ZarinpalGateway implements Gateway
{
    private const API = 'https://payment.zarinpal.com/pg/v4/payment/';

    public function start(Payment $payment): string
    {
        $r = Http::timeout(15)->acceptJson()->post(self::API.'request.json', [
            'merchant_id' => config('noble.payments.zarinpal.merchant'), 'amount' => $payment->amount, 'currency' => 'IRR',
            'callback_url' => route('payments.callback', ['gateway' => 'zarinpal']), 'description' => "اشتراک NOBLE {$payment->plan}",
        ])->json('data');
        if (($r['code'] ?? 0) !== 100) {
            throw new ApiError(502, 'gateway', 'درگاه پرداخت جواب نداد. کمی بعد دوباره امتحان کن.');
        }
        $payment->update(['gateway_ref' => $r['authority']]);

        return 'https://payment.zarinpal.com/pg/StartPay/'.$r['authority'];
    }

    public function confirm(Request $request): ?string
    {
        $payment = Payment::where(['gateway' => 'zarinpal', 'gateway_ref' => $request->string('Authority')->toString()])->first();
        if (! $payment || $request->string('Status')->toString() !== 'OK') {
            return null;
        }
        // The amount comes from our own record, so a cheaper payment cannot be passed off as this one.
        $code = Http::timeout(15)->acceptJson()->post(self::API.'verify.json', [
            'merchant_id' => config('noble.payments.zarinpal.merchant'), 'amount' => $payment->amount, 'authority' => $payment->gateway_ref,
        ])->json('data.code');

        return in_array($code, [100, 101], true) ? $payment->gateway_ref : null; // 101: already verified
    }
}
