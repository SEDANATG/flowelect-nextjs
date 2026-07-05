<?php
/**
 * End-to-end security tests for WordPress endpoints.
 *
 * Run inside the WordPress container (or any environment with wp-load.php):
 *
 *   php tests/security/php-endpoints-test.php
 *
 * The script tests:
 *  - UltraMsg webhook token validation
 *  - MinIO media expiring URLs
 *  - Document view/download DB linkage
 */

if (!defined('ABSPATH')) {
    // Try to bootstrap WordPress from common locations.
    $candidates = array(
        __DIR__ . '/../../wp-load.php',
        __DIR__ . '/../../../wp-load.php',
        '/var/www/html/wp-load.php',
    );
    $loaded = false;
    foreach ($candidates as $candidate) {
        if (file_exists($candidate)) {
            require_once $candidate;
            $loaded = true;
            break;
        }
    }
    if (!$loaded) {
        fwrite(STDERR, "wp-load.php not found. Run this script inside the WordPress container.\n");
        exit(1);
    }
}

class Security_Test_Runner {

    private $passed = 0;
    private $failed = 0;
    private $results = array();

    public function assert($name, $condition, $details = '') {
        if ($condition) {
            $this->passed++;
            $this->results[] = array('ok' => true, 'name' => $name);
            echo "✓ {$name}\n";
        } else {
            $this->failed++;
            $this->results[] = array('ok' => false, 'name' => $name, 'details' => $details);
            echo "✗ {$name}" . ($details ? " — {$details}" : '') . "\n";
        }
    }

    public function run() {
        echo "=== UltraMsg Webhook Tests ===\n";
        $this->test_webhook();

        echo "\n=== MinIO Media URL Tests ===\n";
        $this->test_minio_media_urls();

        echo "\n=== Document Controller Tests ===\n";
        $this->test_document_controller();

        $total = $this->passed + $this->failed;
        echo "\n{$this->passed}/{$total} tests passed\n";
        return $this->failed === 0 ? 0 : 1;
    }

    private function test_webhook() {
        // 1. Request without token should be rejected.
        $code = $this->dispatch_webhook(array(
            'event_type' => 'message_received',
            'data' => array('from' => '22890123456@c.us', 'body' => 'OUI'),
        ));
        $this->assert('webhook rejects request without token', $code === 403, "got {$code}");

        // 2. Request with instanceId only should be rejected.
        update_option('message_settings_ultramsg_instance_id', 'instance6022');
        $code = $this->dispatch_webhook(array(
            'event_type' => 'message_received',
            'instanceId' => '6022',
            'data' => array('from' => '22890123456@c.us', 'body' => 'OUI'),
        ));
        $this->assert('webhook rejects instanceId-only auth', $code === 403, "got {$code}");

        // 3. Request with valid token should pass basic auth. Use a non-message
        // event so the test does not send bot replies or mutate consent state.
        $token = bin2hex(random_bytes(32));
        update_option('hcte_ultramsg_webhook_token', $token);
        $code = $this->dispatch_webhook(array(
            'event_type' => 'message_ack',
            'data' => array('from' => '22890123456@c.us', 'body' => 'OUI'),
        ), $token);
        $this->assert('webhook accepts valid token', $code === 200, "got {$code}");

        // 4. Request with wrong token should be rejected.
        $code = $this->dispatch_webhook(array(
            'event_type' => 'message_received',
            'data' => array('from' => '22890123456@c.us', 'body' => 'OUI'),
        ), 'wrong');
        $this->assert('webhook rejects wrong token', $code === 403, "got {$code}");
    }

    private function dispatch_webhook(array $payload, string $token = ''): int {
        $request = new WP_REST_Request('POST', '/hcte/v1/webhook/ultramsg');
        $request->set_header('content-type', 'application/json');
        $request->set_body(wp_json_encode($payload));
        if ($token !== '') {
            $request->set_param('token', $token);
        }
        $response = rest_do_request($request);
        return (int) $response->get_status();
    }

    private function test_minio_media_urls() {
        if (!function_exists('hcte_minio_media_public_url')) {
            $this->assert('hcte-minio-media.php loaded', false, 'functions not available');
            return;
        }

        $key = 'wordpress-media/2026/01/test.jpg';
        $url = hcte_minio_media_public_url(42, $key, 3600);

        $this->assert('media URL contains expires parameter', strpos($url, 'expires=') !== false, $url);
        $this->assert('media URL contains token parameter', strpos($url, 'token=') !== false, $url);

        // Verify token depends on expiration.
        $url2 = hcte_minio_media_public_url(42, $key, 1800);
        parse_str(parse_url($url, PHP_URL_QUERY), $parts1);
        parse_str(parse_url($url2, PHP_URL_QUERY), $parts2);
        $this->assert('media token differs with different TTL', $parts1['token'] !== $parts2['token']);

        // Verify key validation rejects traversal.
        $this->assert('media key validation rejects traversal', !hcte_minio_media_valid_key('wordpress-media/../../etc/passwd'));
        $this->assert('media key validation rejects absolute path', !hcte_minio_media_valid_key('/wordpress-media/file.jpg'));
        $this->assert('media key validation accepts valid key', hcte_minio_media_valid_key($key));
    }

    private function test_document_controller() {
        global $wpdb;
        $request = new WP_REST_Request('GET', '/hcte/v1/documents/view');
        $request->set_param('key', 'unknown-key');
        $response = rest_do_request($request);
        $code = (int) $response->get_status();
        $this->assert('documents/view is not public', in_array($code, array(401, 403), true), "got {$code}");

        $request = new WP_REST_Request('GET', '/hcte/v1/documents/download/999999999');
        $request->set_param('id', 999999999);
        $response = rest_do_request($request);
        $code = (int) $response->get_status();
        $this->assert('documents/download is not public without auth', in_array($code, array(401, 403), true), "got {$code}");
    }
}

$runner = new Security_Test_Runner();
exit($runner->run());
