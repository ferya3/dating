<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement('create extension if not exists postgis');

        // ---- reference data
        Schema::create('cities', function (Blueprint $t) {
            $t->string('id')->primary();
            $t->string('label');
            $t->double('lat');
            $t->double('lng');
        });
        DB::statement('alter table cities add column point geography(point, 4326) generated always as (st_setsrid(st_makepoint(lng, lat), 4326)::geography) stored');
        Schema::create('interests', function (Blueprint $t) {
            $t->string('id')->primary();
            $t->string('label');
        });
        Schema::create('questions', function (Blueprint $t) {
            $t->string('id')->primary();
            $t->string('dimension');
            $t->string('body');
            $t->unsignedSmallInteger('position');
        });

        // ---- people
        Schema::create('users', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->text('phone')->nullable();       // encrypted
            $t->string('phone_hash', 64)->nullable()->unique();
            $t->text('email')->nullable();       // encrypted
            $t->string('email_hash', 64)->nullable()->unique();
            $t->date('birth_date')->nullable();
            $t->date('underage_until')->nullable();
            $t->string('role')->default('member');
            // limited: out of discovery until a moderator has looked at the reports
            $t->string('status')->default('active')->index();
            $t->text('totp_secret')->nullable(); // encrypted
            $t->bigInteger('totp_last_step')->default(0);
            $t->unsignedInteger('warnings')->default(0);
            $t->timestampTz('traits_changed_at')->useCurrent(); // older compatibility scores are stale
            $t->timestampTz('last_active_at')->useCurrent()->index();
            $t->timestampsTz();
        });
        Schema::create('personal_access_tokens', function (Blueprint $t) {
            $t->id();
            $t->uuidMorphs('tokenable');
            $t->text('name');
            $t->string('token', 64)->unique();
            $t->text('abilities')->nullable();
            $t->timestampTz('last_used_at')->nullable();
            $t->timestampTz('expires_at')->nullable()->index();
            $t->timestampTz('admin_until')->nullable();
            $t->timestampsTz();
        });
        Schema::create('one_time_codes', function (Blueprint $t) {
            $t->string('identifier_hash', 64)->primary();
            $t->string('code_hash', 64);
            $t->unsignedSmallInteger('attempts')->default(0);
            $t->timestampTz('expires_at');
        });
        Schema::create('consents', function (Blueprint $t) {
            $t->id();
            $t->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $t->string('purpose');
            $t->string('version');
            $t->timestampTz('granted_at');
            $t->timestampTz('withdrawn_at')->nullable();
        });
        Schema::create('profiles', function (Blueprint $t) {
            $t->foreignUuid('user_id')->primary()->constrained()->cascadeOnDelete();
            $t->string('name', 30);
            $t->string('gender');
            $t->string('intent');
            $t->string('city_id');
            $t->foreign('city_id')->references('id')->on('cities');
            $t->text('bio')->default('');
            $t->unsignedSmallInteger('height')->nullable();
            $t->string('education')->nullable();
            $t->string('job', 60)->default('');
            $t->string('smoking')->nullable();
            $t->string('marital')->nullable();
            $t->string('children')->nullable();
            $t->jsonb('prompts')->default('[]');
            $t->boolean('hidden')->default(false);
            $t->boolean('incognito')->default(false);
            $t->boolean('private_photos')->default(false);
            $t->boolean('show_active')->default(true);
            $t->boolean('read_receipts')->default(true);
            $t->timestampTz('verified_at')->nullable();
            $t->timestampsTz();
            $t->index(['gender', 'intent']);
        });
        Schema::create('profile_interests', function (Blueprint $t) {
            $t->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $t->string('interest_id');
            $t->foreign('interest_id')->references('id')->on('interests')->cascadeOnDelete();
            $t->primary(['user_id', 'interest_id']);
        });
        Schema::create('profile_photos', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $t->unsignedSmallInteger('position'); // 0 is the main photo
            $t->string('status')->default('pending')->index();
            $t->timestampsTz();
            $t->index(['user_id', 'position']);
        });
        Schema::create('preferences', function (Blueprint $t) {
            $t->foreignUuid('user_id')->primary()->constrained()->cascadeOnDelete();
            $t->string('seeking');
            $t->unsignedSmallInteger('age_min')->default(18);
            $t->unsignedSmallInteger('age_max')->default(99);
            $t->unsignedInteger('max_distance_km')->nullable();
            $t->boolean('only_verified')->default(false);
            // {"smoking": ["never", ...]}: accepted answers. Applied before any scoring, in both directions.
            $t->jsonb('dealbreakers')->default('{}');
            $t->timestampsTz();
        });
        Schema::create('user_answers', function (Blueprint $t) {
            $t->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $t->string('question_id');
            $t->foreign('question_id')->references('id')->on('questions')->cascadeOnDelete();
            $t->unsignedSmallInteger('value');
            $t->primary(['user_id', 'question_id']);
        });

        // ---- matching and messages
        Schema::create('likes', function (Blueprint $t) {
            $t->foreignUuid('from_id')->constrained('users')->cascadeOnDelete();
            $t->foreignUuid('to_id')->constrained('users')->cascadeOnDelete();
            $t->string('kind'); // like | pass
            $t->text('note')->nullable(); // encrypted
            $t->timestampTz('created_at', 6)->useCurrent(); // rewind needs the order of quick swipes
            $t->primary(['from_id', 'to_id']);
            $t->index(['to_id', 'kind']);
        });
        Schema::create('matches', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->foreignUuid('user_a')->constrained('users')->cascadeOnDelete();
            $t->foreignUuid('user_b')->index()->constrained('users')->cascadeOnDelete();
            $t->timestampTz('ended_at')->nullable();
            $t->timestampsTz();
            $t->unique(['user_a', 'user_b']);
        });
        DB::statement('alter table matches add constraint matches_ordered check (user_a < user_b)');
        Schema::create('compatibility_scores', function (Blueprint $t) {
            $t->foreignUuid('user_a')->constrained('users')->cascadeOnDelete();
            $t->foreignUuid('user_b')->index()->constrained('users')->cascadeOnDelete();
            $t->unsignedSmallInteger('score');
            $t->jsonb('parts');
            $t->timestampTz('computed_at');
            $t->primary(['user_a', 'user_b']);
        });
        Schema::create('conversations', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->foreignUuid('match_id')->unique()->constrained('matches')->cascadeOnDelete();
            $t->timestampsTz();
        });
        Schema::create('messages', function (Blueprint $t) {
            $t->id();
            $t->foreignUuid('conversation_id')->constrained()->cascadeOnDelete();
            $t->foreignUuid('sender_id')->constrained('users')->cascadeOnDelete();
            $t->uuid('client_id');
            $t->text('body'); // encrypted
            $t->string('file')->nullable();
            $t->jsonb('flags')->default('[]');
            $t->timestampTz('read_at')->nullable();
            $t->timestampTz('created_at')->useCurrent();
            $t->unique(['sender_id', 'client_id']);
            $t->index(['conversation_id', 'id']);
        });

        // ---- money
        Schema::create('subscriptions', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $t->string('tier');
            $t->timestampTz('starts_at');
            $t->timestampTz('ends_at');
            $t->timestampsTz();
            $t->index(['user_id', 'ends_at']);
        });
        Schema::create('payments', function (Blueprint $t) {
            $t->uuid('id')->primary();
            // Bookkeeping must survive account deletion, so the row stays and only loses its owner.
            $t->foreignUuid('user_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignUuid('subscription_id')->nullable()->constrained()->nullOnDelete();
            $t->string('plan');
            $t->string('gateway');
            $t->string('gateway_ref')->nullable()->unique();
            $t->unsignedBigInteger('amount');
            $t->string('currency', 3);
            $t->string('status')->default('pending')->index();
            $t->timestampTz('paid_at')->nullable();
            $t->timestampsTz();
        });

        // ---- trust and safety
        Schema::create('verifications', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->foreignUuid('user_id')->unique()->constrained()->cascadeOnDelete();
            $t->string('pose');
            $t->boolean('submitted')->default(false);
            $t->timestampsTz();
        });
        Schema::create('blocks', function (Blueprint $t) {
            $t->foreignUuid('blocker_id')->constrained('users')->cascadeOnDelete();
            $t->foreignUuid('blocked_id')->index()->constrained('users')->cascadeOnDelete();
            $t->timestampTz('created_at')->useCurrent();
            $t->primary(['blocker_id', 'blocked_id']);
        });
        Schema::create('hidden_contacts', function (Blueprint $t) {
            $t->id();
            $t->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $t->string('identifier_hash', 64)->index();
            $t->string('hint');
            $t->unique(['user_id', 'identifier_hash']);
        });
        Schema::create('banned_identifiers', function (Blueprint $t) {
            $t->string('identifier_hash', 64)->primary();
            $t->timestampTz('created_at')->useCurrent();
        });
        Schema::create('reports', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->foreignUuid('reporter_id')->nullable()->constrained('users')->nullOnDelete();
            $t->foreignUuid('reported_id')->nullable()->constrained('users')->nullOnDelete();
            // Outlives the account: deleting it does not make a report go away.
            $t->jsonb('reported_hashes');
            $t->string('category');
            $t->text('details')->default('');   // encrypted
            $t->text('evidence')->nullable();   // encrypted
            $t->string('status')->default('open')->index();
            $t->timestampTz('resolved_at')->nullable();
            $t->timestampsTz();
        });
        Schema::create('notifications', function (Blueprint $t) {
            $t->id();
            $t->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $t->string('type');
            $t->jsonb('data')->default('{}');
            $t->timestampTz('read_at')->nullable();
            $t->timestampTz('created_at')->useCurrent();
            $t->index(['user_id', 'id']);
        });
        Schema::create('admin_actions', function (Blueprint $t) {
            $t->id();
            $t->uuid('admin_id')->nullable();
            $t->string('action');
            $t->string('subject')->default('');
            $t->timestampTz('created_at')->useCurrent();
        });
        Schema::create('audit_logs', function (Blueprint $t) {
            $t->id();
            $t->uuid('user_id')->nullable()->index();
            $t->string('event');
            $t->jsonb('data')->default('{}');
            $t->timestampTz('created_at')->useCurrent();
        });

        foreach (config('catalog.cities') as $id => [$label, $lat, $lng]) {
            DB::table('cities')->insert(compact('id', 'label', 'lat', 'lng'));
        }
        foreach (config('catalog.interests') as $id => $label) {
            DB::table('interests')->insert(compact('id', 'label'));
        }
        foreach (array_keys(config('catalog.questions')) as $position => $id) {
            [$dimension, $body] = config("catalog.questions.$id");
            DB::table('questions')->insert(compact('id', 'dimension', 'body', 'position'));
        }
    }

    public function down(): void
    {
        foreach (['audit_logs', 'admin_actions', 'notifications', 'reports', 'banned_identifiers', 'hidden_contacts', 'blocks', 'verifications', 'payments', 'subscriptions',
            'messages', 'conversations', 'compatibility_scores', 'matches', 'likes', 'user_answers', 'preferences', 'profile_photos', 'profile_interests', 'profiles',
            'consents', 'one_time_codes', 'personal_access_tokens', 'users', 'questions', 'interests', 'cities'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
