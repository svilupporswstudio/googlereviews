<?php
/**
 * Pannello di Amministrazione Sito Singolo + Pannello Network WordPress Multisite.
 *
 * @package RSWStudio_Recensioni
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class RSWStudio_Recensioni_Admin {

	/**
	 * Registra menu, impostazioni e azioni di svuotamento cache sia per singolo sito sia per Network Multisite.
	 */
	public function __construct() {
		add_action( 'admin_menu', array( $this, 'register_site_menu' ) );
		add_action( 'admin_init', array( $this, 'register_site_settings' ) );
		add_action( 'admin_post_rswstudio_flush_site_cache', array( $this, 'handle_flush_site_cache' ) );
		add_action( 'admin_post_rswstudio_verify_connection', array( $this, 'handle_verify_connection' ) );

		if ( is_multisite() ) {
			add_action( 'network_admin_menu', array( $this, 'register_network_menu' ) );
			add_action( 'network_admin_edit_rswstudio_save_network', array( $this, 'handle_save_network_settings' ) );
			add_action( 'network_admin_edit_rswstudio_sync_network', array( $this, 'handle_sync_entire_network' ) );
		}
	}

	/**
	 * Menu Impostazioni > RSW Recensioni sul singolo sito.
	 */
	public function register_site_menu() {
		add_options_page(
			__( 'RSW Studio Recensioni Google', 'rswstudio-recensioni' ),
			__( 'RSW Recensioni', 'rswstudio-recensioni' ),
			'manage_options',
			'rswstudio-recensioni',
			array( $this, 'render_site_settings_page' )
		);
	}

	/**
	 * Registra l'opzione del singolo sito con sanitizzazione rigorosa.
	 */
	public function register_site_settings() {
		register_setting(
			'rswstudio_recensioni_group',
			'rswstudio_recensioni_settings',
			array( $this, 'sanitize_site_settings' )
		);
	}

	/**
	 * Sanitizza le impostazioni del sito singolo (v1.3: titolo unico e opzioni grafiche centralizzate).
	 *
	 * @param array $input Valori inviati dal form.
	 * @return array
	 */
	public function sanitize_site_settings( $input ) {
		$allowed_types   = array( 'LocalBusiness', 'ProfessionalService', 'Store', 'Organization' );
		$allowed_layouts = array( 'grid', 'list', 'slider', 'badge' );
		$allowed_themes  = array( 'light', 'dark', 'minimal' );

		return array(
			// Titolo Unico Recensioni (per Widget e Shortcode)
			'title'             => isset( $input['title'] ) ? sanitize_text_field( $input['title'] ) : __( 'Cosa dicono i nostri clienti su Google', 'rswstudio-recensioni' ),
			// API & Identificativi Scheda Google
			'api_key'           => isset( $input['api_key'] ) ? sanitize_text_field( $input['api_key'] ) : '',
			'place_id'          => isset( $input['place_id'] ) ? sanitize_text_field( $input['place_id'] ) : '',
			'business_name'     => isset( $input['business_name'] ) ? sanitize_text_field( $input['business_name'] ) : '',
			'business_type'     => isset( $input['business_type'] ) && in_array( $input['business_type'], $allowed_types, true ) ? $input['business_type'] : 'LocalBusiness',
			'language'          => isset( $input['language'] ) ? sanitize_key( $input['language'] ) : 'it',
			// Opzioni Grafiche Centralizzate (applicate sia al Widget sia allo Shortcode)
			'min_rating'        => isset( $input['min_rating'] ) ? max( 1, min( 5, (int) $input['min_rating'] ) ) : 4,
			'max_reviews'       => isset( $input['max_reviews'] ) ? max( 1, min( 20, (int) $input['max_reviews'] ) ) : 6,
			'layout'            => isset( $input['layout'] ) && in_array( $input['layout'], $allowed_layouts, true ) ? $input['layout'] : 'grid',
			'columns'           => isset( $input['columns'] ) ? max( 1, min( 4, (int) $input['columns'] ) ) : 3,
			'theme'             => isset( $input['theme'] ) && in_array( $input['theme'], $allowed_themes, true ) ? $input['theme'] : 'light',
			'card_bg_color'     => ! empty( $input['card_bg_color'] ) ? sanitize_hex_color( $input['card_bg_color'] ) : '',
			'date_color'        => ! empty( $input['date_color'] ) ? sanitize_hex_color( $input['date_color'] ) : '',
			'card_shadow'       => ! empty( $input['card_shadow'] ) ? 1 : 0,
			'star_size'         => isset( $input['star_size'] ) && in_array( $input['star_size'], array( 'small', 'medium', 'large' ), true ) ? $input['star_size'] : 'medium',
			'show_read_more'    => ! empty( $input['show_read_more'] ) ? 1 : 0,
			'excerpt_length'    => isset( $input['excerpt_length'] ) ? max( 40, min( 600, (int) $input['excerpt_length'] ) ) : 160,
			'show_header'       => ! empty( $input['show_header'] ) ? 1 : 0,
			'show_avatars'      => ! empty( $input['show_avatars'] ) ? 1 : 0,
			'show_date'         => ! empty( $input['show_date'] ) ? 1 : 0,
			'hide_empty'        => ! empty( $input['hide_empty'] ) ? 1 : 0,
			'show_write_button' => ! empty( $input['show_write_button'] ) ? 1 : 0,
			'show_schema'       => ! empty( $input['show_schema'] ) ? 1 : 0,
		);
	}

	/**
	 * Renderizza la pagina impostazioni del singolo sito (v1.3).
	 */
	public function render_site_settings_page() {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}

		$active_tab   = isset( $_GET['tab'] ) && 'errors' === $_GET['tab'] ? 'errors' : 'settings';
		$raw_settings = get_option( 'rswstudio_recensioni_settings', array() );
		$effective    = RSWStudio_Recensioni_Cache_Manager::get_effective_settings();
		$last_sync    = get_option( 'rswstudio_recensioni_last_sync', __( 'Mai eseguita', 'rswstudio-recensioni' ) );
		$next_cron    = wp_next_scheduled( RSWSTUDIO_RECENSIONI_CRON_HOOK );
		$errors       = RSWStudio_Recensioni_Google_API::get_api_errors( 50 );
		?>
		<div class="wrap">
			<h1><?php esc_html_e( 'RSW Studio Recensioni Google (v1.4)', 'rswstudio-recensioni' ); ?></h1>

			<?php if ( isset( $_GET['rsw_synced'] ) ) : ?>
				<div class="notice notice-success is-dismissible">
					<p><?php esc_html_e( 'Cache delle recensioni Google aggiornata con successo. Prossimo rinnovo automatico tra 30 giorni.', 'rswstudio-recensioni' ); ?></p>
				</div>
			<?php endif; ?>

			<?php if ( isset( $_GET['cleared'] ) ) : ?>
				<div class="notice notice-info is-dismissible">
					<p><?php esc_html_e( 'Registro log errori API svuotato con successo.', 'rswstudio-recensioni' ); ?></p>
				</div>
			<?php endif; ?>

			<?php if ( isset( $_GET['rsw_verified'] ) ) : ?>
				<div class="notice notice-success is-dismissible">
					<p><strong><?php esc_html_e( 'Verifica Connessione Riuscita!', 'rswstudio-recensioni' ); ?></strong> <?php printf( esc_html__( 'Handshake con Google Places API completato con successo (Latenza: %s ms).', 'rswstudio-recensioni' ), esc_html( $_GET['rsw_latency'] ?? '150' ) ); ?></p>
				</div>
			<?php endif; ?>

			<?php if ( isset( $_GET['rsw_verify_error'] ) ) : ?>
				<div class="notice notice-error is-dismissible">
					<p><strong><?php esc_html_e( 'Verifica Connessione Fallita:', 'rswstudio-recensioni' ); ?></strong> <?php echo esc_html( urldecode( $_GET['rsw_verify_error'] ) ); ?></p>
				</div>
			<?php endif; ?>

			<nav class="nav-tab-wrapper" style="margin-bottom: 20px;">
				<a href="<?php echo esc_url( admin_url( 'options-general.php?page=rswstudio-recensioni&tab=settings' ) ); ?>" class="nav-tab <?php echo 'settings' === $active_tab ? 'nav-tab-active' : ''; ?>">
					<?php esc_html_e( 'Impostazioni Generali &amp; Grafica', 'rswstudio-recensioni' ); ?>
				</a>
				<a href="<?php echo esc_url( admin_url( 'options-general.php?page=rswstudio-recensioni&tab=errors' ) ); ?>" class="nav-tab <?php echo 'errors' === $active_tab ? 'nav-tab-active' : ''; ?>">
					<?php esc_html_e( 'Log Errori API', 'rswstudio-recensioni' ); ?> (<?php echo count( $errors ); ?>)
				</a>
			</nav>

			<?php if ( 'errors' === $active_tab ) : ?>
				<h2><?php esc_html_e( 'Registro Tentativi Falliti Connessione Google Places API', 'rswstudio-recensioni' ); ?></h2>
				<p class="description">
					<?php esc_html_e( 'Monitora in tempo reale le richieste HTTP fallite (es. quota esaurita, timeout o restrizioni API key). Quando si verifica un errore, il sistema mantiene le recensioni visibili grazie alla cache di backup Stale-While-Error.', 'rswstudio-recensioni' ); ?>
				</p>

				<?php if ( empty( $errors ) ) : ?>
					<div class="notice notice-success inline" style="margin-top: 15px;">
						<p><?php esc_html_e( 'Nessun errore di connessione registrato. Tutte le richieste recenti a Google Places API sono andate a buon fine.', 'rswstudio-recensioni' ); ?></p>
					</div>
				<?php else : ?>
					<table class="widefat striped" style="margin-top: 15px;">
						<thead>
							<tr>
								<th><?php esc_html_e( 'Data e Ora', 'rswstudio-recensioni' ); ?></th>
								<th><?php esc_html_e( 'Place ID', 'rswstudio-recensioni' ); ?></th>
								<th><?php esc_html_e( 'Stato HTTP & Codice', 'rswstudio-recensioni' ); ?></th>
								<th><?php esc_html_e( 'Messaggio Google', 'rswstudio-recensioni' ); ?></th>
								<th><?php esc_html_e( 'Diagnosi / Soluzione', 'rswstudio-recensioni' ); ?></th>
							</tr>
						</thead>
						<tbody>
							<?php foreach ( $errors as $err ) : ?>
								<tr>
									<td><code><?php echo esc_html( $err['timestamp'] ); ?></code></td>
									<td><code><?php echo esc_html( $err['place_id'] ); ?></code></td>
									<td><strong><?php echo esc_html( $err['http_status'] . ' ' . $err['error_code'] ); ?></strong></td>
									<td><?php echo esc_html( $err['error_message'] ); ?></td>
									<td><em><?php echo esc_html( $err['solution'] ); ?></em></td>
								</tr>
							<?php endforeach; ?>
						</tbody>
					</table>

					<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" style="margin-top: 15px;">
						<input type="hidden" name="action" value="rswstudio_clear_site_errors" />
						<?php wp_nonce_field( 'rswstudio_clear_errors_nonce' ); ?>
						<?php submit_button( __( 'Svuota Registro Errori', 'rswstudio-recensioni' ), 'delete', 'submit', false ); ?>
					</form>
				<?php endif; ?>
			<?php else : ?>
				<form method="post" action="options.php">
					<?php settings_fields( 'rswstudio_recensioni_group' ); ?>

					<h2><?php esc_html_e( '1. Titolo Unico & Identificazione Scheda Google (v1.3)', 'rswstudio-recensioni' ); ?></h2>
					<p class="description">
						<?php esc_html_e( 'Il titolo impostato qui è unico ed è condiviso automaticamente sia dal Widget in barra laterale/footer sia dallo Shortcode [rswstudio_recensioni].', 'rswstudio-recensioni' ); ?>
					</p>

					<table class="form-table" role="presentation">
						<tr>
							<th scope="row"><label for="rsw_title"><?php esc_html_e( 'Titolo Unico Recensioni', 'rswstudio-recensioni' ); ?></label></th>
							<td>
								<input name="rswstudio_recensioni_settings[title]" id="rsw_title" type="text" class="regular-text" value="<?php echo esc_attr( $effective['title'] ); ?>" />
								<p class="description"><?php esc_html_e( 'Titolo unico applicato a tutte le visualizzazioni (Widget e Shortcode).', 'rswstudio-recensioni' ); ?></p>
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="rsw_api_key"><?php esc_html_e( 'Google Places API Key', 'rswstudio-recensioni' ); ?></label></th>
							<td>
								<input name="rswstudio_recensioni_settings[api_key]" id="rsw_api_key" type="password" class="regular-text" value="<?php echo esc_attr( isset( $raw_settings['api_key'] ) ? $raw_settings['api_key'] : '' ); ?>" autocomplete="off" />
								<?php if ( is_multisite() && empty( $raw_settings['api_key'] ) && ! empty( $effective['api_key'] ) ) : ?>
									<p class="description"><?php esc_html_e( 'Attualmente questo sito eredita la Google API Key condivisa a livello di Network Multisite.', 'rswstudio-recensioni' ); ?></p>
								<?php endif; ?>
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="rsw_place_id"><?php esc_html_e( 'Google Place ID', 'rswstudio-recensioni' ); ?></label></th>
							<td>
								<input name="rswstudio_recensioni_settings[place_id]" id="rsw_place_id" type="text" class="regular-text" value="<?php echo esc_attr( $effective['place_id'] ); ?>" />
								<p class="description"><?php esc_html_e( 'Identificativo univoco della scheda Google Business Profile (es. ChIJ...).', 'rswstudio-recensioni' ); ?></p>
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="rsw_business_name"><?php esc_html_e( 'Nome Attività (SEO Schema.org)', 'rswstudio-recensioni' ); ?></label></th>
							<td>
								<input name="rswstudio_recensioni_settings[business_name]" id="rsw_business_name" type="text" class="regular-text" value="<?php echo esc_attr( $effective['business_name'] ); ?>" />
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="rsw_business_type"><?php esc_html_e( 'Tipo Entità Schema.org', 'rswstudio-recensioni' ); ?></label></th>
							<td>
								<select name="rswstudio_recensioni_settings[business_type]" id="rsw_business_type">
									<option value="LocalBusiness" <?php selected( $effective['business_type'], 'LocalBusiness' ); ?>>LocalBusiness</option>
									<option value="ProfessionalService" <?php selected( $effective['business_type'], 'ProfessionalService' ); ?>>ProfessionalService</option>
									<option value="Store" <?php selected( $effective['business_type'], 'Store' ); ?>>Store</option>
									<option value="Organization" <?php selected( $effective['business_type'], 'Organization' ); ?>>Organization</option>
								</select>
							</td>
						</tr>
					</table>

					<hr />
					<h2><?php esc_html_e( '2. Opzioni Grafiche e Colonne (Applicate a Widget e Shortcode)', 'rswstudio-recensioni' ); ?></h2>
					<p class="description">
						<?php esc_html_e( 'In conformità con la versione 1.3, sia il Widget sia lo Shortcode [rswstudio_recensioni] seguono coerentemente le opzioni grafiche configurate qui sotto.', 'rswstudio-recensioni' ); ?>
					</p>

					<table class="form-table" role="presentation">
						<tr>
							<th scope="row"><label for="rsw_min_rating"><?php esc_html_e( 'Filtro Stelle Minime', 'rswstudio-recensioni' ); ?></label></th>
							<td>
								<select name="rswstudio_recensioni_settings[min_rating]" id="rsw_min_rating">
									<option value="1" <?php selected( (int) $effective['min_rating'], 1 ); ?>><?php esc_html_e( 'Tutte le recensioni (da 1 stella in su)', 'rswstudio-recensioni' ); ?></option>
									<option value="2" <?php selected( (int) $effective['min_rating'], 2 ); ?>><?php esc_html_e( 'Da 2 stelle in su', 'rswstudio-recensioni' ); ?></option>
									<option value="3" <?php selected( (int) $effective['min_rating'], 3 ); ?>><?php esc_html_e( 'Da 3 stelle in su', 'rswstudio-recensioni' ); ?></option>
									<option value="4" <?php selected( (int) $effective['min_rating'], 4 ); ?>><?php esc_html_e( 'Da 4 stelle in su (Consigliato)', 'rswstudio-recensioni' ); ?></option>
									<option value="5" <?php selected( (int) $effective['min_rating'], 5 ); ?>><?php esc_html_e( 'Solo 5 stelle', 'rswstudio-recensioni' ); ?></option>
								</select>
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="rsw_layout"><?php esc_html_e( 'Layout Visualizzazione', 'rswstudio-recensioni' ); ?></label></th>
							<td>
								<select name="rswstudio_recensioni_settings[layout]" id="rsw_layout">
									<option value="grid" <?php selected( $effective['layout'], 'grid' ); ?>><?php esc_html_e( 'Griglia responsiva', 'rswstudio-recensioni' ); ?></option>
									<option value="list" <?php selected( $effective['layout'], 'list' ); ?>><?php esc_html_e( 'Lista verticale', 'rswstudio-recensioni' ); ?></option>
									<option value="slider" <?php selected( $effective['layout'], 'slider' ); ?>><?php esc_html_e( 'Carosello scorrevole', 'rswstudio-recensioni' ); ?></option>
									<option value="badge" <?php selected( $effective['layout'], 'badge' ); ?>><?php esc_html_e( 'Badge compatto riepilogativo', 'rswstudio-recensioni' ); ?></option>
								</select>
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="rsw_columns"><?php esc_html_e( 'Numero di Colonne (Layout Griglia)', 'rswstudio-recensioni' ); ?></label></th>
							<td>
								<select name="rswstudio_recensioni_settings[columns]" id="rsw_columns">
									<option value="1" <?php selected( (int) $effective['columns'], 1 ); ?>>1 <?php esc_html_e( 'colonna', 'rswstudio-recensioni' ); ?></option>
									<option value="2" <?php selected( (int) $effective['columns'], 2 ); ?>>2 <?php esc_html_e( 'colonne', 'rswstudio-recensioni' ); ?></option>
									<option value="3" <?php selected( (int) $effective['columns'], 3 ); ?>>3 <?php esc_html_e( 'colonne', 'rswstudio-recensioni' ); ?></option>
									<option value="4" <?php selected( (int) $effective['columns'], 4 ); ?>>4 <?php esc_html_e( 'colonne', 'rswstudio-recensioni' ); ?></option>
								</select>
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="rsw_theme"><?php esc_html_e( 'Tema Grafico', 'rswstudio-recensioni' ); ?></label></th>
							<td>
								<select name="rswstudio_recensioni_settings[theme]" id="rsw_theme">
									<option value="light" <?php selected( $effective['theme'], 'light' ); ?>><?php esc_html_e( 'Chiaro', 'rswstudio-recensioni' ); ?></option>
									<option value="dark" <?php selected( $effective['theme'], 'dark' ); ?>><?php esc_html_e( 'Scuro', 'rswstudio-recensioni' ); ?></option>
									<option value="minimal" <?php selected( $effective['theme'], 'minimal' ); ?>><?php esc_html_e( 'Minimale trasparente', 'rswstudio-recensioni' ); ?></option>
								</select>
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="rsw_star_size"><?php esc_html_e( 'Dimensione Stelle Recensione', 'rswstudio-recensioni' ); ?></label></th>
							<td>
								<select name="rswstudio_recensioni_settings[star_size]" id="rsw_star_size">
									<option value="small" <?php selected( $effective['star_size'], 'small' ); ?>><?php esc_html_e( 'Piccole (14px)', 'rswstudio-recensioni' ); ?></option>
									<option value="medium" <?php selected( $effective['star_size'], 'medium' ); ?>><?php esc_html_e( 'Medie (18px) - Consigliato', 'rswstudio-recensioni' ); ?></option>
									<option value="large" <?php selected( $effective['star_size'], 'large' ); ?>><?php esc_html_e( 'Grandi (24px)', 'rswstudio-recensioni' ); ?></option>
								</select>
								<p class="description"><?php esc_html_e( 'Dimensione delle stelle nelle singole recensioni (le stelle dell\'intestazione riepilogativa restano sempre più grandi in evidenza).', 'rswstudio-recensioni' ); ?></p>
							</td>
						</tr>
						<tr>
							<th scope="row"><?php esc_html_e( 'Ombreggiatura Schede (Card Shadow)', 'rswstudio-recensioni' ); ?></th>
							<td>
								<label for="rsw_card_shadow">
									<input name="rswstudio_recensioni_settings[card_shadow]" id="rsw_card_shadow" type="checkbox" value="1" <?php checked( ! empty( $effective['card_shadow'] ) ); ?> />
									<?php esc_html_e( 'Abilita effetto ombra (box-shadow) moderno su tutte le schede delle recensioni per widget e shortcode.', 'rswstudio-recensioni' ); ?>
								</label>
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="rsw_card_bg_color"><?php esc_html_e( 'Colore Sfondo Recensione', 'rswstudio-recensioni' ); ?></label></th>
							<td>
								<input name="rswstudio_recensioni_settings[card_bg_color]" id="rsw_card_bg_color" type="text" class="regular-text" placeholder="#ffffff" value="<?php echo esc_attr( ! empty( $effective['card_bg_color'] ) ? $effective['card_bg_color'] : '' ); ?>" />
								<p class="description"><?php esc_html_e( 'Colore esadecimale dello sfondo (es. #ffffff o vuoto per default del tema).', 'rswstudio-recensioni' ); ?></p>
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="rsw_date_color"><?php esc_html_e( 'Colore Data Recensione (Accessibilità / Contrasto)', 'rswstudio-recensioni' ); ?></label></th>
							<td>
								<input name="rswstudio_recensioni_settings[date_color]" id="rsw_date_color" type="text" class="regular-text" placeholder="#475569" value="<?php echo esc_attr( ! empty( $effective['date_color'] ) ? $effective['date_color'] : '' ); ?>" />
								<p class="description"><?php esc_html_e( 'Colore esadecimale per la data (es. #475569 scuro ad alto contrasto conforme a WAVE / WCAG AAA, o personalizzato).', 'rswstudio-recensioni' ); ?></p>
							</td>
						</tr>
						<tr>
							<th scope="row"><?php esc_html_e( 'Pulsante "Leggi tutto"', 'rswstudio-recensioni' ); ?></th>
							<td>
								<label for="rsw_show_read_more">
									<input name="rswstudio_recensioni_settings[show_read_more]" id="rsw_show_read_more" type="checkbox" value="1" <?php checked( ! empty( $effective['show_read_more'] ) ); ?> />
									<?php esc_html_e( 'Mostra pulsante "Leggi tutto" per espandere le recensioni lunghe (se disattivato, il testo viene visualizzato interamente senza pulsante).', 'rswstudio-recensioni' ); ?>
								</label>
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="rsw_max_reviews"><?php esc_html_e( 'Numero Massimo Recensioni', 'rswstudio-recensioni' ); ?></label></th>
							<td>
								<input name="rswstudio_recensioni_settings[max_reviews]" id="rsw_max_reviews" type="number" min="1" max="20" class="small-text" value="<?php echo esc_attr( (int) $effective['max_reviews'] ); ?>" />
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="rsw_excerpt_length"><?php esc_html_e( 'Lunghezza Anteprima Testo', 'rswstudio-recensioni' ); ?></label></th>
							<td>
								<input name="rswstudio_recensioni_settings[excerpt_length]" id="rsw_excerpt_length" type="number" min="40" max="600" step="10" class="small-text" value="<?php echo esc_attr( (int) $effective['excerpt_length'] ); ?>" /> <?php esc_html_e( 'caratteri', 'rswstudio-recensioni' ); ?>
							</td>
						</tr>
						<tr>
							<th scope="row"><?php esc_html_e( 'Elementi da Visualizzare', 'rswstudio-recensioni' ); ?></th>
							<td>
								<fieldset>
									<label><input name="rswstudio_recensioni_settings[show_header]" type="checkbox" value="1" <?php checked( ! empty( $effective['show_header'] ) ); ?> /> <?php esc_html_e( 'Mostra intestazione con media voti Google', 'rswstudio-recensioni' ); ?></label><br />
									<label><input name="rswstudio_recensioni_settings[show_avatars]" type="checkbox" value="1" <?php checked( ! empty( $effective['show_avatars'] ) ); ?> /> <?php esc_html_e( 'Mostra foto profilo recensori', 'rswstudio-recensioni' ); ?></label><br />
									<label><input name="rswstudio_recensioni_settings[show_date]" type="checkbox" value="1" <?php checked( ! empty( $effective['show_date'] ) ); ?> /> <?php esc_html_e( 'Mostra data recensione', 'rswstudio-recensioni' ); ?></label><br />
									<label><input name="rswstudio_recensioni_settings[hide_empty]" type="checkbox" value="1" <?php checked( ! empty( $effective['hide_empty'] ) ); ?> /> <?php esc_html_e( 'Nascondi recensioni prive di commento testuale', 'rswstudio-recensioni' ); ?></label><br />
									<label><input name="rswstudio_recensioni_settings[show_write_button]" type="checkbox" value="1" <?php checked( ! empty( $effective['show_write_button'] ) ); ?> /> <?php esc_html_e( 'Mostra pulsante Lascia una recensione', 'rswstudio-recensioni' ); ?></label><br />
									<label><input name="rswstudio_recensioni_settings[show_schema]" type="checkbox" value="1" <?php checked( ! empty( $effective['show_schema'] ) ); ?> /> <?php esc_html_e( 'Abilita dati strutturati SEO (Schema.org JSON-LD)', 'rswstudio-recensioni' ); ?></label>
								</fieldset>
							</td>
						</tr>
					</table>
					<?php submit_button( __( 'Salva Impostazioni Generali', 'rswstudio-recensioni' ) ); ?>
				</form>

				<hr />
				<h2><?php esc_html_e( 'Stato Cache Mensile (30 Giorni)', 'rswstudio-recensioni' ); ?></h2>
				<p>
					<strong><?php esc_html_e( 'Ultima sincronizzazione:', 'rswstudio-recensioni' ); ?></strong> <?php echo esc_html( $last_sync ); ?><br />
					<strong><?php esc_html_e( 'Prossimo aggiornamento automatico WP-Cron:', 'rswstudio-recensioni' ); ?></strong>
					<?php echo $next_cron ? esc_html( date_i18n( 'Y-m-d H:i', $next_cron ) ) : esc_html__( 'Pianificato al prossimo caricamento', 'rswstudio-recensioni' ); ?>
				</p>

				<div style="display: flex; gap: 10px; align-items: center; margin-top: 15px;">
					<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
						<input type="hidden" name="action" value="rswstudio_verify_connection" />
						<?php wp_nonce_field( 'rswstudio_verify_connection_nonce' ); ?>
						<?php submit_button( __( 'Verifica Connessione', 'rswstudio-recensioni' ), 'primary', 'submit', false ); ?>
					</form>
					<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
						<input type="hidden" name="action" value="rswstudio_flush_site_cache" />
						<?php wp_nonce_field( 'rswstudio_flush_cache_nonce' ); ?>
						<?php submit_button( __( 'Svuota Cache e Scarica Ora da Google', 'rswstudio-recensioni' ), 'secondary', 'submit', false ); ?>
					</form>
				</div>

				<hr />
				<h2><?php esc_html_e( 'Utilizzo tramite Widget o Shortcode', 'rswstudio-recensioni' ); ?></h2>
				<p><?php esc_html_e( 'Inserisci il widget "RSW Studio: Recensioni Google" da Aspetto > Widget oppure incolla lo shortcode in qualsiasi pagina o template. Entrambi seguono automaticamente il titolo unico e le opzioni grafiche configurate sopra:', 'rswstudio-recensioni' ); ?></p>
				<code>[rswstudio_recensioni]</code>
			<?php endif; ?>
		</div>
		<?php
	}

	/**
	 * Gestisce lo svuotamento manuale della cache sul singolo sito.
	 */
	public function handle_flush_site_cache() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'Permessi insufficienti.', 'rswstudio-recensioni' ) );
		}
		check_admin_referer( 'rswstudio_flush_cache_nonce' );

		RSWStudio_Recensioni_Cache_Manager::flush_and_sync_current_blog();

		wp_safe_redirect( add_query_arg( 'rsw_synced', '1', admin_url( 'options-general.php?page=rswstudio-recensioni' ) ) );
		exit;
	}

	/**
	 * Gestisce l'azione Verifica Connessione con test in tempo reale verso Google Places API (v1.2).
	 */
	public function handle_verify_connection() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'Permessi insufficienti.', 'rswstudio-recensioni' ) );
		}
		check_admin_referer( 'rswstudio_verify_connection_nonce' );

		$settings = RSWStudio_Recensioni_Cache_Manager::get_effective_settings();
		$result   = RSWStudio_Recensioni_Google_API::verify_api_connection( $settings['api_key'], $settings['place_id'] );

		if ( $result['success'] ) {
			wp_safe_redirect( add_query_arg( array( 'rsw_verified' => '1', 'rsw_latency' => $result['latency_ms'] ), admin_url( 'options-general.php?page=rswstudio-recensioni' ) ) );
		} else {
			wp_safe_redirect( add_query_arg( array( 'rsw_verify_error' => rawurlencode( $result['message'] ) ), admin_url( 'options-general.php?page=rswstudio-recensioni' ) ) );
		}
		exit;
	}

	/**
	 * Menu Network Admin per WordPress Multisite.
	 */
	public function register_network_menu() {
		add_submenu_page(
			'settings.php',
			__( 'RSW Studio Recensioni Network', 'rswstudio-recensioni' ),
			__( 'RSW Recensioni Network', 'rswstudio-recensioni' ),
			'manage_network_options',
			'rswstudio-recensioni-network',
			array( $this, 'render_network_settings_page' )
		);
	}

	/**
	 * Salva le impostazioni a livello di Network Multisite.
	 */
	public function handle_save_network_settings() {
		if ( ! current_user_can( 'manage_network_options' ) ) {
			wp_die( esc_html__( 'Permessi insufficienti.', 'rswstudio-recensioni' ) );
		}
		check_admin_referer( 'rswstudio_network_settings_nonce' );

		$network_settings = array(
			'network_api_key'     => isset( $_POST['network_api_key'] ) ? sanitize_text_field( wp_unslash( $_POST['network_api_key'] ) ) : '',
			'shared_api_key'      => ! empty( $_POST['shared_api_key'] ),
			'allow_site_override' => ! empty( $_POST['allow_site_override'] ),
		);

		update_site_option( 'rswstudio_recensioni_network_settings', $network_settings );

		wp_safe_redirect( add_query_arg( 'updated', 'true', network_admin_url( 'settings.php?page=rswstudio-recensioni-network' ) ) );
		exit;
	}

	/**
	 * Sincronizza contemporaneamente tutti i siti della rete WordPress Multisite.
	 */
	public function handle_sync_entire_network() {
		if ( ! current_user_can( 'manage_network_options' ) ) {
			wp_die( esc_html__( 'Permessi insufficienti.', 'rswstudio-recensioni' ) );
		}
		check_admin_referer( 'rswstudio_network_sync_nonce' );

		RSWStudio_Recensioni_Cache_Manager::run_scheduled_sync();

		wp_safe_redirect( add_query_arg( 'network_synced', 'true', network_admin_url( 'settings.php?page=rswstudio-recensioni-network' ) ) );
		exit;
	}

	/**
	 * Renderizza la schermata Network Admin per WordPress Multisite.
	 */
	public function render_network_settings_page() {
		if ( ! current_user_can( 'manage_network_options' ) ) {
			return;
		}

		$network_settings = wp_parse_args(
			get_site_option( 'rswstudio_recensioni_network_settings', array() ),
			array(
				'network_api_key'     => '',
				'shared_api_key'      => true,
				'allow_site_override' => true,
			)
		);

		$sites = get_sites( array( 'number' => 100 ) );
		?>
		<div class="wrap">
			<h1><?php esc_html_e( 'Gestione Network Multisite: RSW Studio Recensioni', 'rswstudio-recensioni' ); ?></h1>

			<?php if ( isset( $_GET['updated'] ) ) : ?>
				<div class="notice notice-success is-dismissible">
					<p><?php esc_html_e( 'Impostazioni Network salvate con successo.', 'rswstudio-recensioni' ); ?></p>
				</div>
			<?php endif; ?>

			<?php if ( isset( $_GET['network_synced'] ) ) : ?>
				<div class="notice notice-success is-dismissible">
					<p><?php esc_html_e( 'Sincronizzazione di tutti i siti del network avviata con successo.', 'rswstudio-recensioni' ); ?></p>
				</div>
			<?php endif; ?>

			<form method="post" action="<?php echo esc_url( network_admin_url( 'edit.php?action=rswstudio_save_network' ) ); ?>">
				<?php wp_nonce_field( 'rswstudio_network_settings_nonce' ); ?>
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><label for="network_api_key"><?php esc_html_e( 'Google Places API Key Condivisa', 'rswstudio-recensioni' ); ?></label></th>
						<td>
							<input name="network_api_key" id="network_api_key" type="password" class="regular-text" value="<?php echo esc_attr( $network_settings['network_api_key'] ); ?>" autocomplete="off" />
							<p class="description"><?php esc_html_e( 'Chiave API Google centralizzata per tutti i blog/siti del network.', 'rswstudio-recensioni' ); ?></p>
						</td>
					</tr>
					<tr>
						<th scope="row"><?php esc_html_e( 'Politica di Rete', 'rswstudio-recensioni' ); ?></th>
						<td>
							<fieldset>
								<label>
									<input type="checkbox" name="shared_api_key" value="1" <?php checked( $network_settings['shared_api_key'] ); ?> />
									<?php esc_html_e( 'Abilita condivisione automatica dell\'API Key sui sottositi privi di chiave locale', 'rswstudio-recensioni' ); ?>
								</label><br />
								<label>
									<input type="checkbox" name="allow_site_override" value="1" <?php checked( $network_settings['allow_site_override'] ); ?> />
									<?php esc_html_e( 'Consenti ai singoli sottositi di specificare una propria API Key dedicata (override)', 'rswstudio-recensioni' ); ?>
								</label>
							</fieldset>
						</td>
					</tr>
				</table>
				<?php submit_button( __( 'Salva Impostazioni Rete', 'rswstudio-recensioni' ) ); ?>
			</form>

			<hr />
			<h2><?php esc_html_e( 'Sincronizzazione Network & Monitoraggio Sottositi', 'rswstudio-recensioni' ); ?></h2>
			<p><?php esc_html_e( 'Attualmente sono attivi %d siti nella rete. Puoi forzare il rinnovo della cache mensile su tutti i blog:', 'rswstudio-recensioni' ); ?></p>

			<form method="post" action="<?php echo esc_url( network_admin_url( 'edit.php?action=rswstudio_sync_network' ) ); ?>" style="margin-bottom: 20px;">
				<?php wp_nonce_field( 'rswstudio_network_sync_nonce' ); ?>
				<?php submit_button( __( 'Sincronizza Tutti i Siti del Network Ora', 'rswstudio-recensioni' ), 'secondary', 'submit', false ); ?>
			</form>

			<table class="widefat striped">
				<thead>
					<tr>
						<th>Blog ID</th>
						<th>Dominio / Percorso</th>
						<th>Place ID Configurato</th>
						<th>Stato Cache</th>
					</tr>
				</thead>
				<tbody>
					<?php foreach ( $sites as $s ) : ?>
						<?php
						switch_to_blog( (int) $s->blog_id );
						$s_settings = get_option( 'rswstudio_recensioni_settings', array() );
						$s_place    = isset( $s_settings['place_id'] ) ? $s_settings['place_id'] : '-';
						$s_cached   = false !== get_transient( RSWStudio_Recensioni_Cache_Manager::get_cache_key( $s_place ) );
						restore_current_blog();
						?>
						<tr>
							<td>#<?php echo esc_html( $s->blog_id ); ?></td>
							<td><strong><?php echo esc_html( $s->domain . $s->path ); ?></strong></td>
							<td><code><?php echo esc_html( $s_place ); ?></code></td>
							<td><?php echo $s_cached ? '<span style="color:#008a20;font-weight:600;">Valida (30g)</span>' : '<span style="color:#d63638;">In attesa</span>'; ?></td>
						</tr>
					<?php endforeach; ?>
				</tbody>
			</table>
		</div>
		<?php
	}
}
