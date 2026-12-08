<?php
/**
 * Plugin Name: {{NAME}}
 * Plugin URI:  https://example.local/plugins/{{SLUG}}
 * Description: خلاصه‌سازی نوشته‌ها با سرویس هوش مصنوعی؛ کلید API توسط مدیر سایت وارد می‌شود.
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
define( '{{PREFIX}}URL', plugin_dir_url( __FILE__ ) );

require_once {{PREFIX}}DIR . 'includes/ai-client.php';
require_once {{PREFIX}}DIR . 'includes/settings.php';
require_once {{PREFIX}}DIR . 'includes/ajax.php';

{{CLASS}}_Settings::init();
{{CLASS}}_Ajax::init();
