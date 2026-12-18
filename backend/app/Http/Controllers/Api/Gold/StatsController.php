<?php

namespace App\Http\Controllers\Api\Gold;

use App\Http\Controllers\Controller;
use App\Models\Call;
use App\Models\Live;
use App\Models\Message;
use App\Models\Prospect;
use Illuminate\Http\Request;

class StatsController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();

        $teams = $user->teams()->where('is_active', true)->get();
        if ($teams->count() !== 1) {
            return response()->json([
                'message' => 'Votre compte doit être rattaché à une seule équipe active.',
            ], 403);
        }
        $team = $teams->first();

        $live = Live::where('team_id', $team->id)
            ->where('gold_caller_id', $user->id)
            ->where('status', Live::STATUS_LIVE)
            ->latest('started_at')
            ->first();

        $prospectIds = Prospect::whereHas('live', function ($q) use ($team, $user) {
            $q->where('team_id', $team->id)->where('gold_caller_id', $user->id);
        })->pluck('id');

        $totalProspects = $prospectIds->count();

        $repondus = Message::where('sender_type', 'PROSPECT')
            ->whereHas('conversation', fn($q) => $q->whereIn('prospect_id', $prospectIds))
            ->distinct('conversation_id')
            ->count('conversation_id');

        $tauxReponse = $totalProspects > 0
            ? round(($repondus / $totalProspects) * 100)
            : 0;

        $appelsCount    = Call::where('gold_caller_id', $user->id)->count();
        $dureeTotaleSec = (int) Call::where('gold_caller_id', $user->id)->sum('duration_seconds');

        $ventes = Prospect::whereIn('id', $prospectIds)
            ->where('status', Prospect::STATUS_CONVERTED)
            ->count();

        return response()->json([
            'team' => ['id' => $team->id, 'name' => $team->name],
            'live' => $live ? [
                'id'         => $live->id,
                'title'      => $live->title,
                'status'     => $live->status,
                'started_at' => $live->started_at,
            ] : null,
            'stats' => [
                'taux_reponse' => [
                    'value' => $tauxReponse,
                    'unit'  => '%',
                    'color' => $tauxReponse < 30 ? 'rouge' : ($tauxReponse < 70 ? 'vert' : 'gold'),
                ],
                'appels' => [
                    'value' => $appelsCount,
                    'unit'  => '',
                    'color' => $appelsCount < 5 ? 'rouge' : ($appelsCount < 15 ? 'vert' : 'violet'),
                ],
                'duree_totale' => [
                    'value' => $dureeTotaleSec,
                    'unit'  => 'sec',
                    'color' => $dureeTotaleSec < 3600 ? 'rouge' : ($dureeTotaleSec < 7200 ? 'vert' : 'violet'),
                ],
                'ventes' => [
                    'value' => $ventes,
                    'unit'  => '',
                    'color' => $ventes < 2 ? 'rouge' : ($ventes < 5 ? 'vert' : 'gold'),
                ],
            ],
        ]);
    }
}