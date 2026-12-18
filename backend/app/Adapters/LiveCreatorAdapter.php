<?php

namespace App\Adapters;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class LiveCreatorAdapter
{
    private string $baseUrl;
    private ?string $apiKey;
    private int $timeout;

    public function __construct()
    {
        $this->baseUrl = (string) config('services.livecreator.base_url');
        $this->apiKey  = config('services.livecreator.api_key');
        $this->timeout = (int) config('services.livecreator.timeout', 15);
    }

    /**
     * Récupère tous les lives depuis l'API externe.
     *
     * @return array<int, array<string, mixed>>
     */
    public function fetchLives(): array
    {
        try {
            $response = $this->client()->get('/lives');
            $response->throw();

            return $response->json('data', []);
        } catch (ConnectionException|RequestException $e) {
            Log::error('[LiveCreator] fetchLives failed', [
                'message' => $e->getMessage(),
            ]);
            throw $e;
        }
    }

    /**
     * Récupère les prospects d'un live donné.
     *
     * @return array<int, array<string, mixed>>
     */
    public function fetchProspects(string $liveExternalId): array
    {
        try {
            $response = $this->client()->get("/lives/{$liveExternalId}/prospects");
            $response->throw();

            return $response->json('data', []);
        } catch (ConnectionException|RequestException $e) {
            Log::error('[LiveCreator] fetchProspects failed', [
                'live_external_id' => $liveExternalId,
                'message'          => $e->getMessage(),
            ]);
            throw $e;
        }
    }

    /**
     * Construit le client HTTP configuré (base URL, token, timeout, retry).
     */
    private function client(): \Illuminate\Http\Client\PendingRequest
    {
        return Http::baseUrl($this->baseUrl)
            ->withToken($this->apiKey ?? '')
            ->acceptJson()
            ->connectTimeout(5)
            ->timeout($this->timeout)
            ->retry(
                3,
                200,
                function ($exception) {
                    return $exception instanceof ConnectionException
                        || ($exception instanceof RequestException
                            && $exception->response->serverError());
                }
            );
    }
}