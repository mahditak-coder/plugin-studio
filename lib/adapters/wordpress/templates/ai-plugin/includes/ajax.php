<?php
/**
 * متاباکس خلاصه‌سازی و handler AJAX با nonce و capability.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class {{CLASS}}_Ajax {

	const ACTION = '{{SLUG}}_summarize';

	public static function init() {
		add_action( 'add_meta_boxes', array( __CLASS__, 'meta_box' ) );
		add_action( 'admin_enqueue_scripts', array( __CLASS__, 'assets' ) );
		add_action( 'wp_ajax_' . self::ACTION, array( __CLASS__, 'handle' ) );
	}

	public static function meta_box() {
		add_meta_box( '{{SLUG}}-ai', __( 'خلاصهٔ هوش مصنوعی', '{{SLUG}}' ), array( __CLASS__, 'render_box' ), 'post', 'side' );
	}

	public static function assets( $hook ) {
		if ( 'post.php' !== $hook && 'post-new.php' !== $hook ) {
			return;
		}
		wp_enqueue_script( '{{SLUG}}-admin', {{PREFIX}}URL . 'assets/admin.js', array(), '1.0.0', true );
		wp_localize_script(
			'{{SLUG}}-admin',
			'{{PREFIX}}AI',
			array(
				'ajaxUrl' => admin_url( 'admin-ajax.php' ),
				'action'  => self::ACTION,
				'nonce'   => wp_create_nonce( self::ACTION ),
			)
		);
	}

	public static function render_box( $post ) {
		echo '<p>' . esc_html__( 'خلاصهٔ نوشته را با سرویس هوش مصنوعی بسازید.', '{{SLUG}}' ) . '</p>';
		echo '<button type="button" class="button" id="{{PREFIX}}summarize" data-post="' . esc_attr( (string) $post->ID ) . '">' . esc_html__( 'تولید خلاصه', '{{SLUG}}' ) . '</button>';
		echo '<div id="{{PREFIX}}result" style="margin-top:8px"></div>';
	}

	public static function handle() {
		check_ajax_referer( self::ACTION, 'nonce' );
		if ( ! current_user_can( 'edit_posts' ) ) {
			wp_send_json_error( array( 'message' => __( 'دسترسی مجاز نیست.', '{{SLUG}}' ) ), 403 );
		}
		$post_id = isset( $_POST['post_id'] ) ? absint( $_POST['post_id'] ) : 0;
		$post = get_post( $post_id );
		if ( ! $post ) {
			wp_send_json_error( array( 'message' => __( 'نوشته یافت نشد.', '{{SLUG}}' ) ), 404 );
		}
		$summary = {{PREFIX}}ai_summarize( $post->post_content );
		if ( is_wp_error( $summary ) ) {
			wp_send_json_error( array( 'message' => $summary->get_error_message() ), 400 );
		}
		wp_send_json_success( array( 'summary' => $summary ) );
	}
}
