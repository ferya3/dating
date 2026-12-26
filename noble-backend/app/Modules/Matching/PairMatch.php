<?php

namespace App\Modules\Matching;

use App\Modules\Messaging\Conversation;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasOne;

/** Two people with a conversation. `mutual` says whether both have liked each other. (`match` is a reserved word in PHP.) */
class PairMatch extends Model
{
    use HasUuids;

    protected $table = 'matches';

    protected $guarded = [];

    protected $casts = ['ended_at' => 'datetime', 'mutual' => 'boolean'];

    public static function between(string $a, string $b): ?self
    {
        return self::where(['user_a' => min($a, $b), 'user_b' => max($a, $b)])->first();
    }

    public function conversation(): HasOne
    {
        return $this->hasOne(Conversation::class, 'match_id');
    }

    public function other(string $me): string
    {
        return $this->user_a === $me ? $this->user_b : $this->user_a;
    }
}
