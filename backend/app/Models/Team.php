<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Team extends Model
{
    protected $fillable = [
        'name',
        'code',
        'description',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'team_members')
            ->withTimestamps();
    }

    public function mailingAgents(): BelongsToMany
    {
        return $this->users()
            ->where('role', User::ROLE_MAILING);
    }

    public function goldCallers(): BelongsToMany
    {
        return $this->users()
            ->where('role', User::ROLE_GOLD);
    }
}
