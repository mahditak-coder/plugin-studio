<?php
/**
 * رندر سمت سرور بلوک کارت محصول.
 *
 * @var array $attributes
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

$title = isset( $attributes['title'] ) ? sanitize_text_field( (string) $attributes['title'] ) : '';
$price = isset( $attributes['price'] ) ? sanitize_text_field( (string) $attributes['price'] ) : '';
?>
<div <?php echo get_block_wrapper_attributes( array( 'class' => '{{SLUG}}-card' ) ); ?>>
	<strong class="{{SLUG}}-card__title"><?php echo esc_html( $title ); ?></strong>
	<?php if ( '' !== $price ) : ?>
		<span class="{{SLUG}}-card__price"><?php echo esc_html( $price ); ?></span>
	<?php endif; ?>
</div>
