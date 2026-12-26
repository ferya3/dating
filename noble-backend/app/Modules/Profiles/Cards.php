<?php

namespace App\Modules\Profiles;

use App\Modules\Users\User;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** The public side of a member. Age, never the birth date; a rounded distance between cities, never a position. */
class Cards
{
    /**
     * @param  list<string>  $ids
     * @param  list<string>  $reveal  whose private photos are clear: only people who have liked each other
     * @return Collection<string, array>
     */
    public static function for(User $viewer, array $ids, array $reveal = []): Collection
    {
        $photos = Photo::whereIn('user_id', $ids)->where('status', 'approved')->orderBy('position')->get()->groupBy('user_id');
        $interests = DB::table('profile_interests')->whereIn('user_id', $ids)->get()->groupBy('user_id');

        return DB::table('profiles as p')->join('users as u', 'u.id', '=', 'p.user_id')->join('cities as c', 'c.id', '=', 'p.city_id')
            ->whereIn('p.user_id', $ids)
            ->select('p.*', 'u.birth_date', 'u.last_active_at')
            ->selectRaw('st_distance(c.point, (select point from cities where id = ?)) / 1000 as km', [$viewer->profile?->city_id])
            ->get()->keyBy('user_id')->map(function ($p) use ($photos, $interests, $reveal) {
                $blurred = $p->private_photos && ! in_array($p->user_id, $reveal, true);

                return [
                    'id' => $p->user_id, 'name' => $p->name, 'age' => Carbon::parse($p->birth_date)->age, 'gender' => $p->gender, 'intent' => $p->intent,
                    'city' => $p->city_id, 'distance_km' => $p->km === null ? null : (int) (round($p->km / 10) * 10), 'bio' => $p->bio,
                    'height' => $p->height, 'education' => $p->education, 'job' => $p->job, 'smoking' => $p->smoking, 'marital' => $p->marital, 'children' => $p->children,
                    'prompts' => json_decode($p->prompts), 'interests' => ($interests[$p->user_id] ?? collect())->pluck('interest_id')->all(),
                    'verified' => $p->verified_at !== null,
                    'photos' => ($photos[$p->user_id] ?? collect())->map(fn (Photo $x) => $x->url($blurred ? 'blur' : 'full'))->values()->all(), 'blurred' => $blurred,
                    // Deliberately vague: "online now" is a tracking tool.
                    'recently_active' => $p->show_active && Carbon::parse($p->last_active_at)->gt(now()->subDays(3)),
                ];
            });
    }
}
