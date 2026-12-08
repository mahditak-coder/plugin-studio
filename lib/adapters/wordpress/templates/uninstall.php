<?php
/**
 * حذف کامل دادههای {{NAME}} هنگام حذف افزونه.
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

delete_option( '{{PREFIX}}_message' );
