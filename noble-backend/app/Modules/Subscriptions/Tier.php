<?php

namespace App\Modules\Subscriptions;

use App\Shared\ApiError;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/** What a member has paid for right now. Always read from the database: an expired plan stops by itself. */
final readonly class Tier
{
    private function __construct(public string $name, public ?CarbonImmutable $until) {}

    public static function of(string $userId): self
    {
        $row = self::current()->where('user_id', $userId)->orderByRaw("tier = 'elite' desc")->orderByDesc('ends_at')->first();

        return $row ? new self($row->tier, CarbonImmutable::parse($row->ends_at)) : new self('free', null);
    }

    /**
     * @param  list<string>  $ids
     * @return array<string, int>
     */
    public static function priorities(array $ids): array
    {
        return self::current()->whereIn('user_id', $ids)->get()->groupBy('user_id')
            ->map(fn ($rows) => $rows->max(fn ($r) => config("noble.tiers.{$r->tier}.priority")))->all();
    }

    private static function current()
    {
        return DB::table('subscriptions')->where('starts_at', '<=', now())->where('ends_at', '>', now());
    }

    public function can(string $ability): mixed
    {
        return config("noble.tiers.{$this->name}")[$ability];
    }

    public function toArray(): array
    {
        return ['tier' => $this->name, 'until' => $this->until, 'abilities' => config("noble.tiers.{$this->name}")];
    }

    public static function needed(string $feature): ApiError
    {
        return new ApiError(402, 'premium_needed', "$feature با اشتراک ویژه باز می‌شود.");
    }
}
