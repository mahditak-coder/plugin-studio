// قطعه‌کد AI برای وردپرس/ووکامرس: سمت سرور، با nonce، capability، timeout و rate limit.
export const wordpressBootstrap = String.raw`<?php
/**
 * لایهٔ هوش مصنوعی {{NAME}} (ساخته‌شده با Plugin Studio).
 * کلید فقط در option یا ثابت wp-config.php نگهداری می‌شود.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

function {{PREFIX}}ai_settings() {
	$defaults = array(
		'provider' => 'openai-compatible',
		'endpoint' => 'https://api.openai.com/v1/chat/completions',
		'model'    => 'gpt-4o-mini',
		'api_key'  => '',
		'timeout'  => 30,
	);
	$settings = wp_parse_args( get_option( '{{PREFIX}}ai_settings', array() ), $defaults );
	// اولویت با ثابت wp-config.php است تا کلید در دیتابیس ذخیره نشود.
	if ( defined( '{{PREFIX}}AI_API_KEY' ) && {{PREFIX}}AI_API_KEY ) {
		$settings['api_key'] = (string) {{PREFIX}}AI_API_KEY;
	}
	return $settings;
}

function {{PREFIX}}ai_mask( $key ) {
	$key = (string) $key;
	return '' === $key ? '' : str_repeat( '•', max( 0, strlen( $key ) - 4 ) ) . substr( $key, -4 );
}

add_action( 'admin_menu', function () {
	add_options_page( __( '{{NAME}} AI', '{{SLUG}}' ), __( '{{NAME}} AI', '{{SLUG}}' ), 'manage_options', '{{SLUG}}-ai', '{{PREFIX}}ai_render' );
} );

add_action( 'admin_init', function () {
	register_setting( '{{SLUG}}-ai-group', '{{PREFIX}}ai_settings', array( 'sanitize_callback' => '{{PREFIX}}ai_sanitize' ) );
} );

function {{PREFIX}}ai_sanitize( $input ) {
	$current = {{PREFIX}}ai_settings();
	$key = isset( $input['api_key'] ) ? trim( (string) $input['api_key'] ) : '';
	if ( '' === $key || false !== strpos( $key, '•' ) ) {
		$key = $current['api_key'];
	}
	return array(
		'provider' => sanitize_key( $input['provider'] ?? $current['provider'] ),
		'endpoint' => esc_url_raw( $input['endpoint'] ?? $current['endpoint'] ),
		'model'    => sanitize_text_field( $input['model'] ?? $current['model'] ),
		'api_key'  => sanitize_text_field( $key ),
		'timeout'  => min( 120, max( 5, absint( $input['timeout'] ?? $current['timeout'] ) ) ),
	);
}

function {{PREFIX}}ai_render() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'دسترسی مجاز نیست.', '{{SLUG}}' ), 403 );
	}
	$s = {{PREFIX}}ai_settings();
	echo '<div class="wrap"><h1>' . esc_html( get_admin_page_title() ) . '</h1>';
	echo '<p>' . esc_html__( 'کلید API فقط توسط مدیر سایت وارد می‌شود و در رابط ماسک است.', '{{SLUG}}' ) . '</p>';
	echo '<form method="post" action="options.php">';
	settings_fields( '{{SLUG}}-ai-group' );
	$name = '{{PREFIX}}ai_settings';
	echo '<table class="form-table">';
	echo '<tr><th>Provider</th><td><input class="regular-text" dir="ltr" name="' . esc_attr( $name ) . '[provider]" value="' . esc_attr( $s['provider'] ) . '"></td></tr>';
	echo '<tr><th>Endpoint</th><td><input class="regular-text" dir="ltr" name="' . esc_attr( $name ) . '[endpoint]" value="' . esc_attr( $s['endpoint'] ) . '"></td></tr>';
	echo '<tr><th>Model</th><td><input class="regular-text" dir="ltr" name="' . esc_attr( $name ) . '[model]" value="' . esc_attr( $s['model'] ) . '"></td></tr>';
	echo '<tr><th>API Key</th><td><input type="password" autocomplete="off" class="regular-text" dir="ltr" name="' . esc_attr( $name ) . '[api_key]" value="' . esc_attr( {{PREFIX}}ai_mask( $s['api_key'] ) ) . '"></td></tr>';
	echo '<tr><th>Timeout</th><td><input type="number" min="5" max="120" name="' . esc_attr( $name ) . '[timeout]" value="' . esc_attr( (string) $s['timeout'] ) . '"></td></tr>';
	echo '</table>';
	submit_button();
	echo '</form></div>';
}

/**
 * درخواست به سرویس AI با retry محدود برای 429/5xx.
 *
 * @return string|WP_Error
 */
function {{PREFIX}}ai_request( $text, $system = '' ) {
	$s = {{PREFIX}}ai_settings();
	if ( empty( $s['api_key'] ) ) {
		return new WP_Error( 'no_key', __( 'کلید API وارد نشده است. آن را در تنظیمات وارد کنید.', '{{SLUG}}' ) );
	}
	$limit = '{{PREFIX}}ai_rate_' . get_current_user_id();
	if ( get_transient( $limit ) ) {
		return new WP_Error( 'rate_limited', __( 'تعداد درخواست‌ها زیاد است؛ کمی بعد تلاش کنید.', '{{SLUG}}' ) );
	}
	set_transient( $limit, 1, 10 );
	$text = mb_substr( wp_strip_all_tags( (string) $text ), 0, 12000 );
	$messages = array();
	if ( $system ) {
		$messages[] = array( 'role' => 'system', 'content' => (string) $system );
	}
	$messages[] = array( 'role' => 'user', 'content' => $text );

	for ( $attempt = 0; $attempt < 3; $attempt++ ) {
		$response = wp_remote_post( $s['endpoint'], array(
			'timeout' => (int) $s['timeout'],
			'headers' => array( 'Content-Type' => 'application/json', 'Authorization' => 'Bearer ' . $s['api_key'] ),
			'body'    => wp_json_encode( array( 'model' => $s['model'], 'messages' => $messages ) ),
		) );
		if ( is_wp_error( $response ) ) {
			return $response;
		}
		$code = (int) wp_remote_retrieve_response_code( $response );
		if ( in_array( $code, array( 401, 403 ), true ) ) {
			return new WP_Error( 'auth', __( 'کلید API نامعتبر است یا دسترسی ندارد.', '{{SLUG}}' ) );
		}
		if ( ( 429 === $code || $code >= 500 ) && $attempt < 2 ) {
			sleep( 1 << $attempt );
			continue;
		}
		if ( $code < 200 || $code >= 300 ) {
			return new WP_Error( 'http_' . $code, sprintf( __( 'خطای سرویس: HTTP %d', '{{SLUG}}' ), $code ) );
		}
		$body = json_decode( wp_remote_retrieve_body( $response ), true );
		$out  = isset( $body['choices'][0]['message']['content'] ) ? (string) $body['choices'][0]['message']['content'] : '';
		return '' === $out ? new WP_Error( 'empty', __( 'پاسخی دریافت نشد.', '{{SLUG}}' ) ) : sanitize_textarea_field( $out );
	}
	return new WP_Error( 'retry', __( 'تلاش‌ها ناموفق بود.', '{{SLUG}}' ) );
}

add_action( 'wp_ajax_{{SLUG}}_ai_run', function () {
	check_ajax_referer( '{{SLUG}}_ai', 'nonce' );
	if ( ! current_user_can( 'edit_posts' ) ) {
		wp_send_json_error( array( 'message' => __( 'دسترسی مجاز نیست.', '{{SLUG}}' ) ), 403 );
	}
	$raw  = isset( $_POST['text'] ) ? wp_unslash( $_POST['text'] ) : '';
	$text = is_string( $raw ) ? sanitize_textarea_field( $raw ) : '';
	if ( '' === $text ) {
		wp_send_json_error( array( 'message' => __( 'متن خالی است.', '{{SLUG}}' ) ), 400 );
	}
	$out = {{PREFIX}}ai_request( $text, 'خلاصهٔ کوتاه فارسی بنویس.' );
	if ( is_wp_error( $out ) ) {
		wp_send_json_error( array( 'message' => $out->get_error_message() ), 400 );
	}
	wp_send_json_success( array( 'text' => $out ) );
} );

add_action( 'add_meta_boxes', function () {
	add_meta_box( '{{SLUG}}-ai-box', __( 'دستیار AI', '{{SLUG}}' ), function ( $post ) {
		wp_nonce_field( '{{SLUG}}_ai', '{{PREFIX}}ai_nonce' );
		echo '<textarea id="{{PREFIX}}ai-text" rows="4" style="width:100%" maxlength="12000"></textarea>';
		echo '<button type="button" class="button" id="{{PREFIX}}ai-run">' . esc_html__( 'خلاصه', '{{SLUG}}' ) . '</button>';
		echo '<div id="{{PREFIX}}ai-out" style="margin-top:8px"></div>';
		echo '<script>document.getElementById("{{PREFIX}}ai-run").addEventListener("click",async function(){var out=document.getElementById("{{PREFIX}}ai-out");out.textContent="در حال ارسال…";var r=await fetch(ajaxurl,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({action:"{{SLUG}}_ai_run",nonce:document.getElementById("{{PREFIX}}ai_nonce").value,text:document.getElementById("{{PREFIX}}ai-text").value})});var j=await r.json();out.textContent=j.data&&j.data.text?j.data.text:(j.data&&j.data.message)||"خطا";});</script>';
	}, 'post', 'side' );
} );
`;
