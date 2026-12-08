<?php
/**
 * کلاینت API خارجی با timeout و مدیریت خطا.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * دریافت داده از API خارجی.
 *
 * @return array{ok:bool,data:mixed,error:string}
 */
function {{PREFIX}}fetch_remote_data() {
	$response = wp_remote_get(
		{{PREFIX}}API_ENDPOINT,
		array(
			'timeout' => 10,
			'headers' => array( 'Accept' => 'application/json' ),
		)
	);
	if ( is_wp_error( $response ) ) {
		return array( 'ok' => false, 'data' => null, 'error' => $response->get_error_message() );
	}
	$code = (int) wp_remote_retrieve_response_code( $response );
	if ( $code < 200 || $code >= 300 ) {
		return array( 'ok' => false, 'data' => null, 'error' => 'HTTP ' . $code );
	}
	$body = json_decode( wp_remote_retrieve_body( $response ), true );
	if ( ! is_array( $body ) ) {
		return array( 'ok' => false, 'data' => null, 'error' => 'پاسخ JSON نامعتبر است' );
	}
	return array( 'ok' => true, 'data' => $body, 'error' => '' );
}
