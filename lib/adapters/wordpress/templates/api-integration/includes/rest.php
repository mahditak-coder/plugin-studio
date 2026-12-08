<?php
/**
 * REST route داخلی با permission_callback.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class {{CLASS}}_Rest {

	const NAMESPACE = '{{SLUG}}/v1';

	public static function register() {
		register_rest_route(
			self::NAMESPACE,
			'/data',
			array(
				'methods'             => WP_REST_Server::READABLE,
				'callback'            => array( __CLASS__, 'get_data' ),
				'permission_callback' => array( __CLASS__, 'can_read' ),
			)
		);
	}

	public static function can_read() {
		return current_user_can( 'read' );
	}

	public static function get_data( WP_REST_Request $request ) {
		$result = {{PREFIX}}fetch_remote_data();
		if ( ! $result['ok'] ) {
			return new WP_Error( '{{SLUG}}_remote_error', $result['error'], array( 'status' => 502 ) );
		}
		return rest_ensure_response( array( 'ok' => true, 'data' => $result['data'] ) );
	}
}
