<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Prospect extends Model
{
    public const STATUS_NEW = 'NEW';
    public const STATUS_CONTACTED = 'CONTACTED';
    public const STATUS_ACTIVE = 'ACTIVE';
    public const STATUS_CONVERTED = 'CONVERTED';
    public const STATUS_LOST = 'LOST';

    protected $fillable = [
        'live_id',
        'external_id',
        'name',
        'platform',
        'country',
        'language',
        'status',
        'notes',
    ];

    public function live(): BelongsTo
    {
        return $this->belongsTo(Live::class);
    }

    public function conversation(): HasOne
    {
        return $this->hasOne(Conversation::class);
    }
}
