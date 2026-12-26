<?php

namespace App\Modules\Stories;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\URL;

/** A picture for one day, counted from the moment it was approved. */
class Story extends Model
{
    use HasUuids;

    public const HOURS = 24;

    protected $guarded = [];

    protected $casts = ['published_at' => 'datetime'];

    /** Out now, for those allowed to see it. */
    public function scopeLive(Builder $q): void
    {
        $q->where('published_at', '>', now()->subHours(self::HOURS));
    }

    /** Waiting for a moderator, or out now. */
    public function scopeCurrent(Builder $q): void
    {
        $q->where(fn ($x) => $x->whereNull('published_at')->orWhere('published_at', '>', now()->subHours(self::HOURS)));
    }

    public function url(): string
    {
        return URL::temporarySignedRoute('media.story', now()->startOfHour()->addHours(3), ['story' => $this->id], absolute: false);
    }

    public function path(): string
    {
        return "stories/{$this->id}.jpg";
    }
}
