<?php

namespace App\Modules\Payments;

use Illuminate\Http\Request;

interface Gateway
{
    /** Registers the payment and returns the page where the person pays. Sets gateway_ref on the payment. */
    public function start(Payment $payment): string;

    /**
     * Reads the provider's callback and asks the provider, or checks its signature, whether money really arrived.
     * The browser's word is never enough.
     *
     * @return ?string the gateway_ref that was paid, or null
     */
    public function confirm(Request $request): ?string;
}
