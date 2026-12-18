<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('prospects', function (Blueprint $table) {
            $table->id();

            $table->foreignId('live_id')
                ->constrained('lives')
                ->restrictOnDelete();

            $table->string('external_id', 150)->nullable();
            $table->string('name', 150);
            $table->string('platform', 50)->default('LIVE_CREATORS');

            $table->string('country', 100)->nullable();
            $table->string('language', 50)->nullable();

            $table->string('status', 30)->default('NEW');

            $table->text('notes')->nullable();

            $table->timestamps();

            $table->index('status');
            $table->index('external_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('prospects');
    }
};