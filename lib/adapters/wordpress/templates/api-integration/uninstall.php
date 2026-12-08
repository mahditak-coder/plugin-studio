<?php
/**
 * پاکسازی {{NAME}}.
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

delete_option( '{{PREFIX}}api_cache' );
