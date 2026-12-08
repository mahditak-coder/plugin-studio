<?php
/**
 * فیلد checkout با sanitize، اعتبارسنجی و ذخیرهٔ امن.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const {{PREFIX}}CHECKOUT_META = '_{{SLUG}}_delivery_note';

add_filter(
	'woocommerce_checkout_fields',
	function ( $fields ) {
		$fields['order']['{{SLUG}}_delivery_note'] = array(
			'type'        => 'textarea',
			'label'       => __( 'توضیح تحویل', '{{SLUG}}' ),
			'required'    => false,
			'class'       => array( 'form-row-wide' ),
			'maxlength'   => 300,
		);
		return $fields;
	}
);

add_action(
	'woocommerce_checkout_process',
	function () {
		$raw = isset( $_POST['{{SLUG}}_delivery_note'] ) ? wp_unslash( $_POST['{{SLUG}}_delivery_note'] ) : '';
		if ( is_string( $raw ) && strlen( sanitize_textarea_field( $raw ) ) > 300 ) {
			wc_add_notice( __( 'توضیح تحویل بسیار طولانی است.', '{{SLUG}}' ), 'error' );
		}
	}
);

add_action(
	'woocommerce_checkout_update_order_meta',
	function ( $order_id ) {
		$raw = isset( $_POST['{{SLUG}}_delivery_note'] ) ? wp_unslash( $_POST['{{SLUG}}_delivery_note'] ) : '';
		$value = is_string( $raw ) ? sanitize_textarea_field( $raw ) : '';
		if ( '' !== $value ) {
			update_post_meta( (int) $order_id, {{PREFIX}}CHECKOUT_META, $value );
		}
	}
);

add_action(
	'woocommerce_admin_order_data_after_billing_address',
	function ( $order ) {
		$value = get_post_meta( $order->get_id(), {{PREFIX}}CHECKOUT_META, true );
		if ( '' !== $value ) {
			echo '<p><strong>' . esc_html__( 'توضیح تحویل:', '{{SLUG}}' ) . '</strong> ' . esc_html( $value ) . '</p>';
		}
	}
);
