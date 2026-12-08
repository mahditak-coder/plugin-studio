<?php
/**
 * Plugin Name: {{NAME}}
 * Plugin URI:  https://example.local/plugins/{{SLUG}}
 * Description: تخفیف خودکار برای سفارش‌های بالای مبلغ مشخص.
 * Version:     1.0.0
 * Requires at least: 6.0
 * Requires PHP: 7.4
 * WC requires at least: 7.0
 * Author:      Plugin Studio
 * License:     GPLv2 or later
 * Text Domain: {{SLUG}}
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( '{{PREFIX}}DIR', plugin_dir_path( __FILE__ ) );

add_action(
	'plugins_loaded',
	function () {
		if ( ! class_exists( 'WooCommerce' ) ) {
			add_action(
				'admin_notices',
				function () {
					echo '<div class="notice notice-warning"><p>' . esc_html__( '{{NAME}} نیازمند ووکامرس فعال است.', '{{SLUG}}' ) . '</p></div>';
				}
			);
			return;
		}
		require_once {{PREFIX}}DIR . 'includes/settings.php';
		require_once {{PREFIX}}DIR . 'includes/discount.php';
	}
);
