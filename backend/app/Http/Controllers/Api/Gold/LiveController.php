<?php

namespace App\Http\Controllers\Api\Gold;

use App\Http\Controllers\Controller;
use App\Models\Live;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class LiveController extends Controller
{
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

    public function index(Request $request)
    {
        $team = $this->getActiveTeam($request);

        $lives = Live::where('gold_caller_id', $request->user()->id)
            ->where('team_id', $team->id)
            ->withCount('prospects')
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['lives' => $lives]);
    }

    public function store(Request $request)
    {
        $team = $this->getActiveTeam($request);

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'platform' => ['nullable', 'string', 'max:100'],
        ]);

        $live = DB::transaction(function () use ($request, $team, $validated) {
            return Live::create([
                'team_id' => $team->id,
                'gold_caller_id' => $request->user()->id,
                'title' => $validated['title'],
                'platform' => $validated['platform'] ?? 'LIVE_CREATORS',
                'status' => Live::STATUS_PLANNED,
            ]);
        });

        return response()->json([
            'message' => 'Live créé avec succès.',
            'live' => $live,
        ], 201);
    }

    public function show(Request $request, int $id)
    {
        $team = $this->getActiveTeam($request);

        $live = Live::where('id', $id)
            ->where('gold_caller_id', $request->user()->id)
            ->where('team_id', $team->id)
            ->withCount('prospects')
            ->firstOrFail();

        return response()->json(['live' => $live]);
    }

    public function start(Request $request, int $id)
    {
        $team = $this->getActiveTeam($request);

        $live = Live::where('id', $id)
            ->where('gold_caller_id', $request->user()->id)
            ->where('team_id', $team->id)
            ->firstOrFail();

        // Refuse uniquement si le live est DÉJÀ en cours
        if ($live->status === Live::STATUS_LIVE) {
            return response()->json([
                'message' => 'Ce Live est déjà en cours.',
            ], 422);
        }

        // Refuse si le live est annulé
        if ($live->status === Live::STATUS_CANCELLED) {
            return response()->json([
                'message' => 'Impossible de démarrer un Live annulé.',
            ], 422);
        }

        // Accepte PLANNED et COMPLETED (redémarrage)
        $live->update([
            'status'     => Live::STATUS_LIVE,
            'started_at' => now(),
            'ended_at'   => null,
        ]);

        return response()->json([
            'message' => 'Live démarré avec succès.',
            'live'    => $live->fresh(),
        ]);
    }

    public function finish(Request $request, int $id)
    {
        $team = $this->getActiveTeam($request);

        $live = Live::where('id', $id)
            ->where('gold_caller_id', $request->user()->id)
            ->where('team_id', $team->id)
            ->firstOrFail();

        if ($live->status !== Live::STATUS_LIVE) {
            return response()->json([
                'message' => 'Seul un Live en cours peut être terminé.',
            ], 422);
        }

        // Termine tous les appels en cours pour ce live
        \App\Models\Call::where('live_id', $live->id)
            ->where('status', \App\Models\Call::STATUS_IN_PROGRESS)
            ->each(function ($call) {
                $d = $call->started_at ? now()->diffInSeconds($call->started_at) : 0;
                $call->update([
                    'ended_at'         => now(),
                    'duration_seconds' => $d,
                    'status'           => \App\Models\Call::STATUS_ENDED,
                ]);
            });

        $live->update([
            'status'   => Live::STATUS_COMPLETED,
            'ended_at' => now(),
        ]);

        return response()->json([
            'message' => 'Live terminé avec succès.',
            'live'    => $live->fresh(),
        ]);
    }
}