<?php

namespace App\Modules\Users;

use App\Modules\Matching\Like;
use App\Modules\Messaging\Message;
use App\Modules\Profiles\Photo;
use App\Shared\Audit;
use App\Shared\Images;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AccountController
{
    public function show(Request $request)
    {
        $u = $request->user()->load('profile', 'preference', 'photos');
        $verification = DB::table('verifications')->where('user_id', $u->id)->first();

        return [
            'id' => $u->id, 'phone' => $u->phone, 'email' => $u->email, 'role' => $u->role, 'status' => $u->status, 'warnings' => $u->warnings,
            'birth_date' => $u->birth_date?->format('Y-m-d'), 'age' => $u->birth_date?->age,
            'profile' => $u->profile ? [...$u->profile->toArray(), 'interests' => $u->profile->interestIds()] : null,
            'preferences' => $u->preference,
            'photos' => $u->photos->map(fn (Photo $p) => ['id' => $p->id, 'status' => $p->status, 'url' => $p->url('full')]),
            'verification' => $u->profile?->verified_at ? 'verified' : ($verification?->submitted ? 'pending' : 'none'),
            'answers' => (object) DB::table('user_answers')->where('user_id', $u->id)->pluck('value', 'question_id')->all(),
            'subscription' => $u->tier()->toArray(),
        ];
    }

    /** GDPR articles 15 and 20: everything held about the person, readable by a machine. */
    public function export(Request $request)
    {
        $u = $request->user();
        $rows = fn (string $table, string $column = 'user_id') => DB::table($table)->where($column, $u->id)->get();
        Audit::log('exported', $u->id);

        return response()->json([
            'exported_at' => now(), 'account' => $this->show($request),
            'consents' => $rows('consents'), 'stories' => $rows('stories'),
            'likes_sent' => Like::where('from_id', $u->id)->get(['to_id', 'kind', 'note', 'created_at']),
            'messages_sent' => Message::where('sender_id', $u->id)->get(['conversation_id', 'body', 'created_at']),
            'payments' => $rows('payments'), 'subscriptions' => $rows('subscriptions'), 'blocks' => $rows('blocks', 'blocker_id'),
            'notifications' => $rows('notifications'), 'log' => $rows('audit_logs'),
        ], options: JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT)->header('Content-Disposition', 'attachment; filename="noble-data.json"');
    }

    public function destroy(Request $request)
    {
        $request->validate(['confirm' => 'required|in:delete']);
        self::erase($request->user());

        return response()->noContent();
    }

    public static function erase(User $user): void
    {
        $files = [...$user->photos->flatMap->paths(), ...$user->stories->map->path(), "selfies/{$user->id}",
            ...Message::where('sender_id', $user->id)->whereNotNull('file')->pluck('file')];
        DB::transaction(function () use ($user) {
            DB::table('one_time_codes')->whereIn('identifier_hash', $user->hashes())->delete();
            $user->tokens()->delete();
            $user->delete();
            Audit::log('account_deleted');
        });
        Images::disk()->delete($files); // after the commit, so a failed delete never leaves rows without files
    }
}
