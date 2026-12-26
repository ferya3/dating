<?php

use App\Modules\Authentication\AuthController;
use App\Modules\Discovery\DiscoveryController;
use App\Modules\Matching\LikeController;
use App\Modules\Messaging\ConversationController;
use App\Modules\Moderation\AdminController;
use App\Modules\Moderation\SafetyController;
use App\Modules\Notifications\NotificationController;
use App\Modules\Payments\PaymentController;
use App\Modules\Profiles\ProfileController;
use App\Modules\Stories\StoryController;
use App\Modules\Subscriptions\SubscriptionController;
use App\Modules\Users\AccountController;
use App\Modules\Verification\VerificationController;
use App\Shared\CatalogController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('catalog', CatalogController::class);
    Route::post('auth/code', [AuthController::class, 'requestCode'])->middleware('throttle:30,1');
    Route::post('auth/verify', [AuthController::class, 'verify'])->middleware('throttle:30,1');
    Route::post('admin/login', [AdminController::class, 'login'])->middleware('throttle:panel');
    Route::match(['get', 'post'], 'payments/callback/{gateway}', [PaymentController::class, 'callback'])->name('payments.callback');

    Route::middleware('signed:relative')->group(function () {
        Route::get('media/photos/{photo}/{variant}', [ProfileController::class, 'media'])->whereUuid('photo')->name('media.photo');
        Route::get('media/stories/{story}', [StoryController::class, 'media'])->whereUuid('story')->name('media.story');
        Route::get('media/messages/{message}', [ConversationController::class, 'media'])->whereNumber('message')->name('media.message');
    });

    Route::middleware(['auth:sanctum', 'member', 'throttle:api'])->group(function () {
        Route::post('broadcasting/auth', fn (Request $r) => Broadcast::auth($r));
        Route::post('auth/logout', [AuthController::class, 'logout']);
        Route::get('devices', [AuthController::class, 'devices']);
        Route::delete('devices/{id}', [AuthController::class, 'revoke'])->whereNumber('id');
        Route::get('me', [AccountController::class, 'show']);
        Route::get('me/export', [AccountController::class, 'export'])->middleware('throttle:5,60');
        Route::delete('me', [AccountController::class, 'destroy']);
        Route::put('profile', [ProfileController::class, 'save']);
        Route::get('plans', [SubscriptionController::class, 'plans']);

        Route::middleware('member:profile')->group(function () {
            Route::put('preferences', [ProfileController::class, 'preferences']);
            Route::put('privacy', [ProfileController::class, 'privacy']);
            Route::put('answers', [ProfileController::class, 'answers']);
            Route::post('photos', [ProfileController::class, 'addPhoto'])->middleware('throttle:uploads');
            Route::delete('photos/{id}', [ProfileController::class, 'deletePhoto'])->whereUuid('id');
            Route::post('photos/{id}/main', [ProfileController::class, 'mainPhoto'])->whereUuid('id');

            Route::get('stories', [StoryController::class, 'index']);
            Route::post('stories', [StoryController::class, 'store'])->middleware('throttle:uploads');
            Route::post('stories/{id}/seen', [StoryController::class, 'seen'])->whereUuid('id');
            Route::delete('stories/{id}', [StoryController::class, 'destroy'])->whereUuid('id');

            Route::get('discover', [DiscoveryController::class, 'discover']);
            Route::get('search', [DiscoveryController::class, 'search']);
            Route::get('compatibility', [DiscoveryController::class, 'picks']);
            Route::get('compatibility/{id}', [DiscoveryController::class, 'compatibility'])->whereUuid('id');
            Route::get('people/{id}', [DiscoveryController::class, 'person'])->whereUuid('id');

            Route::post('likes', [LikeController::class, 'store']);
            Route::post('likes/rewind', [LikeController::class, 'rewind']);
            Route::get('likes', [LikeController::class, 'received']);

            Route::post('people/{id}/messages', [ConversationController::class, 'write'])->whereUuid('id')->middleware('throttle:messages');
            Route::get('conversations', [ConversationController::class, 'index']);
            Route::prefix('conversations/{id}')->whereUuid('id')->group(function () {
                Route::get('messages', [ConversationController::class, 'messages']);
                Route::post('messages', [ConversationController::class, 'send'])->middleware('throttle:messages');
                Route::post('images', [ConversationController::class, 'image'])->middleware('throttle:uploads');
                Route::post('read', [ConversationController::class, 'read']);
                Route::post('typing', [ConversationController::class, 'typing']);
                Route::delete('/', [ConversationController::class, 'end']);
            });

            Route::post('checkout', [PaymentController::class, 'checkout'])->middleware('throttle:20,60');
            Route::get('payments/{id}', [PaymentController::class, 'show'])->whereUuid('id');

            Route::post('verification/start', [VerificationController::class, 'start'])->middleware('throttle:10,60');
            Route::post('verification/selfie', [VerificationController::class, 'submit'])->middleware('throttle:uploads');

            Route::get('blocks', [SafetyController::class, 'blocks']);
            Route::post('blocks', [SafetyController::class, 'block']);
            Route::delete('blocks/{id}', [SafetyController::class, 'unblock'])->whereUuid('id');
            Route::post('reports', [SafetyController::class, 'report'])->middleware('throttle:20,60');
            Route::get('hidden-contacts', [SafetyController::class, 'hiddenContacts']);
            Route::post('hidden-contacts', [SafetyController::class, 'hideFrom']);
            Route::delete('hidden-contacts/{id}', [SafetyController::class, 'unhide'])->whereNumber('id');

            Route::get('notifications', [NotificationController::class, 'index']);
            Route::post('notifications/read', [NotificationController::class, 'read']);
        });

        Route::prefix('admin')->middleware('staff')->group(function () {
            Route::post('logout', [AdminController::class, 'logout']);
            Route::get('stats', [AdminController::class, 'stats']);
            Route::get('photos', [AdminController::class, 'photos']);
            Route::post('photos/{photo}', [AdminController::class, 'decidePhoto'])->whereUuid('photo');
            Route::get('stories', [AdminController::class, 'stories']);
            Route::post('stories/{story}', [AdminController::class, 'decideStory'])->whereUuid('story');
            Route::get('verifications', [AdminController::class, 'verifications']);
            Route::post('verifications/{id}', [AdminController::class, 'decideVerification'])->whereUuid('id');
            Route::get('reports', [AdminController::class, 'reports']);
            Route::post('reports/{report}', [AdminController::class, 'decideReport'])->whereUuid('report');
            Route::get('members', [AdminController::class, 'find']);
            Route::post('members/{user}/status', [AdminController::class, 'setStatus'])->whereUuid('user');
            Route::get('actions', [AdminController::class, 'actions']);
        });
    });
});
