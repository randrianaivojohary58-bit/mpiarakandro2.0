<?php

namespace App\Http\Controllers\Api\Gold;

use App\Http\Controllers\Controller;
use App\Models\Live;
use App\Models\Prospect;
use Illuminate\Http\Request;

class ProspectController extends Controller
{
    public function store(Request $request, int $liveId)
    {
        $user = $request->user();

        $live = Live::where('id', $liveId)
            ->where('gold_caller_id', $user->id)
            ->firstOrFail();

        if ($live->status === Live::STATUS_CANCELLED) {
            return response()->json([
                'message' => 'Impossible d’ajouter un prospect à un Live annulé.',
            ], 422);
        }

        $validated = $request->validate([
            'external_id' => ['nullable', 'string', 'max:255'],
            'name' => ['required', 'string', 'max:255'],
            'country' => ['nullable', 'string', 'max:100'],
            'language' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string'],
        ]);

        $prospect = $live->prospects()->create([
            'external_id' => $validated['external_id'] ?? null,
            'name' => $validated['name'],
            'platform' => $live->platform,
            'country' => $validated['country'] ?? null,
            'language' => $validated['language'] ?? null,
            'status' => Prospect::STATUS_NEW,
            'notes' => $validated['notes'] ?? null,
        ]);

        return response()->json([
            'message' => 'Prospect enregistré avec succès.',
            'prospect' => $prospect,
        ], 201);
    }

    public function index(Request $request)
    {
        $prospects = Prospect::whereHas('live', function ($query) use ($request) {
            $query->where('gold_caller_id', $request->user()->id);
        })
            ->with('live:id,title')
            ->orderByDesc('created_at')
            ->get();

        return response()->json([
            'prospects' => $prospects,
        ]);
    }
}
