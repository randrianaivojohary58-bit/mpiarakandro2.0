<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'livecreator' => [
        'base_url' => env('LIVECREATOR_BASE_URL', 'https://api.livecreator.example.com/v1'),
        'api_key'  => env('LIVECREATOR_API_KEY'),
        'timeout'  => env('LIVECREATOR_TIMEOUT', 15),
    ],

    // ---------- IA (bot prospect) ----------
    'ai' => [
        'provider' => env('AI_PROVIDER', 'groq'),
        'api_key'  => env('AI_API_KEY'),
        'model'    => env('AI_MODEL', 'llama-3.3-70b-versatile'),
        'base_url' => env('AI_BASE_URL', 'https://api.groq.com/openai/v1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];