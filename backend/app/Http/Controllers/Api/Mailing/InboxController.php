<?php

namespace App\Http\Controllers\Api\Mailing;

use App\Http\Controllers\Controller;
use App\Models\Conversation;
use App\Models\Message;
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

    /**
     * Statistiques de performance de l'agent Mailing connecté.
     *
     * Barème :
     *   30 messages (ou réponses) = 1,5 point   →   1 message = 0,05 point
     * Couleur :
     *   < 1,5 pt     → rouge
     *   1,5 à 5      → vert
     *   5 à 10       → violet
     *   >= 10        → gold
     */
    public function stats(Request $request)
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

        $prospectIds = Prospect::whereHas('live', function ($q) use ($team) {
            $q->where('team_id', $team->id);
        })->pluck('id');

        // --- Compteurs bruts ---
        $relancesFaites = Message::where('sender_type', 'AGENT')
            ->where('user_id', $user->id)
            ->whereHas('conversation', function ($q) use ($prospectIds) {
                $q->whereIn('prospect_id', $prospectIds);
            })
            ->distinct('conversation_id')
            ->count('conversation_id');

        $conversationsCount = Conversation::whereIn('prospect_id', $prospectIds)
            ->whereHas('messages')
            ->count();

        $ventes = Prospect::whereIn('id', $prospectIds)
            ->where('status', Prospect::STATUS_CONVERTED)
            ->count();

        $prospectsTraites = Conversation::whereIn('prospect_id', $prospectIds)
            ->whereHas('messages')
            ->distinct('prospect_id')
            ->count('prospect_id');

        // --- Conversion en points : 30 messages = 1,5 pt → 1 msg = 0,05 pt ---
        $POINTS_PER_MESSAGE = 1.5 / 30; // = 0.05
        $POINTS_PER_VENTE   = 1.0;      // 1 vente = 1 pt (modifiable)

        $relancesPoints = round($relancesFaites    * $POINTS_PER_MESSAGE, 2);
        $convPoints     = round($conversationsCount * $POINTS_PER_MESSAGE, 2);
        $ventesPoints   = round($ventes * $POINTS_PER_VENTE, 2);
        $traitesPoints  = round($prospectsTraites * $POINTS_PER_MESSAGE, 2);

        $colorFor = function (float $pts): string {
            if ($pts < 1.5) return 'rouge';
            if ($pts < 5)   return 'vert';
            if ($pts < 10)  return 'violet';
            return 'gold';
        };

        return response()->json([
            'team' => [
                'id'   => $team->id,
                'name' => $team->name,
            ],
            'total_prospects' => $prospectIds->count(),
            'stats' => [
                'relances_faites'   => [
                    'value'  => $relancesPoints,
                    'raw'    => $relancesFaites,
                    'points' => $relancesPoints,
                    'color'  => $colorFor($relancesPoints),
                ],
                'conversations'     => [
                    'value'  => $convPoints,
                    'raw'    => $conversationsCount,
                    'points' => $convPoints,
                    'color'  => $colorFor($convPoints),
                ],
                'ventes'            => [
                    'value'  => $ventesPoints,
                    'raw'    => $ventes,
                    'points' => $ventesPoints,
                    'color'  => $colorFor($ventesPoints),
                ],
                'prospects_traites' => [
                    'value'  => $traitesPoints,
                    'raw'    => $prospectsTraites,
                    'points' => $traitesPoints,
                    'color'  => $colorFor($traitesPoints),
                ],
            ],
        ]);
    }
}