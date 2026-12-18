<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Live extends Model
{
    public const STATUS_PLANNED = 'PLANNED';
    public const STATUS_LIVE = 'LIVE';
    public const STATUS_COMPLETED = 'COMPLETED';
    public const STATUS_CANCELLED = 'CANCELLED';

    protected $fillable = [
        'team_id',
        'gold_caller_id',
        'title',
        'platform',
        'started_at',
        'ended_at',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'started_at' => 'datetime',
            'ended_at' => 'datetime',
        ];
    }

    public function team(): BelongsTo
    {
        return $this->belongsTo(Team::class);
    }

    public function goldCaller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'gold_caller_id');
    }

    public function prospects(): HasMany
    {
        return $this->hasMany(Prospect::class);
    }
}
