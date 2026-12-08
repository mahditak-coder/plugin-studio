<?php
/**
 * پاکسازی داده‌های {{NAME}}.
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

delete_option( '{{PREFIX}}settings' );
