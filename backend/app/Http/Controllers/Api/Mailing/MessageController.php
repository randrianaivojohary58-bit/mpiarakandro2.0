<?php

namespace App\Http\Controllers\Api\Mailing;

use App\Http\Controllers\Controller;
use App\Models\Conversation;
use App\Models\Prospect;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class MessageController extends Controller
{
    /**
     * Envoyer un message à un prospect.
     * La conversation est créée uniquement au premier envoi.
     */
    public function store(Request $request, int $prospectId)
    {
        $validated = $request->validate([
            'content' => ['required', 'string', 'max:10000'],
        ]);

        $user = $request->user();

        $team = $user->teams()
            ->where('is_active', true)
            ->first();

        if (!$team || $user->teams()->where('is_active', true)->count() !== 1) {
            return response()->json([
                'message' => 'Votre compte doit être rattaché à une seule équipe active.',
            ], 403);
        }

        $result = DB::transaction(function () use (
            $prospectId,
            $team,
            $user,
            $validated
        ) {
            $prospect = Prospect::where('id', $prospectId)
                ->whereHas('live', function ($query) use ($team) {
                    $query->where('team_id', $team->id);
                })
                ->lockForUpdate()
                ->firstOrFail();

            $conversation = $prospect->conversation()->first();

            $created = false;

            if (!$conversation) {
                $conversation = Conversation::create([
                    'prospect_id' => $prospect->id,
                    'status' => 'OPEN',
                ]);

                $created = true;
            }

            $message = $conversation->messages()->create([
                'user_id'     => $user->id,
                'content'     => $validated['content'],
                'type'        => 'TEXT',
                'sender_type' => 'AGENT',
                'sent_at'     => now(),
            ]);

            $conversation->update([
                'last_message_at' => $message->sent_at,
                'status' => 'OPEN',
            ]);

            return [
                'conversation' => $conversation->fresh(),
                'message' => $message->load('author:id,name'),
                'created' => $created,
            ];
        });

        return response()->json([
            'message' => 'Message envoyé avec succès.',
            'conversation_created' => $result['created'],
            'conversation' => $result['conversation'],
            'sent_message' => $result['message'],
        ], 201);
    }

    /**
     * Consulter l'historique des messages d'un prospect.
     */
    public function index(Request $request, int $prospectId)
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

        $prospect = Prospect::where('id', $prospectId)
            ->whereHas('live', function ($query) use ($team) {
                $query->where('team_id', $team->id);
            })
            ->firstOrFail();

        $conversation = $prospect->conversation()
            ->with([
                'messages.author:id,name',
            ])
            ->first();

        if (!$conversation) {
            return response()->json([
                'conversation' => null,
                'messages' => [],
                'message' => 'Aucune conversation pour ce prospect.',
            ]);
        }

        return response()->json([
            'conversation' => $conversation,
            'messages' => $conversation->messages()
                ->with('author:id,name')
                ->orderBy('sent_at')
                ->get(),
        ]);
    }

    /**
     * Enregistre un message simulé du prospect (bot de test).
     */
    public function storeBot(Request $request, int $prospectId)
    {
        $validated = $request->validate([
            'content' => ['required', 'string', 'max:10000'],
        ]);

        $user = $request->user();

        $teams = $user->teams()->where('is_active', true)->get();
        if ($teams->count() !== 1) {
            return response()->json([
                'message' => 'Votre compte doit être rattaché à une seule équipe active.',
            ], 403);
        }
        $team = $teams->first();

        $result = DB::transaction(function () use ($prospectId, $team, $validated) {
            $prospect = Prospect::with('live')
                ->where('id', $prospectId)
                ->whereHas('live', fn($q) => $q->where('team_id', $team->id))
                ->lockForUpdate()
                ->firstOrFail();

            $conversation = $prospect->conversation()->first();

            if (!$conversation) {
                $conversation = Conversation::create([
                    'prospect_id' => $prospect->id,
                    'status'      => 'OPEN',
                ]);
            }

            $authorId = $prospect->live->gold_caller_id;

            $message = $conversation->messages()->create([
                'user_id'     => $authorId,
                'content'     => $validated['content'],
                'type'        => 'TEXT',
                'sender_type' => 'PROSPECT',
                'sent_at'     => now(),
            ]);

            $conversation->update([
                'last_message_at' => $message->sent_at,
                'status'          => 'OPEN',
            ]);

            return [
                'conversation' => $conversation->fresh(),
                'message'      => $message->load('author:id,name'),
            ];
        });

        return response()->json([
            'message'      => 'Réponse bot enregistrée.',
            'conversation' => $result['conversation'],
            'sent_message' => $result['message'],
        ], 201);
    }
}