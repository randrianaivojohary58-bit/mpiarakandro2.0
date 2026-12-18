<?php

namespace App\Http\Controllers\Api\Mailing;

use App\Http\Controllers\Controller;
use App\Models\Prospect;
use Illuminate\Http\Request;

class ProspectController extends Controller
{
    /**
     * Vérifier que l'agent appartient à une seule équipe active.
     */
    private function getActiveTeam(Request $request)
    {
        $teams = $request->user()
            ->teams()
            ->where('is_active', true)
            ->get();

        if ($teams->count() !== 1) {
            abort(response()->json([
                'message' => 'Votre compte doit être rattaché à une seule équipe active.',
            ], 403));
        }

        return $teams->first();
    }

    /**
     * Afficher les prospects de l'équipe de l'agent Mailing.
     */
    public function index(Request $request)
    {
        $team = $this->getActiveTeam($request);

        $prospects = Prospect::whereHas('live', function ($query) use ($team) {
            $query->where('team_id', $team->id);
        })
            ->with([
                'live:id,title,team_id,gold_caller_id',
                'live.goldCaller:id,name',
            ])
            ->orderByDesc('created_at')
            ->get();

        return response()->json([
            'team' => [
                'id' => $team->id,
                'name' => $team->name,
            ],
            'prospects' => $prospects,
        ]);
    }

    /**
     * Consulter un prospect appartenant à son équipe.
     */
    public function show(Request $request, int $id)
    {
        $team = $this->getActiveTeam($request);

        $prospect = Prospect::where('id', $id)
            ->whereHas('live', function ($query) use ($team) {
                $query->where('team_id', $team->id);
            })
            ->with([
                'live:id,title,team_id,gold_caller_id',
                'live.goldCaller:id,name',
            ])
            ->firstOrFail();

        return response()->json([
            'prospect' => $prospect,
        ]);
    }
}
