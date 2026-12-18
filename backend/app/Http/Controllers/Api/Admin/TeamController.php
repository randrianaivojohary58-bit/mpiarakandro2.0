<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Team;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class TeamController extends Controller
{
    /**
     * Liste des équipes.
     */
    public function index()
    {
        $teams = Team::withCount(['mailingAgents', 'goldCallers'])
            ->orderBy('name')
            ->get();

        return response()->json([
            'teams' => $teams,
        ]);
    }

    /**
     * Création d'une équipe.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'code' => ['required', 'string', 'max:50', 'alpha_dash', 'unique:teams,code'],
            'description' => ['nullable', 'string', 'max:1000'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $team = Team::create($validated);

        return response()->json([
            'message' => 'Équipe créée avec succès.',
            'team' => $team,
        ], 201);
    }

    /**
     * Détails d'une équipe.
     */
    public function show(Team $team)
    {
        return response()->json([
            'team' => $team->loadCount(['mailingAgents', 'goldCallers']),
        ]);
    }

    /**
     * Modification d'une équipe.
     */
    public function update(Request $request, Team $team)
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'code' => [
                'sometimes',
                'required',
                'string',
                'max:50',
                'alpha_dash',
                Rule::unique('teams', 'code')->ignore($team->id),
            ],
            'description' => ['nullable', 'string', 'max:1000'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $team->update($validated);

        return response()->json([
            'message' => 'Équipe modifiée avec succès.',
            'team' => $team->fresh(),
        ]);
    }

    /**
     * Activation ou désactivation d'une équipe.
     */
    public function destroy(Team $team)
    {
        $team->update([
            'is_active' => false,
        ]);

        return response()->json([
            'message' => 'Équipe désactivée avec succès.',
        ]);
    }
}
