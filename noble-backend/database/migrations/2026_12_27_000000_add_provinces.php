<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cities', fn (Blueprint $t) => $t->string('province')->default('abroad')->index());
        DB::table('cities')->upsert(collect(config('catalog.cities'))->map(fn ($c, $id) => ['id' => $id, 'label' => $c[0], 'lat' => $c[1], 'lng' => $c[2], 'province' => $c[3]])->values()->all(),
            ['id'], ['label', 'lat', 'lng', 'province']);
        // Whom I want to see; null is everywhere.
        Schema::table('preferences', fn (Blueprint $t) => $t->string('province')->nullable());
    }

    public function down(): void
    {
        Schema::table('preferences', fn (Blueprint $t) => $t->dropColumn('province'));
        Schema::table('cities', fn (Blueprint $t) => $t->dropColumn('province'));
    }
};
