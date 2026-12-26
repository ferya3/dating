<?php

namespace Tests\Feature;

use App\Modules\Notifications\UserEvent;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

class MessagingTest extends TestCase
{
    public function test_likes_become_a_conversation_with_their_notes(): void
    {
        [$me, $him] = [$this->member(), $this->man()];
        $this->as($him)->postJson('/api/v1/likes', ['user_id' => $me->id, 'kind' => 'like', 'note' => 'کجا کوه می‌روی؟'])->assertOk()->assertJsonPath('match', null);
        $id = $this->as($me)->postJson('/api/v1/likes', ['user_id' => $him->id, 'kind' => 'like', 'note' => 'سلام'])->json('match.conversation_id');
        $r = $this->as($me)->getJson("/api/v1/conversations/$id/messages")->assertOk();
        $this->assertSame([['سلام', true], ['کجا کوه می‌روی؟', false]], array_map(fn ($m) => [$m['body'], $m['mine']], $r->json('messages')));
        $this->assertStringNotContainsString('سلام', DB::table('messages')->pluck('body')->join(''));
    }

    public function test_only_the_two_people_can_read_or_write(): void
    {
        [$me, $him, $stranger] = [$this->member(), $this->man(), $this->man()];
        $id = $this->match($me, $him);
        foreach (['getJson' => 'messages', 'postJson' => 'read', 'deleteJson' => ''] as $method => $path) {
            $this->as($stranger)->$method("/api/v1/conversations/$id/$path")->assertStatus(404);
        }
        $this->as($stranger)->postJson("/api/v1/conversations/$id/messages", ['body' => 'x', 'client_id' => fake()->uuid()])->assertStatus(404);
    }

    public function test_retries_do_not_duplicate_and_events_carry_no_text(): void
    {
        Event::fake([UserEvent::class]);
        [$me, $him] = [$this->member(), $this->man()];
        $id = $this->match($me, $him);
        $body = ['body' => 'یک متن خصوصی', 'client_id' => fake()->uuid()];
        $first = $this->as($me)->postJson("/api/v1/conversations/$id/messages", $body)->assertStatus(201)->json('id');
        $this->as($me)->postJson("/api/v1/conversations/$id/messages", $body)->assertStatus(201)->assertJsonPath('id', $first);
        $sent = Event::dispatched(UserEvent::class, fn ($e) => $e->broadcastAs() === 'message')->values();
        $this->assertCount(1, $sent);
        $this->assertSame(['conversation_id' => $id], $sent[0][0]->broadcastWith());
        $this->assertSame("private-user.{$him->id}", $sent[0][0]->broadcastOn()->name);
    }

    public function test_money_talk_asks_first_and_warns_the_other_side(): void
    {
        [$me, $him] = [$this->member(), $this->man()];
        $id = $this->match($me, $him);
        $m = ['body' => 'یه مبلغ کارت به کارت کن', 'client_id' => fake()->uuid()];
        $this->as($him)->postJson("/api/v1/conversations/$id/messages", $m)->assertStatus(409)->assertJsonPath('code', 'confirm');
        $this->as($him)->postJson("/api/v1/conversations/$id/messages", [...$m, 'confirmed' => true])->assertStatus(201)->assertJsonPath('flags', []);
        $this->as($me)->getJson("/api/v1/conversations/$id/messages")->assertJsonPath('messages.0.flags', ['money']);
    }

    public function test_images_need_two_sided_talk_and_a_signed_link(): void
    {
        [$me, $him] = [$this->member(), $this->man()];
        $id = $this->match($me, $him);
        $send = fn ($u) => $this->as($u)->post("/api/v1/conversations/$id/images", ['image' => $this->picture(), 'client_id' => fake()->uuid()], ['Accept' => 'application/json']);
        $send($him)->assertStatus(422)->assertJsonPath('code', 'too_early');
        foreach ([$me, $him] as $u) {
            $this->as($u)->postJson("/api/v1/conversations/$id/messages", ['body' => 'سلام', 'client_id' => fake()->uuid()])->assertStatus(201);
        }
        $url = $send($him)->assertStatus(201)->json('image');
        $this->get($url)->assertOk();
        $this->get(strtok($url, '?'))->assertStatus(403);
    }

    public function test_read_receipts_work_both_ways_or_not_at_all(): void
    {
        [$me, $him] = [$this->member(), $this->man()];
        $id = $this->match($me, $him);
        $this->as($me)->postJson("/api/v1/conversations/$id/messages", ['body' => 'سلام', 'client_id' => fake()->uuid()]);
        $this->as($him)->postJson("/api/v1/conversations/$id/read")->assertNoContent();
        $this->as($me)->getJson("/api/v1/conversations/$id/messages")->assertJsonPath('messages.0.read', true);
        $this->as($me)->putJson('/api/v1/privacy', ['read_receipts' => false])->assertOk();
        $this->as($me)->getJson("/api/v1/conversations/$id/messages")->assertJsonPath('messages.0.read', false);
    }

    public function test_channel_belongs_to_its_owner(): void
    {
        [$me, $him] = [$this->member(), $this->man()];
        config(['broadcasting.default' => 'reverb', 'broadcasting.connections.reverb' => ['driver' => 'reverb', 'key' => 'k', 'secret' => 's', 'app_id' => 'a', 'options' => []]]);
        require base_path('routes/channels.php');
        $auth = fn ($id) => $this->as($me)->postJson('/api/v1/broadcasting/auth', ['socket_id' => '1.1', 'channel_name' => "private-user.$id"]);
        $auth($me->id)->assertOk()->assertJsonStructure(['auth']);
        $auth($him->id)->assertStatus(403);
    }

    private function write($from, $to, string $body = 'سلام', array $more = [])
    {
        return $this->as($from)->postJson("/api/v1/people/{$to->id}/messages", ['body' => $body, 'client_id' => fake()->uuid(), ...$more]);
    }

    public function test_anyone_visible_can_be_written_to_without_a_like(): void
    {
        Event::fake([UserEvent::class]);
        [$me, $him] = [$this->member(), $this->man()];
        $id = $this->write($me, $him)->assertStatus(201)->assertJsonPath('message.body', 'سلام')->json('conversation_id');
        Event::assertDispatched(UserEvent::class, fn ($e) => $e->broadcastAs() === 'message' && $e->broadcastOn()->name === "private-user.{$him->id}");
        $this->as($him)->getJson('/api/v1/conversations')->assertJsonPath('0.id', $id)->assertJsonPath('0.unread', 1);
        // The answer, and even a second "first" message, land in the same conversation.
        $this->as($him)->postJson("/api/v1/conversations/$id/messages", ['body' => 'سلام!', 'client_id' => fake()->uuid()])->assertStatus(201);
        $this->write($him, $me)->assertStatus(201)->assertJsonPath('conversation_id', $id);
        $this->assertSame([], $this->as($me)->getJson('/api/v1/discover')->json('people'));
    }

    public function test_one_message_until_it_is_answered(): void
    {
        [$me, $him] = [$this->member(), $this->man()];
        $say = fn ($u, $id, $body = 'سلام', $client = null) => $this->as($u)->postJson("/api/v1/conversations/$id/messages", ['body' => $body, 'client_id' => $client ?? fake()->uuid()]);
        $id = $this->write($me, $him, 'سلام', ['client_id' => $first = fake()->uuid()])->json('conversation_id');
        $say($me, $id)->assertStatus(422)->assertJsonPath('code', 'waiting');
        $say($me, $id, 'سلام', $first)->assertStatus(201); // a retry is still welcome
        $this->as($me)->getJson("/api/v1/conversations/$id/messages")->assertJsonPath('waiting', true)->assertJsonCount(1, 'messages');
        $this->as($him)->getJson("/api/v1/conversations/$id/messages")->assertJsonPath('waiting', false);
        $say($him, $id)->assertStatus(201);
        $this->as($me)->getJson("/api/v1/conversations/$id/messages")->assertJsonPath('waiting', false);
        $say($me, $id)->assertStatus(201);
        $say($me, $id)->assertStatus(201);
    }

    public function test_a_retried_first_message_is_one_message(): void
    {
        [$me, $him] = [$this->member(), $this->man()];
        $again = ['client_id' => fake()->uuid()];
        $first = $this->write($me, $him, 'سلام', $again)->json('message.id');
        $this->write($me, $him, 'سلام', $again)->assertStatus(201)->assertJsonPath('message.id', $first);
        $this->assertSame(1, DB::table('messages')->count());
    }

    public function test_a_message_alone_does_not_uncover_private_photos(): void
    {
        [$me, $him] = [$this->member(), $this->man(['private_photos' => true])];
        $id = $this->write($me, $him)->json('conversation_id');
        $this->as($me)->getJson('/api/v1/conversations')->assertJsonPath('0.person.blurred', true);
        $this->as($me)->getJson("/api/v1/people/{$him->id}")->assertJsonPath('blurred', true);
        // Liking each other does, and keeps the conversation they have.
        $this->assertSame($id, $this->match($me, $him));
        $this->as($me)->getJson('/api/v1/conversations')->assertJsonPath('0.person.blurred', false);
        $this->as($me)->getJson("/api/v1/people/{$him->id}")->assertJsonPath('blurred', false);
    }

    public function test_first_messages_have_limits(): void
    {
        config(['noble.new_conversations_per_day' => 2]);
        $me = $this->member();
        [$blocked, $hidden, $a, $b, $c] = [$this->man(), $this->man(['hidden' => true]), $this->man(), $this->man(), $this->man()];
        $this->as($blocked)->postJson('/api/v1/blocks', ['user_id' => $me->id])->assertNoContent();
        $this->write($me, $blocked)->assertStatus(404);
        $this->write($me, $hidden)->assertStatus(404);
        $this->write($me, $a, 'یه مبلغ کارت به کارت کن')->assertStatus(409)->assertJsonPath('code', 'confirm');
        $this->assertSame(0, DB::table('conversations')->count());
        $id = $this->write($me, $a)->json('conversation_id');
        $this->write($me, $b)->assertStatus(201);
        $this->write($me, $c)->assertStatus(422)->assertJsonPath('code', 'too_many_new');
        $this->write($me, $a)->assertStatus(422)->assertJsonPath('code', 'waiting'); // not a new one, but not answered yet
        $this->as($a)->deleteJson("/api/v1/conversations/$id")->assertNoContent();
        $this->write($me, $a)->assertStatus(409)->assertJsonPath('code', 'ended');
        $c->update(['status' => 'limited']);
        $this->write($c, $me)->assertStatus(422)->assertJsonPath('code', 'limited');
    }
}
