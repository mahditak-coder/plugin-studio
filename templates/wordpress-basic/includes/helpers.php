<?php
/**
 * توابع کمکی با پیشوند یکتا.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * پاکسازی یک رشتهٔ ورودی.
 */
function {{PREFIX}}_clean_text( $value ) {
	if ( is_array( $value ) || is_object( $value ) ) {
		return '';
	}
	return sanitize_text_field( wp_strip_all_tags( (string) $value ) );
}

/**
 * خواندن پیام ذخیرهشده.
 */
function {{PREFIX}}_get_message() {
	$value = get_option( '{{PREFIX}}_message', 'سلام از استودیوی من' );
	return {{PREFIX}}_clean_text( $value );
}

/**
 * نمایش ایمن متن.
 */
function {{PREFIX}}_escape( $value ) {
	return esc_html( {{PREFIX}}_clean_text( $value ) );
}
