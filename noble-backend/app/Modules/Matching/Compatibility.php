<?php

namespace App\Modules\Matching;

use App\Modules\Users\User;
use Illuminate\Support\Facades\DB;

/** Scores between one member and many others, computed once and kept until either of them changes something that matters. */
class Compatibility
{
    public function __construct(private Calculator $calculator) {}

    /**
     * @param  list<string>  $ids
     * @return array<string, array{score: int, parts: array, shared: list<string>}>
     */
    public function between(User $me, array $ids): array
    {
        if (! $ids) {
            return [];
        }
        $saved = DB::table('compatibility_scores as s')->join('users as a', 'a.id', '=', 's.user_a')->join('users as b', 'b.id', '=', 's.user_b')
            ->where(fn ($q) => $q->where(fn ($x) => $x->where('s.user_a', $me->id)->whereIn('s.user_b', $ids))->orWhere(fn ($x) => $x->where('s.user_b', $me->id)->whereIn('s.user_a', $ids)))
            // Ages move on without anyone changing anything, so nothing is kept longer than a month.
            ->whereRaw("s.computed_at > greatest(a.traits_changed_at, b.traits_changed_at, now() - interval '30 days')")->get('s.*');
        $result = [];
        foreach ($saved as $s) {
            $result[$s->user_a === $me->id ? $s->user_b : $s->user_a] = ['score' => $s->score, ...json_decode($s->parts, true)];
        }
        if ($missing = array_values(array_diff($ids, array_keys($result)))) {
            $now = now();
            $traits = $this->traits([$me->id, ...$missing]);
            $rows = [];
            foreach ($missing as $id) {
                $r = $result[$id] = $this->calculator->score($traits[$me->id], $traits[$id]);
                $rows[] = ['user_a' => min($me->id, $id), 'user_b' => max($me->id, $id), 'score' => $r['score'], 'parts' => json_encode(['parts' => $r['parts'], 'shared' => $r['shared']]), 'computed_at' => $now];
            }
            DB::table('compatibility_scores')->upsert($rows, ['user_a', 'user_b'], ['score', 'parts', 'computed_at']);
        }

        return $result;
    }

    private function traits(array $ids): array
    {
        $interests = DB::table('profile_interests')->whereIn('user_id', $ids)->get()->groupBy('user_id');
        $answers = DB::table('user_answers')->whereIn('user_id', $ids)->get()->groupBy('user_id');

        return DB::table('profiles as p')->join('users as u', 'u.id', '=', 'p.user_id')->join('preferences as f', 'f.user_id', '=', 'p.user_id')->join('cities as c', 'c.id', '=', 'p.city_id')
            ->whereIn('p.user_id', $ids)->selectRaw('p.user_id, p.intent, p.smoking, p.children, p.education, c.lat, c.lng, f.age_min, f.age_max, extract(year from age(u.birth_date))::int as age')
            ->get()->mapWithKeys(fn ($p) => [$p->user_id => [...(array) $p,
                'interests' => ($interests[$p->user_id] ?? collect())->pluck('interest_id')->all(),
                'answers' => ($answers[$p->user_id] ?? collect())->pluck('value', 'question_id')->all()]])->all();
    }
}
