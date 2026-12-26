<?php

namespace App\Modules\Profiles;

use App\Modules\Subscriptions\Tier;
use App\Modules\Users\AccountController;
use App\Shared\ApiError;
use App\Shared\Audit;
use App\Shared\Images;
use App\Shared\Lock;
use App\Shared\Text;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class ProfileController
{
    public function save(Request $request)
    {
        $user = $request->user();
        $new = ! $user->profile;
        $keys = fn (string $group) => Rule::in(array_keys(config("catalog.$group")));
        $in = $request->validate([
            // Fixed after the first save: changing them is how people dodge filters and the age limit.
            'birth_date' => [$new ? 'required' : 'prohibited', 'date_format:Y-m-d', 'after:1920-01-01', 'before:today'],
            'gender' => [$new ? 'required' : 'prohibited', $keys('genders')],
            'consent_terms' => $new ? 'accepted' : 'prohibited',
            'consent_sensitive' => $new ? 'accepted' : 'prohibited',
            'seeking' => ['required', $keys('seeking')], 'intent' => ['required', $keys('intents')], 'city_id' => ['required', $keys('cities')],
            'name' => 'required|string|max:30', 'bio' => 'nullable|string|max:500', 'job' => 'nullable|string|max:60', 'height' => 'nullable|integer|between:120,230',
            'education' => ['nullable', $keys('education')], 'smoking' => ['nullable', $keys('smoking')], 'marital' => ['nullable', $keys('marital')], 'children' => ['nullable', $keys('children')],
            'interests' => 'array|max:10', 'interests.*' => ['distinct', $keys('interests')],
            'prompts' => 'array|max:3', 'prompts.*.id' => ['required', 'distinct', $keys('prompts')], 'prompts.*.answer' => 'required|string|max:200',
        ]);
        if ($new && Carbon::parse($in['birth_date'])->age < 18) {
            // Remembered, so trying again with an older date does not work.
            $user->forceFill(['underage_until' => Carbon::parse($in['birth_date'])->addYears(18)])->save();
            $user->tokens()->delete();
            Audit::log('underage_refused', $user->id);
            throw new ApiError(403, 'underage', 'NOBLE فقط برای افراد ۱۸ سال به بالاست.');
        }
        $texts = ['name' => Text::clean($in['name']), 'bio' => Text::clean($in['bio'] ?? ''), 'job' => Text::clean($in['job'] ?? '')];
        $prompts = array_map(fn ($p) => ['id' => $p['id'], 'answer' => Text::clean($p['answer'])], $in['prompts'] ?? []);
        if (mb_strlen($texts['name']) < 2) {
            throw new ApiError(422, 'bad_name', 'نام باید دست‌کم دو حرف باشد.');
        }
        foreach ([...$texts, ...array_column($prompts, 'answer')] as $text) {
            if (Text::scan($text)) {
                throw new ApiError(422, 'unsafe_text', 'در پروفایل شماره، لینک، آی‌دی، حرف پول یا توهین ننویس.');
            }
        }
        DB::transaction(function () use ($user, $new, $in, $texts, $prompts) {
            Profile::updateOrCreate(['user_id' => $user->id], [
                ...$texts, 'prompts' => $prompts, ...collect($in)->only('gender', 'intent', 'city_id', 'height', 'education', 'smoking', 'marital', 'children')]);
            Preference::updateOrCreate(['user_id' => $user->id], ['seeking' => $in['seeking']]);
            DB::table('profile_interests')->where('user_id', $user->id)->delete();
            DB::table('profile_interests')->insert(array_map(fn ($i) => ['user_id' => $user->id, 'interest_id' => $i], $in['interests'] ?? []));
            if ($new) {
                $user->birth_date = $in['birth_date'];
                foreach (['terms', 'sensitive'] as $purpose) {
                    DB::table('consents')->insert(['user_id' => $user->id, 'purpose' => $purpose, 'version' => config('noble.consent_version'), 'granted_at' => now()]);
                }
            }
            $user->traitsChanged();
        });
        $request->setUserResolver(fn () => $user->fresh());

        return app(AccountController::class)->show($request);
    }

    public function preferences(Request $request)
    {
        $lists = ['smoking', 'marital', 'children', 'education'];
        $in = $request->validate([
            'age_min' => 'required|integer|between:18,99', 'age_max' => 'required|integer|between:18,99|gte:age_min',
            'max_distance_km' => 'nullable|integer|between:10,20000', 'province' => ['sometimes', 'nullable', Rule::in(array_keys(config('catalog.provinces')))], 'only_verified' => 'required|boolean', 'dealbreakers' => 'present|array:'.implode(',', $lists),
            ...collect($lists)->mapWithKeys(fn ($l) => ["dealbreakers.$l" => 'array|min:1', "dealbreakers.$l.*" => [Rule::in(array_keys(config("catalog.$l")))]])->all(),
        ]);
        $user = $request->user();
        $limit = $user->tier()->can('filters');
        $used = count($in['dealbreakers']) + (int) $in['only_verified'];
        if ($limit !== null && $used > $limit) {
            throw Tier::needed('فیلترهای پیشرفته');
        }
        $user->preference->update([...$in, 'dealbreakers' => (object) $in['dealbreakers']]);
        $user->traitsChanged();

        return $user->preference;
    }

    public function privacy(Request $request)
    {
        $in = $request->validate(array_fill_keys(['hidden', 'incognito', 'private_photos', 'show_active', 'read_receipts'], 'sometimes|boolean'));
        $request->user()->profile->update($in);

        return $request->user()->profile;
    }

    public function answers(Request $request)
    {
        $questions = array_keys(config('catalog.questions'));
        $in = $request->validate(['answers' => 'required|array:'.implode(',', $questions), 'answers.*' => 'integer|between:1,5'])['answers'];
        DB::table('user_answers')->upsert(collect($in)->map(fn ($v, $q) => ['user_id' => $request->user()->id, 'question_id' => $q, 'value' => $v])->values()->all(), ['user_id', 'question_id'], ['value']);
        $request->user()->traitsChanged();

        return response()->noContent();
    }

    public function addPhoto(Request $request)
    {
        $request->validate(['photo' => 'required|file|max:12288']);
        $image = Images::decode($request->file('photo'), 400);
        $user = $request->user();
        $photo = DB::transaction(function () use ($user) {
            Lock::on("photos:{$user->id}");
            if ($user->photos()->count() >= config('noble.max_photos')) {
                throw new ApiError(422, 'photo_limit', 'بیشتر از ۶ عکس نمی‌شود گذاشت.');
            }

            return $user->photos()->create(['position' => ($user->photos()->max('position') ?? -1) + 1]);
        });
        try {
            Images::disk()->put($photo->path('full'), Images::jpeg($image, 1440));
            Images::disk()->put($photo->path('thumb'), Images::jpeg($image, 320));
            Images::disk()->put($photo->path('blur'), Images::blurred($image));
        } catch (\Throwable $e) {
            $photo->delete();
            throw $e;
        }

        return response()->json(['id' => $photo->id, 'status' => $photo->status, 'url' => $photo->url('full')], 201);
    }

    public function deletePhoto(Request $request, string $id)
    {
        $photo = $request->user()->photos()->find($id) ?? throw ApiError::notFound();
        $photo->delete();
        Images::disk()->delete($photo->paths());

        return response()->noContent();
    }

    public function mainPhoto(Request $request, string $id)
    {
        $user = $request->user();
        DB::transaction(function () use ($user, $id) {
            Lock::on("photos:{$user->id}");
            $photos = $user->photos()->get();
            $main = $photos->find($id) ?? throw ApiError::notFound();
            foreach ([$main, ...$photos->except([$id])] as $i => $p) {
                $p->update(['position' => $i]);
            }
        });

        return response()->noContent();
    }

    /** Behind a signed link (see Photo::url). A photo refused by a moderator stops working at once. */
    public function media(Photo $photo, string $variant)
    {
        abort_unless(in_array($variant, Photo::VARIANTS, true) && $photo->status !== 'rejected' && Images::disk()->exists($photo->path($variant)), 404);

        return Images::disk()->response($photo->path($variant), null, ['Content-Type' => 'image/jpeg', 'Cache-Control' => 'private, max-age=3600', 'X-Content-Type-Options' => 'nosniff']);
    }
}
