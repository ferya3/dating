<?php

namespace Tests\Feature;

use App\Modules\Matching\Calculator;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class MatchingTest extends TestCase
{
    private function sees($me): array
    {
        return array_column($this->as($me)->getJson('/api/v1/discover')->assertOk()->json('people'), 'id');
    }

    public function test_discovery_respects_both_peoples_limits(): void
    {
        $me = $this->member(['intent' => 'marriage'], ['age_min' => 25, 'age_max' => 40, 'max_distance_km' => 200]);
        $fits = $this->man(['intent' => 'serious']);
        $this->man(['intent' => 'dating']);                                       // goal leads elsewhere
        $this->man([], [], ['birth_date' => now()->subYears(50)]);                 // too old for me
        $this->man([], ['age_min' => 35]);                                         // I am too young for him
        $this->man(['city_id' => 'berlin']);                                       // too far
        $this->man([], ['seeking' => 'men']);
        $this->man(['hidden' => true]);
        $this->man([], [], ['status' => 'limited']);
        $this->man([], ['only_verified' => true]);                                 // I am not verified
        $this->man([], ['dealbreakers' => (object) ['smoking' => ['never']]]);     // I have not said
        $this->man()->photos()->update(['status' => 'pending']);
        $this->assertSame([$fits->id], $this->sees($me));
    }

    public function test_dealbreakers_filter_before_scoring(): void
    {
        $me = $this->member([], ['dealbreakers' => (object) ['children' => ['want', 'none']]]);
        $yes = $this->man(['children' => 'want']);
        $this->man(['children' => 'dontwant']);
        $this->man(['children' => null]);
        $this->assertSame([$yes->id], $this->sees($me));
    }

    public function test_blocked_hidden_contacts_and_incognito_members_do_not_appear(): void
    {
        $me = $this->member();
        [$blocked, $known, $incognito] = [$this->man(), $this->man(), $this->man(['incognito' => true])];
        $this->as($me)->postJson('/api/v1/blocks', ['user_id' => $blocked->id])->assertNoContent();
        $this->as($me)->postJson('/api/v1/hidden-contacts', ['identifier' => $known->phone])->assertOk();
        $this->assertSame([], $this->sees($me));
        $this->assertNotContains($me->id, $this->sees($blocked));
        $this->assertNotContains($me->id, $this->sees($known));
        $this->as($me)->getJson("/api/v1/people/{$incognito->id}")->assertStatus(404);
        $this->as($me)->postJson('/api/v1/likes', ['user_id' => $known->id, 'kind' => 'like'])->assertStatus(404);
        $this->as($incognito)->postJson('/api/v1/likes', ['user_id' => $me->id, 'kind' => 'like'])->assertOk();
        $this->assertSame([$incognito->id], $this->sees($me));
    }

    public function test_cards_do_not_leak_private_facts(): void
    {
        $him = $this->man(['private_photos' => true, 'city_id' => 'karaj']);
        $card = $this->as($this->member())->getJson('/api/v1/discover')->json('people.0');
        $this->assertSame($him->id, $card['id']);
        $this->assertStringContainsString('/blur?', $card['photos'][0]);
        $this->assertSame(0, $card['distance_km'] % 10);
        foreach (['birth_date', 'phone', 'email', 'seeking', 'last_active_at', 'lat', 'km'] as $secret) {
            $this->assertArrayNotHasKey($secret, $card);
        }
    }

    public function test_score_uses_the_weights_and_ignores_what_is_unknown(): void
    {
        $a = ['intent' => 'marriage', 'interests' => ['tea', 'poetry', 'music'], 'answers' => ['family' => 5, 'faith' => 3, 'career' => 4, 'social' => 2], 'lat' => 50.0, 'lng' => 8.0,
            'smoking' => 'never', 'children' => 'want', 'education' => 'master', 'age' => 30, 'age_min' => 25, 'age_max' => 35];
        $calc = new Calculator;
        $this->assertSame(100, $calc->score($a, $a)['score']);
        $b = [...$a, 'intent' => 'serious', 'interests' => ['tea'], 'answers' => ['family' => 1, 'faith' => 3, 'career' => 4, 'social' => 2], 'children' => 'dontwant'];
        $r = $calc->score($a, $b);
        $this->assertSame($r, $calc->score($b, $a));
        $this->assertSame(['goals' => 75, 'interests' => 33, 'values' => 75, 'distance' => 100, 'lifestyle' => 67, 'age' => 100], $r['parts']);
        $this->assertSame((int) round((25 * 75 + 20 * 100 / 3 + 20 * 75 + 15 * 100 + 10 * 200 / 3 + 10 * 100) / 100), $r['score']);
        $empty = $calc->score($a, [...$a, 'interests' => [], 'answers' => []]);
        $this->assertSame([null, null, 100], [$empty['parts']['interests'], $empty['parts']['values'], $empty['score']]);
    }

    public function test_saved_scores_are_renewed_when_someone_changes(): void
    {
        [$me, $him] = [$this->member(), $this->man()];
        $before = $this->as($me)->getJson("/api/v1/compatibility/{$him->id}")->json('score');
        $this->travel(1)->minutes();
        foreach ([[$me, 5], [$him, 1]] as [$u, $v]) {
            $this->as($u)->putJson('/api/v1/answers', ['answers' => array_fill_keys(array_keys(config('catalog.questions')), $v)])->assertNoContent();
        }
        $this->travel(1)->minutes();
        $this->assertLessThan($before, $this->as($me)->getJson("/api/v1/compatibility/{$him->id}")->json('score'));
        $this->assertSame(1, DB::table('compatibility_scores')->count());
    }

    public function test_free_limits_and_what_a_subscription_opens(): void
    {
        config(['noble.tiers.free.likes_per_day' => 1]);
        $me = $this->member();
        [$a, $b, $c] = [$this->man(), $this->man(), $this->man()];
        $like = fn ($to, $kind = 'like') => $this->as($me)->postJson('/api/v1/likes', ['user_id' => $to->id, 'kind' => $kind]);
        $like($a)->assertOk()->assertJsonPath('likes_left', 0);
        $like($b)->assertStatus(402)->assertJsonPath('code', 'like_limit');
        $like($b, 'pass')->assertOk();
        $this->as($me)->postJson('/api/v1/likes/rewind')->assertStatus(402);
        $two = ['age_min' => 18, 'age_max' => 60, 'only_verified' => true, 'dealbreakers' => ['smoking' => ['never']]];
        $this->as($me)->putJson('/api/v1/preferences', $two)->assertStatus(402);
        $this->as($me)->getJson("/api/v1/compatibility/{$c->id}")->assertJsonPath('parts', null);

        $this->subscribe($me);
        $this->as($me)->postJson('/api/v1/likes/rewind')->assertOk()->assertJsonPath('person.id', $b->id);
        $like($b)->assertOk()->assertJsonPath('likes_left', null);
        $this->as($me)->putJson('/api/v1/preferences', $two)->assertOk();
        $this->assertIsArray($this->as($me)->getJson("/api/v1/compatibility/{$c->id}")->json('parts'));
        $this->travel(32)->days();
        $this->as($me)->getJson('/api/v1/me')->assertJsonPath('subscription.tier', 'free');
    }

    public function test_free_members_see_one_liker_a_day(): void
    {
        $me = $this->member();
        $men = [$this->man(), $this->man(), $this->man()];
        foreach ($men as $m) {
            $this->as($m)->postJson('/api/v1/likes', ['user_id' => $me->id, 'kind' => 'like', 'note' => 'سلام'])->assertOk();
        }
        $r = $this->as($me)->getJson('/api/v1/likes')->assertJsonPath('total', 3)->assertJsonCount(1, 'people');
        $this->as($me)->postJson('/api/v1/likes', ['user_id' => $r->json('people.0.id'), 'kind' => 'pass'])->assertOk();
        $this->as($me)->getJson('/api/v1/likes')->assertJsonPath('total', 2)->assertJsonCount(0, 'people');
        $this->subscribe($me);
        $this->as($me)->getJson('/api/v1/likes')->assertJsonCount(2, 'people')->assertJsonPath('people.0.note', 'سلام');
    }

    public function test_paid_priority_changes_order_but_not_the_score(): void
    {
        $me = $this->member();
        [$plain, $elite] = [$this->man(), $this->man()];
        $before = collect($this->as($me)->getJson('/api/v1/discover')->json('people'))->pluck('compatibility.score', 'id');
        $this->subscribe($elite, 'elite');
        $after = $this->as($me)->getJson('/api/v1/discover')->json('people');
        $this->assertSame($elite->id, $after[0]['id']);
        $this->assertEquals($before->sortKeys()->all(), collect($after)->pluck('compatibility.score', 'id')->sortKeys()->all());
    }

    public function test_discovery_can_be_ordered(): void
    {
        $me = $this->member();
        $far = $this->man(['city_id' => 'tabriz']);
        $loved = $this->man(['city_id' => 'qom']);
        $near = $this->man(['city_id' => 'karaj']);
        foreach ([$far, $loved, $near] as $age => $u) {
            $u->forceFill(['created_at' => now()->subDays($age)])->save();
        }
        $this->as($this->member())->postJson('/api/v1/likes', ['user_id' => $loved->id, 'kind' => 'like'])->assertOk();
        $order = fn ($sort) => array_column($this->as($me)->getJson("/api/v1/discover?sort=$sort")->assertOk()->json('people'), 'id');
        $this->assertSame([$far->id, $loved->id, $near->id], $order('new'));
        $this->assertSame([$near->id, $loved->id, $far->id], $order('nearby'));
        $this->assertSame($loved->id, $order('popular')[0]);
        $this->as($me)->getJson('/api/v1/discover?sort=rich')->assertStatus(422);
    }

    public function test_search_filters(): void
    {
        $me = $this->member();
        $north = $this->man(['city_id' => 'babol']);
        $tall = $this->man(['height' => 190, 'city_id' => 'karaj']);
        $this->man(['height' => 170]);
        $this->as($me)->getJson('/api/v1/search?height_min=180')->assertOk()->assertJsonCount(1, 'people')->assertJsonPath('people.0.id', $tall->id);
        $this->as($me)->getJson('/api/v1/search?city_id=karaj')->assertJsonCount(1, 'people');
        $this->as($me)->getJson('/api/v1/search?province=mazandaran')->assertJsonCount(1, 'people')->assertJsonPath('people.0.id', $north->id);
        // The province kept for discovery narrows discovery, not search.
        $wish = ['age_min' => 18, 'age_max' => 99, 'max_distance_km' => null, 'only_verified' => false, 'dealbreakers' => (object) []];
        $this->as($me)->putJson('/api/v1/preferences', [...$wish, 'province' => 'alborz'])->assertOk()->assertJsonPath('province', 'alborz');
        $this->as($me)->getJson('/api/v1/discover')->assertJsonCount(1, 'people')->assertJsonPath('people.0.id', $tall->id);
        $this->as($me)->getJson('/api/v1/search?province=tehran')->assertJsonCount(1, 'people');
        $this->as($me)->putJson('/api/v1/preferences', $wish)->assertOk()->assertJsonPath('province', 'alborz'); // older apps do not send it
        $this->as($me)->putJson('/api/v1/preferences', [...$wish, 'province' => 'nowhere'])->assertStatus(422);
        $this->as($me)->getJson('/api/v1/search?height_min=180&verified=1')->assertStatus(402);
    }

    public function test_news_carries_dates_every_client_can_read_and_can_be_marked_seen(): void
    {
        [$me, $him] = [$this->member(), $this->man()];
        $this->match($me, $him);
        $news = $this->as($me)->getJson('/api/v1/notifications')->assertOk()->json('0');
        $this->assertSame('match', $news['type']);
        $this->assertMatchesRegularExpression('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d+Z$/', $news['created_at']);
        $this->as($me)->postJson('/api/v1/notifications/read')->assertNoContent();
        $this->assertNotNull($this->as($me)->getJson('/api/v1/notifications')->json('0.read_at'));
    }
}
