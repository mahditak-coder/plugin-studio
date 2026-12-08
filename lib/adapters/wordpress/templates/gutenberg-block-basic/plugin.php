<?php
/**
 * Plugin Name: {{NAME}}
 * Plugin URI:  https://example.local/plugins/{{SLUG}}
 * Description: بلوک Gutenberg ساده با block.json معتبر و assets آماده.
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

add_action(
	'init',
	function () {
		if ( ! function_exists( 'register_block_type' ) ) {
			return;
		}
		register_block_type( {{PREFIX}}DIR . 'block.json' );
	}
);
