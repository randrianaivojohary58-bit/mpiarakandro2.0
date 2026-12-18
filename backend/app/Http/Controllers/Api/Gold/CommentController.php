<?php

namespace App\Http\Controllers\Api\Gold;

use App\Http\Controllers\Controller;
use App\Models\Comment;
use App\Models\Prospect;
use Illuminate\Http\Request;

class CommentController extends Controller
{
    public function index(Request $request, int $prospectId)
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

        $comments = Comment::where('prospect_id', $prospect->id)
            ->with('author:id,name,role')
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['comments' => $comments]);
    }

    public function store(Request $request, int $prospectId)
    {
        $validated = $request->validate([
            'content' => ['required', 'string', 'max:2000'],
        ]);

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

        $comment = Comment::create([
            'prospect_id' => $prospect->id,
            'user_id'     => $user->id,
            'content'     => $validated['content'],
        ]);

        return response()->json([
            'comment' => $comment->load('author:id,name,role'),
        ], 201);
    }
}