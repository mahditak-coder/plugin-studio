<?php
/**
 * کلاینت هوش مصنوعی: wp_remote_post با timeout، مدیریت خطا و rate limit.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * درخواست خلاصه‌سازی.
 *
 * @param string $content متن ورودی.
 * @return string|WP_Error
 */
function {{PREFIX}}ai_summarize( $content ) {
	$opts = {{CLASS}}_Settings::get();
	if ( empty( $opts['api_key'] ) ) {
		return new WP_Error( '{{SLUG}}_missing_key', __( 'کلید API تنظیم نشده است.', '{{SLUG}}' ) );
	}
	$limit_key = '{{PREFIX}}ai_limit';
	if ( get_transient( $limit_key ) ) {
		return new WP_Error( '{{SLUG}}_rate_limited', __( 'تعداد درخواست‌ها زیاد است؛ کمی بعد تلاش کنید.', '{{SLUG}}' ) );
	}
	set_transient( $limit_key, 1, 30 );

	$payload = array(
		'model'    => $opts['model'],
		'messages' => array(
			array( 'role' => 'system', 'content' => 'خلاصهٔ کوتاه فارسی بنویس.' ),
			array( 'role' => 'user', 'content' => wp_strip_all_tags( (string) $content ) ),
		),
	);
	$response = wp_remote_post(
		$opts['provider'],
		array(
			'timeout'     => 20,
			'headers'     => array(
				'Authorization' => 'Bearer ' . $opts['api_key'],
				'Content-Type'  => 'application/json',
			),
			'body'        => wp_json_encode( $payload ),
			'data_format' => 'body',
		)
	);
	if ( is_wp_error( $response ) ) {
		return $response;
	}
	$code = (int) wp_remote_retrieve_response_code( $response );
	if ( 429 === $code ) {
		return new WP_Error( '{{SLUG}}_rate_limited', __( 'سرویس هوش مصنوعی محدودیت درخواست اعلام کرد.', '{{SLUG}}' ) );
	}
	if ( $code < 200 || $code >= 300 ) {
		return new WP_Error( '{{SLUG}}_http_' . $code, sprintf( __( 'خطای سرویس: HTTP %d', '{{SLUG}}' ), $code ) );
	}
	$body = json_decode( wp_remote_retrieve_body( $response ), true );
	$text = isset( $body['choices'][0]['message']['content'] ) ? (string) $body['choices'][0]['message']['content'] : '';
	if ( '' === $text ) {
		return new WP_Error( '{{SLUG}}_empty', __( 'پاسخی از مدل دریافت نشد.', '{{SLUG}}' ) );
	}
	return sanitize_textarea_field( $text );
}
