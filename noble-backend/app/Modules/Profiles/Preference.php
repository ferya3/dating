<?php

namespace App\Modules\Profiles;

use Illuminate\Database\Eloquent\Model;

class Preference extends Model
{
    protected $primaryKey = 'user_id';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $guarded = [];

    protected $hidden = ['user_id', 'created_at', 'updated_at'];

    protected $attributes = ['age_min' => 18, 'age_max' => 99, 'only_verified' => false, 'dealbreakers' => '{}'];

    protected function casts(): array
    {
        return ['only_verified' => 'boolean', 'dealbreakers' => 'object'];
    }
}
