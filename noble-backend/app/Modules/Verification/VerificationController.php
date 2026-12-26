<?php

namespace App\Modules\Verification;

use App\Shared\ApiError;
use App\Shared\Images;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * A selfie in a pose chosen by chance, compared with the profile photos by a person. The pose and the short time limit
 * are what shows it was taken now. It is not automatic liveness detection.
 */
class VerificationController
{
    public function start(Request $request)
    {
        $user = $request->user();
        if ($user->profile->verified_at) {
            throw new ApiError(409, 'verified', 'هویتت قبلاً تأیید شده.');
        }
        if (DB::table('verifications')->where(['user_id' => $user->id, 'submitted' => true])->exists()) {
            throw new ApiError(409, 'pending', 'سلفی‌ات در حال بررسی است.');
        }
        $pose = array_rand(config('catalog.poses'));
        DB::table('verifications')->upsert(['id' => (string) Str::uuid(), 'user_id' => $user->id, 'pose' => $pose, 'submitted' => false, 'created_at' => now(), 'updated_at' => now()], 'user_id');

        return ['pose' => $pose, 'text' => config("catalog.poses.$pose"), 'minutes' => 10];
    }

    public function submit(Request $request)
    {
        $request->validate(['selfie' => 'required|file|max:12288']);
        $user = $request->user();
        $image = Images::jpeg(Images::decode($request->file('selfie'), 300), 1200);
        $ok = DB::table('verifications')->where(['user_id' => $user->id, 'submitted' => false])->where('created_at', '>', now()->subMinutes(10))->update(['submitted' => true, 'updated_at' => now()]);
        if (! $ok) {
            throw new ApiError(409, 'expired', 'وقت این حالت گذشت. از اول شروع کن.');
        }
        Images::disk()->put("selfies/{$user->id}", Crypt::encryptString($image));

        return response()->json(['status' => 'pending'], 201);
    }
}
