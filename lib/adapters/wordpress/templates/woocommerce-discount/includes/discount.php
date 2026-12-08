<?php
/**
 * محاسبهٔ تخفیف خودکار در سبد خرید.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action( 'woocommerce_cart_calculate_fees', '{{PREFIX}}apply_auto_discount', 20, 1 );

function {{PREFIX}}apply_auto_discount( $cart ) {
	if ( is_admin() && ! defined( 'DOING_AJAX' ) ) {
		return;
	}
	if ( ! $cart instanceof WC_Cart ) {
		return;
	}
	$threshold = (float) get_option( '{{PREFIX}}discount_threshold', 5000000 );
	$percent   = (float) get_option( '{{PREFIX}}discount_percent', 5 );
	$subtotal  = (float) $cart->get_subtotal();
	if ( $threshold <= 0 || $percent <= 0 || $subtotal < $threshold ) {
		return;
	}
	$percent  = min( 100, $percent );
	$discount = $subtotal * ( $percent / 100 );
	if ( $discount <= 0 ) {
		return;
	}
	$cart->add_fee( sprintf( /* translators: %s percent */ __( 'تخفیف خودکار %s%%', '{{SLUG}}' ), number_format_i18n( $percent, 1 ) ), -1 * $discount, false );
}
