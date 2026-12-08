<?php
/**
 * Plugin Name: {{NAME}}
 * Plugin URI:  https://example.local/plugins/{{SLUG}}
 * Description: افزونهٔ سادهای که توسط Plugin Studio ساخته شده است.
 * Version:     1.0.0
 * Requires at least: 6.0
 * Requires PHP: 7.4
 * Author:      Plugin Studio
 * License:     GPLv2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: {{SLUG}}
 */

// جلوگیری از اجرای مستقیم فایل
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( '{{PREFIX}}_VERSION', '1.0.0' );
define( '{{PREFIX}}_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );

require_once {{PREFIX}}_PLUGIN_DIR . 'includes/helpers.php';
require_once {{PREFIX}}_PLUGIN_DIR . 'includes/shortcode.php';

/**
 * کلاس اصلی با پیشوند یکتا. تمام ورودیها پاکسازی و تمام خروجیها escape میشوند.
 */
final class {{CLASS}} {

	/**
	 * ثبت هوکها.
	 */
	public static function init() {
		add_action( 'admin_menu', array( __CLASS__, 'add_menu' ) );
		add_action( 'admin_post_{{PREFIX}}_save', array( __CLASS__, 'save_settings' ) );
	}

	/**
	 * افزودن صفحهٔ تنظیمات فقط برای کاربران دارای capability مشخص.
	 */
	public static function add_menu() {
		add_plugins_page(
			__( 'تنظیمات {{NAME}}', '{{SLUG}}' ),
			__( '{{NAME}}', '{{SLUG}}' ),
			'manage_options',
			'{{SLUG}}-settings',
			array( __CLASS__, 'render_page' )
		);
	}

	/**
	 * ذخیرهٔ تنظیمات: بررسی capability و nonce و پاکسازی ورودی.
	 */
	public static function save_settings() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'شما مجاز به انجام این کار نیستید.', '{{SLUG}}' ), 403 );
		}
		if ( ! isset( $_POST['{{PREFIX}}_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['{{PREFIX}}_nonce'] ) ), '{{PREFIX}}_save' ) ) {
			wp_die( esc_html__( 'nonce نامعتبر است.', '{{SLUG}}' ), 403 );
		}
		$value = isset( $_POST['{{PREFIX}}_message'] ) ? {{PREFIX}}_clean_text( wp_unslash( $_POST['{{PREFIX}}_message'] ) ) : '';
		update_option( '{{PREFIX}}_message', $value );
		wp_safe_redirect( esc_url_raw( admin_url( 'plugins.php?page={{SLUG}}-settings&updated=1' ) ) );
		exit;
	}

	/**
	 * نمایش صفحهٔ تنظیمات با خروجی escapeشده.
	 */
	public static function render_page() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'شما مجاز به دیدن این صفحه نیستید.', '{{SLUG}}' ), 403 );
		}
		$message = {{PREFIX}}_get_message();
		echo '<div class="wrap">';
		echo '<h1>' . esc_html( get_admin_page_title() ) . '</h1>';
		if ( isset( $_GET['updated'] ) ) {
			echo '<p>' . esc_html__( 'ذخیره شد.', '{{SLUG}}' ) . '</p>';
		}
		echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '">';
		echo '<input type="hidden" name="action" value="{{PREFIX}}_save">';
		wp_nonce_field( '{{PREFIX}}_save', '{{PREFIX}}_nonce' );
		echo '<label for="{{PREFIX}}_message">' . esc_html__( 'پیام', '{{SLUG}}' ) . '</label>';
		echo '<input id="{{PREFIX}}_message" name="{{PREFIX}}_message" value="' . esc_attr( $message ) . '" class="regular-text">';
		submit_button( __( 'ذخیره', '{{SLUG}}' ) );
		echo '</form></div>';
	}
}

{{CLASS}}::init();
