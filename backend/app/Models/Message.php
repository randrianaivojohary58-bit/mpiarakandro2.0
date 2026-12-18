<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Message extends Model
{
    public const TYPE_TEXT   = 'TEXT';
    public const TYPE_SYSTEM = 'SYSTEM';

    public const SENDER_AGENT    = 'AGENT';
    public const SENDER_PROSPECT = 'PROSPECT';
    public const SENDER_SYSTEM   = 'SYSTEM';

    protected $fillable = [
        'conversation_id',
        'user_id',
        'content',
        'type',
        'sender_type',
        'sent_at',
    ];

    protected function casts(): array
    {
        return [
            'sent_at' => 'datetime',
        ];
    }

    public function conversation(): BelongsTo
    {
        return $this->belongsTo(Conversation::class);
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}