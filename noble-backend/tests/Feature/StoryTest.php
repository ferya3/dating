<?php

namespace Tests\Feature;

use App\Modules\Stories\Story;
use App\Modules\Users\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class StoryTest extends TestCase
{
    private function share(User $by, bool $live = true): string
    {
        $id = $this->as($by)->post('/api/v1/stories', ['photo' => $this->picture()], ['Accept' => 'application/json'])->assertStatus(201)->json('id');
        $live && Story::find($id)->update(['published_at' => now()]);

        return $id;
    }

    /** @return list<string> whose stories this person is shown */
    private function authorsFor(User $me): array
    {
        return array_column(array_column($this->as($me)->getJson('/api/v1/stories')->assertOk()->json('people'), 'person'), 'id');
    }

    public function test_a_story_is_reviewed_shown_counted_and_gone_after_a_day(): void
    {
        [$me, $him, $admin] = [$this->member(), $this->man(), $this->member(user: ['role' => 'admin'])];
        $id = $this->share($me, live: false);
        $this->assertSame([], $this->authorsFor($him));
        $this->as($him)->postJson("/api/v1/stories/$id/seen")->assertNotFound();
        $this->as($me)->getJson('/api/v1/stories')->assertJsonPath('mine.0.status', 'pending');

        $token = $admin->createToken('t', ['*'], now()->addDay());
        $token->accessToken->forceFill(['admin_until' => now()->addHour()])->save();
        $this->app['auth']->forgetGuards();
        $this->withToken($token->plainTextToken)->getJson('/api/v1/admin/stories')->assertOk()->assertJsonPath('0.id', $id);
        $this->postJson("/api/v1/admin/stories/$id", ['approve' => true])->assertNoContent();
        $this->postJson("/api/v1/admin/stories/$id", ['approve' => true])->assertNotFound();

        $r = $this->as($him)->getJson('/api/v1/stories')->assertJsonPath('people.0.person.id', $me->id)->assertJsonPath('people.0.seen', false)->json();
        $url = $r['people'][0]['stories'][0]['url'];
        $this->get($url)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
        $this->get(strtok($url, '?'))->assertForbidden();
        $this->as($him)->postJson("/api/v1/stories/$id/seen")->assertNoContent();
        $this->as($him)->postJson("/api/v1/stories/$id/seen")->assertNoContent();
        $this->as($him)->getJson('/api/v1/stories')->assertJsonPath('people.0.seen', true);
        $this->as($me)->getJson('/api/v1/stories')->assertJsonPath('mine.0.status', 'live')->assertJsonPath('mine.0.views', 1);

        $this->travel(25)->hours();
        $this->assertSame([], $this->authorsFor($him));
        $this->artisan('noble:prune')->assertSuccessful();
        $this->assertSame(0, Story::count());
        Storage::disk('media')->assertMissing("stories/$id.jpg");
    }

    public function test_who_sees_a_story(): void
    {
        [$me, $him, $sister] = [$this->member(), $this->man(), $this->member()];
        $id = $this->share($me);
        $this->assertSame([$me->id], $this->authorsFor($him));
        $this->assertSame([], $this->authorsFor($sister)); // would never be suggested to her

        $me->profile->update(['private_photos' => true]);
        $this->assertSame([], $this->authorsFor($him));
        $this->as($him)->postJson("/api/v1/stories/$id/seen")->assertNotFound();
        $conversation = $this->match($me, $him);
        $this->assertSame([$me->id], $this->authorsFor($him));

        $this->as($me)->deleteJson("/api/v1/conversations/$conversation")->assertNoContent();
        $me->profile->update(['private_photos' => false]);
        $this->assertSame([], $this->authorsFor($him));

        $other = $this->man();
        $this->assertSame([$me->id], $this->authorsFor($other));
        $this->as($me)->postJson('/api/v1/blocks', ['user_id' => $other->id])->assertNoContent();
        $this->assertSame([], $this->authorsFor($other));

        $third = $this->man();
        $this->as($third)->postJson('/api/v1/likes', ['user_id' => $me->id, 'kind' => 'pass'])->assertOk();
        $this->assertSame([], $this->authorsFor($third));
    }

    public function test_limits_and_deletion(): void
    {
        [$me, $him] = [$this->member(), $this->man()];
        $id = $this->share($me);
        $this->as($him)->deleteJson("/api/v1/stories/$id")->assertNotFound();
        $this->as($me)->deleteJson("/api/v1/stories/$id")->assertNoContent();
        Storage::disk('media')->assertMissing("stories/$id.jpg");
        for ($i = 0; $i < 10; $i++) {
            $last = $this->share($me);
        }
        $this->as($me)->post('/api/v1/stories', ['photo' => $this->picture()], ['Accept' => 'application/json'])->assertStatus(422)->assertJsonPath('code', 'story_limit');
        $this->as($me)->deleteJson('/api/v1/me', ['confirm' => 'delete'])->assertNoContent();
        $this->assertSame(0, DB::table('stories')->count());
        Storage::disk('media')->assertMissing("stories/$last.jpg");
    }
}
