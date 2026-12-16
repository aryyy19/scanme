<?php

return [
    'public_url' => env('SCANME_PUBLIC_URL', 'http://localhost:5173'),
    'max_file_kb' => (int) env('SCANME_MAX_FILE_KB', 10240),
    'max_total_kb' => (int) env('SCANME_MAX_TOTAL_KB', 51200),
];
