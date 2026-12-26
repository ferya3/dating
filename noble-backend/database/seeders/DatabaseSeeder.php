<?php

namespace Database\Seeders;

use App\Modules\Profiles\Photo;
use App\Modules\Users\User;
use App\Shared\Identifier;
use App\Shared\Images;
use Illuminate\Database\Seeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

/** Twelve invented people for trying the app. Their pictures are generated silhouettes, not photos of anyone. */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        abort_if(app()->isProduction(), 1, 'Demo people do not belong in production.');
        $people = [
            ['نیکا', 'woman', 'marriage', 'frankfurt', 27, 'معمار داخلی', ['painting', 'travel', 'music', 'tea', 'books'], 'خانه برای من نور است و سکوت صبح.', ['home', 'جایی که کتابخانه‌اش از تلویزیونش بزرگ‌تر باشد.']],
            ['ترانه', 'woman', 'serious', 'berlin', 29, 'پزشک', ['running', 'cinema', 'cooking', 'podcast'], 'شیفت‌های بلند، آخر هفته‌های آرام.', ['food', 'قرمه‌سبزی، با صبر و حوصله.']],
            ['الهه', 'woman', 'dating', 'tehran', 25, 'عکاس', ['photo', 'camping', 'music', 'cats'], 'دنیا را از پشت لنز بهتر می‌فهمم.', ['trip', 'سه روز در کویر مصر، بدون آنتن.']],
            ['مهسا', 'woman', 'marriage', 'tehran', 31, 'وکیل', ['poetry', 'history', 'theatre', 'tea'], 'جدی در کار، شوخ در خانه.', ['verse', 'هرگز نمیرد آنکه دلش زنده شد به عشق.']],
            ['روژان', 'woman', 'serious', 'vienna', 28, 'نوازنده‌ی ویولن', ['instrument', 'concert', 'cafe', 'travel'], 'بیشتر حرف‌هایم را با ساز می‌زنم.', ['first', 'قدم زدن بعد از یک کنسرت کوچک.']],
            ['سارا', 'woman', 'friendship', 'hamburg', 26, 'طراح محصول', ['tech', 'cycling', 'boardgame', 'dogs'], 'تازه به این شهر آمده‌ام.', ['learn', 'آلمانی را بدون ترجمه‌ی ذهنی حرف بزنم.']],
            ['آرمان', 'man', 'marriage', 'frankfurt', 32, 'مهندس عمران', ['hiking', 'music', 'travel', 'cooking', 'tea'], 'اهل برنامه‌ریزی‌ام، ولی بهترین سفرهایم بی‌برنامه بوده.', ['green', 'حرفش با کارش یکی باشد.']],
            ['کیان', 'man', 'serious', 'berlin', 30, 'پژوهشگر', ['books', 'astronomy', 'chess', 'running'], 'صبح‌ها آزمایشگاه، شب‌ها ستاره‌ها.', ['laugh', 'اشتباه‌های خودم، البته یک هفته بعد.']],
            ['بردیا', 'man', 'dating', 'tehran', 28, 'آشپز', ['cooking', 'cafe', 'football', 'series'], 'رستوران کوچکی دارم با شش میز.', ['food', 'هر چه از بازار صبح تازه رسیده باشد.']],
            ['سهراب', 'man', 'marriage', 'tehran', 35, 'استاد دانشگاه', ['poetry', 'history', 'hiking', 'theatre'], 'هنوز هم نامه می‌نویسم.', ['friday', 'کوه، نان تازه و خواب بعدازظهر.']],
            ['یاشار', 'man', 'serious', 'cologne', 33, 'خلبان', ['travel', 'photo', 'swimming', 'languages'], 'بین دو پرواز، دنبال یک قهوه‌ی خوبم.', ['trip', 'ایسلند در زمستان.']],
            ['رادین', 'man', 'friendship', 'munich', 27, 'توسعه‌دهنده', ['gaming', 'tech', 'cycling', 'podcast'], 'کم‌حرفم تا وقتی بحث بازی پیش بیاید.', ['proud', 'اولین بازی‌ام را خودم منتشر کردم.']],
        ];
        mt_srand(7);
        foreach ($people as $i => [$name, $gender, $intent, $city, $age, $job, $interests, $bio, $prompt]) {
            $id = Identifier::parseOrFail('0900000'.str_pad((string) ($i + 1), 4, '0', STR_PAD_LEFT));
            $user = User::create(['phone' => $id->value, 'phone_hash' => $id->hash(), 'birth_date' => now()->subYears($age)->subDays(40 + $i * 9), 'last_active_at' => now()->subHours($i * 5)]);
            $user->profile()->create(['name' => $name, 'gender' => $gender, 'intent' => $intent, 'city_id' => $city, 'bio' => $bio, 'job' => $job, 'height' => $gender === 'woman' ? 160 + $i * 2 : 172 + $i,
                'education' => ['bachelor', 'master', 'doctorate'][$i % 3], 'smoking' => ['never', 'never', 'sometimes'][$i % 3], 'marital' => 'single', 'children' => ['want', 'none'][$i % 2],
                'prompts' => [['id' => $prompt[0], 'answer' => $prompt[1]]], 'private_photos' => $i === 4, 'verified_at' => $i % 3 === 2 ? null : now()]);
            $user->preference()->create(['seeking' => $gender === 'woman' ? 'men' : 'women', 'age_min' => 22, 'age_max' => 42]);
            DB::table('profile_interests')->insert(array_map(fn ($x) => ['user_id' => $user->id, 'interest_id' => $x], $interests));
            DB::table('user_answers')->insert(array_map(fn ($q) => ['user_id' => $user->id, 'question_id' => $q, 'value' => mt_rand(2, 5)], array_keys(config('catalog.questions'))));
            foreach (glob(__DIR__.'/demo/'.str_pad((string) ($i + 1), 2, '0', STR_PAD_LEFT).'-*.jpg') as $position => $file) {
                $image = Images::decode(new UploadedFile($file, basename($file), 'image/jpeg', null, true));
                /** @var Photo $photo */
                $photo = $user->photos()->create(['position' => $position, 'status' => 'approved']);
                Images::disk()->put($photo->path('full'), Images::jpeg($image, 1440));
                Images::disk()->put($photo->path('thumb'), Images::jpeg($image, 320));
                Images::disk()->put($photo->path('blur'), Images::blurred($image));
            }
        }
        $this->command?->info('12 demo people ready: phones 09000000001 to 09000000012. Codes are written to the log.');
    }
}
