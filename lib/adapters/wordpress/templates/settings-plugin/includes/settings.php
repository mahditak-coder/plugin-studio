<?php
/**
 * صفحهٔ تنظیمات با Settings API.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class {{CLASS}} {

	const OPTION = '{{PREFIX}}settings';

	public static function init() {
		add_action( 'admin_menu', array( __CLASS__, 'menu' ) );
		add_action( 'admin_init', array( __CLASS__, 'register' ) );
	}

	public static function menu() {
		add_options_page(
			__( '{{NAME}}', '{{SLUG}}' ),
			__( '{{NAME}}', '{{SLUG}}' ),
			'manage_options',
			'{{SLUG}}-settings',
			array( __CLASS__, 'render' )
		);
	}

	public static function register() {
		register_setting(
			'{{SLUG}}-group',
			self::OPTION,
			array(
				'type'              => 'array',
				'sanitize_callback' => array( __CLASS__, 'sanitize' ),
				'default'           => array( 'message' => '' ),
			)
		);
	}

	public static function sanitize( $input ) {
		return array(
			'message' => isset( $input['message'] ) ? sanitize_text_field( (string) $input['message'] ) : '',
		);
	}

	public static function render() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'دسترسی مجاز نیست.', '{{SLUG}}' ), 403 );
		}
		$opts = wp_parse_args( get_option( self::OPTION, array() ), array( 'message' => '' ) );
		echo '<div class="wrap"><h1>' . esc_html( get_admin_page_title() ) . '</h1>';
		echo '<form method="post" action="options.php">';
		settings_fields( '{{SLUG}}-group' );
		echo '<table class="form-table"><tr><th scope="row">';
		echo '<label for="{{PREFIX}}message">' . esc_html__( 'پیام', '{{SLUG}}' ) . '</label>';
		echo '</th><td>';
		echo '<input id="{{PREFIX}}message" name="' . esc_attr( self::OPTION ) . '[message]" value="' . esc_attr( $opts['message'] ) . '" class="regular-text">';
		echo '</td></tr></table>';
		submit_button();
		echo '</form></div>';
	}
}
