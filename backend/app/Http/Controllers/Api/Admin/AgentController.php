<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Team;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AgentController extends Controller
{
    public function index()
    {
        $agents = User::whereIn('role', [
            User::ROLE_MAILING,
            User::ROLE_GOLD,
        ])
            ->with('teams:id,name,code')
            ->orderBy('name')
            ->get();

        return response()->json([
            'agents' => $agents,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'email' => [
                'required',
                'email',
                'max:255',
                'unique:users,email',
            ],
            'password' => ['required', 'string', 'min:8'],
            'role' => [
                'required',
                Rule::in([
                    User::ROLE_MAILING,
                    User::ROLE_GOLD,
                ]),
            ],
            'team_id' => [
                'required',
                Rule::exists('teams', 'id')
                    ->where('is_active', true),
            ],
        ]);

        $team = Team::findOrFail($validated['team_id']);

        $agent = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => $validated['password'],
            'role' => $validated['role'],
            'status' => User::STATUS_ACTIVE,
        ]);

        $agent->teams()->attach($team->id);

        return response()->json([
            'message' => 'Agent créé et affecté à son équipe avec succès.',
            'agent' => $agent->load('teams:id,name,code'),
        ], 201);
    }
}
