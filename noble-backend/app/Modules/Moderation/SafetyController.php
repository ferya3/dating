<?php

namespace App\Modules\Moderation;

use App\Modules\Discovery\DiscoveryController;
use App\Modules\Matching\PairMatch;
use App\Modules\Notifications\UserEvent;
use App\Modules\Users\User;
use App\Shared\ApiError;
use App\Shared\Audit;
use App\Shared\Identifier;
use App\Shared\Text;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class SafetyController
{
    public function blocks(Request $request)
    {
        return DB::table('blocks as b')->join('profiles as p', 'p.user_id', '=', 'b.blocked_id')->where('b.blocker_id', $request->user()->id)->orderByDesc('b.created_at')->get(['p.user_id as id', 'p.name']);
    }

    public function block(Request $request)
    {
        $id = $request->validate(['user_id' => 'required|uuid'])['user_id'];
        $this->assertMet($request->user(), $id);
        self::cut($request->user(), $id);

        return response()->noContent();
    }

    public function unblock(Request $request, string $id)
    {
        DB::table('blocks')->where(['blocker_id' => $request->user()->id, 'blocked_id' => $id])->delete();

        return response()->noContent();
    }

    public function report(Request $request)
    {
        $in = $request->validate(['user_id' => 'required|uuid', 'category' => ['required', Rule::in(array_keys(config('catalog.report_categories')))], 'details' => 'nullable|string|max:1000']);
        $me = $request->user();
        $them = $this->assertMet($me, $in['user_id']);
        DB::transaction(function () use ($me, $them, $in) {
            $conversation = PairMatch::between($me->id, $them->id)?->conversation;
            // Copied now: the other side may delete the conversation or the account before anyone looks.
            $evidence = ['profile' => $them->profile?->only('name', 'bio', 'job', 'prompts'), 'messages' => $conversation?->messages()->latest('id')->limit(50)->get()->reverse()
                ->map(fn ($m) => ['from' => $m->sender_id === $me->id ? 'reporter' : 'reported', 'body' => $m->body, 'image' => $m->file !== null, 'at' => $m->created_at])->values()];
            Report::create(['reporter_id' => $me->id, 'reported_id' => $them->id, 'reported_hashes' => $them->hashes(), 'category' => $in['category'], 'details' => Text::clean($in['details'] ?? ''), 'evidence' => $evidence]);
            $by = fn ($category = null) => Report::where('reported_id', $them->id)->where('status', 'open')->when($category, fn ($q, $c) => $q->where('category', $c))->distinct()->count('reporter_id');
            if ($them->status === 'active' && ($by() >= 3 || $by('underage') >= 2)) {
                $them->update(['status' => 'limited']);
                Audit::log('auto_limited', $them->id);
            }
            self::cut($me, $them->id);
        });

        return response()->json(['message' => 'گزارشت رسید.'], 201);
    }

    public function hiddenContacts(Request $request)
    {
        return DB::table('hidden_contacts')->where('user_id', $request->user()->id)->orderByDesc('id')->get(['id', 'hint']);
    }

    /** Only a keyed hash is kept, never the number. The answer does not say whether that person is a member. */
    public function hideFrom(Request $request)
    {
        $id = Identifier::parseOrFail($request->validate(['identifier' => 'required|string|max:190'])['identifier']);
        $me = $request->user();
        if (DB::table('hidden_contacts')->where('user_id', $me->id)->count() >= 500) {
            throw new ApiError(422, 'limit', 'بیشتر از ۵۰۰ مورد نمی‌شود.');
        }
        DB::table('hidden_contacts')->insertOrIgnore(['user_id' => $me->id, 'identifier_hash' => $id->hash(), 'hint' => $id->hint()]);

        return $this->hiddenContacts($request);
    }

    public function unhide(Request $request, int $id)
    {
        DB::table('hidden_contacts')->where(['user_id' => $request->user()->id, 'id' => $id])->delete();

        return response()->noContent();
    }

    /** Someone visible, or someone already matched, ended or not. */
    private function assertMet(User $me, string $id): User
    {
        if (! PairMatch::between($me->id, $id)) {
            DiscoveryController::assertKnown($me, $id);
        }

        return User::find($id) ?? throw ApiError::notFound();
    }

    private static function cut(User $me, string $them): void
    {
        DB::table('blocks')->insertOrIgnore(['blocker_id' => $me->id, 'blocked_id' => $them]);
        $match = PairMatch::between($me->id, $them);
        if ($match && ! $match->ended_at) {
            $match->update(['ended_at' => now()]);
            UserEvent::dispatch($them, 'ended', ['conversation_id' => $match->conversation->id]);
        }
    }
}
