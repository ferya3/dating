<?php

namespace App\Modules\Stories;

use App\Modules\Discovery\Visible;
use App\Modules\Matching\PairMatch;
use App\Modules\Profiles\Cards;
use App\Modules\Users\User;
use App\Shared\ApiError;
use App\Shared\Images;
use App\Shared\Lock;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class StoryController
{
    public function index(Request $request)
    {
        $me = $request->user();
        $mine = $me->stories()->current()->oldest()->get();
        $views = DB::table('story_views')->whereIn('story_id', $mine->pluck('id'))->groupBy('story_id')->selectRaw('story_id, count(*) as n')->pluck('n', 'story_id');
        [$allowed, $mutual] = $this->authors($me);
        $stories = Story::live()->whereIn('user_id', $allowed)->oldest('published_at')->get();
        $seen = DB::table('story_views')->where('user_id', $me->id)->whereIn('story_id', $stories->pluck('id'))->pluck('story_id')->flip();
        $cards = Cards::for($me, $stories->pluck('user_id')->unique()->all(), $mutual->all());

        return [
            'mine' => $mine->map(fn (Story $s) => ['id' => $s->id, 'status' => $s->published_at ? 'live' : 'pending', 'url' => $s->url(), 'at' => $s->published_at ?? $s->created_at, 'views' => $views[$s->id] ?? 0]),
            // Whoever has something new comes first, the newest at the front.
            'people' => $stories->groupBy('user_id')->map(fn ($list, $id) => [
                'person' => $cards[$id], 'seen' => $list->every(fn ($s) => isset($seen[$s->id])), 'latest' => $list->last()->published_at,
                'stories' => $list->map(fn (Story $s) => ['id' => $s->id, 'url' => $s->url(), 'at' => $s->published_at, 'seen' => isset($seen[$s->id])])->values(),
            ])->sortBy([['seen', 'asc'], ['latest', 'desc']])->take(50)->values(),
        ];
    }

    public function store(Request $request)
    {
        $request->validate(['photo' => 'required|file|max:12288']);
        $jpeg = Images::jpeg(Images::decode($request->file('photo'), 400), 1600);
        $user = $request->user();
        $story = DB::transaction(function () use ($user) {
            Lock::on("stories:{$user->id}");
            if ($user->stories()->current()->count() >= config('noble.max_stories')) {
                throw new ApiError(422, 'story_limit', 'بیشتر از ۱۰ استوری هم‌زمان نمی‌شود گذاشت.');
            }

            return $user->stories()->create();
        });
        try {
            Images::disk()->put($story->path(), $jpeg);
        } catch (\Throwable $e) {
            $story->delete();
            throw $e;
        }

        return response()->json(['id' => $story->id, 'status' => 'pending', 'url' => $story->url(), 'at' => $story->created_at, 'views' => 0], 201);
    }

    /** Only a number reaches the author, never who. */
    public function seen(Request $request, string $id)
    {
        $me = $request->user();
        $story = Story::live()->find($id);
        if (! $story || ! $this->authors($me)[0]->contains($story->user_id)) {
            throw ApiError::notFound();
        }
        DB::table('story_views')->insertOrIgnore(['story_id' => $id, 'user_id' => $me->id]);

        return response()->noContent();
    }

    public function destroy(Request $request, string $id)
    {
        $story = $request->user()->stories()->find($id) ?? throw ApiError::notFound();
        $story->delete();
        Images::disk()->delete($story->path());

        return response()->noContent();
    }

    /** Behind a signed link (see Story::url). */
    public function media(Story $story)
    {
        abort_unless(Images::disk()->exists($story->path()), 404);

        return Images::disk()->response($story->path(), null, ['Content-Type' => 'image/jpeg', 'Cache-Control' => 'private, max-age=3600', 'X-Content-Type-Options' => 'nosniff']);
    }

    /**
     * Whose stories I may see: the people I talk to, and those who could be suggested to me and I have not passed on.
     * Someone who keeps their photos private shows stories only where the photos are clear too: after a mutual like.
     *
     * @return array{Collection<int, string>, Collection<int, string>} everyone allowed, and the mutual ones among them
     */
    private function authors(User $me): array
    {
        $pairs = PairMatch::whereNull('ended_at')->where(fn ($q) => $q->where('user_a', $me->id)->orWhere('user_b', $me->id))->get();
        $mutual = $pairs->where('mutual', true)->map(fn ($p) => $p->other($me->id))->values();
        $open = fn (string $user) => fn ($e) => $e->from('stories as s')->whereColumn('s.user_id', $user)->where('s.published_at', '>', now()->subHours(Story::HOURS));
        $talking = DB::table('users as u')->join('profiles as p', 'p.user_id', '=', 'u.id')->whereIn('u.id', $pairs->map(fn ($p) => $p->other($me->id)))->where('u.status', 'active')
            ->where(fn ($q) => $q->where('p.private_photos', false)->orWhereIn('u.id', $mutual))->pluck('u.id');
        $near = $me->profile->hidden ? collect() : Visible::suitableFor($me)->where('tp.private_photos', false)->whereExists($open('tu.id'))
            ->whereNotExists(fn ($e) => $e->from('likes as x')->where('x.from_id', $me->id)->whereColumn('x.to_id', 'tu.id')->where('x.kind', 'pass'))
            // A conversation that was ended stays ended, here too.
            ->whereNotExists(fn ($e) => $e->from('matches as m')->whereNotNull('m.ended_at')->where(fn ($x) => $x
                ->where(fn ($y) => $y->where('m.user_a', $me->id)->whereColumn('m.user_b', 'tu.id'))->orWhere(fn ($y) => $y->where('m.user_b', $me->id)->whereColumn('m.user_a', 'tu.id'))))
            ->pluck('tu.id');

        return [$talking->merge($near)->unique()->values(), $mutual];
    }
}
