<?php

namespace Tests\Feature;

use App\Modules\Authentication\CodeSender;
use App\Modules\Users\User;
use App\Shared\Identifier;
use App\Shared\Text;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AccountTest extends TestCase
{
    private string $code = '';

    protected function setUp(): void
    {
        parent::setUp();
        $this->mock(CodeSender::class)->shouldReceive('send')->andReturnUsing(function ($to, $code) {
            $this->code = $code;
        });
    }

    private function signIn(string $identifier): string
    {
        $this->postJson('/api/v1/auth/code', compact('identifier'))->assertOk();

        return $this->postJson('/api/v1/auth/verify', ['identifier' => $identifier, 'code' => $this->code, 'device' => 'Pixel'])->assertOk()->json('token');
    }

    private function form(array $over = []): array
    {
        return [...['name' => 'رها', 'birth_date' => '1996-05-04', 'gender' => 'woman', 'seeking' => 'men', 'intent' => 'marriage', 'city_id' => 'frankfurt', 'consent_terms' => true, 'consent_sensitive' => true, 'interests' => ['tea', 'poetry']], ...$over];
    }

    public function test_sign_up_by_phone_and_by_email(): void
    {
        $token = $this->signIn('۰۹۱۲۳۴۵۶۷۸۹');
        $this->withToken($token)->putJson('/api/v1/profile', $this->form())->assertOk()->assertJsonPath('profile.name', 'رها')->assertJsonPath('phone', '+989123456789');
        $this->assertSame(2, DB::table('consents')->count());
        $row = DB::table('users')->first();
        $this->assertStringNotContainsString('9123456789', $row->phone.$row->phone_hash);

        $this->app['auth']->forgetGuards();
        $token = $this->signIn('Someone@Example.com');
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/v1/me')->assertOk()->assertJsonPath('email', 'someone@example.com')->assertJsonPath('profile', null);
        $this->withToken($token)->getJson('/api/v1/discover')->assertStatus(409)->assertJsonPath('code', 'no_profile');
    }

    public function test_a_code_works_once_and_dies_after_five_guesses(): void
    {
        $id = '09123456789';
        $this->postJson('/api/v1/auth/code', ['identifier' => $id])->assertOk();
        $this->postJson('/api/v1/auth/code', ['identifier' => $id])->assertStatus(429);
        $wrong = $this->code === '000000' ? '111111' : '000000';
        foreach (range(1, 5) as $_) {
            $this->postJson('/api/v1/auth/verify', ['identifier' => $id, 'code' => $wrong])->assertStatus(422);
        }
        $this->postJson('/api/v1/auth/verify', ['identifier' => $id, 'code' => $this->code])->assertStatus(422);
        $this->travel(2)->minutes();
        $this->signIn($id);
        $this->postJson('/api/v1/auth/verify', ['identifier' => $id, 'code' => $this->code])->assertStatus(422);
    }

    public function test_minors_are_refused_and_cannot_try_another_date(): void
    {
        $token = $this->signIn('09123456789');
        $this->withToken($token)->putJson('/api/v1/profile', $this->form(['birth_date' => now()->subYears(17)->format('Y-m-d')]))->assertStatus(403)->assertJsonPath('code', 'underage');
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->putJson('/api/v1/profile', $this->form())->assertStatus(401);
        $this->travel(2)->minutes();
        $this->postJson('/api/v1/auth/code', ['identifier' => '09123456789'])->assertOk();
        $this->postJson('/api/v1/auth/verify', ['identifier' => '09123456789', 'code' => $this->code])->assertStatus(403)->assertJsonPath('code', 'underage');
    }

    public function test_profile_needs_consent_and_refuses_contact_details_and_later_birth_date_changes(): void
    {
        $token = $this->signIn('09123456789');
        $this->withToken($token)->putJson('/api/v1/profile', $this->form(['consent_sensitive' => false]))->assertStatus(422);
        $this->withToken($token)->putJson('/api/v1/profile', $this->form(['bio' => 'تلگرام: @raha_1996']))->assertStatus(422)->assertJsonPath('code', 'unsafe_text');
        $this->withToken($token)->putJson('/api/v1/profile', $this->form())->assertOk();
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->putJson('/api/v1/profile', $this->form())->assertStatus(422);
    }

    public function test_photos_lose_their_metadata_and_need_a_signed_link(): void
    {
        $me = $this->member();
        // Same picture with an EXIF block that carries a marker.
        $file = $this->picture();
        $raw = file_get_contents($file->getRealPath());
        $exif = "Exif\0\0SECRET-GPS";
        file_put_contents($file->getRealPath(), substr($raw, 0, 2)."\xFF\xE1".pack('n', strlen($exif) + 2).$exif.substr($raw, 2));
        $url = $this->as($me)->post('/api/v1/photos', ['photo' => $file])->assertStatus(201)->json('url');
        foreach (Storage::disk('media')->allFiles() as $f) {
            $this->assertStringNotContainsString('SECRET-GPS', Storage::disk('media')->get($f));
        }
        $this->get($url)->assertOk()->assertHeader('Content-Type', 'image/jpeg');
        $this->get(str_replace('/full?', '/thumb?', $url))->assertStatus(403);
        $this->get(strtok($url, '?'))->assertStatus(403);
        $this->as($me)->post('/api/v1/photos', ['photo' => UploadedFile::fake()->createWithContent('x.jpg', '<?php echo 1;')])->assertStatus(422);
    }

    public function test_export_and_deletion(): void
    {
        [$me, $him] = [$this->member(), $this->man()];
        $conversation = $this->match($me, $him);
        $this->as($me)->postJson("/api/v1/conversations/$conversation/messages", ['body' => 'سلام', 'client_id' => fake()->uuid()])->assertStatus(201);
        $this->as($me)->getJson('/api/v1/me/export')->assertOk()->assertJsonPath('messages_sent.0.body', 'سلام');
        $this->as($me)->deleteJson('/api/v1/me')->assertStatus(422);
        $this->as($me)->deleteJson('/api/v1/me', ['confirm' => 'delete'])->assertNoContent();
        $this->assertNull(User::find($me->id));
        $this->assertSame(0, DB::table('messages')->count());
        $this->as($him)->getJson('/api/v1/conversations')->assertOk()->assertExactJson([]);
    }

    public function test_devices_can_be_signed_out(): void
    {
        $me = $this->member();
        $other = $me->createToken('Old phone', ['*'], now()->addDay());
        $this->as($me)->getJson('/api/v1/devices')->assertJsonCount(2);
        $this->as($me)->deleteJson("/api/v1/devices/{$other->accessToken->id}")->assertNoContent();
        $this->app['auth']->forgetGuards();
        $this->withToken($other->plainTextToken)->getJson('/api/v1/me')->assertStatus(401);
    }

    public function test_identifiers_and_text_scan(): void
    {
        $this->assertSame('+989121234567', Identifier::parse(' 0098 912-123 4567')->value);
        $this->assertSame('+4915112345678', Identifier::parse('+49 151 12345678')->value);
        $this->assertNull(Identifier::parse('0912'));
        $this->assertNull(Identifier::parse('a@b'));
        $this->assertSame(['money'], Text::scan('شماره کارتم ۶۰۳۷ ۹۹۷۵ ۹۵۹۹ ۴۹۵۲ یا کارت به کارت'));
        $this->assertContains('contact', Text::scan('۰۹۱۲ ۱۲۳ ۴۵ ۶۷'));
        $this->assertSame([], Text::scan('جمعه رفتیم کوه، ساعت ۷ صبح راه افتادیم'));
        $this->assertSame([], Text::scan('آدم وامدار')); // whole words only
    }
}
