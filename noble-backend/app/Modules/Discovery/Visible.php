<?php

namespace App\Modules\Discovery;

use App\Modules\Users\User;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Who may be shown to whom. Discovery, search, picks, likes and "like someone" all start here,
 * so none of them can be used to get round another. Aliases: tu user, tp profile, tf preferences, tc city.
 */
class Visible
{
    /** Goals that can lead to the same place. Anything not listed is never suggested, whatever the score. */
    public const GOALS = [
        'marriage' => ['marriage' => 100, 'serious' => 75],
        'serious' => ['serious' => 100, 'marriage' => 75, 'dating' => 50],
        'dating' => ['dating' => 100, 'serious' => 50, 'friendship' => 50],
        'friendship' => ['friendship' => 100, 'dating' => 50],
    ];

    public static function to(User $me): Builder
    {
        $p = $me->profile;
        $wants = ['women' => ['woman'], 'men' => ['man'], 'everyone' => ['woman', 'man']][$me->preference->seeking];
        $hashes = $me->hashes();

        return DB::table('users as tu')->join('profiles as tp', 'tp.user_id', '=', 'tu.id')->join('preferences as tf', 'tf.user_id', '=', 'tu.id')->join('cities as tc', 'tc.id', '=', 'tp.city_id')
            ->where('tu.status', 'active')->where('tu.id', '<>', $me->id)->where('tp.hidden', false)
            ->whereIn('tp.gender', $wants)->whereIn('tf.seeking', ['everyone', $p->gender === 'woman' ? 'women' : 'men'])
            ->where(fn ($q) => $q->where('tp.incognito', false)->orWhereExists(fn ($e) => $e->from('likes as i')->whereColumn('i.from_id', 'tu.id')->where('i.to_id', $me->id)->where('i.kind', 'like')))
            ->whereExists(fn ($e) => $e->from('profile_photos as ph')->whereColumn('ph.user_id', 'tu.id')->where('ph.status', 'approved'))
            ->whereNotExists(fn ($e) => $e->from('blocks as b')->where(fn ($q) => $q
                ->where(fn ($x) => $x->where('b.blocker_id', $me->id)->whereColumn('b.blocked_id', 'tu.id'))
                ->orWhere(fn ($x) => $x->where('b.blocked_id', $me->id)->whereColumn('b.blocker_id', 'tu.id'))))
            ->whereNotExists(fn ($e) => $e->from('hidden_contacts as h')->where(fn ($q) => $q
                ->where(fn ($x) => $x->where('h.user_id', $me->id)->where(fn ($y) => $y->whereColumn('h.identifier_hash', 'tu.phone_hash')->orWhereColumn('h.identifier_hash', 'tu.email_hash')))
                ->orWhere(fn ($x) => $x->whereColumn('h.user_id', 'tu.id')->whereIn('h.identifier_hash', $hashes))));
    }

    /**
     * Visible, plus both people's hard limits: goal, age, distance, verification and dealbreakers.
     * Search passes anywhere: it asks for a province itself, and must not be held to the one chosen for discovery.
     */
    public static function suitableFor(User $me, bool $anywhere = false): Builder
    {
        $p = $me->profile;
        $f = $me->preference;
        $q = self::to($me)
            ->whereIn('tp.intent', array_keys(self::GOALS[$p->intent]))
            ->whereRaw('extract(year from age(tu.birth_date)) between ? and ?', [$f->age_min, $f->age_max])
            ->whereRaw('? between tf.age_min and tf.age_max', [$me->birth_date->age])
            ->whereRaw('(tf.max_distance_km is null or st_dwithin(tc.point, (select point from cities where id = ?), tf.max_distance_km * 1000))', [$p->city_id]);
        if ($f->max_distance_km) {
            $q->whereRaw('st_dwithin(tc.point, (select point from cities where id = ?), ?)', [$p->city_id, $f->max_distance_km * 1000]);
        }
        if ($f->province && ! $anywhere) {
            $q->where('tc.province', $f->province);
        }
        if ($f->only_verified) {
            $q->whereNotNull('tp.verified_at');
        }
        if (! $p->verified_at) {
            $q->where('tf.only_verified', false);
        }
        // No answer does not count as an accepted answer: these limits are meant to be firm.
        foreach ((array) $f->dealbreakers as $field => $accepted) {
            $q->whereIn("tp.$field", $accepted);
        }
        $mine = json_encode(['smoking' => $p->smoking, 'marital' => $p->marital, 'children' => $p->children, 'education' => $p->education]);

        return $q->whereRaw("not exists (select 1 from jsonb_each(tf.dealbreakers) d where not jsonb_exists(d.value, coalesce(?::jsonb ->> d.key, '')))", [$mine]);
    }

    /** Not already answered. A pass is forgotten after a month: people change, and small cities run out quickly. */
    public static function fresh(Builder $q, User $me): Builder
    {
        return $q->whereNotExists(fn ($e) => $e->from('likes as s')->where('s.from_id', $me->id)->whereColumn('s.to_id', 'tu.id')
            ->where(fn ($x) => $x->where('s.kind', 'like')->orWhere('s.created_at', '>', now()->subDays(30))));
    }

    /** Not already talking, or done talking. */
    public static function unmet(Builder $q, User $me): Builder
    {
        return $q->whereNotExists(fn ($e) => $e->from('matches as m')->where(fn ($x) => $x
            ->where(fn ($y) => $y->where('m.user_a', $me->id)->whereColumn('m.user_b', 'tu.id'))
            ->orWhere(fn ($y) => $y->where('m.user_b', $me->id)->whereColumn('m.user_a', 'tu.id'))));
    }
}
