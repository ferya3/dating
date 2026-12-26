<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Anyone may write first. Whether both have liked each other is now a fact of its own: it is what uncovers private photos. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('matches', fn (Blueprint $t) => $t->boolean('mutual')->default(true));
        // Who wrote first without a match; counted, so that one account cannot write to everybody.
        Schema::table('conversations', function (Blueprint $t) {
            $t->foreignUuid('started_by')->nullable()->constrained('users')->nullOnDelete();
            $t->index(['started_by', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::table('conversations', fn (Blueprint $t) => $t->dropConstrainedForeignId('started_by'));
        Schema::table('matches', fn (Blueprint $t) => $t->dropColumn('mutual'));
    }
};
