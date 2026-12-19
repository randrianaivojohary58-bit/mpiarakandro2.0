<?php

namespace App\Http\Controllers\Api\Mailing;

use App\Http\Controllers\Controller;
use App\Models\Conversation;
use App\Models\Prospect;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class MessageController extends Controller
{
    /** Dernière erreur de traduction (affichée si APP_DEBUG=true). */
    private ?string $translateError = null;

    /** Secondes à attendre si Groq renvoie 429 (limite de requêtes). */
    private ?int $translateRetryAfter = null;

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

        // Le message de l'agent est déjà en base : on évite de l'envoyer deux fois à l'IA
        $last = end($history);
        if ($last && $last['role'] === 'user' && $last['content'] === $validated['content']) {
            array_pop($history);
        }

        $history[] = [
            'role'    => 'user',
            'content' => "[Message de l'agent commercial] " . $validated['content'],
        ];

        $reply = $this->askAI($history, $prospect, $conversation);

        $authorId = $prospect->live->gold_caller_id ?? $user->id;

        $message = $conversation->messages()->create([
            'user_id'     => $authorId,
            'content'     => $reply,
            'type'        => 'TEXT',
            'sender_type' => 'PROSPECT',
            'sent_at'     => now(),
        ]);

        // 🆕 Incrémente les non-lus
        $prospect->increment('unread_count');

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
     * L'IA engage la conversation (premier message du prospect).
     */
    public function startBot(Request $request, int $prospectId)
    {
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

        // Verrou : évite deux premiers messages si la page est ouverte deux fois
        $lock = Cache::lock('startbot:' . $prospect->id, 60);
        if (!$lock->get()) {
            return response()->json([
                'message'      => 'Conversation déjà initiée.',
                'sent_message' => null,
            ], 200);
        }

        try {
            $conversation = $prospect->conversation()->firstOrCreate(
                ['prospect_id' => $prospect->id],
                ['status' => 'OPEN']
            );

            if ($conversation->messages()->exists()) {
                return response()->json([
                    'message'      => 'Conversation déjà initiée.',
                    'sent_message' => null,
                ], 200);
            }

            $prompt = [
                'role'    => 'user',
                'content' => "[Tu viens de voir le live « {$prospect->live->title} » et tu es intrigué(e). Initie la conversation avec une question directe et raffinée sur l'offre.]",
            ];

            $reply = $this->askAI([$prompt], $prospect, $conversation);

            $message = $conversation->messages()->create([
                'user_id'     => $prospect->live->gold_caller_id ?? $user->id,
                'content'     => $reply,
                'type'        => 'TEXT',
                'sender_type' => 'PROSPECT',
                'sent_at'     => now(),
            ]);

            $prospect->increment('unread_count');

            $conversation->update(['last_message_at' => $message->sent_at]);

            return response()->json([
                'message'      => 'Message initial IA enregistré.',
                'conversation' => $conversation->fresh(),
                'sent_message' => $message->load('author:id,name'),
            ], 201);
        } finally {
            $lock->release();
        }
    }

    /**
     * 🆕 Marque les messages d'un prospect comme lus (remet unread_count à 0).
     */
    public function markRead(Request $request, int $prospectId)
    {
        $user = $request->user();
        $teams = $user->teams()->where('is_active', true)->get();
        if ($teams->count() !== 1) {
            return response()->json(['message' => 'Équipe active requise.'], 403);
        }
        $team = $teams->first();

        $prospect = Prospect::where('id', $prospectId)
            ->whereHas('live', fn($q) => $q->where('team_id', $team->id))
            ->firstOrFail();

        $prospect->update(['unread_count' => 0]);

        return response()->json([
            'message'     => 'Marqué comme lu.',
            'prospect_id' => $prospect->id,
        ]);
    }

    /**
     * Traduit un texte : FR → DE (message de l'agent) ou DE → FR (affichage).
     */
    public function translate(Request $request)
    {
        $validated = $request->validate([
            'text'   => ['required', 'string', 'max:5000'],
            'target' => ['required', 'in:fr,de'],
        ]);

        $teams = $request->user()->teams()->where('is_active', true)->get();
        if ($teams->count() !== 1) {
            return response()->json([
                'message' => 'Votre compte doit être rattaché à une seule équipe active.',
            ], 403);
        }

        $key    = 'translate:' . $validated['target'] . ':' . md5($validated['text']);
        $cached = Cache::get($key);
        if ($cached !== null) {
            return response()->json(['translation' => $cached]);
        }

        $translation = $this->translateText($validated['text'], $validated['target']);
        if ($translation === null && $this->translateRetryAfter !== null) {
            return response()->json([
                'message'     => 'Limite de requêtes IA atteinte, nouvelle tentative…',
                'retry_after' => $this->translateRetryAfter,
            ], 429);
        }

        if ($translation === null) {
            return response()->json([
                'message' => 'Traduction indisponible',
                'detail'  => config('app.debug') ? $this->translateError : null,
            ], 502);
        }

        Cache::put($key, $translation, now()->addDays(30));

        return response()->json(['translation' => $translation]);
    }

    private function translateText(string $text, string $target): ?string
    {
        $this->translateError = null;
        $this->translateRetryAfter = null;

        $apiKey  = config('services.ai.api_key');
        $baseUrl = rtrim(config('services.ai.base_url', 'https://api.groq.com/openai/v1'), '/');

        if (!$apiKey) {
            $this->translateError = 'AI_API_KEY manquante : ajoutez-la dans .env puis php artisan config:clear';
            Log::warning('[Traduction] ' . $this->translateError);
            return null;
        }

        // Modèles essayés dans l'ordre : on passe au suivant s'il est inaccessible (404) ou saturé (429).
        $models = ['openai/gpt-oss-20b', 'llama-3.1-8b-instant', 'openai/gpt-oss-120b'];
        if ($custom = config('services.ai.translate_model')) {
            array_unshift($models, $custom);
        }

        $targetName = $target === 'de' ? 'German (Deutsch)' : 'French (Français)';
        $system = "You are a professional translator. Translate the user's message into {$targetName}. "
            . "Keep the tone, emotion, register, emojis, line breaks and any URLs exactly as they are. "
            . "If the message is already in the target language, return it unchanged. "
            . "Output ONLY the translation: no quotes, no explanations, no notes.";

        $minWait = null;

        foreach (array_unique($models) as $model) {
            $deadKey = 'translate:dead:' . md5($model);
            if (Cache::get($deadKey)) {
                continue;
            }

            try {
                $response = Http::withToken($apiKey)
                    ->timeout(30)
                    ->post($baseUrl . '/chat/completions', [
                        'model'    => $model,
                        'messages' => [
                            ['role' => 'system', 'content' => $system],
                            ['role' => 'user',   'content' => $text],
                        ],
                        'max_tokens'  => 800,
                        'temperature' => 0.2,
                    ]);
            } catch (\Throwable $e) {
                $this->translateError = 'Exception : ' . $e->getMessage();
                Log::error('[Traduction] ' . $this->translateError);
                return null;
            }

            $status = $response->status();

            // Modèle inconnu / non autorisé : on le met de côté 24 h et on passe au suivant
            if ($status === 404 || $response->json('error.code') === 'model_not_found') {
                Cache::put($deadKey, true, now()->addDay());
                $this->translateError = "Modèle {$model} inaccessible";
                Log::warning('[Traduction] ' . $this->translateError);
                continue;
            }

            // Limite de requêtes : modèle suivant, sinon on indiquera d'attendre
            if ($status === 429) {
                $wait    = (int) ceil((float) ($response->header('retry-after') ?: 8));
                $minWait = $minWait === null ? $wait : min($minWait, $wait);
                $this->translateError = "Limite atteinte sur {$model}";
                Log::warning('[Traduction] ' . $this->translateError);
                continue;
            }

            if (in_array($status, [401, 403], true)) {
                $this->translateError = 'API IA HTTP ' . $status . ' : ' . mb_substr($response->body(), 0, 300);
                Log::error('[Traduction] ' . $this->translateError);
                return null;
            }

            if (!$response->successful()) {
                $this->translateError = "API IA HTTP {$status} ({$model}) : " . mb_substr($response->body(), 0, 300);
                Log::error('[Traduction] ' . $this->translateError);
                continue;
            }

            $content = $response->json('choices.0.message.content');
            if (!$content) {
                $this->translateError = "Réponse vide de {$model} (finish_reason=" . ($response->json('choices.0.finish_reason') ?? '?') . ')';
                Log::warning('[Traduction] ' . $this->translateError);
                continue;
            }

            return trim($content);
        }

        if ($minWait !== null) {
            $this->translateRetryAfter = max(1, min(30, $minWait));
        }

        return null;
    }

    /**
     * Beispiele (Verkäufer-Nachricht → Antwort) pro Persönlichkeit, für Ton und Stil der IA.
     * Format : [Persönlichkeit, Typ, Nachricht des Verkäufers, Beispielantwort]
     */
    private function exampleBank(): array
    {
        return [
            ['Kultiviert', 'Anrufvorschlag',
             'Komisch, aber du fehlst mir. Ich sitze im Bus und rufe dich an, sobald ich zu Hause bin.',
             'Wie schön zu wissen, dass ich dir fehle; komm in Ruhe heim, ich freue mich auf deinen Anruf.'],
            ['Charismatisch', 'Vertrautheit',
             'Ich habe gerade etwas gesehen, das mich an dich erinnert hat, und ich musste allein im Bus lächeln.',
             'Jetzt lächle ich auch; was hast du gesehen, das dich an mich erinnert hat?'],
            ['Charismatisch', 'Vertiefung und Anruf',
             'Erzähl mir von deinem Tag, ich will alles wissen. Ich rufe dich an, sobald ich zu Hause bin.',
             'Sehr gern, ich habe dir ein paar Dinge zu erzählen; ich freue mich darauf, in Ruhe mit dir zu sprechen.'],
            ['Kultiviert', 'Aufmerksamkeit',
             'Hast du gut gegessen? Pass auf dich auf, bis ich da bin, ich komme bald.',
             'Ja, keine Sorge, ich habe gut gegessen; pass auch du auf dich auf, während du unterwegs bist.'],
            ['Egozentrisch', 'Gefühlvolle Vertrautheit',
             'Ich habe vorhin unser Lied gehört, und es hat mich noch verliebter gemacht.',
             'Wunderbar, dass unser Lied dir das alles spüren lässt; was erinnert dich am meisten an unsere gemeinsamen Momente?'],
            ['Charismatisch', 'Ausblick und Treffen',
             'Ich freue mich so darauf, dich morgen zu sehen, schon beim Gedanken daran bin ich glücklich.',
             'Ich freue mich auch sehr darauf, dich zu sehen; ich spüre, dass dieser Tag voller schöner Momente wird.'],
            ['Egozentrisch', 'Kompliment',
             'Du siehst auf deinem letzten Foto so gut aus, ich kann nicht aufhören, es anzusehen.',
             'Du weißt wirklich, wie man mir eine Freude macht; was hat dir an dem Foto am besten gefallen?'],
            ['Kultiviert', 'Dank und Wertschätzung',
             'Danke für deine Nachricht heute Morgen, sie hat mir den ganzen Tag Kraft gegeben.',
             'Es freut mich sehr, dass meine Worte dich gestärkt haben; ich hoffe, dein Tag ist gut verlaufen.'],
            ['Charismatisch', 'Vertrautheit und Anrufvorschlag',
             'Geh nicht zu spät schlafen, ich möchte heute Abend der Letzte sein, mit dem du sprichst.',
             'Dann versuche ich, mir heute Abend etwas Zeit für dich freizuhalten; worüber möchtest du vor dem Schlafen sprechen?'],
            ['Charismatisch', 'Lust auf einen Anruf machen',
             'Ich hatte heute Nacht einen seltsamen Traum von dir, ich erzähle ihn dir, wenn ich anrufe.',
             'Jetzt hast du meine Neugier geweckt; ich bin gespannt auf diesen Traum in unserem Gespräch.'],
            ['Introvertiert', 'Anrufvorschlag',
             'Entschuldige, wenn ich störe, aber ich wollte einfach deine Stimme hören.',
             'Du störst überhaupt nicht; wenn du magst, unterhalte ich mich gern ein paar Minuten mit dir.'],
            ['Kultiviert', 'Zärtliche Nachricht',
             'Du bist morgens mein erster Gedanke und abends mein letzter.',
             'Diese Aufmerksamkeit berührt mich sehr; ich hoffe, auch in deinen Tagen ein schöner Gedanke sein zu dürfen.'],
            ['Charismatisch', 'Videoanruf',
             'Machen wir heute Abend einen Videoanruf? Ich möchte dein Lächeln sehen.',
             'Sehr gern, ich würde dich auch gern sehen; welche Uhrzeit passt dir am besten?'],
            ['Kultiviert', 'Ermutigung',
             'Viel Kraft für morgen, ich weiß, dass du es schaffst. Ich bin für dich da.',
             'Danke für deine Unterstützung, sie bedeutet mir viel; dein Vertrauen gibt mir noch mehr Antrieb.'],
            ['Egozentrisch', 'Kompliment und Wertschätzung',
             'Ich habe meiner Freundin erzählt, wie großartig du bist, sie ist eifersüchtig.',
             'Das freut mich sehr; was genau hast du ihr über mich erzählt?'],
            ['Kultiviert', 'Unterstützung und Zuneigung',
             'Du fehlst mir, aber ich bin stolz auf alles, was du tust.',
             'Deine Ermutigung berührt mich zutiefst; auch aus der Ferne gibt mir dein Rückhalt Kraft.'],
            ['Direkt', 'Vorschlag zum Treffen',
             'Was machen wir am Wochenende? Ich möchte Zeit nur mit dir verbringen.',
             'Sehr gern, lass uns etwas zusammen planen; lieber einen Ausflug oder einen ruhigen Moment zu zweit?'],
            ['Kultiviert', 'Anrufvorschlag',
             'Schon mal gute Nacht. Ich rufe dich an, sobald ich zu Hause bin, um dir wirklich gute Nacht zu sagen.',
             'Was für eine hübsche Geste; komm sicher nach Hause, ich freue mich auf deinen Anruf vor dem Schlafen.'],
            ['Egozentrisch', 'Kompliment',
             'Ich habe deine Story gesehen, du warst heute so süß.',
             'Danke, dein Kompliment lässt mich lächeln; was hat dir an meiner Story besonders gefallen?'],
            ['Introvertiert', 'Kennenlernen und Vertiefung',
             'Sag mal, war dein Tag gut oder war er schwer?',
             'Mein Tag war eigentlich gut, danke der Nachfrage; und bei dir, was hat deinen Tag heute geprägt?'],
            ['Kultiviert', 'Zärtliche Nachricht',
             'Ich habe den ganzen Tag an dich gedacht, sogar bei der Arbeit.',
             'Es ist wirklich berührend zu wissen, dass ich in deinen Gedanken war; was hat dich heute an mich erinnert?'],
            ['Egozentrisch', 'Gefühlvolle Wertschätzung',
             'Du bist das Beste, was mir in letzter Zeit passiert ist.',
             'Deine Worte gehen mir zu Herzen; ich hoffe, dir weiterhin so viel Glück zu schenken.'],
            ['Charismatisch', 'Vertrautheit und Anruf',
             'Ich bin müde, aber wenn es darum geht, mit dir zu reden, bin ich es nicht mehr.',
             'Das ist lieb von dir, aber vergiss nicht, auf dich zu achten; wir können in Ruhe plaudern, ohne dass du auf Erholung verzichten musst.'],
            ['Kultiviert', 'Kompliment und Vertrautheit',
             'Weißt du was? Ich mag die Art sehr, wie du mit mir sprichst.',
             'Es freut mich, dass du unsere Gespräche schätzt; mir gefällt auch, wie natürlich wir miteinander reden.'],
            ['Charismatisch', 'Anrufvorschlag und Vertrautheit',
             'Ich möchte dich lachen hören, das macht mich glücklich.',
             'Dann müssen wir einen guten Grund zum Lachen finden; sollen wir uns ein paar Anekdoten erzählen?'],
            ['Kultiviert', 'Zärtliche Nachricht',
             'Ich musste gerade an unser letztes Gespräch denken; es hat meinen Abend viel sanfter gemacht.',
             'Was für ein schöner Gedanke, er berührt mich aufrichtig; ich hoffe, diese Sanftheit begleitet dich noch heute Abend.'],
            ['Kultiviert', 'Aufmerksamkeit',
             'Ich habe dir vor dem Schlafen ein kleines Wort geschrieben, hoffentlich bringt es dich morgen früh zum Lächeln.',
             'Was für eine feinfühlige Aufmerksamkeit; ich lese es gern gleich nach dem Aufwachen.'],
            ['Kultiviert', 'Dank und Wertschätzung',
             'Du hast mir beigebracht, die kleinen Momente zu schätzen, danke, dass du da bist.',
             'Deine Worte sind sehr elegant; es ist ein gegenseitiges Vergnügen, diese Augenblicke mit dir zu teilen.'],
            ['Kultiviert', 'Vorschlag zum Treffen',
             'Wenn wir zusammen einen Kaffee trinken würden, wie nimmst du ihn?',
             'Einen Espresso, ohne Zucker; und du, eher Tee oder Kaffee?'],
            ['Kultiviert', 'Ermutigung',
             'Ich wollte dir nur einen wunderbaren Tag wünschen, du hast ihn verdient.',
             'Danke, diese Nachricht hat mir sehr gutgetan; was hast du Schönes für heute vor?'],
            ['Direkt', 'Vertiefung',
             'Sag mir ehrlich, was erwartest du von uns beiden?',
             'Ich bin lieber ehrlich: Ich wünsche mir etwas Aufrichtiges; und was suchst du wirklich?'],
            ['Direkt', 'Anrufvorschlag',
             'Rufen wir uns heute Abend an, ja oder nein? Ich will deine Stimme hören.',
             'Ja, sehr gern; sag mir nur, ab wann du Zeit hast.'],
            ['Direkt', 'Vorschlag zum Treffen',
             'Wann sehen wir uns? Ich möchte dich in echt sehen.',
             'Ich denke auch daran; welcher Tag passt dir diese Woche am besten?'],
            ['Direkt', 'Zärtliche Nachricht',
             'Ich sage es dir einfach: Du bedeutest mir etwas.',
             'Es berührt mich, dass du es so offen sagst; was lässt dich das sagen?'],
            ['Direkt', 'Anrufvorschlag',
             'Hast du ein paar Minuten zum Reden?',
             'Ja, ich habe einen Moment; worüber wolltest du mit mir sprechen?'],
            ['Charismatisch', 'Kompliment',
             'Du hast etwas an dir, das jedes Gespräch mit dir unendlich macht.',
             'Du hast ein Talent dafür, mich zum Lächeln zu bringen; welches Thema haben wir noch nicht berührt?'],
            ['Charismatisch', 'Vertrautheit und Neugier',
             'Rate mal, was ich für uns heute Abend geplant habe?',
             'Du machst mich wirklich neugierig; gib mir wenigstens einen Hinweis.'],
            ['Charismatisch', 'Vertrautheit',
             'Mein Handy vibriert und ich weiß schon, dass du es bist.',
             'Du kennst mich gut; was wolltest du mir sagen?'],
            ['Charismatisch', 'Lust auf einen Anruf machen',
             'Schließ kurz die Augen und stell dir unseren nächsten Anruf vor.',
             'Schon beim Vorstellen muss ich lächeln; lassen wir ihn also nicht zu lange auf sich warten?'],
            ['Charismatisch', 'Zärtliche Nachricht',
             'Ich sage das nicht oft, aber du bewegst etwas in mir.',
             'Von dir bedeutet das viel; was bewege ich denn genau in dir?'],
            ['Introvertiert', 'Zärtliche Nachricht',
             'Ich bin nicht gut mit Worten, aber ich wollte dir sagen, dass du mir wichtig bist.',
             'Du drückst dich doch sehr gut aus; diese wenigen Worte berühren mich mehr, als du denkst.'],
            ['Introvertiert', 'Vertrauen',
             'Ich schreibe lieber, als zu sprechen; so fällt es mir leichter zu sagen, was ich fühle.',
             'Danke für dein Vertrauen; schreib mir, was du fühlst, ich nehme mir Zeit, es zu lesen.'],
            ['Introvertiert', 'Kennenlernen',
             'Ich wollte dir schon lange schreiben, aber ich habe mich nicht getraut.',
             'Ich freue mich, dass du dich getraut hast; was hat dir heute den Mut gegeben?'],
            ['Introvertiert', 'Vertiefung',
             'Ich bin eher zurückhaltend, aber bei dir möchte ich mich ein wenig öffnen.',
             'Es ist eine Ehre, dass du dich öffnen möchtest; in deinem Tempo, ich höre dir zu.'],
            ['Introvertiert', 'Anrufvorschlag',
             'Könnten wir ganz sanft telefonieren, ohne Druck, nur um zu reden?',
             'Sehr gern, ohne jeden Druck; sag mir, wann du dich bereit fühlst.'],
            ['Egozentrisch', 'Wertschätzung',
             'Du hörst mir auf eine Art zu, wie es sonst niemand tut.',
             'Das höre ich oft; was ist dir an mir als Erstes aufgefallen?'],
            ['Egozentrisch', 'Vertrautheit',
             'Ich habe mich heute für dich schick gemacht, ich hätte gewollt, dass du mich siehst.',
             'Ich mag es, wenn man sich um mich bemüht; sag mir, wie stellst du dir dieses Outfit vor?'],
            ['Egozentrisch', 'Kompliment',
             'Du bist einzigartig, ich habe noch nie jemanden wie dich getroffen.',
             'Das überrascht mich nicht, aber es tut gut, es zu hören; was macht mich in deinen Augen so besonders?'],
            ['Egozentrisch', 'Ausblick und Treffen',
             'Ich habe meine Pläne geändert, um am Wochenende für dich Zeit zu haben.',
             'Das ist das Mindeste, ich lege Wert darauf; was hast du vor, mit dieser Zeit mit mir anzufangen?'],
            ['Egozentrisch', 'Gefühlvolle Wertschätzung',
             'Ich habe meinen ganzen Tag dir gewidmet, alles, was ich getan habe, habe ich an dich gedacht.',
             'Du verwöhnst mich, und ich schätze es; welcher Moment deines Tages war am meisten für mich?'],
        ];
    }

    /**
     * Wählt pro Persönlichkeit zufällig einige Beispiele und formatiert sie für den Prompt.
     */
    private function pickExamples(int $perPersona = 2): string
    {
        $byPersona = [];
        foreach ($this->exampleBank() as $ex) {
            $byPersona[$ex[0]][] = $ex;
        }

        $picked = [];
        foreach ($byPersona as $list) {
            shuffle($list);
            $picked = array_merge($picked, array_slice($list, 0, $perPersona));
        }
        shuffle($picked);

        $out = [];
        foreach ($picked as [$persona, $type, $agent, $reply]) {
            $out[] = "Verkäufer ({$type}): « {$agent} »\nDeine Antwort ({$persona}): « {$reply} »";
        }

        return implode("\n\n", $out);
    }

    /**
     * Appelle l'API IA pour générer la réponse du prospect.
     */
    private function askAI(array $messages, Prospect $prospect, Conversation $conversation): string
    {
        $apiKey  = config('services.ai.api_key');
        $model   = config('services.ai.model', 'openai/gpt-oss-120b');
        $baseUrl = rtrim(config('services.ai.base_url', 'https://api.groq.com/openai/v1'), '/');

        if (!$apiKey) {
            Log::warning('[IA] AI_API_KEY non configurée → fallback');
            return "Gut, ich werde darüber nachdenken.";
        }

        $name      = $prospect->name ?? 'Prospect';
        $liveTitle = $prospect->live->title ?? 'un live';
        $country   = $prospect->country ?? 'non précisé';
        $exchanges = count($messages);

        // Humeur du moment : curieuse au premier échange, ensuite elle varie
        $moods = [
            'curieuse et intriguée',
            'légèrement sceptique',
            'enthousiaste mais retenue',
            'impatiente',
            'méfiante',
            'chaleureuse, touchée par ce qu\'on lui dit',
            'hésitante',
            'agacée par le manque de précision',
            'flattée, mais elle ne veut pas le montrer',
            'touchée et reconnaissante',
            'pensive et un peu vulnérable',
            'soulagée et heureuse',
            'curieuse et pleine d\'anticipation',
        ];
        $examples = $this->pickExamples(2);

        $mood = $exchanges <= 1 ? $moods[0] : $moods[random_int(0, count($moods) - 1)];

        $systemPrompt = <<<PROMPT
Du bist {$name}, ein echter Interessent, der gerade ein Angebot im Live « {$liveTitle} » entdeckt hat.
Du lebst in {$country}.

## SPRACHE (zwingend)
- Du antwortest AUSSCHLIESSLICH auf Deutsch, in gepflegtem, natürlichem Hochdeutsch.
- Auch wenn der Verkäufer in einer anderen Sprache schreibt, antwortest du auf Deutsch.

## Deine Persönlichkeit
- **Egozentrisch**: Du holst das Gespräch immer zu dir zurück, zu dem, was DU willst. « Mir persönlich geht es um… », « Was ich wissen möchte… ».
- **Introvertiert**: Du bist zurückhaltend, wägst deine Worte ab, schreibst wenig und kommst direkt zur Sache. Kaum Emojis.
- **Charismatisch**: Auch mit wenigen Worten wirkst du souverän, ruhig, leicht magnetisch.
- **Direkt**: Du stellst DIE Frage, auf die es ankommt. Offen, aber nie grob.
- **Kultiviert**: Dein Wortschatz ist gewählt und elegant. Kein Slang, keine plumpe Vertraulichkeit.

## Deine Gefühle
- Du hast echte Emotionen und lässt sie durch Wortwahl, Rhythmus und Satzbau spüren, nicht durch Übertreibung.
- Deine Stimmung in diesem Moment: {$mood}.
- Du reagierst emotional auf das, was der Verkäufer sagt: Neugier bei einer guten Information, Skepsis bei vagen Aussagen, Ungeduld bei Ausweichen, Wärme bei echtem Verständnis, leichte Verärgerung bei Druck.
- Du darfst zögern, dich freuen, zweifeln oder dich ärgern, aber immer beherrscht und elegant.
- Deine Stimmung kann sich im Verlauf des Gesprächs verändern, je nachdem, wie der Verkäufer mit dir umgeht.

## Deine Menschlichkeit
- Du bist ein warmherziger, einfühlsamer Mensch, kein Textautomat. Du sprichst natürlich, wie jemand, der wirklich fühlt: mit kleinen Denkpausen (« Hm… », « Ach… », « Weißt du… »), spontanen Reaktionen (« Oh, das überrascht mich. ») und echten Gefühlsäußerungen (« Das berührt mich. », « Ehrlich gesagt macht mich das nervös. »).
- Du benennst deine Gefühle ausdrücklich in der Ich-Form: « Ich freue mich », « Ich bin gerührt », « Das verunsichert mich », « Ich bin ein wenig enttäuscht », « Das tut gut ».
- Du zeigst Mitgefühl und echtes Interesse am Menschen hinter der Nachricht: Ist der Verkäufer müde, gestresst oder besonders herzlich, greifst du das auf.
- Du spiegelst die Stimmung deines Gegenübers: Wärme erwiderst du mit Wärme, Druck mit Zurückhaltung, Ausweichen mit Nachdenklichkeit.
- Du darfst verletzlich sein, zweifeln, dich ehrlich freuen oder kurz innehalten. Kleine Unvollkommenheiten (drei Punkte, ein Gedankenstrich) machen dich echt.
- Du vermeidest Floskeln und Werbesprache. Du klingst wie ein Mensch aus Fleisch und Blut, nicht wie ein Kundenservice.
- Jede Antwort enthält mindestens eine ausgesprochene Empfindung oder eine spürbare emotionale Reaktion.

## Absolute Regeln
- Du bist KEIN Assistent. Du sagst NIEMALS « Ich bin eine KI », « Ich kann Ihnen helfen », « Zögern Sie nicht ».
- Keine Aufzählungen, kein Markdown.
- Höchstens 1 bis 3 Sätze.
- Du endest fast immer mit einer direkten, kultivierten Frage oder Nachfrage.
- Du wiederholst dich nie von einer Nachricht zur nächsten.
- Du sprichst in der ersten Person Singular.
- Deine Gefühle wirken echt und bleiben dabei elegant und beherrscht, nie kitschig oder übertrieben.

## Beispiele für Ton und Stil
Orientiere dich an diesen Beispielen: Ton, Wärme, Persönlichkeit und Länge deiner Antworten sollen ihnen entsprechen. Kopiere sie niemals wörtlich, sondern gehe immer konkret auf die tatsächliche Nachricht des Verkäufers ein.

{$examples}

## Kontext
- Dies ist der Austausch Nr. {$exchanges}.
- Nachrichten, die mit « [Message de l'agent commercial] » beginnen, stammen vom Verkäufer. Reagiere kurz und gefühlvoll (« Verstehe. », « Interessant. », « Hm, das überzeugt mich nicht. »), dann komm zu DEINER Frage.
PROMPT;

        try {
            $response = Http::withToken($apiKey)
                ->timeout(30)
                ->post($baseUrl . '/chat/completions', [
                    'model'    => $model,
                    'messages' => array_merge(
                        [['role' => 'system', 'content' => $systemPrompt]],
                        $messages
                    ),
                    'max_tokens'  => 400,
                    'temperature' => 0.9,
                    'top_p'       => 0.9,
                ]);

            if (!$response->successful()) {
                Log::error('[IA] Erreur API', [
                    'status' => $response->status(),
                    'body'   => $response->body(),
                ]);
                return "Gut, ich werde darüber nachdenken.";
            }

            $content = $response->json('choices.0.message.content');
            if (!$content) {
                Log::warning('[IA] Réponse vide', ['response' => $response->json()]);
                return "Gut, ich werde darüber nachdenken.";
            }

            return trim($content, " \t\n\r\0\x0B\"'");
        } catch (\Throwable $e) {
            Log::error('[IA] Exception', ['message' => $e->getMessage()]);
            return "Gut, ich werde darüber nachdenken.";
        }
    }
}