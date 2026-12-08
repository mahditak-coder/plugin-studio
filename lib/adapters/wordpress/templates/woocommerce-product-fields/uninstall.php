<?php
/**
 * پاکسازی meta فیلد محصول {{NAME}}.
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

delete_post_meta_by_key( '_{{SLUG}}_extra_note' );
