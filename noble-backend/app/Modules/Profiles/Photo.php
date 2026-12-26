<?php

namespace App\Modules\Profiles;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\URL;

class Photo extends Model
{
    use HasUuids;

    public const VARIANTS = ['full', 'thumb', 'blur'];

    protected $table = 'profile_photos';

    protected $guarded = [];

    protected $attributes = ['status' => 'pending'];

    /** Signed for one variant and a short time: a blurred link cannot be edited into the clear one. */
    public function url(string $variant): string
    {
        // Rounded to the hour, so the address stays the same long enough to be cached.
        return URL::temporarySignedRoute('media.photo', now()->startOfHour()->addHours(3), ['photo' => $this->id, 'variant' => $variant], absolute: false);
    }

    public function path(string $variant): string
    {
        return "photos/{$this->id}-$variant.jpg";
    }

    /** @return list<string> */
    public function paths(): array
    {
        return array_map($this->path(...), self::VARIANTS);
    }
}
