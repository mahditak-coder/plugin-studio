<?php
/**
 * شورتکدها.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * پاسخ شورتکد: متن سلام از استودیوی من.
 */
function {{PREFIX}}_hello_shortcode( $atts ) {
	$atts = shortcode_atts(
		array( 'name' => '' ),
		( is_array( $atts ) ? $atts : array() ),
		'{{SLUG}}_hello'
	);
	$name = {{PREFIX}}_clean_text( $atts['name'] );
	$text = __( 'سلام از استودیوی من', '{{SLUG}}' );
	if ( '' !== $name ) {
		$text .= '، ' . $name;
	}
	return '<p class="{{SLUG}}-hello">' . {{PREFIX}}_escape( $text ) . '</p>';
}

// شورتکد پایدار مورد انتظار آزمون پذیرش و شورتکد مختص پروژه
add_shortcode( 'plugin_studio_hello', '{{PREFIX}}_hello_shortcode' );
add_shortcode( '{{SLUG}}_hello', '{{PREFIX}}_hello_shortcode' );
