<?php

namespace App\Modules\Payments;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class StripeGateway implements Gateway
{
    public function start(Payment $payment): string
    {
        $return = config('noble.payments.return_url');
        $session = Http::asForm()->withToken(config('noble.payments.stripe.secret'))->withHeaders(['Idempotency-Key' => $payment->id])->timeout(15)
            ->post('https://api.stripe.com/v1/checkout/sessions', [
                'mode' => 'payment', 'client_reference_id' => $payment->id, 'success_url' => "$return?payment={$payment->id}", 'cancel_url' => $return,
                'line_items' => [['quantity' => 1, 'price_data' => ['currency' => strtolower($payment->currency), 'unit_amount' => $payment->amount, 'product_data' => ['name' => 'NOBLE '.$payment->plan]]]],
            ])->throw()->json();
        $payment->update(['gateway_ref' => $session['id']]);

        return $session['url'];
    }

    public function confirm(Request $request): ?string
    {
        parse_str(str_replace(',', '&', (string) $request->header('Stripe-Signature')), $parts);
        $time = $parts['t'] ?? '';
        $expected = hash_hmac('sha256', "$time.{$request->getContent()}", (string) config('noble.payments.stripe.webhook_secret'));
        if (! config('noble.payments.stripe.webhook_secret') || abs(time() - (int) $time) > 300 || ! hash_equals($expected, (string) ($parts['v1'] ?? ''))) {
            abort(400);
        }
        $session = $request->json('data.object');

        return in_array($request->json('type'), ['checkout.session.completed', 'checkout.session.async_payment_succeeded'], true) && $session['payment_status'] === 'paid' ? $session['id'] : null;
    }
}
