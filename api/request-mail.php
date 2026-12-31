<?php

// CORS headers (only the Join pages may call this script)
$allowedOrigins = [
    'https://join.mustafa-impis.de',
    'http://127.0.0.1:5501',
    'http://localhost:5501',
];
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';

header("Content-Type: application/json; charset=utf-8");
header("Vary: Origin");

if (!in_array($origin, $allowedOrigins, true)) {
    http_response_code(403);
    echo json_encode(['success' => false, 'error' => 'Origin not allowed']);
    exit;
}

header("Access-Control-Allow-Origin: " . $origin);
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");

$siteEmail = "requests@mustafa-impis.de";
$maxLengths = ['name' => 80, 'email' => 254, 'subject' => 120, 'message' => 5000];
$emailPattern = '/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/Du';

/**
 * Returns a trimmed text field of the payload, or an empty string.
 *
 * @param mixed $params Decoded JSON payload.
 * @param string $key Name of the field.
 * @return string Trimmed value.
 */
function readField($params, string $key): string
{
    $value = is_object($params) ? ($params->$key ?? '') : '';
    return is_string($value) ? (preg_replace('/^\s+|\s+$/u', '', $value) ?? '') : '';
}

/**
 * Sends the error response and stops the script.
 *
 * @param int $status HTTP status code.
 * @param string $error Cause of the rejection.
 * @return never
 */
function rejectRequest(int $status, string $error): never
{
    http_response_code($status);
    echo json_encode(['success' => false, 'error' => $error]);
    exit;
}

switch ($_SERVER['REQUEST_METHOD']) {

    case 'OPTIONS':
        // Preflight request
        http_response_code(200);
        exit;

    case 'POST':
        // Read raw JSON payload
        $json = file_get_contents('php://input');
        $params = json_decode($json);

        if (json_last_error() !== JSON_ERROR_NONE) {
            rejectRequest(400, 'Invalid JSON');
        }

        if (!is_object($params)) {
            rejectRequest(400, 'Invalid input data');
        }

        if (($params->website ?? '') !== '') {
            echo json_encode(['success' => true]);
            exit;
        }

        $fields = [];
        foreach ($maxLengths as $key => $maxLength) {
            $fields[$key] = readField($params, $key);
            if ($fields[$key] === '' || mb_strlen($fields[$key], 'UTF-8') > $maxLength) {
                rejectRequest(400, 'Invalid input data');
            }
        }
        $email = strtolower($fields['email']);

        if (!preg_match($emailPattern, $email) || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            rejectRequest(400, 'Invalid email address');
        }

        if (preg_match('/[\r\n\x{2028}\x{2029}]/u', $fields['name'] . $fields['subject'])) {
            rejectRequest(400, 'Line breaks are not allowed in name and subject');
        }

        $ownDomain = strstr($siteEmail, '@');
        if (str_ends_with($email, $ownDomain) || preg_match('/[,;:<>()"\'\\\\]/', $email)) {
            rejectRequest(400, 'This address cannot send requests');
        }

        $recipient = $siteEmail;
        mb_internal_encoding('UTF-8');
        $subject = mb_encode_mimeheader($fields['subject'], 'UTF-8', 'B');

        $mailBody = "Name: {$fields['name']}\nEmail: {$email}\n\n{$fields['message']}\n";

        // Mail headers
        $headers = [];
        $headers[] = 'MIME-Version: 1.0';
        $headers[] = 'Content-type: text/plain; charset=utf-8';
        $headers[] = 'Content-Transfer-Encoding: base64';
        $headers[] = 'From: Join Request Form <' . $siteEmail . '>';
        $headers[] = 'Reply-To: ' . $email;
        $headers[] = 'Return-Path: ' . $siteEmail;

        // Send mail
        $success = mail(
            $recipient,
            $subject,
            chunk_split(base64_encode($mailBody)),
            implode("\r\n", $headers),
            '-f ' . $siteEmail
        );

        if ($success) {
            echo json_encode(['success' => true]);
        } else {
            rejectRequest(500, 'Mail delivery failed');
        }

        break;

    default:
        rejectRequest(405, 'Method not allowed');
}
