<?php

return ['default' => env('MAIL_MAILER', 'log'), 'mailers' => ['log' => ['transport' => 'log', 'channel' => 'single']], 'from' => ['address' => 'hello@opsflow.example', 'name' => 'OpsFlow']];
