<?php

namespace App\Modules\Payments;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;

/** For development: "paying" is opening a signed link. Refused in production, see AppServiceProvider. */
class FakeGateway implements Gateway
{
    public function start(Payment $payment): string
    {
        $payment->update(['gateway_ref' => "fake_{$payment->id}"]);

        return URL::temporarySignedRoute('payments.callback', now()->addHour(), ['gateway' => 'fake', 'ref' => $payment->gateway_ref]);
    }

    public function confirm(Request $request): ?string
    {
        return $request->hasValidSignature() ? $request->string('ref')->toString() : null;
    }
}
