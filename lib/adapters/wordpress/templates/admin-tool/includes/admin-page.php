<?php
/**
 * صفحهٔ مدیریت با جدول نوشته‌های اخیر.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class {{CLASS}} {

	public static function init() {
		add_action( 'admin_menu', array( __CLASS__, 'menu' ) );
	}

	public static function menu() {
		add_menu_page(
			__( '{{NAME}}', '{{SLUG}}' ),
			__( '{{NAME}}', '{{SLUG}}' ),
			'edit_posts',
			'{{SLUG}}-tool',
			array( __CLASS__, 'render' ),
			'dashicons-chart-bar',
			30
		);
	}

	public static function render() {
		if ( ! current_user_can( 'edit_posts' ) ) {
			wp_die( esc_html__( 'دسترسی مجاز نیست.', '{{SLUG}}' ), 403 );
		}
		$query = new WP_Query(
			array(
				'post_type'      => 'post',
				'post_status'    => 'publish',
				'posts_per_page' => 10,
				'no_found_rows'  => true,
			)
		);
		echo '<div class="wrap"><h1>' . esc_html( get_admin_page_title() ) . '</h1>';
		echo '<table class="widefat striped"><thead><tr>';
		echo '<th>' . esc_html__( 'عنوان', '{{SLUG}}' ) . '</th>';
		echo '<th>' . esc_html__( 'تاریخ', '{{SLUG}}' ) . '</th>';
		echo '</tr></thead><tbody>';
		if ( $query->have_posts() ) {
			while ( $query->have_posts() ) {
				$query->the_post();
				echo '<tr><td>' . esc_html( get_the_title() ) . '</td><td>' . esc_html( get_the_date() ) . '</td></tr>';
			}
			wp_reset_postdata();
		} else {
			echo '<tr><td colspan="2">' . esc_html__( 'نوشته‌ای یافت نشد.', '{{SLUG}}' ) . '</td></tr>';
		}
		echo '</tbody></table></div>';
	}
}
