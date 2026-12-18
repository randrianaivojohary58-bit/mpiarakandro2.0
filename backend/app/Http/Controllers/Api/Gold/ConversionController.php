<?php

namespace App\Http\Controllers\Api\Gold;

use App\Http\Controllers\Controller;
use App\Models\Prospect;
use Illuminate\Http\Request;

class ConversionController extends Controller
{
    public function convert(Request $request, int $prospectId)
    {
        $user = $request->user();
        $teams = $user->teams()->where('is_active', true)->get();

        if ($teams->count() !== 1) {
            return response()->json([
                'message' => 'Votre compte doit être rattaché à une seule équipe active.',
            ], 403);
        }
        $team = $teams->first();

        $prospect = Prospect::where('id', $prospectId)
            ->whereHas('live', fn($q) => $q->where('team_id', $team->id))
            ->firstOrFail();

        $prospect->update([
            'status'       => Prospect::STATUS_CONVERTED,
            'converted_at' => now(),
        ]);

        return response()->json(['prospect' => $prospect]);
    }
}