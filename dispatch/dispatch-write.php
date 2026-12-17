<?php
/**
 * dispatch-write.php — the host side of the Dispatch Deck's decision packet.
 *
 * WHAT THIS IS
 * The deck reads its decision packet (the master prompt, the rules file and the
 * decision ledger) from `dispatch/dispatch-build.json`. When a decision is
 * written on a machine, this file puts it there — on the live host, so every
 * copy of the deck picks it up on the next sync.
 *
 *   POST  (json)  {packet: {...}, key: "..."}   → writes the packet, answers {ok:true}
 *   GET             → answers the packet that is stored now
 *
 * WHERE TO PUT IT
 * Upload it to the root of the PHP host, beside `dispatch.html` and the
 * `dispatch/` folder — that is where the deck expects to find the packet.
 * (This file lives in `dispatch/` in the repo only so it travels with the
 * deck's sources; deploy the copy at the host root.) It is also safe to
 * upload it inside `dispatch/` — it detects that and still writes the same
 * `dispatch/dispatch-build.json` the browser reads, so the write and the
 * read are the same place.
 *
 * THE KEY
 * Put your own key in DISPATCH_KEY below and type the same key in the deck
 * (Settings → Publish). The key stops anyone else from changing how calls are
 * routed. It is checked before anything is written, and nothing is echoed back.
 *
 * Requirements: PHP 7.4+ with JSON (default everywhere).
 */

declare(strict_types=1);

/* ------------------------------------------------------------------ config */
const DISPATCH_KEY = 'PUT-YOUR-OWN-KEY-HERE';   /* the deck types the same key */

/* The packet lives at `<root>/dispatch/dispatch-build.json`. Deployed at the
   host root that is __DIR__/dispatch/…; deployed inside dispatch/ it is
   simply __DIR__/… — resolve whichever layout this copy was placed in. */
define('PACKET_FILE', basename(__DIR__) === 'dispatch'
    ? __DIR__ . '/dispatch-build.json'
    : __DIR__ . '/dispatch/dispatch-build.json');
const MAX_BYTES    = 512 * 1024;                 /* a packet is a few KB */
const ALLOWED_ORIGINS = [
    'https://aidekupal.unaux.com',
    'https://gret521x-coder.github.io',
    'http://localhost',
    'http://127.0.0.1',
];

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$host   = $_SERVER['HTTP_HOST'] ?? '';
$self   = ($origin !== '' && $host !== '' && in_array($origin, ['https://' . $host, 'http://' . $host], true));
if ($origin !== '' && ($self || in_array($origin, ALLOWED_ORIGINS, true) || preg_match('#^https?://(localhost|127\.0\.0\.1)(:\d+)?$#', $origin))) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
}
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Max-Age: 86400');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function json_out(int $status, array $body): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function key_ok(): bool
{
    $wanted = trim(DISPATCH_KEY);
    if ($wanted === '' || $wanted === 'PUT-YOUR-OWN-KEY-HERE') {
        return false;
    }
    $sent = $_SERVER['HTTP_X_DISPATCH_KEY'] ?? '';
    if ($sent === '') {
        $raw = file_get_contents('php://input');
        $j = json_decode($raw ?: '[]', true);
        $sent = is_array($j) ? (string) ($j['key'] ?? '') : '';
    }
    return $sent !== '' && hash_equals($wanted, $sent);
}

/* ------------------------------------------------------------------- read */
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    if (!is_file(PACKET_FILE)) {
        json_out(404, ['ok' => false, 'error' => 'no packet file yet at ' . basename(PACKET_FILE)]);
    }
    $raw = (string) @file_get_contents(PACKET_FILE);
    $packet = json_decode($raw, true);
    if (!is_array($packet)) {
        json_out(500, ['ok' => false, 'error' => 'the packet file is not JSON']);
    }
    json_out(200, ['ok' => true, 'packet' => $packet]);
}

/* ------------------------------------------------------------------ write */
if (!key_ok()) {
    json_out(403, ['ok' => false, 'error' => 'the key is wrong, or DISPATCH_KEY is still the placeholder']);
}

$raw = (string) file_get_contents('php://input');
if (strlen($raw) > MAX_BYTES) {
    json_out(413, ['ok' => false, 'error' => 'the packet is too big']);
}
$body = json_decode($raw, true);
if (!is_array($body) || !isset($body['packet']) || !is_array($body['packet'])) {
    json_out(400, ['ok' => false, 'error' => 'the body must carry a packet']);
}

$packet = $body['packet'];
if (!isset($packet['decisions']) || !is_array($packet['decisions'])) {
    json_out(400, ['ok' => false, 'error' => 'the packet has no decisions']);
}
if (count($packet['decisions']) > 200) {
    json_out(400, ['ok' => false, 'error' => 'too many decisions']);
}
if (!isset($packet['build']) || trim((string) $packet['build']) === '') {
    json_out(400, ['ok' => false, 'error' => 'the packet has no build']);
}

/* Keep the file lists the host already knows about when the packet omits them. */
if (is_file(PACKET_FILE)) {
    $old = json_decode((string) @file_get_contents(PACKET_FILE), true);
    if (is_array($old)) {
        if (!isset($packet['master']) && isset($old['master'])) $packet['master'] = $old['master'];
        if (!isset($packet['rules'])  && isset($old['rules']))  $packet['rules']  = $old['rules'];
        if (!isset($packet['source']) && isset($old['source'])) $packet['source'] = $old['source'];
    }
}

$json = json_encode($packet, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
if ($json === false) {
    json_out(500, ['ok' => false, 'error' => 'the packet could not be encoded']);
}

$dir = dirname(PACKET_FILE);
if (!is_dir($dir)) {
    @mkdir($dir, 0755, true);
}
if (!is_writable($dir)) {
    json_out(500, ['ok' => false, 'error' => 'the folder is not writable by the web server']);
}

/* Write it in one go: a temp file beside it, then a rename. A reader never
   sees half a packet. */
$tmp = $dir . '/.dispatch-build.tmp';
if (@file_put_contents($tmp, $json, LOCK_EX) === false) {
    json_out(500, ['ok' => false, 'error' => 'could not write the packet']);
}
if (!@rename($tmp, PACKET_FILE)) {
    @unlink($tmp);
    json_out(500, ['ok' => false, 'error' => 'could not swap the packet into place']);
}

json_out(200, [
    'ok' => true,
    'build' => $packet['build'],
    'updated' => $packet['updated'] ?? '',
    'decisions' => count($packet['decisions']),
    'file' => basename(PACKET_FILE),
]);
