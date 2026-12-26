<?php

namespace App\Modules\Payments;

use App\Modules\Notifications\Notify;
use App\Modules\Subscriptions\SubscriptionController;
use App\Shared\ApiError;
use App\Shared\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class PaymentController
{
    private const GATEWAYS = ['fake' => FakeGateway::class, 'stripe' => StripeGateway::class, 'zarinpal' => ZarinpalGateway::class];

    public function checkout(Request $request)
    {
        $plan = $request->validate(['plan' => ['required', Rule::in(array_keys(config('noble.payments.plans')))]])['plan'];
        $currency = config('noble.payments.currency');
        $gateway = config('noble.payments.gateway');
        // The price is read here, never from the client.
        $payment = Payment::create(['user_id' => $request->user()->id, 'plan' => $plan, 'gateway' => $gateway, 'currency' => $currency, 'amount' => config("noble.payments.plans.$plan.prices.$currency")]);

        return ['payment_id' => $payment->id, 'url' => app(self::GATEWAYS[$gateway])->start($payment)];
    }

    public function show(Request $request, string $id)
    {
        $p = Payment::where('user_id', $request->user()->id)->find($id) ?? throw ApiError::notFound();

        return $p->only('id', 'plan', 'status', 'paid_at');
    }

    /** Webhook or browser return. Only the configured gateway is listened to. */
    public function callback(Request $request, string $gateway)
    {
        abort_unless($gateway === config('noble.payments.gateway'), 404);
        $ref = app(self::GATEWAYS[$gateway])->confirm($request);
        if ($ref) {
            self::settle($gateway, $ref);
        }
        if ($request->isMethod('POST')) {
            return response()->json(['received' => true]);
        }
        $id = $ref ? Payment::where('gateway_ref', $ref)->value('id') : null;

        return redirect()->away(config('noble.payments.return_url').($id ? "?payment=$id" : '?failed=1'));
    }

    /** Providers repeat their callbacks; the row lock and status make the second one do nothing. */
    public static function settle(string $gateway, string $ref): void
    {
        DB::transaction(function () use ($gateway, $ref) {
            $payment = Payment::where(['gateway' => $gateway, 'gateway_ref' => $ref])->lockForUpdate()->first();
            if (! $payment || $payment->status === 'paid') {
                return;
            }
            $payment->update(['status' => 'paid', 'paid_at' => now()]);
            if ($payment->user_id) {
                $plan = config("noble.payments.plans.{$payment->plan}");
                $payment->update(['subscription_id' => SubscriptionController::extend($payment->user_id, $plan['tier'], $plan['months'])]);
                Notify::send($payment->user_id, 'subscription', ['tier' => $plan['tier']]);
            }
            Audit::log('payment_settled', $payment->user_id, ['payment' => $payment->id]);
        });
    }
}
