<?php
/**
 * Plugin Name: {{NAME}}
 * Plugin URI:  https://example.local/plugins/{{SLUG}}
 * Description: صفحهٔ تنظیمات وردپرس با Settings API، nonce و بررسی capability.
 * Version:     1.0.0
 * Requires at least: 6.0
 * Requires PHP: 7.4
 * Author:      Plugin Studio
 * License:     GPLv2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: {{SLUG}}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( '{{PREFIX}}VERSION', '1.0.0' );
define( '{{PREFIX}}DIR', plugin_dir_path( __FILE__ ) );

require_once {{PREFIX}}DIR . 'includes/settings.php';

{{CLASS}}::init();
