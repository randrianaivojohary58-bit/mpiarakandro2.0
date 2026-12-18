
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('lives', function (Blueprint $table) {
            $table->id();

            $table->foreignId('team_id')
                ->constrained('teams')
                ->restrictOnDelete();

            $table->foreignId('gold_caller_id')
                ->constrained('users')
                ->restrictOnDelete();

            $table->string('title', 150);
            $table->string('platform', 50)->default('LIVE_CREATORS');

            $table->timestampTz('started_at')->nullable();
            $table->timestampTz('ended_at')->nullable();

            $table->string('status', 20)->default('PLANNED');

            $table->timestamps();

            $table->index(['team_id', 'gold_caller_id']);
            $table->index('status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('lives');
    }
};
