<?php

namespace App\Modules\Messaging;

use App\Modules\Matching\PairMatch;
use App\Modules\Users\User;
use App\Shared\ApiError;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Conversation extends Model
{
    use HasUuids;

    protected $guarded = [];

    public function match(): BelongsTo
    {
        return $this->belongsTo(PairMatch::class, 'match_id');
    }

    public function messages(): HasMany
    {
        return $this->hasMany(Message::class);
    }

    public static function start(string $a, string $b, bool $mutual, ?string $by = null): self
    {
        $match = PairMatch::create(['user_a' => min($a, $b), 'user_b' => max($a, $b), 'mutual' => $mutual]);

        return self::create(['match_id' => $match->id, 'started_by' => $by]);
    }

    /** One message, then silence until it is answered. Once both have written, the conversation is open for good. */
    public function waits(string $userId): bool
    {
        return $this->messages()->where('sender_id', $userId)->exists() && $this->messages()->where('sender_id', '<>', $userId)->doesntExist();
    }

    /** The conversation, if this person is in it and it has not ended. */
    public static function openFor(User $user, string $id): self
    {
        return self::whereKey($id)->whereHas('match', fn ($q) => $q->whereNull('ended_at')->where(fn ($x) => $x->where('user_a', $user->id)->orWhere('user_b', $user->id)))
            ->with('match')->first() ?? throw ApiError::notFound();
    }
}
