<?php

namespace App\Http\Controllers\Api\Mailing;

use App\Http\Controllers\Controller;
use App\Models\Conversation;
use App\Models\Prospect;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class MessageController extends Controller
{
    /**
     * Envoyer un message à un prospect.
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

        $result = DB::transaction(function () use ($prospectId, $team, $user, $validated) {
            $prospect = Prospect::where('id', $prospectId)
                ->whereHas('live', fn($q) => $q->where('team_id', $team->id))
                ->lockForUpdate()
                ->firstOrFail();

            $conversation = $prospect->conversation()->first();

            $created = false;

            if (!$conversation) {
                $conversation = Conversation::create([
                    'prospect_id' => $prospect->id,
                    'status'      => 'OPEN',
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
                'status'          => 'OPEN',
            ]);

            return [
                'conversation' => $conversation->fresh(),
                'message'      => $message->load('author:id,name'),
                'created'      => $created,
            ];
        });

        return response()->json([
            'message'              => 'Message envoyé avec succès.',
            'conversation_created' => $result['created'],
            'conversation'         => $result['conversation'],
            'sent_message'         => $result['message'],
        ], 201);
    }

    /**
     * Historique des messages d'un prospect.
     */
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

        $conversation = $prospect->conversation()
            ->with('messages.author:id,name')
            ->first();

        if (!$conversation) {
            return response()->json([
                'conversation' => null,
                'messages'     => [],
                'message'      => 'Aucune conversation pour ce prospect.',
            ]);
        }

        return response()->json([
            'conversation' => $conversation,
            'messages'     => $conversation->messages()
                ->with('author:id,name')
                ->orderBy('sent_at')
                ->get(),
        ]);
    }

    /**
     * L'IA génère la réponse du prospect.
     * Le frontend envoie un "prompt" (message de l'agent), l'IA répond
     * au nom du prospect. Seule la réponse IA est enregistrée.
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

        $prospect = Prospect::with('live')
            ->where('id', $prospectId)
            ->whereHas('live', fn($q) => $q->where('team_id', $team->id))
            ->firstOrFail();

        $conversation = $prospect->conversation()->first();

        if (!$conversation) {
            $conversation = Conversation::create([
                'prospect_id' => $prospect->id,
                'status'      => 'OPEN',
            ]);
        }

        // Historique pour l'IA (les 10 derniers messages)
        $history = $conversation->messages()
            ->orderByDesc('sent_at')
            ->limit(10)
            ->get()
            ->reverse()
            ->map(fn($m) => [
                'role'    => $m->sender_type === 'AGENT' ? 'user' : 'assistant',
                'content' => $m->content,
            ])
            ->values()
            ->toArray();

        // Le prompt envoyé par le frontend (message agent, non persisté)
        $history[] = ['role' => 'user', 'content' => $validated['content']];

        // Appel IA
        $reply = $this->askAI($history, $prospect, $conversation);

        // Enregistre UNIQUEMENT la réponse du prospect
        $authorId = $prospect->live->gold_caller_id;

        $message = $conversation->messages()->create([
            'user_id'     => $authorId,
            'content'     => $reply,
            'type'        => 'TEXT',
            'sender_type' => 'PROSPECT',
            'sent_at'     => now(),
        ]);

        $conversation->update([
            'last_message_at' => $message->sent_at,
            'status'          => 'OPEN',
        ]);

        return response()->json([
            'message'      => 'Réponse IA enregistrée.',
            'conversation' => $conversation->fresh(),
            'sent_message' => $message->load('author:id,name'),
        ], 201);
    }

    /**
     * Appelle l'API IA pour générer la réponse du prospect.
     */
    private function askAI(array $messages, Prospect $prospect, Conversation $conversation): string
    {
        $apiKey  = config('services.ai.api_key');
        $model   = config('services.ai.model', 'llama-3.3-70b-versatile');
        $baseUrl = rtrim(config('services.ai.base_url', 'https://api.groq.com/openai/v1'), '/');

        if (!$apiKey) {
            Log::warning('[IA] AI_API_KEY non configurée → fallback');
            return "D'accord, je vais réfléchir.";
        }

        $liveTitle = $prospect->live->title ?? 'un live';
        $language  = $prospect->language ?? 'français';

        $systemPrompt = "Tu es {$prospect->name}, un prospect intéressé par une offre commerciale découverte sur le live « {$liveTitle} ». "
            . "Tu parles {$language}. Tu poses des questions naturelles sur les tarifs, les moyens de paiement, les délais. "
            . "Tu ne dis JAMAIS que tu es une IA. "
            . "Réponds en 1 à 3 phrases maximum, avec une question à la fin pour relancer la conversation. "
            . "Varie les formulations, évite les réponses génériques.";

        try {
            $response = Http::withToken($apiKey)
                ->timeout(30)
                ->post($baseUrl . '/chat/completions', [
                    'model'    => $model,
                    'messages' => array_merge(
                        [['role' => 'system', 'content' => $systemPrompt]],
                        $messages
                    ),
                    'max_tokens'  => 250,
                    'temperature' => 0.9,
                ]);

            if (!$response->successful()) {
                Log::error('[IA] Erreur API', [
                    'status' => $response->status(),
                    'body'   => $response->body(),
                ]);
                return "D'accord, je vais réfléchir.";
            }

            $content = $response->json('choices.0.message.content');
            if (!$content) {
                Log::warning('[IA] Réponse vide', ['response' => $response->json()]);
                return "D'accord, je vais réfléchir.";
            }

            return trim($content);
        } catch (\Throwable $e) {
            Log::error('[IA] Exception', ['message' => $e->getMessage()]);
            return "D'accord, je vais réfléchir.";
        }
    }
}