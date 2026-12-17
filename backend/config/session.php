<?php

return [
    'driver' => env('SESSION_DRIVER', 'database'), 'lifetime' => 120, 'expire_on_close' => false, 'encrypt' => false,
    'files' => storage_path('framework/sessions'), 'connection' => null, 'table' => 'sessions', 'store' => null, 'lottery' => [2, 100],
    'cookie' => env('SESSION_COOKIE', 'opsflow_session'), 'path' => '/', 'domain' => env('SESSION_DOMAIN'),
    'secure' => env('SESSION_SECURE_COOKIE', false), 'http_only' => true, 'same_site' => env('SESSION_SAME_SITE', 'lax'), 'partitioned' => false,
];
