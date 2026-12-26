<?php

namespace App\Modules\Users;

use App\Modules\Profiles\Photo;
use App\Modules\Profiles\Preference;
use App\Modules\Profiles\Profile;
use App\Modules\Stories\Story;
use App\Modules\Subscriptions\Tier;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasUuids;

    protected $guarded = [];

    protected $hidden = ['phone', 'phone_hash', 'email', 'email_hash', 'totp_secret', 'panel_password'];

    protected $attributes = ['role' => 'member', 'status' => 'active', 'warnings' => 0, 'totp_last_step' => 0];

    protected function casts(): array
    {
        return ['phone' => 'encrypted', 'email' => 'encrypted', 'totp_secret' => 'encrypted', 'birth_date' => 'date:Y-m-d', 'underage_until' => 'date',
            'last_active_at' => 'datetime', 'traits_changed_at' => 'datetime'];
    }

    public function profile(): HasOne
    {
        return $this->hasOne(Profile::class);
    }

    public function preference(): HasOne
    {
        return $this->hasOne(Preference::class);
    }

    public function photos(): HasMany
    {
        return $this->hasMany(Photo::class)->orderBy('position');
    }

    public function stories(): HasMany
    {
        return $this->hasMany(Story::class);
    }

    /** @return list<string> */
    public function hashes(): array
    {
        return array_values(array_filter([$this->phone_hash, $this->email_hash]));
    }

    public function tier(): Tier
    {
        return Tier::of($this->id);
    }

    public function isStaff(): bool
    {
        return in_array($this->role, ['moderator', 'admin'], true);
    }

    /** Call after anything that feeds the compatibility score has changed. */
    public function traitsChanged(): void
    {
        $this->forceFill(['traits_changed_at' => now()])->save();
    }
}
