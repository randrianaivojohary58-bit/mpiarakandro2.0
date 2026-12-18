<?php

namespace App\Console\Commands;

use App\Services\LiveSyncService;
use Illuminate\Console\Command;

class SyncLiveCreator extends Command
{
    protected $signature = 'livecreator:sync
                            {--lives-only : Ne synchroniser que les lives}
                            {--prospects-only : Ne synchroniser que les prospects}
                            {--live= : Synchroniser les prospects d\'un seul live (id interne)}';

    protected $description = 'Synchronise les lives et prospects depuis l\'API LiveCreator';

    public function handle(LiveSyncService $service): int
    {
        $livesOnly     = (bool) $this->option('lives-only');
        $prospectsOnly = (bool) $this->option('prospects-only');
        $singleLiveId  = $this->option('live');

        try {
            if ($singleLiveId) {
                $live = \App\Models\Live::find($singleLiveId);
                if (!$live) {
                    $this->error("Live #{$singleLiveId} introuvable.");
                    return self::FAILURE;
                }
                $this->info("Synchronisation des prospects du live #{$live->id} ({$live->title})...");
                $r = $service->syncProspectsForLive($live);
                $this->printProspectsReport($r);
                return $r['errors'] ? self::FAILURE : self::SUCCESS;
            }

            if ($livesOnly) {
                $this->info('Synchronisation des lives...');
                $r = $service->syncAllLives();
                $this->printLivesReport($r);
                return $r['errors'] ? self::FAILURE : self::SUCCESS;
            }

            if ($prospectsOnly) {
                $total = 0;
                $errors = [];
                foreach (\App\Models\Live::whereNotNull('external_id')->get() as $live) {
                    $this->line("→ Live #{$live->id} : {$live->title}");
                    $r = $service->syncProspectsForLive($live);
                    $total += $r['synced'];
                    $errors = array_merge($errors, $r['errors']);
                }
                $this->info("Total prospects synchronisés : {$total}");
                foreach ($errors as $e) $this->warn($e);
                return $errors ? self::FAILURE : self::SUCCESS;
            }

            // Par défaut : tout
            $this->info('Synchronisation complète (lives + prospects)...');
            $r = $service->syncEverything();
            $this->printLivesReport($r['lives']);
            $this->info("Prospects synchronisés : {$r['prospects_synced']}");
            foreach ($r['prospects_errors'] as $e) $this->warn($e);

            return ($r['lives']['errors'] || $r['prospects_errors'])
                ? self::FAILURE
                : self::SUCCESS;
        } catch (\Throwable $e) {
            $this->error('Erreur : ' . $e->getMessage());
            return self::FAILURE;
        }
    }

    private function printLivesReport(array $r): void
    {
        $this->info("Lives synchronisés : {$r['synced']} / ignorés : {$r['skipped']}");
        foreach ($r['errors'] as $e) $this->warn('  • ' . $e);
    }

    private function printProspectsReport(array $r): void
    {
        $this->info("Prospects synchronisés : {$r['synced']} / ignorés : {$r['skipped']}");
        foreach ($r['errors'] as $e) $this->warn('  • ' . $e);
    }
}