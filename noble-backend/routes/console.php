<?php

use App\Modules\Moderation\Totp;
use App\Modules\Stories\Story;
use App\Modules\Users\User;
use App\Shared\Identifier;
use App\Shared\Images;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schedule;

Artisan::command('noble:staff {identifier?} {--admin} {--remove}', function (?string $identifier = null) {
    if ($identifier === null) {
        $staff = User::with('profile')->whereIn('role', ['moderator', 'admin'])->get();
        $staff->isEmpty() ? $this->warn('Nobody has access to the panel yet.') : $this->table(['phone or email', 'role', 'can sign in', 'name in the app', 'last sign-in'], $staff->map(fn (User $u) => [
            Identifier::parse($u->phone ?? $u->email)?->hint(), $u->role, $u->panel_password && $u->totp_secret && $u->status !== 'banned' ? 'yes' : 'NO', $u->profile->name ?? '-',
            DB::table('admin_actions')->where(['admin_id' => $u->id, 'action' => 'admin_signed_in'])->max('created_at') ?? 'never']));

        return;
    }
    $id = Identifier::parse($identifier) ?? $this->fail('Not a phone number or email.');
    // Either way, sessions of the panel that are open now end.
    $close = fn (User $user) => $user->tokens()->whereNotNull('admin_until')->delete();
    if ($this->option('remove')) {
        $user = User::where("{$id->kind}_hash", $id->hash())->first() ?? $this->fail('There is no account with this phone number or email.');
        $user->update(['role' => 'member', 'totp_secret' => null, 'panel_password' => null]);
        $close($user);
        $this->info('Done. This account no longer has access to the panel.');

        return;
    }
    $user = User::firstOrCreate(["{$id->kind}_hash" => $id->hash()], [$id->kind => $id->value]);
    $secret = Totp::secret();
    $password = implode('-', array_map(fn () => implode('', array_map(fn () => 'abcdefghjkmnpqrstuvwxyz23456789'[random_int(0, 30)], range(1, 4))), range(1, 4)));
    $user->update(['role' => $this->option('admin') ? 'admin' : 'moderator', 'totp_secret' => $secret, 'totp_last_step' => 0, 'panel_password' => Hash::make(str_replace('-', '', $password))]);
    $close($user);
    $this->info('Done. Shown only once, do not send these to anyone:');
    $this->line("Password:   $password");
    $this->line("Google key: $secret");
})->purpose('Give someone access to the panel, take it back, or list who has it');

Artisan::command('noble:prune', function () {
    DB::table('one_time_codes')->where('expires_at', '<', now())->delete();
    DB::table('personal_access_tokens')->where('expires_at', '<', now())->delete();
    DB::table('notifications')->where('created_at', '<', now()->subDays(90))->delete();
    DB::table('audit_logs')->where('created_at', '<', now()->subDays(180))->delete();
    DB::table('payments')->where('status', 'pending')->where('created_at', '<', now()->subDays(7))->delete();
    // Over, or never looked at by anyone.
    foreach (Story::where('published_at', '<', now()->subHours(Story::HOURS))->orWhere(fn ($q) => $q->whereNull('published_at')->where('created_at', '<', now()->subDays(7)))->get() as $story) {
        $story->delete();
        Images::disk()->delete($story->path());
    }
    // An unreviewed selfie is not kept for ever: the member is asked again.
    foreach (DB::table('verifications')->where('updated_at', '<', now()->subDays(14))->get() as $v) {
        Images::disk()->delete("selfies/{$v->user_id}");
        DB::table('verifications')->where('id', $v->id)->delete();
    }
})->purpose('Delete what no longer has a reason to be kept');

Schedule::command('noble:prune')->hourly()->withoutOverlapping();
