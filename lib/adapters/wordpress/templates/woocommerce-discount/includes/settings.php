<?php
/**
 * تنظیمات آستانه و درصد تخفیف.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action( 'admin_menu', '{{PREFIX}}discount_menu' );
add_action( 'admin_init', '{{PREFIX}}discount_register' );

function {{PREFIX}}discount_menu() {
	add_submenu_page( 'woocommerce', __( '{{NAME}}', '{{SLUG}}' ), __( '{{NAME}}', '{{SLUG}}' ), 'manage_woocommerce', '{{SLUG}}-discount', '{{PREFIX}}discount_render' );
}

function {{PREFIX}}discount_register() {
	register_setting( '{{SLUG}}-discount-group', '{{PREFIX}}discount_threshold', array( 'type' => 'number', 'sanitize_callback' => 'absint', 'default' => 5000000 ) );
	register_setting( '{{SLUG}}-discount-group', '{{PREFIX}}discount_percent', array( 'type' => 'number', 'sanitize_callback' => 'floatval', 'default' => 5 ) );
}

function {{PREFIX}}discount_render() {
	if ( ! current_user_can( 'manage_woocommerce' ) ) {
		wp_die( esc_html__( 'دسترسی مجاز نیست.', '{{SLUG}}' ), 403 );
	}
	echo '<div class="wrap"><h1>' . esc_html( get_admin_page_title() ) . '</h1><form method="post" action="options.php">';
	settings_fields( '{{SLUG}}-discount-group' );
	echo '<table class="form-table"><tr><th>' . esc_html__( 'حداقل مبلغ سفارش (تومان)', '{{SLUG}}' ) . '</th><td>';
	echo '<input type="number" min="0" name="{{PREFIX}}discount_threshold" value="' . esc_attr( (string) get_option( '{{PREFIX}}discount_threshold', 5000000 ) ) . '"></td></tr>';
	echo '<tr><th>' . esc_html__( 'درصد تخفیف', '{{SLUG}}' ) . '</th><td>';
	echo '<input type="number" min="0" max="100" step="0.5" name="{{PREFIX}}discount_percent" value="' . esc_attr( (string) get_option( '{{PREFIX}}discount_percent', 5 ) ) . '"></td></tr></table>';
	submit_button();
	echo '</form></div>';
}
