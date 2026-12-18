<?php

namespace App\Http\Controllers\Api\Gold;

use App\Http\Controllers\Controller;
use App\Models\Call;
use App\Models\Prospect;
use Illuminate\Http\Request;

class CallController extends Controller
{
    public function current(Request $request)
    {
        $user = $request->user();

        $call = Call::where('gold_caller_id', $user->id)
            ->where('status', Call::STATUS_IN_PROGRESS)
            ->with(['prospect:id,name', 'live:id,title'])
            ->latest('started_at')
            ->first();

        return response()->json(['call' => $call]);
    }

    public function start(Request $request, int $prospectId)
    {
        $user = $request->user();
        $prospect = Prospect::with('live')->findOrFail($prospectId);

        if (!$prospect->live || $prospect->live->gold_caller_id !== $user->id) {
            return response()->json(['message' => 'Prospect hors de votre périmètre.'], 403);
        }

        // Termine tout appel en cours pour ce Gold Caller
        Call::where('gold_caller_id', $user->id)
            ->where('status', Call::STATUS_IN_PROGRESS)
            ->each(function ($c) {
                $d = $c->started_at ? now()->diffInSeconds($c->started_at) : 0;
                $c->update([
                    'ended_at'         => now(),
                    'duration_seconds' => $d,
                    'status'           => Call::STATUS_ENDED,
                ]);
            });

        $call = Call::create([
            'live_id'        => $prospect->live->id,
            'prospect_id'    => $prospect->id,
            'gold_caller_id' => $user->id,
            'started_at'     => now(),
            'mic_on'         => true,
            'camera_on'      => true,
            'status'         => Call::STATUS_IN_PROGRESS,
        ]);

        return response()->json([
            'call' => $call->load('prospect:id,name'),
        ], 201);
    }

    public function finish(Request $request)
    {
        $user = $request->user();

        $call = Call::where('gold_caller_id', $user->id)
            ->where('status', Call::STATUS_IN_PROGRESS)
            ->latest('started_at')
            ->first();

        if (!$call) {
            return response()->json(['message' => 'Aucun appel en cours.'], 404);
        }

        $duration = $call->started_at ? now()->diffInSeconds($call->started_at) : 0;

        $call->update([
            'ended_at'         => now(),
            'duration_seconds' => $duration,
            'status'           => Call::STATUS_ENDED,
        ]);

        return response()->json(['call' => $call]);
    }

    public function toggle(Request $request)
    {
        $validated = $request->validate([
            'field' => ['required', 'in:mic_on,camera_on'],
        ]);

        $user = $request->user();

        $call = Call::where('gold_caller_id', $user->id)
            ->where('status', Call::STATUS_IN_PROGRESS)
            ->latest('started_at')
            ->firstOrFail();

        $call->update([
            $validated['field'] => !$call->{$validated['field']},
        ]);

        return response()->json(['call' => $call]);
    }
}