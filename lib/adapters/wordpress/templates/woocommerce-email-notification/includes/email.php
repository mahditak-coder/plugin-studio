<?php
/**
 * ایمیل سفارشی ووکامرس؛ فقط اگر کلاس پایه موجود باشد تعریف می‌شود.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! class_exists( 'WC_Email' ) ) {
	return;
}

class {{CLASS}}_Email extends WC_Email {

	public function __construct() {
		$this->id             = '{{SLUG}}_order_email';
		$this->title          = __( '{{NAME}}', '{{SLUG}}' );
		$this->description    = __( 'ایمیل تایید سفارش با پیام سفارشی.', '{{SLUG}}' );
		$this->heading        = __( 'سفارش شما ثبت شد', '{{SLUG}}' );
		$this->subject        = __( 'تایید سفارش', '{{SLUG}}' );
		$this->customer_email = true;
		$this->template_html  = '';
		parent::__construct();
	}

	public function trigger( $order_id ) {
		$order = wc_get_order( $order_id );
		if ( ! $order instanceof WC_Order ) {
			return;
		}
		$this->object    = $order;
		$this->recipient = $order->get_billing_email();
		if ( ! $this->is_enabled() || ! $this->get_recipient() ) {
			return;
		}
		$this->send( $this->get_recipient(), $this->get_subject(), $this->get_content(), $this->get_headers(), $this->get_attachments() );
	}

	public function get_content_html() {
		$order = $this->object;
		$html  = '<p>' . esc_html__( 'سفارش شما با موفقیت ثبت شد.', '{{SLUG}}' ) . '</p>';
		if ( $order instanceof WC_Order ) {
			$html .= '<p>' . esc_html__( 'شمارهٔ سفارش:', '{{SLUG}}' ) . ' ' . esc_html( $order->get_order_number() ) . '</p>';
			$html .= '<p>' . esc_html__( 'مبلغ:', '{{SLUG}}' ) . ' ' . wp_kses_post( $order->get_formatted_order_total() ) . '</p>';
		}
		return $html;
	}
}

add_filter(
	'woocommerce_email_classes',
	function ( $emails ) {
		$emails['{{CLASS}}_Email'] = new {{CLASS}}_Email();
		return $emails;
	}
);

add_action(
	'woocommerce_checkout_order_processed',
	function ( $order_id ) {
		if ( ! function_exists( 'WC' ) || ! WC()->mailer() ) {
			return;
		}
		$emails = WC()->mailer()->get_emails();
		if ( isset( $emails['{{CLASS}}_Email'] ) ) {
			$emails['{{CLASS}}_Email']->trigger( $order_id );
		}
	}
);
