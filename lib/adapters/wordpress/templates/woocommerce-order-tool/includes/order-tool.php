<?php
/**
 * صفحهٔ سفارش‌های امروز با capability و escape.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action(
	'admin_menu',
	function () {
		add_menu_page(
			__( '{{NAME}}', '{{SLUG}}' ),
			__( 'سفارش‌های امروز', '{{SLUG}}' ),
			'manage_woocommerce',
			'{{SLUG}}-orders',
			'{{PREFIX}}render_orders_page',
			'dashicons-cart',
			56
		);
	}
);

function {{PREFIX}}render_orders_page() {
	if ( ! current_user_can( 'manage_woocommerce' ) ) {
		wp_die( esc_html__( 'دسترسی مجاز نیست.', '{{SLUG}}' ), 403 );
	}
	$start  = current_datetime()->setTime( 0, 0, 0 )->format( 'Y-m-d H:i:s' );
	$orders = wc_get_orders(
		array(
			'limit'        => 30,
			'orderby'      => 'date',
			'order'        => 'DESC',
			'date_created' => '>=' . $start,
		)
	);
	echo '<div class="wrap"><h1>' . esc_html( get_admin_page_title() ) . '</h1>';
	echo '<table class="widefat striped"><thead><tr>';
	echo '<th>' . esc_html__( 'شماره', '{{SLUG}}' ) . '</th>';
	echo '<th>' . esc_html__( 'مشتری', '{{SLUG}}' ) . '</th>';
	echo '<th>' . esc_html__( 'وضعیت', '{{SLUG}}' ) . '</th>';
	echo '<th>' . esc_html__( 'مبلغ', '{{SLUG}}' ) . '</th>';
	echo '</tr></thead><tbody>';
	if ( empty( $orders ) ) {
		echo '<tr><td colspan="4">' . esc_html__( 'سفارشی برای امروز ثبت نشده است.', '{{SLUG}}' ) . '</td></tr>';
	}
	foreach ( $orders as $order ) {
		if ( ! $order instanceof WC_Order ) {
			continue;
		}
		echo '<tr>';
		echo '<td>' . esc_html( $order->get_order_number() ) . '</td>';
		echo '<td>' . esc_html( $order->get_billing_first_name() . ' ' . $order->get_billing_last_name() ) . '</td>';
		echo '<td>' . esc_html( wc_get_order_status_name( $order->get_status() ) ) . '</td>';
		echo '<td>' . wp_kses_post( $order->get_formatted_order_total() ) . '</td>';
		echo '</tr>';
	}
	echo '</tbody></table></div>';
}
