<?php

namespace App\Modules\Moderation;

use App\Modules\Authentication\Users;
use App\Modules\Notifications\Notify;
use App\Modules\Payments\Payment;
use App\Modules\Profiles\Photo;
use App\Modules\Stories\Story;
use App\Modules\Users\User;
use App\Shared\ApiError;
use App\Shared\Identifier;
use App\Shared\Images;
use App\Shared\Text;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AdminController
{
    /** Apart from the app: a password of its own and a code from the authenticator, no text message. */
    public function login(Request $request)
    {
        $in = $request->validate(['identifier' => 'required|string|max:190', 'password' => 'required|string|max:100', 'code' => 'required|string|max:20']);
        $id = Identifier::parseOrFail($in['identifier']);
        $user = User::whereIn('role', ['moderator', 'admin'])->where("{$id->kind}_hash", $id->hash())->whereNotNull('panel_password')->first();
        // Compared even when there is nobody, so the time taken does not tell who is on the staff.
        $right = Hash::check(strtolower(preg_replace('/[\s-]/', '', $in['password'])), $user->panel_password ?? self::nobody());
        if (! $user || ! $right) {
            throw new ApiError(422, 'wrong_password', 'شماره یا رمز پنل درست نیست.');
        }
        $ok = DB::transaction(function () use ($user, $in) {
            $user = User::lockForUpdate()->find($user->id);
            $step = Totp::check($user->totp_secret, preg_replace('/\D/', '', Text::normalize($in['code'])), $user->totp_last_step);
            $step && $user->update(['totp_last_step' => $step]);

            return $step !== null;
        });
        if (! $ok) {
            throw new ApiError(422, 'wrong_code', 'رمز درست است، ولی کد Google Authenticator درست نیست یا یک بار استفاده شده. کد بعدی را بزن.');
        }
        Users::assertAllowed($user);
        $token = $user->createToken('پنل مدیریت', ['panel'], now()->addHours(8));
        $token->accessToken->forceFill(['admin_until' => now()->addHours(8)])->save();
        DB::table('admin_actions')->insert(['admin_id' => $user->id, 'action' => 'admin_signed_in', 'subject' => '']);

        return ['token' => $token->plainTextToken];
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->noContent();
    }

    public function stats()
    {
        $count = fn (string $table, array $where = []) => DB::table($table)->where($where)->count();

        return [
            'members' => $count('profiles'), 'new_week' => DB::table('profiles')->where('created_at', '>', now()->subWeek())->count(),
            'active_day' => DB::table('users')->where('last_active_at', '>', now()->subDay())->count(), 'matches' => $count('matches'),
            'subscribers' => DB::table('subscriptions')->where('starts_at', '<=', now())->where('ends_at', '>', now())->distinct()->count('user_id'),
            'revenue_month' => (int) Payment::where('status', 'paid')->where('currency', config('noble.payments.currency'))->where('paid_at', '>', now()->subDays(30))->sum('amount'), 'currency' => config('noble.payments.currency'),
            'queue' => ['photos' => $count('profile_photos', ['status' => 'pending']), 'stories' => Story::whereNull('published_at')->count(), 'verifications' => $count('verifications', ['submitted' => true]), 'reports' => $count('reports', ['status' => 'open'])],
        ];
    }

    public function photos()
    {
        return Photo::where('status', 'pending')->oldest()->limit(40)->get()->map(fn ($p) => ['id' => $p->id, 'user_id' => $p->user_id, 'name' => DB::table('profiles')->where('user_id', $p->user_id)->value('name'), 'url' => $p->url('full')]);
    }

    public function decidePhoto(Request $request, Photo $photo)
    {
        $ok = $request->validate(['approve' => 'required|boolean'])['approve'];
        $photo->update(['status' => $ok ? 'approved' : 'rejected']);
        $ok || Images::disk()->delete($photo->paths());
        $ok || Notify::send($photo->user_id, 'photo_rejected');
        $this->did($request, $ok ? 'photo_approved' : 'photo_rejected', $photo->user_id);

        return response()->noContent();
    }

    public function stories()
    {
        return Story::whereNull('published_at')->oldest()->limit(40)->get()->map(fn ($s) => ['id' => $s->id, 'user_id' => $s->user_id, 'name' => DB::table('profiles')->where('user_id', $s->user_id)->value('name'), 'url' => $s->url()]);
    }

    public function decideStory(Request $request, Story $story)
    {
        $ok = $request->validate(['approve' => 'required|boolean'])['approve'];
        // Once: approving again would give it another day.
        if ($story->published_at) {
            throw ApiError::notFound();
        }
        $ok ? $story->update(['published_at' => now()]) : $story->delete();
        $ok || Images::disk()->delete($story->path());
        Notify::send($story->user_id, $ok ? 'story_live' : 'story_rejected');
        $this->did($request, $ok ? 'story_approved' : 'story_rejected', $story->user_id);

        return response()->noContent();
    }

    public function verifications()
    {
        return DB::table('verifications as v')->join('profiles as p', 'p.user_id', '=', 'v.user_id')->where('v.submitted', true)->orderBy('v.updated_at')->limit(20)->get(['v.id', 'v.user_id', 'v.pose', 'p.name'])
            ->map(fn ($v) => [...(array) $v, 'pose' => config("catalog.poses.{$v->pose}"),
                'selfie' => ($raw = Images::disk()->get("selfies/{$v->user_id}")) ? 'data:image/jpeg;base64,'.base64_encode(Crypt::decryptString($raw)) : null,
                'photos' => Photo::where('user_id', $v->user_id)->where('status', '<>', 'rejected')->orderBy('position')->get()->map(fn ($p) => $p->url('full'))]);
    }

    public function decideVerification(Request $request, string $id)
    {
        $ok = $request->validate(['approve' => 'required|boolean'])['approve'];
        $v = DB::table('verifications')->where(['id' => $id, 'submitted' => true])->first() ?? throw ApiError::notFound();
        DB::transaction(function () use ($v, $ok, $request) {
            $ok && DB::table('profiles')->where('user_id', $v->user_id)->update(['verified_at' => now()]);
            DB::table('verifications')->where('id', $v->id)->delete();
            Notify::send($v->user_id, $ok ? 'verified' : 'verification_failed');
            $this->did($request, $ok ? 'verification_approved' : 'verification_refused', $v->user_id);
        });
        Images::disk()->delete("selfies/{$v->user_id}"); // the selfie has done its job either way

        return response()->noContent();
    }

    public function reports()
    {
        return Report::where('status', 'open')->oldest()->limit(50)->get()->map(fn ($r) => [
            'id' => $r->id, 'category' => config("catalog.report_categories.{$r->category}"), 'details' => $r->details, 'evidence' => $r->evidence, 'created_at' => $r->created_at,
            'reported' => $r->reported_id ? User::with('profile')->find($r->reported_id)?->only('id', 'status', 'warnings') : null,
            'open_against' => Report::where('reported_id', $r->reported_id)->where('status', 'open')->count(),
        ]);
    }

    public function decideReport(Request $request, Report $report)
    {
        $decision = $request->validate(['decision' => 'required|in:dismissed,warned,banned'])['decision'];
        DB::transaction(function () use ($request, $report, $decision) {
            $user = $report->reported_id ? User::find($report->reported_id) : null;
            $decision === 'warned' && $user?->increment('warnings');
            if ($decision === 'warned' && $user) {
                Notify::send($user->id, 'warning');
            }
            if ($decision === 'banned') {
                self::ban($user, $report->reported_hashes);
            }
            $report->update(['status' => $decision, 'resolved_at' => now()]);
            if ($user?->status === 'limited' && Report::where('reported_id', $user->id)->where('status', 'open')->doesntExist()) {
                $user->update(['status' => 'active']);
            }
            $this->did($request, "report_$decision", $report->id);
        });

        return response()->noContent();
    }

    /** By exact phone, email or id only: the panel is not for browsing members. */
    public function find(Request $request)
    {
        $q = trim($request->validate(['q' => 'required|string|max:190'])['q']);
        $hash = Identifier::parse($q)?->hash();
        $user = Str::isUuid($q) ? User::find($q) : ($hash ? User::where('phone_hash', $hash)->orWhere('email_hash', $hash)->first() : null);
        $user ?? throw ApiError::notFound();
        $this->did($request, 'member_viewed', $user->id);

        return ['id' => $user->id, 'name' => $user->profile?->name, 'status' => $user->status, 'role' => $user->role, 'warnings' => $user->warnings, 'created_at' => $user->created_at,
            'last_active_at' => $user->last_active_at, 'subscription' => $user->tier()->name, 'verified' => (bool) $user->profile?->verified_at, 'reports' => Report::where('reported_id', $user->id)->count()];
    }

    public function setStatus(Request $request, User $user)
    {
        $status = $request->validate(['status' => 'required|in:active,limited,banned'])['status'];
        if ($user->isStaff()) {
            throw new ApiError(422, 'staff', 'وضعیت همکاران از این‌جا عوض نمی‌شود.');
        }
        DB::transaction(function () use ($request, $user, $status) {
            if ($status === 'banned') {
                self::ban($user, $user->hashes());
            } else {
                DB::table('banned_identifiers')->whereIn('identifier_hash', $user->hashes())->delete();
                $user->update(['status' => $status]);
            }
            $this->did($request, "member_$status", $user->id);
        });

        return response()->noContent();
    }

    public function actions()
    {
        return DB::table('admin_actions')->orderByDesc('id')->limit(100)->get();
    }

    /** Sticks to the phone and email, so deleting the account and starting again does not help. */
    private static function ban(?User $user, array $hashes): void
    {
        DB::table('banned_identifiers')->insertOrIgnore(array_map(fn ($h) => ['identifier_hash' => $h], $hashes));
        $user?->update(['status' => 'banned']);
        $user?->tokens()->delete();
    }

    private static function nobody(): string
    {
        static $hash;

        return $hash ??= Hash::make('nobody');
    }

    private function did(Request $request, string $action, string $subject = ''): void
    {
        DB::table('admin_actions')->insert(['admin_id' => $request->user()->id, 'action' => $action, 'subject' => $subject]);
    }
}
