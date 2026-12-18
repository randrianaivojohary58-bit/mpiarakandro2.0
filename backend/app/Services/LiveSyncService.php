<?php

namespace App\Services;

use App\Adapters\LiveCreatorAdapter;
use App\Models\Live;
use App\Models\Prospect;
use App\Models\Team;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class LiveSyncService
{
    public function __construct(
        private LiveCreatorAdapter $adapter
    ) {}

    /**
     * Synchronise tous les lives depuis l'API externe vers la table lives.
     *
     * @return array{synced:int, skipped:int, errors:array<int,string>}
     */
    public function syncAllLives(): array
    {
        $remoteLives = $this->adapter->fetchLives();

        $synced = 0;
        $skipped = 0;
        $errors  = [];

        foreach ($remoteLives as $remote) {
            $externalId = $remote['id'] ?? null;

            if (!$externalId) {
                $skipped++;
                $errors[] = 'Live sans id externe ignoré.';
                continue;
            }

            try {
                $teamId       = $this->resolveTeamId($remote['team_code'] ?? null);
                $goldCallerId = $this->resolveGoldCallerId($remote['gold_caller_email'] ?? null);

                if (!$teamId) {
                    $skipped++;
                    $errors[] = "Live {$externalId}: team_code inconnu.";
                    continue;
                }

                if (!$goldCallerId) {
                    $skipped++;
                    $errors[] = "Live {$externalId}: gold_caller_email inconnu ou non GOLD_CALLER.";
                    continue;
                }

                Live::updateOrCreate(
                    ['external_id' => (string) $externalId],
                    [
                        'team_id'        => $teamId,
                        'gold_caller_id' => $goldCallerId,
                        'title'          => $remote['title'] ?? 'Live sans titre',
                        'platform'       => $remote['platform'] ?? 'LIVE_CREATORS',
                        'started_at'     => $remote['started_at'] ?? null,
                        'ended_at'       => $remote['ended_at'] ?? null,
                        'status'         => $this->mapStatus($remote['status'] ?? 'PLANNED'),
                    ]
                );

                $synced++;
            } catch (\Throwable $e) {
                $skipped++;
                $errors[] = "Live {$externalId}: " . $e->getMessage();
                Log::error('[LiveSync] Erreur live', [
                    'external_id' => $externalId,
                    'exception'   => $e->getMessage(),
                ]);
            }
        }

        return [
            'synced'  => $synced,
            'skipped' => $skipped,
            'errors'  => $errors,
        ];
    }

    /**
     * Synchronise les prospects d'un live.
     *
     * @return array{synced:int, skipped:int, errors:array<int,string>}
     */
    public function syncProspectsForLive(Live $live): array
    {
        if (!$live->external_id) {
            return [
                'synced'  => 0,
                'skipped' => 0,
                'errors'  => ['Ce live n\'a pas d\'external_id.'],
            ];
        }

        $remoteProspects = $this->adapter->fetchProspects($live->external_id);

        $synced  = 0;
        $skipped = 0;
        $errors  = [];

        foreach ($remoteProspects as $remote) {
            $externalId = $remote['id'] ?? null;

            if (!$externalId) {
                $skipped++;
                continue;
            }

            try {
                Prospect::updateOrCreate(
                    [
                        'live_id'     => $live->id,
                        'external_id' => (string) $externalId,
                    ],
                    [
                        'name'     => $this->resolveName($remote),
                        'platform' => $remote['platform'] ?? 'LIVE_CREATORS',
                        'country'  => $remote['country'] ?? null,
                        'language' => $remote['language'] ?? null,
                        'status'   => Prospect::STATUS_NEW,
                    ]
                );
                $synced++;
            } catch (\Throwable $e) {
                $skipped++;
                $errors[] = "Prospect {$externalId}: " . $e->getMessage();
                Log::error('[LiveSync] Erreur prospect', [
                    'external_id' => $externalId,
                    'live_id'     => $live->id,
                    'exception'   => $e->getMessage(),
                ]);
            }
        }

        return [
            'synced'  => $synced,
            'skipped' => $skipped,
            'errors'  => $errors,
        ];
    }

    /**
     * Synchronise tous les lives puis les prospects de chacun.
     */
    public function syncEverything(): array
    {
        $livesReport = $this->syncAllLives();

        $prospectsSynced = 0;
        $prospectsErrors = [];

        foreach (Live::whereNotNull('external_id')->get() as $live) {
            try {
                $r = $this->syncProspectsForLive($live);
                $prospectsSynced += $r['synced'];
                $prospectsErrors = array_merge($prospectsErrors, $r['errors']);
            } catch (\Throwable $e) {
                $prospectsErrors[] = "Live {$live->id}: " . $e->getMessage();
            }
        }

        return [
            'lives'             => $livesReport,
            'prospects_synced'  => $prospectsSynced,
            'prospects_errors'  => $prospectsErrors,
        ];
    }

    // ---------- Helpers de mapping ----------

    private function resolveTeamId(?string $teamCode): ?int
    {
        if (!$teamCode) return null;
        return Team::where('code', $teamCode)->value('id');
    }

    private function resolveGoldCallerId(?string $email): ?int
    {
        if (!$email) return null;
        return User::where('email', $email)
            ->where('role', User::ROLE_GOLD)
            ->value('id');
    }

    private function mapStatus(string $remoteStatus): string
    {
        return match (strtoupper($remoteStatus)) {
            'LIVE', 'STARTED'   => Live::STATUS_LIVE,
            'ENDED', 'FINISHED' => Live::STATUS_COMPLETED,
            'CANCELLED'         => Live::STATUS_CANCELLED,
            default             => Live::STATUS_PLANNED,
        };
    }

    private function resolveName(array $remote): string
    {
        if (!empty($remote['name']))     return (string) $remote['name'];
        if (!empty($remote['username'])) return (string) $remote['username'];
        if (!empty($remote['full_name'])) return (string) $remote['full_name'];
        return 'Prospect #' . ($remote['id'] ?? '?');
    }
}