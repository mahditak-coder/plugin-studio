<?php
/**
 * فیلد سفارشی محصول با nonce (WC خودش nonce را بررسی می‌کند) و capability.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const {{PREFIX}}PRODUCT_META = '_{{SLUG}}_extra_note';

add_action(
	'woocommerce_product_options_general_product_data',
	function () {
		woocommerce_wp_text_input(
			array(
				'id'          => '{{SLUG}}_extra_note',
				'label'       => __( 'یادداشت محصول', '{{SLUG}}' ),
				'description' => __( 'این متن در صفحهٔ محصول نمایش داده می‌شود.', '{{SLUG}}' ),
				'desc_tip'    => true,
				'maxlength'   => 200,
			)
		);
		echo '<input type="hidden" name="{{SLUG}}_product_nonce" value="' . esc_attr( wp_create_nonce( '{{SLUG}}_product_save' ) ) . '">';
	}
);

add_action(
	'woocommerce_process_product_meta',
	function ( $post_id ) {
		if ( ! current_user_can( 'edit_product', (int) $post_id ) ) {
			return;
		}
		if ( ! isset( $_POST['{{SLUG}}_product_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['{{SLUG}}_product_nonce'] ) ), '{{SLUG}}_product_save' ) ) {
			return;
		}
		$raw = isset( $_POST['{{SLUG}}_extra_note'] ) ? wp_unslash( $_POST['{{SLUG}}_extra_note'] ) : '';
		$value = is_string( $raw ) ? sanitize_text_field( $raw ) : '';
		if ( '' !== $value ) {
			update_post_meta( (int) $post_id, {{PREFIX}}PRODUCT_META, $value );
		} else {
			delete_post_meta( (int) $post_id, {{PREFIX}}PRODUCT_META );
		}
	}
);

add_action(
	'woocommerce_single_product_summary',
	function () {
		global $product;
		if ( ! $product instanceof WC_Product ) {
			return;
		}
		$value = get_post_meta( $product->get_id(), {{PREFIX}}PRODUCT_META, true );
		if ( is_string( $value ) && '' !== $value ) {
			echo '<p class="{{SLUG}}-extra"><strong>' . esc_html__( 'یادداشت:', '{{SLUG}}' ) . '</strong> ' . esc_html( $value ) . '</p>';
		}
	},
	25
);
