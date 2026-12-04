<?php
// Copy outside public_html, e.g. ../sinecdo-private/creator-partners-config.php.
// Never commit an actual config or secret. Disabled by default.
return [
    'mode' => 'production',
    'enabled' => false,
    'privacy_approved' => false,
    'receiver_verified' => false,
    'privacy_version' => 'CP-2026-12-04.1',
    'receiver_url' => 'REPLACE_WITH_PRODUCTION_APPS_SCRIPT_EXEC_URL',
    'secret' => 'REPLACE_WITH_64_HEX_RANDOM_CHARACTERS',
];
