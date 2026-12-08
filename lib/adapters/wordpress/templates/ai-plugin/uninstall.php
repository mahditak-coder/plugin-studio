<?php
/**
 * حذف تنظیمات و داده‌های {{NAME}} از جمله کلید API.
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

delete_option( '{{PREFIX}}ai_settings' );
delete_transient( '{{PREFIX}}ai_limit' );
