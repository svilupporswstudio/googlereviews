<?php
/**
 * Renderer HTML5 semantico, accessibile e SEO-friendly per Widget e Shortcode.
 *
 * @package RSWStudio_Recensioni
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class RSWStudio_Recensioni_Renderer {

	/**
	 * Renderizza il blocco recensioni filtrando per numero di stelle e opzioni di layout.
	 *
	 * @param array $args Parametri di visualizzazione provenienti da Widget o Shortcode.
	 * @return string HTML completo.
	 */
	public static function render( array $args ) {
		wp_enqueue_style( 'rswstudio-recensioni-frontend' );
		wp_enqueue_script( 'rswstudio-recensioni-frontend' );

		$site_settings = RSWStudio_Recensioni_Cache_Manager::get_effective_settings();

		// Risoluzione Titolo Unico: se non passato esplicitamente, usa il titolo delle impostazioni generali
		$title = ! empty( $args['title'] ) ? sanitize_text_field( $args['title'] ) : ( ! empty( $site_settings['title'] ) ? $site_settings['title'] : '' );

		$place_id          = ! empty( $args['place_id'] ) ? sanitize_text_field( $args['place_id'] ) : $site_settings['place_id'];
		$min_rating        = isset( $args['min_rating'] ) ? max( 1, min( 5, (int) $args['min_rating'] ) ) : (int) $site_settings['min_rating'];
		$max_reviews       = isset( $args['max_reviews'] ) ? max( 1, min( 20, (int) $args['max_reviews'] ) ) : (int) $site_settings['max_reviews'];
		$layout            = isset( $args['layout'] ) && in_array( $args['layout'], array( 'grid', 'list', 'slider', 'badge' ), true ) ? $args['layout'] : $site_settings['layout'];
		$columns           = isset( $args['columns'] ) ? max( 1, min( 4, (int) $args['columns'] ) ) : (int) $site_settings['columns'];
		$theme             = isset( $args['theme'] ) && in_array( $args['theme'], array( 'light', 'dark', 'minimal' ), true ) ? $args['theme'] : $site_settings['theme'];
		$excerpt_length    = isset( $args['excerpt_length'] ) ? max( 40, min( 600, (int) $args['excerpt_length'] ) ) : (int) $site_settings['excerpt_length'];
		$show_header       = filter_var( isset( $args['show_header'] ) ? $args['show_header'] : $site_settings['show_header'], FILTER_VALIDATE_BOOLEAN );
		$show_avatars      = filter_var( isset( $args['show_avatars'] ) ? $args['show_avatars'] : $site_settings['show_avatars'], FILTER_VALIDATE_BOOLEAN );
		$show_date         = filter_var( isset( $args['show_date'] ) ? $args['show_date'] : $site_settings['show_date'], FILTER_VALIDATE_BOOLEAN );
		$hide_empty        = filter_var( isset( $args['hide_empty'] ) ? $args['hide_empty'] : $site_settings['hide_empty_text'], FILTER_VALIDATE_BOOLEAN );
		$show_write_button = filter_var( isset( $args['show_write_button'] ) ? $args['show_write_button'] : $site_settings['show_write_review_btn'], FILTER_VALIDATE_BOOLEAN );
		$show_schema       = filter_var( isset( $args['show_schema'] ) ? $args['show_schema'] : $site_settings['enable_seo_schema'], FILTER_VALIDATE_BOOLEAN );
		$card_bg_color     = ! empty( $args['card_bg_color'] ) ? sanitize_hex_color( $args['card_bg_color'] ) : ( ! empty( $site_settings['card_bg_color'] ) ? sanitize_hex_color( $site_settings['card_bg_color'] ) : '' );
		$date_color        = ! empty( $args['date_color'] ) ? sanitize_hex_color( $args['date_color'] ) : ( ! empty( $site_settings['date_color'] ) ? sanitize_hex_color( $site_settings['date_color'] ) : '' );
		$show_read_more    = filter_var( isset( $args['show_read_more'] ) ? $args['show_read_more'] : $site_settings['show_read_more'], FILTER_VALIDATE_BOOLEAN );
		$card_shadow       = filter_var( isset( $args['card_shadow'] ) ? $args['card_shadow'] : $site_settings['card_shadow'], FILTER_VALIDATE_BOOLEAN );
		$star_size         = isset( $args['star_size'] ) && in_array( $args['star_size'], array( 'small', 'medium', 'large' ), true ) ? $args['star_size'] : ( ! empty( $site_settings['star_size'] ) ? $site_settings['star_size'] : 'medium' );

		$data = RSWStudio_Recensioni_Cache_Manager::get_reviews_data( $place_id, false );

		if ( is_wp_error( $data ) ) {
			if ( current_user_can( 'manage_options' ) ) {
				return '<div class="rsw-reviews-notice">' . esc_html( $data->get_error_message() ) . '</div>';
			}
			return '';
		}

		// Filtraggio recensioni in base al numero minimo di stelle e presenza testo.
		$filtered = array();
		if ( ! empty( $data['reviews'] ) && is_array( $data['reviews'] ) ) {
			foreach ( $data['reviews'] as $review ) {
				if ( (int) $review['rating'] < $min_rating ) {
					continue;
				}
				if ( $hide_empty && '' === trim( $review['text'] ) ) {
					continue;
				}
				$filtered[] = $review;
			}
		}

		$filtered = array_slice( $filtered, 0, $max_reviews );

		ob_start();

		if ( $show_schema ) {
			echo RSWStudio_Recensioni_SEO_Schema::render_json_ld( $data, $filtered ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}

		$wrapper_classes = sprintf(
			'rsw-reviews-wrap rsw-layout-%s rsw-theme-%s rsw-cols-%d rsw-stars-size-%s %s',
			esc_attr( $layout ),
			esc_attr( $theme ),
			(int) $columns,
			esc_attr( $star_size ),
			$card_shadow ? 'rsw-cards-has-shadow' : ''
		);

		$wrap_style = '';
		if ( $date_color ) {
			$wrap_style = ' style="--rsw-date-color: ' . esc_attr( $date_color ) . ';"';
		}
		?>
		<section class="<?php echo esc_attr( trim( $wrapper_classes ) ); ?>"<?php echo $wrap_style; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?> aria-label="<?php esc_attr_e( 'Recensioni verificate su Google', 'rswstudio-recensioni' ); ?>">
			<?php if ( ! empty( $title ) ) : ?>
				<h3 class="rsw-reviews-widget-title"><?php echo esc_html( $title ); ?></h3>
			<?php endif; ?>

			<?php if ( $show_header || 'badge' === $layout ) : ?>
				<header class="rsw-reviews-header">
					<div class="rsw-reviews-summary">
						<span class="rsw-google-wordmark" aria-hidden="true">Google</span>
						<div class="rsw-reviews-score-row">
							<strong class="rsw-reviews-avg"><?php echo esc_html( number_format_i18n( (float) $data['aggregate_rating'], 1 ) ); ?></strong>
							<?php echo self::render_stars_svg( (int) round( (float) $data['aggregate_rating'] ), 'header' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
							<span class="rsw-reviews-count">
								<?php
								printf(
									/* translators: %s: numero totale recensioni */
									esc_html__( 'Basato su %s recensioni', 'rswstudio-recensioni' ),
									esc_html( number_format_i18n( (int) $data['total_reviews'] ) )
								);
								?>
							</span>
						</div>
					</div>

					<?php if ( $show_write_button && ! empty( $data['write_review_url'] ) ) : ?>
						<a class="rsw-reviews-cta" href="<?php echo esc_url( $data['write_review_url'] ); ?>" target="_blank" rel="noopener noreferrer nofollow">
							<?php esc_html_e( 'Lascia una recensione', 'rswstudio-recensioni' ); ?>
						</a>
					<?php endif; ?>
				</header>
			<?php endif; ?>

			<?php if ( 'badge' !== $layout && ! empty( $filtered ) ) : ?>
				<div class="rsw-reviews-collection" data-rsw-slider="<?php echo 'slider' === $layout ? 'true' : 'false'; ?>">
					<?php foreach ( $filtered as $idx => $item ) : ?>
						<?php
						$full_text = $item['text'];
						$is_long   = mb_strlen( $full_text ) > $excerpt_length;
						$short_txt = $is_long ? mb_substr( $full_text, 0, $excerpt_length ) . '…' : $full_text;
						$initial   = mb_strtoupper( mb_substr( $item['author_name'], 0, 1 ) );
						?>
						<article class="rsw-review-card<?php echo $card_shadow ? ' rsw-has-shadow' : ''; ?>" data-index="<?php echo (int) $idx; ?>"<?php echo $card_bg_color ? ' style="' . esc_attr( 'background-color: ' . $card_bg_color . ';' ) . '"' : ''; ?>>
							<div class="rsw-review-card-top">
								<?php if ( $show_avatars ) : ?>
									<div class="rsw-review-avatar" aria-hidden="true">
										<?php if ( ! empty( $item['author_avatar'] ) ) : ?>
											<img src="<?php echo esc_url( $item['author_avatar'] ); ?>" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" />
										<?php else : ?>
											<span><?php echo esc_html( $initial ); ?></span>
										<?php endif; ?>
									</div>
								<?php endif; ?>

								<div class="rsw-review-author-meta">
									<h4 class="rsw-review-author-name"><?php echo esc_html( $item['author_name'] ); ?></h4>
									<?php if ( $show_date && ! empty( $item['relative_time'] ) ) : ?>
										<time class="rsw-review-date" datetime="<?php echo esc_attr( $item['published_iso'] ); ?>">
											<?php echo esc_html( $item['relative_time'] ); ?>
										</time>
									<?php endif; ?>
								</div>
							</div>

							<div class="rsw-review-rating">
								<?php echo self::render_stars_svg( (int) $item['rating'], 'card', $star_size ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
							</div>

							<?php if ( '' !== $full_text ) : ?>
								<blockquote class="rsw-review-body">
									<p class="rsw-review-excerpt"><?php echo esc_html( $short_txt ); ?></p>
									<?php if ( $is_long && $show_read_more ) : ?>
										<p class="rsw-review-full" hidden><?php echo esc_html( $full_text ); ?></p>
										<button type="button" class="rsw-review-toggle" data-more="<?php esc_attr_e( 'Leggi tutto', 'rswstudio-recensioni' ); ?>" data-less="<?php esc_attr_e( 'Mostra meno', 'rswstudio-recensioni' ); ?>">
											<?php esc_html_e( 'Leggi tutto', 'rswstudio-recensioni' ); ?>
										</button>
									<?php elseif ( $is_long && ! $show_read_more ) : ?>
										<p class="rsw-review-full-shown"><?php echo esc_html( $full_text ); ?></p>
									<?php endif; ?>
								</blockquote>
							<?php endif; ?>
						</article>
					<?php endforeach; ?>
				</div>

				<?php if ( 'slider' === $layout && count( $filtered ) > 1 ) : ?>
					<div class="rsw-carousel-dots" role="tablist" aria-label="<?php esc_attr_e( 'Paginazione carosello recensioni', 'rswstudio-recensioni' ); ?>">
						<?php foreach ( $filtered as $idx => $r ) : ?>
							<button type="button" class="rsw-carousel-dot<?php echo 0 === $idx ? ' active' : ''; ?>" data-slide-index="<?php echo (int) $idx; ?>" role="tab" aria-selected="<?php echo 0 === $idx ? 'true' : 'false'; ?>" aria-label="<?php echo esc_attr( sprintf( __( 'Vai alla recensione %d di %d', 'rswstudio-recensioni' ), $idx + 1, count( $filtered ) ) ); ?>"></button>
						<?php endforeach; ?>
					</div>
				<?php endif; ?>
			<?php endif; ?>
		</section>
		<?php
		return ob_get_clean();
	}

	/**
	 * Renderizza le 5 stelle in SVG leggero.
	 * Supporta contesto 'header' (stelle grandi) o 'card' con dimensione 'small', 'medium', 'large'.
	 *
	 * @param int    $rating  Numero stelle piene (1-5).
	 * @param string $context 'card' oppure 'header'.
	 * @param string $size    'small', 'medium', 'large' per le card.
	 * @return string
	 */
	private static function render_stars_svg( $rating, $context = 'card', $size = 'medium' ) {
		$rating = max( 1, min( 5, (int) $rating ) );

		if ( 'header' === $context ) {
			$class = 'rsw-stars rsw-stars--header';
			$dim   = 24;
			$label = sprintf(
				/* translators: %d: numero di stelle */
				__( 'Valutazione media: %d stelle su 5', 'rswstudio-recensioni' ),
				$rating
			);
		} else {
			$size  = in_array( $size, array( 'small', 'medium', 'large' ), true ) ? $size : 'medium';
			$class = 'rsw-stars rsw-stars--' . $size;
			$dim   = 'small' === $size ? 14 : ( 'large' === $size ? 24 : 18 );
			$label = sprintf(
				/* translators: %d: numero di stelle */
				__( '%d stelle su 5', 'rswstudio-recensioni' ),
				$rating
			);
		}

		$html = '<span class="' . esc_attr( $class ) . '" role="img" aria-label="' . esc_attr( $label ) . '">';
		for ( $i = 1; $i <= 5; $i++ ) {
			$filled = $i <= $rating ? 'rsw-star-filled' : 'rsw-star-empty';
			$html  .= '<svg class="rsw-star ' . $filled . '" viewBox="0 0 20 20" width="' . (int) $dim . '" height="' . (int) $dim . '" aria-hidden="true" focusable="false"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>';
		}
		$html .= '</span>';
		return $html;
	}
}
