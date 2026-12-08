<?php
/**
 * تنظیمات provider و کلید API. کلید هرگز کامل نمایش داده نمی‌شود.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class {{CLASS}}_Settings {

	const OPTION = '{{PREFIX}}ai_settings';

	public static function init() {
		add_action( 'admin_menu', array( __CLASS__, 'menu' ) );
		add_action( 'admin_init', array( __CLASS__, 'register' ) );
	}

	public static function defaults() {
		return array( 'provider' => 'https://api.openai.com/v1/chat/completions', 'model' => 'gpt-4o-mini', 'api_key' => '' );
	}

	public static function get() {
		return wp_parse_args( get_option( self::OPTION, array() ), self::defaults() );
	}

	public static function mask( $key ) {
		$key = (string) $key;
		if ( '' === $key ) {
			return '';
		}
		return str_repeat( '•', max( 0, strlen( $key ) - 4 ) ) . substr( $key, -4 );
	}

	public static function menu() {
		add_options_page( __( '{{NAME}}', '{{SLUG}}' ), __( '{{NAME}}', '{{SLUG}}' ), 'manage_options', '{{SLUG}}-settings', array( __CLASS__, 'render' ) );
	}

	public static function register() {
		register_setting( '{{SLUG}}-ai-group', self::OPTION, array( 'sanitize_callback' => array( __CLASS__, 'sanitize' ) ) );
	}

	public static function sanitize( $input ) {
		$current = self::get();
		$provider = isset( $input['provider'] ) ? esc_url_raw( (string) $input['provider'] ) : $current['provider'];
		$model = isset( $input['model'] ) ? sanitize_text_field( (string) $input['model'] ) : $current['model'];
		$key = isset( $input['api_key'] ) ? trim( (string) $input['api_key'] ) : '';
		if ( '' === $key || false !== strpos( $key, '•' ) ) {
			$key = $current['api_key']; // مقدار ماسک‌شده کلید قبلی را حفظ می‌کند.
		}
		return array( 'provider' => $provider, 'model' => $model, 'api_key' => $key );
	}

	public static function render() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'دسترسی مجاز نیست.', '{{SLUG}}' ), 403 );
		}
		$opts = self::get();
		echo '<div class="wrap"><h1>' . esc_html( get_admin_page_title() ) . '</h1>';
		echo '<p>' . esc_html__( 'کلید API فقط توسط مدیر سایت وارد می‌شود و در کد ذخیره نمی‌گردد.', '{{SLUG}}' ) . '</p>';
		echo '<form method="post" action="options.php">';
		settings_fields( '{{SLUG}}-ai-group' );
		echo '<table class="form-table">';
		echo '<tr><th><label for="{{PREFIX}}provider">' . esc_html__( 'آدرس سرویس', '{{SLUG}}' ) . '</label></th><td>';
		echo '<input id="{{PREFIX}}provider" class="regular-text" dir="ltr" name="' . esc_attr( self::OPTION ) . '[provider]" value="' . esc_attr( $opts['provider'] ) . '"></td></tr>';
		echo '<tr><th><label for="{{PREFIX}}model">' . esc_html__( 'مدل', '{{SLUG}}' ) . '</label></th><td>';
		echo '<input id="{{PREFIX}}model" class="regular-text" dir="ltr" name="' . esc_attr( self::OPTION ) . '[model]" value="' . esc_attr( $opts['model'] ) . '"></td></tr>';
		echo '<tr><th><label for="{{PREFIX}}api_key">' . esc_html__( 'کلید API', '{{SLUG}}' ) . '</label></th><td>';
		echo '<input id="{{PREFIX}}api_key" type="password" autocomplete="off" class="regular-text" dir="ltr" name="' . esc_attr( self::OPTION ) . '[api_key]" value="' . esc_attr( self::mask( $opts['api_key'] ) ) . '" placeholder="sk-...">';
		echo '<p class="description">' . esc_html__( 'برای تغییر، کلید جدید را وارد کنید؛ خالی گذاشتن مقدار فعلی را حفظ می‌کند.', '{{SLUG}}' ) . '</p></td></tr>';
		echo '</table>';
		submit_button();
		echo '</form></div>';
	}
}
