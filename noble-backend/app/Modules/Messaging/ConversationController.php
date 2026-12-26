<?php

namespace App\Modules\Messaging;

use App\Modules\Discovery\Visible;
use App\Modules\Matching\PairMatch;
use App\Modules\Notifications\UserEvent;
use App\Modules\Profiles\Cards;
use App\Modules\Profiles\Profile;
use App\Modules\Users\User;
use App\Shared\ApiError;
use App\Shared\Images;
use App\Shared\Lock;
use App\Shared\Text;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ConversationController
{
    public function index(Request $request)
    {
        $me = $request->user();
        $list = Conversation::with('match')->whereHas('match', fn ($q) => $q->whereNull('ended_at')->where(fn ($x) => $x->where('user_a', $me->id)->orWhere('user_b', $me->id)))->get();
        $last = Message::whereIn('id', Message::selectRaw('max(id)')->whereIn('conversation_id', $list->modelKeys())->groupBy('conversation_id'))->get()->keyBy('conversation_id');
        $unread = Message::whereIn('conversation_id', $list->modelKeys())->where('sender_id', '<>', $me->id)->whereNull('read_at')->groupBy('conversation_id')->selectRaw('conversation_id, count(*) as n')->pluck('n', 'conversation_id');
        $cards = Cards::for($me, $list->map(fn ($c) => $c->match->other($me->id))->all(), $list->filter(fn ($c) => $c->match->mutual)->map(fn ($c) => $c->match->other($me->id))->values()->all());

        return $list->map(fn ($c) => ['id' => $c->id, 'person' => $cards[$c->match->other($me->id)], 'unread' => (int) ($unread[$c->id] ?? 0), 'matched_at' => $c->created_at,
            'last' => ($m = $last[$c->id] ?? null) ? ['body' => $m->file ? 'عکس' : $m->body, 'mine' => $m->sender_id === $me->id, 'at' => $m->created_at] : null])
            ->sortByDesc(fn ($c) => $c['last']['at'] ?? $c['matched_at'])->values();
    }

    public function messages(Request $request, string $id)
    {
        $in = $request->validate(['before' => 'nullable|integer|min:1']);
        $me = $request->user();
        $conversation = Conversation::openFor($me, $id);
        $rows = $conversation->messages()->when($in['before'] ?? null, fn ($q, $v) => $q->where('id', '<', $v))->orderByDesc('id')->limit(41)->get();
        $receipts = $this->receipts($conversation);

        return ['messages' => $rows->take(40)->map(fn ($m) => $m->shown($me->id, $receipts)), 'more' => $rows->count() > 40, 'waiting' => $conversation->waits($me->id)];
    }

    public function send(Request $request, string $id)
    {
        $conversation = Conversation::openFor($request->user(), $id);
        [$body, $clientId, $flags] = $this->written($request);

        return response()->json($this->store($request->user(), $conversation, $clientId, $body, $flags), 201);
    }

    /** The first message to someone; no like is needed. If the two already talk, it goes into that conversation. */
    public function write(Request $request, string $them)
    {
        $me = $request->user();
        [$body, $clientId, $flags] = $this->written($request);

        return DB::transaction(function () use ($me, $them, $body, $clientId, $flags) {
            Lock::on("writes:{$me->id}");
            Lock::on('pair:'.min($me->id, $them).':'.max($me->id, $them));
            $match = PairMatch::between($me->id, $them);
            if ($match?->ended_at) {
                throw new ApiError(409, 'ended', 'این گفتگو قبلاً تمام شده و دوباره باز نمی‌شود.');
            }
            if (! $match) {
                if (! Visible::to($me)->where('tu.id', $them)->exists()) {
                    throw ApiError::notFound();
                }
                if ($me->status !== 'active') {
                    throw new ApiError(422, 'limited', 'حسابت در حال بررسی است. تا آن موقع نمی‌توانی گفتگوی تازه شروع کنی.');
                }
                $today = Conversation::where('started_by', $me->id)->where('created_at', '>', now()->subDay())->count();
                if ($today >= config('noble.new_conversations_per_day')) {
                    throw new ApiError(422, 'too_many_new', 'امروز با آدم‌های زیادی گفتگو شروع کرده‌ای. فردا ادامه بده.');
                }
            }
            $conversation = $match?->conversation ?? Conversation::start($me->id, $them, mutual: false, by: $me->id);

            return response()->json(['conversation_id' => $conversation->id, 'message' => $this->store($me, $conversation, $clientId, $body, $flags)], 201);
        });
    }

    /**
     * 409 "confirm" asks the sender to think twice; sending again with confirmed=true goes through.
     *
     * @return array{string, string, list<string>} text, client id, flags
     */
    private function written(Request $request): array
    {
        $in = $request->validate(['body' => 'required|string|max:2000', 'client_id' => 'required|uuid', 'confirmed' => 'nullable|boolean']);
        $body = Text::clean($in['body']);
        if ($body === '') {
            throw new ApiError(422, 'empty', 'پیام خالی است.');
        }
        $flags = Text::scan($body);
        if (! ($in['confirmed'] ?? false) && ($why = array_intersect(['abuse', 'money'], $flags))) {
            throw new ApiError(409, 'confirm', in_array('abuse', $why, true)
                ? 'این پیام ممکن است آزاردهنده باشد. باز هم فرستاده شود؟'
                : 'این پیام درباره‌ی پول یا اطلاعات بانکی است. به کسی که حضوری نمی‌شناسی پول یا شماره‌ی کارت نفرست. باز هم فرستاده شود؟');
        }

        return [$body, $in['client_id'], $flags];
    }

    public function image(Request $request, string $id)
    {
        $in = $request->validate(['image' => 'required|file|max:12288', 'client_id' => 'required|uuid']);
        $conversation = Conversation::openFor($request->user(), $id);
        // Strangers' first pictures are the classic abuse; both people must have written something first.
        if ($conversation->messages()->distinct()->count('sender_id') < 2) {
            throw new ApiError(422, 'too_early', 'بعد از آنکه هر دو پیام دادید می‌توانی عکس بفرستی.');
        }
        $path = 'messages/'.Str::uuid().'.jpg';
        Images::disk()->put($path, Images::jpeg(Images::decode($request->file('image'), 50), 1600));

        return response()->json($this->store($request->user(), $conversation, $in['client_id'], '', ['image'], $path), 201);
    }

    private function store(User $me, Conversation $conversation, string $clientId, string $body, array $flags, ?string $file = null): array
    {
        $message = DB::transaction(function () use ($me, $conversation, $clientId, $body, $flags, $file) {
            Lock::on("talk:{$conversation->id}");
            // The same client_id twice is a retry after a lost answer, not a second message.
            $key = ['sender_id' => $me->id, 'client_id' => $clientId];
            if (! Message::where($key)->exists() && $conversation->waits($me->id)) {
                throw new ApiError(422, 'waiting', 'پیامت رسیده. وقتی جواب بدهد می‌توانی ادامه بدهی.');
            }

            return Message::firstOrCreate($key, ['conversation_id' => $conversation->id, 'body' => $body, 'flags' => $flags, 'file' => $file]);
        });
        if ($message->conversation_id !== $conversation->id) {
            throw ApiError::notFound();
        }
        if ($message->wasRecentlyCreated) {
            UserEvent::dispatch($conversation->match->other($me->id), 'message', ['conversation_id' => $conversation->id]);
        } elseif ($file) {
            Images::disk()->delete($file);
        }

        return $message->refresh()->shown($me->id, false);
    }

    public function read(Request $request, string $id)
    {
        $me = $request->user();
        $conversation = Conversation::openFor($me, $id);
        $n = $conversation->messages()->where('sender_id', '<>', $me->id)->whereNull('read_at')->update(['read_at' => now()]);
        if ($n && $this->receipts($conversation)) {
            UserEvent::dispatch($conversation->match->other($me->id), 'read', ['conversation_id' => $id]);
        }

        return response()->noContent();
    }

    public function typing(Request $request, string $id)
    {
        $me = $request->user();
        UserEvent::dispatch(Conversation::openFor($me, $id)->match->other($me->id), 'typing', ['conversation_id' => $id]);

        return response()->noContent();
    }

    public function end(Request $request, string $id)
    {
        $me = $request->user();
        $conversation = Conversation::openFor($me, $id);
        $conversation->match->update(['ended_at' => now()]);
        UserEvent::dispatch($conversation->match->other($me->id), 'ended', ['conversation_id' => $id]);

        return response()->noContent();
    }

    public function media(Message $message)
    {
        abort_unless($message->file && Images::disk()->exists($message->file), 404);

        return Images::disk()->response($message->file, null, ['Content-Type' => 'image/jpeg', 'Cache-Control' => 'private, max-age=3600', 'X-Content-Type-Options' => 'nosniff']);
    }

    /** Works both ways: whoever turns receipts off does not get them either. */
    private function receipts(Conversation $c): bool
    {
        return Profile::whereIn('user_id', [$c->match->user_a, $c->match->user_b])->where('read_receipts', false)->doesntExist();
    }
}
