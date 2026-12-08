<?php
/**
 * Plugin Name: {{NAME}}
 * Plugin URI:  https://example.local/plugins/{{SLUG}}
 * Description: REST route داخلی و اتصال امن به API خارجی با timeout و مدیریت خطا.
 * Version:     1.0.0
 * Requires at least: 6.0
 * Requires PHP: 7.4
 * Author:      Plugin Studio
 * License:     GPLv2 or later
 * Text Domain: {{SLUG}}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( '{{PREFIX}}DIR', plugin_dir_path( __FILE__ ) );
define( '{{PREFIX}}API_ENDPOINT', 'https://api.example.com/data' );

require_once {{PREFIX}}DIR . 'includes/client.php';
require_once {{PREFIX}}DIR . 'includes/rest.php';

add_action( 'rest_api_init', array( '{{CLASS}}_Rest', 'register' ) );
