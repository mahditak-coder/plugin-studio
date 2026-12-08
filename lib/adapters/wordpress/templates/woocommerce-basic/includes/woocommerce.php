<?php
/**
 * هوک‌های ووکامرس؛ فقط پس از تأیید وجود WooCommerce بارگذاری می‌شود.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action(
	'woocommerce_before_cart',
	function () {
		echo '<div class="woocommerce-info">' . esc_html__( 'از {{NAME}}: سبد خرید شما در حال بررسی است.', '{{SLUG}}' ) . '</div>';
	}
);

add_filter(
	'woocommerce_add_to_cart_message_html',
	function ( $message ) {
		return $message . '<br><small>' . esc_html__( 'افزوده شد توسط {{NAME}}', '{{SLUG}}' ) . '</small>';
	}
);
