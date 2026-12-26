<?php

namespace App\Modules\Discovery;

use App\Modules\Matching\Compatibility;
use App\Modules\Matching\LikeController;
use App\Modules\Matching\PairMatch;
use App\Modules\Profiles\Cards;
use App\Modules\Subscriptions\Tier;
use App\Modules\Users\User;
use App\Shared\ApiError;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class DiscoveryController
{
    private const POOL = 200;

    public function __construct(private Compatibility $compatibility) {}

    public function discover(Request $request)
    {
        $sort = $request->validate(['sort' => 'nullable|in:all,new,nearby,popular'])['sort'] ?? 'all';
        $me = $request->user();
        $left = LikeController::left($me);
        if ($me->profile->hidden) {
            return ['people' => [], 'likes_left' => $left, 'reason' => 'hidden'];
        }
        $people = Visible::unmet(Visible::fresh(Visible::suitableFor($me), $me), $me);
        // Only the order differs: how many likes someone has is never sent to anyone.
        match ($sort) {
            'new' => $people->orderByDesc('tu.created_at'),
            'nearby' => $people->orderByRaw('st_distance(tc.point, (select point from cities where id = ?))', [$me->profile->city_id]),
            'popular' => $people->orderByDesc(DB::table('likes as pl')->selectRaw('count(*)')->whereColumn('pl.to_id', 'tu.id')->where('pl.kind', 'like')->where('pl.created_at', '>', now()->subDays(30))),
            default => null,
        };
        $pool = $people->orderByDesc('tu.last_active_at')->limit($sort === 'all' ? self::POOL : 15)->get(['tu.id', 'tu.last_active_at', 'tp.verified_at']);

        return ['people' => $sort === 'all' ? $this->rank($me, $pool, 15) : $this->cards($me, $pool->pluck('id'), $this->compatibility->between($me, $pool->pluck('id')->all())), 'likes_left' => $left, 'reason' => null];
    }

    public function search(Request $request)
    {
        $keys = fn (string $g) => Rule::in(array_keys(config("catalog.$g")));
        $in = $request->validate([
            'province' => ['nullable', $keys('provinces')], 'city_id' => ['nullable', $keys('cities')], 'intent' => ['nullable', $keys('intents')], 'interest' => ['nullable', $keys('interests')],
            'education' => ['nullable', $keys('education')], 'marital' => ['nullable', $keys('marital')], 'verified' => 'nullable|boolean',
            'height_min' => 'nullable|integer|between:120,230', 'page' => 'nullable|integer|between:1,20',
        ]);
        $me = $request->user();
        $advanced = array_filter(array_intersect_key($in, array_flip(['education', 'marital', 'verified', 'height_min'])));
        $limit = $me->tier()->can('filters');
        if ($limit !== null && count($advanced) > $limit) {
            throw Tier::needed('فیلترهای پیشرفته');
        }
        if ($me->profile->hidden) {
            return ['people' => [], 'more' => false];
        }
        $q = Visible::suitableFor($me, anywhere: true);
        $q->when($in['province'] ?? null, fn ($q, $v) => $q->where('tc.province', $v));
        foreach (['city_id', 'intent', 'education', 'marital'] as $field) {
            $q->when($in[$field] ?? null, fn ($q, $v) => $q->where("tp.$field", $v));
        }
        $q->when($in['verified'] ?? null, fn ($q) => $q->whereNotNull('tp.verified_at'))
            ->when($in['height_min'] ?? null, fn ($q, $v) => $q->where('tp.height', '>=', $v))
            ->when($in['interest'] ?? null, fn ($q, $v) => $q->whereExists(fn ($e) => $e->from('profile_interests as pi')->whereColumn('pi.user_id', 'tu.id')->where('pi.interest_id', $v)));
        $page = $in['page'] ?? 1;
        $rows = $q->orderByDesc('tu.last_active_at')->orderBy('tu.id')->offset(($page - 1) * 20)->limit(21)->get(['tu.id', 'tu.last_active_at', 'tp.verified_at']);

        return ['people' => $this->rank($me, $rows->take(20), 20), 'more' => $rows->count() > 20];
    }

    /** The best scores among everyone suitable, without paid priority: this list is only about fit. */
    public function picks(Request $request)
    {
        $me = $request->user();
        $ids = $me->profile->hidden ? [] : Visible::unmet(Visible::fresh(Visible::suitableFor($me), $me), $me)->orderByDesc('tu.last_active_at')->limit(500)->pluck('tu.id')->all();
        $scores = collect($this->compatibility->between($me, $ids))->sortByDesc('score')->take($me->tier()->can('picks'));
        $cards = Cards::for($me, $scores->keys()->all());

        return [
            'people' => $scores->map(fn ($s, $id) => [...$cards[$id], 'compatibility' => $this->shape($me, $s)])->values(),
            'answered' => DB::table('user_answers')->where('user_id', $me->id)->count(), 'questions' => count(config('catalog.questions')),
        ];
    }

    public function compatibility(Request $request, string $id)
    {
        $me = $request->user();
        self::assertKnown($me, $id);

        return $this->shape($me, $this->compatibility->between($me, [$id])[$id]);
    }

    public function person(Request $request, string $id)
    {
        $me = $request->user();
        $pair = self::assertKnown($me, $id);

        return [...Cards::for($me, [$id], $pair?->mutual ? [$id] : [])[$id], 'compatibility' => $this->shape($me, $this->compatibility->between($me, [$id])[$id])];
    }

    /** @return ?PairMatch their open conversation, if they have one */
    public static function assertKnown(User $me, string $id): ?PairMatch
    {
        $pair = PairMatch::between($me->id, $id);
        $pair = $pair?->ended_at ? null : $pair;
        if (! $pair && ! Visible::to($me)->where('tu.id', $id)->exists()) {
            throw ApiError::notFound();
        }

        return $pair;
    }

    /**
     * Order is fit first. Paid priority, verification and recent activity move someone a few places;
     * they never change the percentage people see.
     */
    private function rank(User $me, $rows, int $take): array
    {
        $scores = $this->compatibility->between($me, $rows->pluck('id')->all());
        $priority = Tier::priorities($rows->pluck('id')->all());
        $order = $rows->sortByDesc(fn ($r) => $scores[$r->id]['score'] + ($priority[$r->id] ?? 0) * 6 + ($r->verified_at ? 4 : 0)
            - min(12, Carbon::parse($r->last_active_at)->diffInDays(now()) / 2))->take($take)->pluck('id');

        return $this->cards($me, $order, $scores);
    }

    private function cards(User $me, Collection $order, array $scores): array
    {
        $cards = Cards::for($me, $order->all());

        return $order->map(fn ($id) => [...$cards[$id], 'compatibility' => $this->shape($me, $scores[$id])])->values()->all();
    }

    private function shape(User $me, array $score): array
    {
        return $me->tier()->can('breakdown') ? $score : ['score' => $score['score'], 'shared' => $score['shared'], 'parts' => null];
    }
}
