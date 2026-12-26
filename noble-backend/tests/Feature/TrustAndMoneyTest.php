<?php

namespace Tests\Feature;

use App\Modules\Moderation\Totp;
use App\Modules\Payments\Payment;
use App\Modules\Users\User;
use App\Providers\AppServiceProvider;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class TrustAndMoneyTest extends TestCase
{
    public function test_the_staff_command_gives_lists_and_takes_back_access(): void
    {
        $this->artisan('noble:staff')->expectsOutputToContain('Nobody has access')->assertSuccessful();
        // Someone without a profile in the app can have the panel too.
        Artisan::call('noble:staff', ['identifier' => '09350004100', '--admin' => true]);
        preg_match('/Password:\s+(\S+)\s+Google key: (\S+)/', Artisan::output(), $m);
        Artisan::call('noble:staff');
        $this->assertMatchesRegularExpression('/…4100.*admin.*yes.*never/u', Artisan::output());
        $login = fn (string $password, string $code) => $this->postJson('/api/v1/admin/login', ['identifier' => '09350004100', 'password' => $password, 'code' => $code]);
        $login('wrong', '000000')->assertStatus(422)->assertJsonPath('code', 'wrong_password');
        $login($m[1], '12')->assertStatus(422)->assertJsonPath('code', 'wrong_code');
        $token = $login(strtoupper($m[1]), Totp::code($m[2], intdiv(time(), 30)))->assertOk()->json('token');
        $this->withToken($token)->getJson('/api/v1/admin/stats')->assertOk();
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/v1/me')->assertNotFound(); // the panel's session is not one of the app
        Artisan::call('noble:staff', ['identifier' => '09350004100', '--remove' => true]);
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/v1/admin/stats')->assertUnauthorized();
        $this->flushHeaders();
        $login($m[1], Totp::code($m[2], intdiv(time(), 30)))->assertStatus(422)->assertJsonPath('code', 'wrong_password');
    }

    private function staff(): User
    {
        $secret = Totp::secret();
        $u = $this->member([], [], ['role' => 'moderator', 'totp_secret' => $secret, 'panel_password' => Hash::make('abcd')]);
        $this->as($u)->getJson('/api/v1/admin/stats')->assertUnauthorized(); // being signed in to the app is not enough
        $this->app['auth']->forgetGuards();
        $in = ['identifier' => $u->phone, 'password' => 'ab-cd', 'code' => Totp::code($secret, intdiv(time(), 30))];
        $token = $this->postJson('/api/v1/admin/login', $in)->assertOk()->json('token');
        $this->postJson('/api/v1/admin/login', $in)->assertStatus(422); // a code works once
        $this->withToken($token);
        $this->app['auth']->forgetGuards();

        return $u;
    }

    public function test_totp_matches_the_rfc(): void
    {
        $this->assertSame('287082', Totp::code('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 1));
        $this->assertSame('081804', Totp::code('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', intdiv(1111111109, 30)));
    }

    public function test_the_panel_is_shut_to_sessions_of_the_app(): void
    {
        $this->as($this->member())->getJson('/api/v1/admin/stats')->assertUnauthorized();
    }

    public function test_panel_reviews_photos_selfies_and_reports(): void
    {
        [$me, $him] = [$this->member(), $this->man()];
        $id = $this->match($me, $him);
        $this->as($him)->postJson("/api/v1/conversations/$id/messages", ['body' => 'حرف زشت', 'client_id' => fake()->uuid()]);
        $photo = $this->as($me)->post('/api/v1/photos', ['photo' => $this->picture()])->json('id');
        $this->as($me)->postJson('/api/v1/verification/start')->assertOk();
        $this->as($me)->post('/api/v1/verification/selfie', ['selfie' => $this->picture()], ['Accept' => 'application/json'])->assertStatus(201);
        $this->assertStringNotContainsString('JFIF', Storage::disk('media')->get("selfies/{$me->id}"));
        $this->as($me)->postJson('/api/v1/reports', ['user_id' => $him->id, 'category' => 'harassment'])->assertStatus(201);
        $this->as($him)->getJson('/api/v1/conversations')->assertExactJson([]);
        $this->as($him)->deleteJson('/api/v1/me', ['confirm' => 'delete'])->assertNoContent();

        $this->staff();
        $this->getJson('/api/v1/admin/stats')->assertOk()->assertJsonPath('queue', ['photos' => 1, 'stories' => 0, 'verifications' => 1, 'reports' => 1]);
        $this->postJson("/api/v1/admin/photos/$photo", ['approve' => false])->assertNoContent();
        Storage::disk('media')->assertMissing("photos/$photo-full.jpg");
        $v = $this->getJson('/api/v1/admin/verifications')->assertOk()->json('0');
        $this->assertStringStartsWith('data:image/jpeg;base64,/9j/', $v['selfie']);
        $this->postJson("/api/v1/admin/verifications/{$v['id']}", ['approve' => true])->assertNoContent();
        Storage::disk('media')->assertMissing("selfies/{$me->id}");
        $this->assertNotNull($me->profile->fresh()->verified_at);
        // The account is gone; the evidence and the ban are not.
        $report = $this->getJson('/api/v1/admin/reports')->assertJsonPath('0.evidence.messages.0.body', 'حرف زشت')->json('0.id');
        $this->postJson("/api/v1/admin/reports/$report", ['decision' => 'banned'])->assertNoContent();
        $this->assertTrue(DB::table('banned_identifiers')->where('identifier_hash', $him->phone_hash)->exists());
        $this->assertSame(['admin_signed_in', 'photo_rejected', 'verification_approved', 'report_banned'], DB::table('admin_actions')->orderBy('id')->pluck('action')->all());
    }

    public function test_three_reporters_take_someone_out_of_discovery(): void
    {
        $him = $this->man();
        foreach (range(1, 3) as $i) {
            $this->assertSame('active', $him->fresh()->status);
            $this->as($this->member())->postJson('/api/v1/reports', ['user_id' => $him->id, 'category' => 'scam'])->assertStatus(201);
        }
        $this->assertSame('limited', $him->fresh()->status);
    }

    public function test_a_ban_works_at_once(): void
    {
        $him = $this->man();
        $token = $him->createToken('x', ['*'], now()->addDay())->plainTextToken;
        $this->staff();
        $this->postJson("/api/v1/admin/members/{$him->id}/status", ['status' => 'banned'])->assertNoContent();
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/v1/me')->assertStatus(401);
    }

    public function test_paying_twice_for_one_payment_gives_one_subscription(): void
    {
        $me = $this->member();
        $r = $this->as($me)->postJson('/api/v1/checkout', ['plan' => 'elite_1'])->assertOk();
        $this->get(preg_replace('/ref=[^&]+/', 'ref=fake_other', $r->json('url')))->assertRedirectContains('failed=1');
        $this->get($r->json('url'))->assertRedirectContains($r->json('payment_id'));
        $this->get($r->json('url'));
        $this->as($me)->getJson("/api/v1/payments/{$r->json('payment_id')}")->assertJsonPath('status', 'paid');
        $this->assertSame(1, DB::table('subscriptions')->count());
        $this->as($me)->getJson('/api/v1/me')->assertJsonPath('subscription.tier', 'elite');
    }

    public function test_stripe_webhook_needs_a_valid_signature(): void
    {
        config(['noble.payments.gateway' => 'stripe', 'noble.payments.stripe' => ['secret' => 'sk', 'webhook_secret' => 'whsec']]);
        Http::fake(['api.stripe.com/*' => Http::response(['id' => 'cs_1', 'url' => 'https://checkout.stripe.com/x'])]);
        $me = $this->member();
        $this->as($me)->postJson('/api/v1/checkout', ['plan' => 'premium_1'])->assertJsonPath('url', 'https://checkout.stripe.com/x');
        Http::assertSent(fn ($r) => $r['line_items'][0]['price_data']['unit_amount'] == 1490);
        $body = json_encode(['type' => 'checkout.session.completed', 'data' => ['object' => ['id' => 'cs_1', 'payment_status' => 'paid']]]);
        $hook = fn ($sig) => $this->call('POST', '/api/v1/payments/callback/stripe', [], [], [], ['HTTP_STRIPE_SIGNATURE' => $sig, 'CONTENT_TYPE' => 'application/json'], $body);
        $t = time();
        $hook("t=$t,v1=".hash_hmac('sha256', "$t.$body", 'wrong'))->assertStatus(400);
        $this->assertSame('pending', Payment::first()->status);
        $hook("t=$t,v1=".hash_hmac('sha256', "$t.$body", 'whsec'))->assertOk();
        $this->assertSame('paid', Payment::first()->status);
        $this->get('/api/v1/payments/callback/fake?ref=cs_1')->assertStatus(404);
    }

    public function test_zarinpal_is_asked_before_anything_is_opened(): void
    {
        config(['noble.payments.gateway' => 'zarinpal', 'noble.payments.currency' => 'IRR']);
        Http::fake(['*request.json' => Http::response(['data' => ['code' => 100, 'authority' => 'A1']]), '*verify.json' => Http::sequence()->push(['data' => [], 'errors' => ['code' => -51]])->push(['data' => ['code' => 100]])]);
        $this->as($this->member())->postJson('/api/v1/checkout', ['plan' => 'premium_1'])->assertOk();
        $this->get('/api/v1/payments/callback/zarinpal?Authority=A1&Status=OK')->assertRedirectContains('failed=1');
        $this->get('/api/v1/payments/callback/zarinpal?Authority=A1&Status=OK')->assertRedirectContains('payment=');
        $this->assertSame(1, DB::table('subscriptions')->count());
    }

    public function test_production_refuses_unsafe_settings(): void
    {
        $this->app['env'] = 'production';
        $this->expectExceptionMessage('Refusing to run in production');
        (new AppServiceProvider($this->app))->boot();
    }

    public function test_prune_removes_old_selfies(): void
    {
        $me = $this->member();
        $this->as($me)->postJson('/api/v1/verification/start');
        $this->as($me)->post('/api/v1/verification/selfie', ['selfie' => $this->picture()], ['Accept' => 'application/json'])->assertStatus(201);
        $this->travel(15)->days();
        $this->artisan('noble:prune')->assertOk();
        Storage::disk('media')->assertMissing("selfies/{$me->id}");
    }
}
