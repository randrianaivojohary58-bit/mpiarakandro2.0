<?php

namespace App\Http\Controllers\Api\Mailing;

use App\Http\Controllers\Controller;
use App\Models\Prospect;
use Illuminate\Http\Request;

class InboxController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();

        $teams = $user->teams()
            ->where('is_active', true)
            ->get();

        if ($teams->count() !== 1) {
            return response()->json([
                'message' => 'Votre compte doit être rattaché à une seule équipe active.',
            ], 403);
        }

        $team = $teams->first();

        $prospects = Prospect::whereHas('live', function ($query) use ($team) {
            $query->where('team_id', $team->id);
        })
            ->with([
                'live:id,title,gold_caller_id,team_id',
                'live.goldCaller:id,name',
                'conversation' => function ($query) {
                    $query->with([
                        'messages' => function ($messageQuery) {
                            $messageQuery
                                ->with('author:id,name')
                                ->orderByDesc('sent_at')
                                ->limit(1);
                        },
                    ]);
                },
            ])
            ->orderByDesc('created_at')
            ->get();

        return response()->json([
            'team' => [
                'id' => $team->id,
                'name' => $team->name,
            ],
            'total_prospects' => $prospects->count(),
            'prospects' => $prospects,
        ]);
    }
}
