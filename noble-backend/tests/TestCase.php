<?php

namespace Tests;

use App\Modules\Subscriptions\SubscriptionController;
use App\Modules\Users\User;
use App\Shared\Identifier;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

abstract class TestCase extends BaseTestCase
{
    use RefreshDatabase;

    private int $n = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        Storage::fake('media');
    }

    /** A complete member with an approved photo. */
    protected function member(array $profile = [], array $preference = [], array $user = [], array $interests = []): User
    {
        $id = Identifier::parseOrFail('0912'.str_pad((string) ++$this->n, 7, '0', STR_PAD_LEFT));
        $u = User::create([...['phone' => $id->value, 'phone_hash' => $id->hash(), 'birth_date' => now()->subYears(30)], ...$user]);
        $gender = $profile['gender'] ?? 'woman';
        $u->profile()->create([...['name' => "عضو {$this->n}", 'gender' => $gender, 'intent' => 'serious', 'city_id' => 'tehran', 'prompts' => []], ...$profile]);
        $u->preference()->create([...['seeking' => $gender === 'woman' ? 'men' : 'women'], ...$preference]);
        $u->photos()->create(['position' => 0, 'status' => 'approved']);
        DB::table('profile_interests')->insert(array_map(fn ($i) => ['user_id' => $u->id, 'interest_id' => $i], $interests));

        return $u->fresh();
    }

    protected function man(array $profile = [], array $preference = [], array $user = []): User
    {
        return $this->member(['gender' => 'man', ...$profile], $preference, $user);
    }

    /** Signs in with a real token, as clients do. */
    protected function as(User $user): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($user->createToken('test', ['*'], now()->addDay())->plainTextToken);
    }

    /** @return string conversation id */
    protected function match(User $a, User $b): string
    {
        $this->as($a)->postJson('/api/v1/likes', ['user_id' => $b->id, 'kind' => 'like'])->assertOk();

        return $this->as($b)->postJson('/api/v1/likes', ['user_id' => $a->id, 'kind' => 'like'])->assertOk()->json('match.conversation_id');
    }

    protected function subscribe(User $user, string $tier = 'premium'): void
    {
        SubscriptionController::extend($user->id, $tier, 1);
    }

    protected function picture(int $w = 600, int $h = 800): UploadedFile
    {
        return UploadedFile::fake()->image('p.jpg', $w, $h);
    }
}
