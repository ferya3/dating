<?php

return [
    // Keyed hashes of phones and emails. Separate from APP_KEY because it can never be rotated: hashes cannot be re-derived.
    'hash_key' => env('HASH_KEY'),
    'consent_version' => '2026-12',

    'otp' => ['ttl_minutes' => 3, 'attempts' => 5, 'per_hour' => 5, 'per_ip_hour' => 20, 'per_day_total' => (int) env('OTP_DAILY_CAP', 5000)],
    'sms' => ['driver' => env('SMS_DRIVER', 'log'), 'kavenegar_key' => env('KAVENEGAR_KEY'), 'kavenegar_template' => env('KAVENEGAR_TEMPLATE')],

    'media_disk' => env('MEDIA_DISK', 'media'),
    'max_photos' => 6,
    'max_stories' => 10, // at the same time
    'new_conversations_per_day' => 50, // against spam: how many people one member can write to first

    // What each tier can do. null means unlimited.
    'tiers' => [
        'free' => ['likes_per_day' => 20, 'see_likers' => false, 'filters' => 1, 'rewind' => false, 'priority' => 0, 'picks' => 3, 'breakdown' => false],
        'premium' => ['likes_per_day' => null, 'see_likers' => true, 'filters' => null, 'rewind' => true, 'priority' => 1, 'picks' => 10, 'breakdown' => true],
        'elite' => ['likes_per_day' => null, 'see_likers' => true, 'filters' => null, 'rewind' => true, 'priority' => 2, 'picks' => 30, 'breakdown' => true],
    ],

    // Percent weights. A part neither side has data for is left out and the rest are rescaled.
    'weights' => ['goals' => 25, 'interests' => 20, 'values' => 20, 'distance' => 15, 'lifestyle' => 10, 'age' => 10],

    'payments' => [
        'gateway' => env('PAYMENT_GATEWAY', 'fake'),
        'currency' => env('PAYMENT_CURRENCY', 'EUR'),
        'return_url' => env('PAYMENT_RETURN_URL', 'http://localhost:3000/premium'),
        'stripe' => ['secret' => env('STRIPE_SECRET'), 'webhook_secret' => env('STRIPE_WEBHOOK_SECRET')],
        'zarinpal' => ['merchant' => env('ZARINPAL_MERCHANT')],
        // Smallest unit of the currency: cents, rials.
        'plans' => [
            'premium_1' => ['tier' => 'premium', 'months' => 1, 'prices' => ['EUR' => 1490, 'IRR' => 2_900_000]],
            'premium_6' => ['tier' => 'premium', 'months' => 6, 'prices' => ['EUR' => 5990, 'IRR' => 12_900_000]],
            'elite_1' => ['tier' => 'elite', 'months' => 1, 'prices' => ['EUR' => 3990, 'IRR' => 7_900_000]],
            'elite_6' => ['tier' => 'elite', 'months' => 6, 'prices' => ['EUR' => 15990, 'IRR' => 34_900_000]],
        ],
    ],
];
