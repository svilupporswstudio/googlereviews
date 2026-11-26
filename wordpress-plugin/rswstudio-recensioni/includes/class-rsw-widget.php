<?php
/**
 * Widget WordPress personalizzabile: RSWStudio_Recensioni_Widget.
 *
 * Permette di personalizzare titolo, Place ID, filtro stelle minime (es. 4+ stelle),
 * layout, numero di recensioni, tema e Schema SEO direttamente da Aspetto > Widget o Customizer.
 *
 * @package RSWStudio_Recensioni
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class RSWStudio_Recensioni_Widget extends WP_Widget {

	/**
	 * Costruttore del widget (v1.3).
	 */
	public function __construct() {
		parent::__construct(
			'rswstudio_recensioni_widget',
			__( 'RSW Studio: Recensioni Google', 'rswstudio-recensioni' ),
			array(
				'classname'                   => 'widget_rswstudio_recensioni',
				'description'                 => __( 'Mostra le recensioni Google seguendo il titolo unico e le opzioni grafiche centralizzate nelle impostazioni del plugin (v1.3).', 'rswstudio-recensioni' ),
				'customize_selective_refresh' => true,
			)
		);
	}

	/**
	 * Output frontend del widget.
	 *
	 * In conformità con la v1.3, il titolo unico e tutte le opzioni grafiche
	 * provengono centralmente dalle Impostazioni Generali del plugin.
	 *
	 * @param array $args     Argomenti del tema (before_widget, after_widget, ecc.).
	 * @param array $instance Impostazioni salvate dell'istanza widget.
	 */
	public function widget( $args, $instance ) {
		$site_settings = RSWStudio_Recensioni_Cache_Manager::get_effective_settings();

		// Unione opzioni generali con eventuale Place ID specifico di questa istanza
		$merged = array_merge(
			$site_settings,
			array(
				'place_id' => ! empty( $instance['place_id'] ) ? $instance['place_id'] : $site_settings['place_id'],
			)
		);

		echo $args['before_widget']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		echo RSWStudio_Recensioni_Renderer::render( $merged ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		echo $args['after_widget']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}

	/**
	 * Modulo di configurazione nel pannello di amministrazione Widget.
	 * Mostra il titolo unico attivo e le opzioni grafiche centralizzate con link alle impostazioni.
	 *
	 * @param array $instance Valori attuali dell'istanza.
	 */
	public function form( $instance ) {
		$site_settings = RSWStudio_Recensioni_Cache_Manager::get_effective_settings();
		$place_id      = isset( $instance['place_id'] ) ? $instance['place_id'] : '';
		?>
		<div style="padding: 10px 0;">
			<p>
				<strong><?php esc_html_e( 'Titolo Unico &amp; Grafica Centralizzata (v1.3):', 'rswstudio-recensioni' ); ?></strong><br />
				<span style="display:inline-block; margin-top:4px; padding:4px 8px; background:#f0f0f1; border-radius:4px; font-weight:600; font-size:12px;">
					&ldquo;<?php echo esc_html( $site_settings['title'] ); ?>&rdquo;
				</span>
			</p>
			<p class="description" style="margin-bottom: 12px;">
				<?php esc_html_e( 'In conformità con la v1.3, il titolo unico, il layout, il numero di colonne, i colori e tutte le impostazioni grafiche sono gestite centralmente nelle Impostazioni Generali del plugin per garantire coerenza assoluta tra Widget e Shortcode.', 'rswstudio-recensioni' ); ?>
			</p>
			<p>
				<a href="<?php echo esc_url( admin_url( 'options-general.php?page=rswstudio-recensioni' ) ); ?>" class="button button-secondary" target="_blank">
					<?php esc_html_e( 'Modifica Impostazioni Generali &amp; Grafica', 'rswstudio-recensioni' ); ?> &rarr;
				</a>
			</p>
			<hr style="margin: 15px 0; border: 0; border-top: 1px solid #ddd;" />
			<p>
				<label for="<?php echo esc_attr( $this->get_field_id( 'place_id' ) ); ?>"><strong><?php esc_html_e( 'Place ID specifico per questo widget (opzionale):', 'rswstudio-recensioni' ); ?></strong></label>
				<input class="widefat" id="<?php echo esc_attr( $this->get_field_id( 'place_id' ) ); ?>" name="<?php echo esc_attr( $this->get_field_name( 'place_id' ) ); ?>" type="text" placeholder="<?php echo esc_attr( $site_settings['place_id'] ? $site_settings['place_id'] : 'Place ID del sito' ); ?>" value="<?php echo esc_attr( $place_id ); ?>" />
				<span class="description"><?php esc_html_e( 'Lascia vuoto per utilizzare la sede configurata nelle impostazioni generali.', 'rswstudio-recensioni' ); ?></span>
			</p>
		</div>
		<?php
	}

	/**
	 * Sanitizza e salva le opzioni del widget.
	 *
	 * @param array $new_instance Nuovi valori.
	 * @param array $old_instance Valori precedenti.
	 * @return array
	 */
	public function update( $new_instance, $old_instance ) {
		$instance             = array();
		$instance['place_id'] = isset( $new_instance['place_id'] ) ? sanitize_text_field( $new_instance['place_id'] ) : '';
		return $instance;
	}
}
