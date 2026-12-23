<?php

/**
 * Moves a processed request mail from the inbox into a result folder.
 * Called by the n8n workflow, because its built-in mail nodes cannot move mails.
 */

header("Content-Type: application/json; charset=utf-8");
header("Cache-Control: no-store");

const CONFIG_PATH = __DIR__ . '/../../join-private/move-mail-config.php';
const ALLOWED_FOLDERS = ['erledigt', 'zu bearbeiten'];
const MESSAGE_ID_PATTERN = '/^<[^<>\s]{1,900}>$/D';
const TIMEOUT_SECONDS = 15;

/**
 * Sends the JSON response and stops the script.
 *
 * @param int $status HTTP status code.
 * @param array $body Response data.
 * @return never
 */
function respond(int $status, array $body): never
{
    imap_errors();
    imap_alerts();
    http_response_code($status);
    echo json_encode($body);
    exit;
}

/**
 * Loads the mailbox credentials and the token from outside the web folder.
 *
 * @return array Values for server, user, password and token.
 */
function loadConfig(): array
{
    $config = is_file(CONFIG_PATH) ? require CONFIG_PATH : null;

    foreach (['server', 'user', 'password', 'token'] as $key) {
        if (!is_array($config) || !is_string($config[$key] ?? null) || $config[$key] === '') {
            respond(500, ['success' => false, 'error' => 'Configuration missing']);
        }
    }

    return $config;
}

/**
 * Stops the script unless the request carries the secret token.
 *
 * @param string $token Expected token.
 * @return void
 */
function requireToken(string $token): void
{
    if (!hash_equals($token, $_SERVER['HTTP_X_MOVE_TOKEN'] ?? '')) {
        respond(401, ['success' => false, 'error' => 'Not authorized']);
    }
}

/**
 * Reads the message ID and the target folder from the JSON payload.
 *
 * @return array Message ID and folder name.
 */
function readInput(): array
{
    $params = json_decode(file_get_contents('php://input'), true);
    $messageId = is_array($params) ? ($params['messageId'] ?? null) : null;
    $folder = is_array($params) ? ($params['folder'] ?? null) : null;

    if (!is_string($messageId) || !preg_match(MESSAGE_ID_PATTERN, $messageId)) {
        respond(400, ['success' => false, 'error' => 'Invalid message ID']);
    }

    if (!in_array($folder, ALLOWED_FOLDERS, true)) {
        respond(400, ['success' => false, 'error' => 'Folder not allowed']);
    }

    return [$messageId, $folder];
}

/**
 * Opens the inbox over an encrypted connection.
 *
 * @param array $config Mailbox credentials.
 * @return IMAP\Connection Open connection.
 */
function openInbox(array $config): IMAP\Connection
{
    imap_timeout(IMAP_OPENTIMEOUT, TIMEOUT_SECONDS);
    imap_timeout(IMAP_READTIMEOUT, TIMEOUT_SECONDS);
    $inbox = @imap_open(getServerPrefix($config) . 'INBOX', $config['user'], $config['password'], 0, 1);

    if ($inbox === false) {
        respond(502, ['success' => false, 'error' => 'Mailbox not reachable: ' . imap_last_error()]);
    }

    return $inbox;
}

/**
 * Builds the server part of a mailbox name.
 *
 * @param array $config Mailbox credentials.
 * @return string Server prefix, for example {host:993/imap/ssl}.
 */
function getServerPrefix(array $config): string
{
    return '{' . $config['server'] . ':993/imap/ssl}';
}

/**
 * Finds the full name of a folder, because servers may put INBOX in front of it.
 *
 * @param IMAP\Connection $inbox Open connection.
 * @param string $prefix Server prefix.
 * @param string $folder Folder name.
 * @return string|null Full folder name, or null if the folder is missing.
 */
function findFolder(IMAP\Connection $inbox, string $prefix, string $folder): ?string
{
    foreach (imap_list($inbox, $prefix, '*') ?: [] as $mailbox) {
        $name = substr($mailbox, strlen($prefix));
        if (in_array($name, [$folder, "INBOX.$folder", "INBOX/$folder"], true)) {
            return $name;
        }
    }

    return null;
}

/**
 * Puts a message ID into angle brackets, because some senders leave them out.
 *
 * @param string $messageId Message ID as sent.
 * @return string Message ID including angle brackets.
 */
function normalizeMessageId(string $messageId): string
{
    return '<' . trim($messageId, " \t\r\n<>") . '>';
}

/**
 * Collects the UIDs of all inbox mails with the given message ID.
 *
 * @param IMAP\Connection $inbox Open connection.
 * @param string $messageId Message ID including angle brackets.
 * @return array List of UIDs.
 */
function findUids(IMAP\Connection $inbox, string $messageId): array
{
    if (imap_num_msg($inbox) === 0) {
        return [];
    }

    $mails = imap_fetch_overview($inbox, '1:*') ?: [];
    $matches = array_filter($mails, fn($mail) => normalizeMessageId($mail->message_id ?? '') === $messageId);
    return array_column($matches, 'uid');
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(405, ['success' => false, 'error' => 'Method not allowed']);
}

$config = loadConfig();
requireToken($config['token']);
[$messageId, $folder] = readInput();

$inbox = openInbox($config);
$target = findFolder($inbox, getServerPrefix($config), $folder);

if ($target === null) {
    respond(500, ['success' => false, 'error' => 'Folder does not exist']);
}

$uids = findUids($inbox, $messageId);

if ($uids === []) {
    respond(404, ['success' => false, 'error' => 'Mail not found in inbox']);
}

// Closing with CL_EXPUNGE deletes every marked mail, so marks set by other mail programs are removed first
imap_clearflag_full($inbox, '1:*', '\\Deleted');

if (!imap_mail_move($inbox, implode(',', $uids), $target, CP_UID)) {
    respond(502, ['success' => false, 'error' => 'Mail could not be moved: ' . imap_last_error()]);
}

imap_close($inbox, CL_EXPUNGE);
respond(200, ['success' => true, 'folder' => $folder]);
