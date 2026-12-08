<?php
/**
 * پاکسازی تنظیمات {{NAME}}.
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

delete_option( '{{PREFIX}}discount_threshold' );
delete_option( '{{PREFIX}}discount_percent' );
