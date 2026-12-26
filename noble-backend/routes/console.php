<?php

use App\Modules\Moderation\Totp;
use App\Modules\Stories\Story;
use App\Modules\Users\User;
use App\Shared\Identifier;
use App\Shared\Images;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schedule;

Artisan::command('noble:staff {identifier} {--admin} {--remove}', function (string $identifier) {
    $id = Identifier::parse($identifier) ?? $this->fail('Not a phone number or email.');
    if ($this->option('remove')) {
        $user = User::where("{$id->kind}_hash", $id->hash())->first() ?? $this->fail('There is no account with this phone number or email.');
        $user->update(['role' => 'member', 'totp_secret' => null]);
        $user->tokens()->update(['admin_until' => null]);
        $this->info('Done. This account no longer has access to the panel.');

        return;
    }
    $user = User::firstOrCreate(["{$id->kind}_hash" => $id->hash()], [$id->kind => $id->value]);
    $secret = Totp::secret();
    $user->update(['role' => $this->option('admin') ? 'admin' : 'moderator', 'totp_secret' => $secret, 'totp_last_step' => 0]);
    // A wrong number would otherwise go unnoticed: it makes a new, empty account and the panel stays shut.
    $name = $user->profile?->name;
    $name ? $this->info("Account: $name ({$id->hint()})") : $this->warn("Nobody has signed up with this number or email yet ({$id->hint()}). Check that it is the one you sign in with.");
    $this->info('Done. Add this key to an authenticator app; it is shown only once:');
    $this->line($secret);
})->purpose('Give someone access to the moderation panel');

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
