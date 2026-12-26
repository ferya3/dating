<?php

namespace App\Modules\Payments;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Payment extends Model
{
    use HasUuids;

    protected $guarded = [];

    protected $attributes = ['status' => 'pending'];

    protected $casts = ['paid_at' => 'datetime', 'amount' => 'integer'];
}
