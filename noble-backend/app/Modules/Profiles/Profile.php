<?php

namespace App\Modules\Profiles;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

class Profile extends Model
{
    protected $primaryKey = 'user_id';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $guarded = [];

    protected $hidden = ['created_at', 'updated_at'];

    protected function casts(): array
    {
        return ['prompts' => 'array', 'hidden' => 'boolean', 'incognito' => 'boolean', 'private_photos' => 'boolean', 'show_active' => 'boolean', 'read_receipts' => 'boolean', 'verified_at' => 'datetime'];
    }

    /** @return list<string> */
    public function interestIds(): array
    {
        return DB::table('profile_interests')->where('user_id', $this->user_id)->pluck('interest_id')->all();
    }
}
