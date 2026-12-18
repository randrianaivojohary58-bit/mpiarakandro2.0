<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\Admin\TeamController;
use App\Http\Controllers\Api\Admin\AgentController;
use App\Http\Controllers\Api\Gold\LiveController;
use App\Http\Controllers\Api\Gold\ProspectController;
use App\Http\Controllers\Api\Gold\StatsController;
use App\Http\Controllers\Api\Gold\CallController;
use App\Http\Controllers\Api\Gold\CommentController;
use App\Http\Controllers\Api\Gold\ConversionController;
use App\Http\Controllers\Api\Mailing\ProspectController as MailingProspectController;
use App\Http\Controllers\Api\Mailing\MessageController;
use App\Http\Controllers\Api\Mailing\InboxController;
use App\Http\Controllers\Api\Mailing\MessageController as MailingMessageController;

Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {

    Route::get('/user', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::middleware('role:ADMIN')->prefix('admin')->group(function () {

        Route::apiResource('teams', TeamController::class);

        Route::get('/agents', [AgentController::class, 'index']);
        Route::post('/agents', [AgentController::class, 'store']);

    });

    Route::middleware('role:GOLD_CALLER')
        ->prefix('gold')
        ->group(function () {

            // ---- Lives ----
            Route::get('/lives', [LiveController::class, 'index']);
            Route::post('/lives', [LiveController::class, 'store']);
            Route::get('/lives/{id}', [LiveController::class, 'show']);
            Route::post('/lives/{id}/start', [LiveController::class, 'start']);
            Route::post('/lives/{id}/finish', [LiveController::class, 'finish']);

            // ---- Prospects ----
            Route::get('/prospects', [ProspectController::class, 'index']);
            Route::post('/lives/{liveId}/prospects', [ProspectController::class, 'store']);

            // ---- Stats ----
            Route::get('/stats', [StatsController::class, 'index']);

            // ---- Appels ----
            Route::get('/calls/current', [CallController::class, 'current']);
            Route::post('/calls/finish', [CallController::class, 'finish']);
            Route::post('/calls/toggle', [CallController::class, 'toggle']);
            Route::post('/prospects/{prospectId}/call/start', [CallController::class, 'start']);

            // ---- Commentaires ----
            Route::get('/prospects/{prospectId}/comments', [CommentController::class, 'index']);
            Route::post('/prospects/{prospectId}/comments', [CommentController::class, 'store']);

            // ---- Conversion ----
            Route::post('/prospects/{prospectId}/convert', [ConversionController::class, 'convert']);

            // ---- Messages ----
            Route::get('/prospects/{prospectId}/messages', [MailingMessageController::class, 'index']);
            Route::post('/prospects/{prospectId}/messages', [MailingMessageController::class, 'store']);
        });

    Route::middleware('role:MAILING_AGENT')
        ->prefix('mailing')
        ->group(function () {
            Route::get('/inbox', [InboxController::class, 'index']);
            Route::get('/stats', [InboxController::class, 'stats']);

            Route::get('/prospects', [MailingProspectController::class, 'index']);
            Route::get('/prospects/{id}', [MailingProspectController::class, 'show']);

            Route::get(
                '/prospects/{prospectId}/messages',
                [MessageController::class, 'index']
            );

            Route::post(
                '/prospects/{prospectId}/messages',
                [MessageController::class, 'store']
            );

            Route::post(
                '/prospects/{prospectId}/messages/bot',
                [MessageController::class, 'storeBot']
            );

            Route::post(
                '/prospects/{prospectId}/messages/start',
                [MessageController::class, 'startBot']
            );

            // 🆕 Marquer comme lu
            Route::post(
                '/prospects/{prospectId}/read',
                [MessageController::class, 'markRead']
            );

            // 🌐 Traduction FR ⇄ DE (via l'IA)
            Route::post('/translate', [MessageController::class, 'translate']);
        });

});