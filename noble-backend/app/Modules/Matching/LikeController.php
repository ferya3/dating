<?php

namespace App\Modules\Matching;

use App\Modules\Discovery\Visible;
use App\Modules\Messaging\Conversation;
use App\Modules\Notifications\Notify;
use App\Modules\Profiles\Cards;
use App\Modules\Subscriptions\Tier;
use App\Modules\Users\User;
use App\Shared\ApiError;
use App\Shared\Lock;
use App\Shared\Text;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class LikeController
{
    /** @return ?int likes left in this 24 hours; null when unlimited */
    public static function left(User $me): ?int
    {
        $limit = $me->tier()->can('likes_per_day');

        return $limit === null ? null : max(0, $limit - DB::table('likes')->where(['from_id' => $me->id, 'kind' => 'like'])->where('created_at', '>', now()->subDay())->count());
    }

    public function store(Request $request)
    {
        $in = $request->validate(['user_id' => 'required|uuid', 'kind' => 'required|in:like,pass', 'note' => 'nullable|string|max:200']);
        $me = $request->user();
        $note = $in['kind'] === 'like' ? Text::clean($in['note'] ?? '') : '';
        if ($note && Text::scan($note)) {
            throw new ApiError(422, 'unsafe_text', 'در یادداشت اول شماره، لینک، حرف پول یا توهین ننویس.');
        }
        $match = DB::transaction(function () use ($me, $in, $note) {
            $them = $in['user_id'];
            Lock::on("likes:{$me->id}");
            // Both directions of a pair share this lock, so two simultaneous likes always see each other.
            Lock::on('pair:'.min($me->id, $them).':'.max($me->id, $them));
            if (! Visible::to($me)->where('tu.id', $them)->exists()) {
                throw ApiError::notFound();
            }
            if (DB::table('likes')->where(['from_id' => $me->id, 'to_id' => $them, 'kind' => 'like'])->exists()) {
                return null;
            }
            if ($in['kind'] === 'like' && self::left($me) === 0) {
                throw new ApiError(402, 'like_limit', 'پسندهای امروزت تمام شد. فردا دوباره سر بزن، یا با اشتراک ویژه بی‌محدودیت بپسند.');
            }
            DB::table('likes')->upsert(['from_id' => $me->id, 'to_id' => $them, 'kind' => $in['kind'], 'note' => $note ? Crypt::encryptString($note) : null, 'created_at' => now()->format('Y-m-d H:i:s.uP')], ['from_id', 'to_id']);
            if ($in['kind'] === 'pass') {
                return null;
            }
            $theirs = Like::where(['from_id' => $them, 'to_id' => $me->id, 'kind' => 'like'])->first();
            if (! $theirs) {
                Notify::send($them, 'like');

                return null;
            }
            $match = PairMatch::between($me->id, $them);
            if ($match?->ended_at) {
                return null; // it does not come back by itself
            }
            if ($match) {
                $match->update(['mutual' => true]); // they were already talking
                $conversation = $match->conversation;
            } else {
                $conversation = Conversation::start($me->id, $them, mutual: true);
            }
            // Notes sent with the likes become the first messages, oldest first.
            foreach ([[$them, $theirs->note], [$me->id, $note]] as [$from, $body]) {
                if ($body) {
                    $conversation->messages()->create(['sender_id' => $from, 'client_id' => Str::uuid(), 'body' => $body]);
                }
            }
            Notify::send($them, 'match', ['conversation_id' => $conversation->id]);

            return ['conversation_id' => $conversation->id, 'person' => Cards::for($me, [$them], [$them])[$them]];
        });

        return ['match' => $match, 'likes_left' => self::left($me)];
    }

    public function rewind(Request $request)
    {
        $me = $request->user();
        if (! $me->tier()->can('rewind')) {
            throw Tier::needed('بازگشت به نفر قبلی');
        }
        $row = DB::selectOne("delete from likes where from_id = ? and kind = 'pass' and created_at > now() - interval '10 minutes'
            and to_id = (select to_id from likes where from_id = ? order by created_at desc limit 1) returning to_id", [$me->id, $me->id])
            ?? throw new ApiError(409, 'nothing', 'چیزی برای برگرداندن نیست.');

        return ['person' => Visible::to($me)->where('tu.id', $row->to_id)->exists() ? Cards::for($me, [$row->to_id])[$row->to_id] : null];
    }

    /** Free members see how many there are, and one of them each day. */
    public function received(Request $request)
    {
        $me = $request->user();
        $ids = Visible::fresh(Visible::to($me), $me)->join('likes as l', fn ($j) => $j->on('l.from_id', '=', 'tu.id')->where('l.to_id', $me->id)->where('l.kind', 'like'))
            ->orderByDesc('l.created_at')->limit(100)->pluck('tu.id');
        $shown = $ids;
        if (! $me->tier()->can('see_likers')) {
            $today = $ids->isEmpty() ? null : Cache::remember("daily-liker:{$me->id}", now()->endOfDay(), fn () => $ids->first());
            $shown = $ids->filter(fn ($id) => $id === $today)->values();
        }
        $cards = Cards::for($me, $shown->all());
        $notes = Like::where('to_id', $me->id)->whereIn('from_id', $shown)->get()->keyBy('from_id');

        return ['total' => $ids->count(), 'people' => $shown->map(fn ($id) => [...$cards[$id], 'note' => $notes[$id]->note])->values()];
    }
}
