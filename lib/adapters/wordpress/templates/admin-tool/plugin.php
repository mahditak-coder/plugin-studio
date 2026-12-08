<?php
/**
 * Plugin Name: {{NAME}}
 * Plugin URI:  https://example.local/plugins/{{SLUG}}
 * Description: ابزار مدیریت در پیشخوان وردپرس با دسترسی محدود.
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

require_once {{PREFIX}}DIR . 'includes/admin-page.php';

{{CLASS}}::init();
