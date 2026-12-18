<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Call extends Model
{
    public const STATUS_IN_PROGRESS = 'IN_PROGRESS';
    public const STATUS_ENDED       = 'ENDED';

    protected $fillable = [
        'live_id', 'prospect_id', 'gold_caller_id',
        'started_at', 'ended_at', 'duration_seconds',
        'mic_on', 'camera_on', 'status',
    ];

    protected function casts(): array
    {
        return [
            'started_at' => 'datetime',
            'ended_at'   => 'datetime',
            'mic_on'     => 'boolean',
            'camera_on'  => 'boolean',
        ];
    }

    public function live(): BelongsTo
    {
        return $this->belongsTo(Live::class);
    }

    public function prospect(): BelongsTo
    {
        return $this->belongsTo(Prospect::class);
    }

    public function goldCaller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'gold_caller_id');
    }
}
