import { PluginConfig, PluginFile, WidgetSettings } from '../types/plugin';

function escapePhpSingleQuote(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export function generatePluginFiles(
  config: Partial<PluginConfig> = {},
  defaultWidget?: Partial<WidgetSettings>
): PluginFile[] {
  const safeTitle = escapePhpSingleQuote(config?.title || defaultWidget?.title || 'Cosa dicono i nostri clienti su Google');
  const safeBusinessName = escapePhpSingleQuote(config?.businessName || 'RSW Studio');
  const safePlaceId = escapePhpSingleQuote(config?.defaultPlaceId || '');
  const safeBizType = escapePhpSingleQuote(config?.businessType || 'LocalBusiness');
  const safeLang = escapePhpSingleQuote(config?.language || 'it');
  const cacheDays = Math.max(1, Math.round(config?.cacheDays || 30));
  const activeWidget: Partial<WidgetSettings> = {
    layout: 'grid',
    theme: 'light',
    columns: 3,
    cardBgColor: '#ffffff',
    dateColor: '#475569',
    cardShadow: true,
    starSize: 'medium',
    showReadMore: true,
    minRating: 4,
    maxReviews: 6,
    excerptLength: 160,
    showHeader: true,
    showAvatars: true,
    showDate: true,
    hideEmptyText: true,
    showWriteReviewBtn: true,
    enableSeoSchema: true,
    ...(config as Partial<WidgetSettings>),
    ...(defaultWidget || {})
  };
  const safeLayout = escapePhpSingleQuote(activeWidget.layout || 'grid');
  const safeTheme = escapePhpSingleQuote(activeWidget.theme || 'light');
  const safeCardBgColor = escapePhpSingleQuote(activeWidget.cardBgColor || '#ffffff');
  const safeDateColor = escapePhpSingleQuote(activeWidget.dateColor || '#475569');
  const safeCardShadow = activeWidget.cardShadow !== false ? 'true' : 'false';
  const safeStarSize = escapePhpSingleQuote(activeWidget.starSize || 'medium');

  const mainPluginPhp = `<?php
/**
 * Plugin Name:       RSW Studio Recensioni Google
 * Plugin URI:        https://rswstudio.it/plugin/rswstudio-recensioni
 * Description:       Mostra le recensioni Google sul sito con cache mensile automatica (WP-Cron + Transients), widget personalizzabile, filtro per numero di stelle, dati strutturati SEO JSON-LD Schema.org, log monitoraggio errori API e piena compatibilità WordPress Multisite Network.
 * Version:           1.4.0
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * Author:            RSW Studio, Matteo Testoni
 * Author URI:        https://rswstudio.it
 * Text Domain:       rswstudio-recensioni
 * Domain Path:       /languages
 * Network:           true
 * License:           GPL v2 or later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 */

if ( ! defined( 'ABSPATH' ) ) {
\texit;
}

define( 'RSWSTUDIO_RECENSIONI_VERSION', '1.4.0' );
define( 'RSWSTUDIO_RECENSIONI_SLUG', 'rswstudio-recensioni' );
define( 'RSWSTUDIO_RECENSIONI_DIR', plugin_dir_path( __FILE__ ) );
define( 'RSWSTUDIO_RECENSIONI_URL', plugin_dir_url( __FILE__ ) );
define( 'RSWSTUDIO_RECENSIONI_CACHE_DAYS', ${cacheDays} );
define( 'RSWSTUDIO_RECENSIONI_CACHE_TTL', RSWSTUDIO_RECENSIONI_CACHE_DAYS * DAY_IN_SECONDS );
define( 'RSWSTUDIO_RECENSIONI_CRON_HOOK', 'rswstudio_recensioni_monthly_sync' );

require_once RSWSTUDIO_RECENSIONI_DIR . 'includes/class-rsw-google-api.php';
require_once RSWSTUDIO_RECENSIONI_DIR . 'includes/class-rsw-cache-manager.php';
require_once RSWSTUDIO_RECENSIONI_DIR . 'includes/class-rsw-seo-schema.php';
require_once RSWSTUDIO_RECENSIONI_DIR . 'includes/class-rsw-renderer.php';
require_once RSWSTUDIO_RECENSIONI_DIR . 'includes/class-rsw-widget.php';
require_once RSWSTUDIO_RECENSIONI_DIR . 'includes/class-rsw-admin.php';

/**
 * Classe principale del plugin rswstudio-recensioni.
 */
final class RSWStudio_Recensioni_Plugin {

\t/**
\t * Istanza singleton.
\t *
\t * @var RSWStudio_Recensioni_Plugin|null
\t */
\tprivate static $instance = null;

\t/**
\t * Restituisce l'istanza singleton.
\t *
\t * @return RSWStudio_Recensioni_Plugin
\t */
\tpublic static function instance() {
\t\tif ( null === self::$instance ) {
\t\t\tself::$instance = new self();
\t\t}
\t\treturn self::$instance;
\t}

\t/**
\t * Costruttore: registra hook, cron mensile, widget, shortcode e pannello admin/network.
\t */
\tprivate function __construct() {
\t\tadd_filter( 'cron_schedules', array( $this, 'register_monthly_cron_schedule' ) );
\t\tadd_action( RSWSTUDIO_RECENSIONI_CRON_HOOK, array( 'RSWStudio_Recensioni_Cache_Manager', 'run_scheduled_sync' ) );
\t\tadd_action( 'widgets_init', array( $this, 'register_widgets' ) );
\t\tadd_action( 'wp_enqueue_scripts', array( $this, 'register_frontend_assets' ) );
\t\tadd_shortcode( 'rswstudio_recensioni', array( $this, 'render_shortcode' ) );

\t\t// Compatibilità WordPress Multisite: inizializza automaticamente nuovi sottositi creati nel network.
\t\tadd_action( 'wp_initialize_site', array( $this, 'on_initialize_new_multisite_blog' ), 10, 1 );

\t\tif ( is_admin() ) {
\t\t\tnew RSWStudio_Recensioni_Admin();
\t\t}
\t}

\t/**
\t * Registra l'intervallo WP-Cron mensile (ogni ${cacheDays} giorni).
\t *
\t * @param array $schedules Intervalli cron registrati.
\t * @return array
\t */
\tpublic function register_monthly_cron_schedule( $schedules ) {
\t\tif ( ! isset( $schedules['rswstudio_monthly'] ) ) {
\t\t\t$schedules['rswstudio_monthly'] = array(
\t\t\t\t'interval' => RSWSTUDIO_RECENSIONI_CACHE_TTL,
\t\t\t\t'display'  => __( 'Una volta al mese (RSW Studio Recensioni)', 'rswstudio-recensioni' ),
\t\t\t);
\t\t}
\t\treturn $schedules;
\t}

\t/**
\t * Attivazione plugin (supporto Single Site e Network-Wide su WordPress Multisite).
\t *
\t * @param bool $network_wide True se attivato a livello di intero Network Multisite.
\t */
\tpublic static function activate( $network_wide ) {
\t\t// Assicura che lo schedule mensile sia registrato prima di wp_schedule_event.
\t\tadd_filter(
\t\t\t'cron_schedules',
\t\t\tfunction ( $schedules ) {
\t\t\t\t$schedules['rswstudio_monthly'] = array(
\t\t\t\t\t'interval' => RSWSTUDIO_RECENSIONI_CACHE_TTL,
\t\t\t\t\t'display'  => 'Una volta al mese (RSW Studio Recensioni)',
\t\t\t\t);
\t\t\t\treturn $schedules;
\t\t\t}
\t\t);

\t\tif ( is_multisite() && $network_wide ) {
\t\t\tif ( false === get_site_option( 'rswstudio_recensioni_network_settings', false ) ) {
\t\t\t\tadd_site_option(
\t\t\t\t\t'rswstudio_recensioni_network_settings',
\t\t\t\t\tarray(
\t\t\t\t\t\t'network_api_key'     => '',
\t\t\t\t\t\t'shared_api_key'      => ${config.multisiteSharedApiKey ? 'true' : 'false'},
\t\t\t\t\t\t'allow_site_override' => ${config.multisiteAllowSiteOverride ? 'true' : 'false'},
\t\t\t\t\t)
\t\t\t\t);
\t\t\t}

\t\t\t$site_ids = get_sites( array( 'fields' => 'ids', 'number' => 0 ) );
\t\t\tforeach ( $site_ids as $blog_id ) {
\t\t\t\tswitch_to_blog( (int) $blog_id );
\t\t\t\tself::setup_single_blog();
\t\t\t\trestore_current_blog();
\t\t\t}
\t\t} else {
\t\t\tself::setup_single_blog();
\t\t}
\t}

\t/**
\t * Configura opzioni predefinite e pianifica il cron mensile per il singolo sito/blog corrente.
\t */
\tpublic static function setup_single_blog() {
\t\tif ( false === get_option( 'rswstudio_recensioni_settings', false ) ) {
\t\t\tadd_option(
\t\t\t\t'rswstudio_recensioni_settings',
\t\t\t\tarray(
\t\t\t\t\t'api_key'           => '',
\t\t\t\t\t'place_id'          => '${safePlaceId}',
\t\t\t\t\t'business_name'     => '${safeBusinessName}',
\t\t\t\t\t'business_type'     => '${safeBizType}',
\t\t\t\t\t'language'          => '${safeLang}',
\t\t\t\t\t'title'             => '${safeTitle}',
\t\t\t\t\t'min_rating'        => ${activeWidget.minRating || 4},
\t\t\t\t\t'max_reviews'       => ${activeWidget.maxReviews || 6},
\t\t\t\t\t'layout'            => '${safeLayout}',
\t\t\t\t\t'columns'           => ${activeWidget.columns || 3},
\t\t\t\t\t'theme'             => '${safeTheme}',
\t\t\t\t\t'card_bg_color'     => '${safeCardBgColor}',
\t\t\t\t\t'card_shadow'           => ${safeCardShadow},
\t\t\t\t\t'star_size'             => '${safeStarSize}',
\t\t\t\t\t'show_read_more'    => ${activeWidget.showReadMore !== false ? 'true' : 'false'},
\t\t\t\t\t'excerpt_length'    => ${activeWidget.excerptLength || 160},
\t\t\t\t\t'show_header'       => ${activeWidget.showHeader !== false ? 'true' : 'false'},
\t\t\t\t\t'show_avatars'      => ${activeWidget.showAvatars !== false ? 'true' : 'false'},
\t\t\t\t\t'show_date'         => ${activeWidget.showDate !== false ? 'true' : 'false'},
\t\t\t\t\t'hide_empty'        => ${activeWidget.hideEmptyText !== false ? 'true' : 'false'},
\t\t\t\t\t'show_write_button' => ${activeWidget.showWriteReviewBtn !== false ? 'true' : 'false'},
\t\t\t\t\t'show_schema'       => ${activeWidget.enableSeoSchema !== false ? 'true' : 'false'},
\t\t\t\t)
\t\t\t);
\t\t}

\t\tif ( ! wp_next_scheduled( RSWSTUDIO_RECENSIONI_CRON_HOOK ) ) {
\t\t\twp_schedule_event( time() + 60, 'rswstudio_monthly', RSWSTUDIO_RECENSIONI_CRON_HOOK );
\t\t}
\t}

\t/**
\t * Hook Multisite: inizializza opzioni e cron quando viene creato un nuovo sito nella rete.
\t *
\t * @param WP_Site $new_site Oggetto nuovo sito.
\t */
\tpublic function on_initialize_new_multisite_blog( $new_site ) {
\t\tif ( ! function_exists( 'is_plugin_active_for_network' ) ) {
\t\t\trequire_once ABSPATH . 'wp-admin/includes/plugin.php';
\t\t}
\t\tif ( is_plugin_active_for_network( plugin_basename( __FILE__ ) ) ) {
\t\t\tswitch_to_blog( (int) $new_site->blog_id );
\t\t\tself::setup_single_blog();
\t\t\trestore_current_blog();
\t\t}
\t}

\t/**
\t * Disattivazione plugin: rimuove gli eventi cron pianificati su singolo sito o intero network.
\t *
\t * @param bool $network_wide True se disattivato a livello di Network.
\t */
\tpublic static function deactivate( $network_wide ) {
\t\tif ( is_multisite() && $network_wide ) {
\t\t\t$site_ids = get_sites( array( 'fields' => 'ids', 'number' => 0 ) );
\t\t\tforeach ( $site_ids as $blog_id ) {
\t\t\t\tswitch_to_blog( (int) $blog_id );
\t\t\t\twp_clear_scheduled_hook( RSWSTUDIO_RECENSIONI_CRON_HOOK );
\t\t\t\trestore_current_blog();
\t\t\t}
\t\t} else {
\t\t\twp_clear_scheduled_hook( RSWSTUDIO_RECENSIONI_CRON_HOOK );
\t\t}
\t}

\t/**
\t * Registra il widget personalizzabile in Aspetto > Widget.
\t */
\tpublic function register_widgets() {
\t\tregister_widget( 'RSWStudio_Recensioni_Widget' );
\t}

\t/**
\t * Registra CSS e JS frontend (caricati solo nelle pagine dove il widget o lo shortcode è presente).
\t */
\tpublic function register_frontend_assets() {
\t\twp_register_style(
\t\t\t'rswstudio-recensioni-frontend',
\t\t\tRSWSTUDIO_RECENSIONI_URL . 'assets/css/frontend.css',
\t\t\tarray(),
\t\t\tRSWSTUDIO_RECENSIONI_VERSION
\t\t);

\t\twp_register_script(
\t\t\t'rswstudio-recensioni-frontend',
\t\t\tRSWSTUDIO_RECENSIONI_URL . 'assets/js/frontend.js',
\t\t\tarray(),
\t\t\tRSWSTUDIO_RECENSIONI_VERSION,
\t\t\ttrue
\t\t);
\t}

\t/**
\t * Renderizza lo shortcode [rswstudio_recensioni].
\t *
\t * @param array $atts Attributi dello shortcode.
\t * @return string HTML renderizzato.
\t */
	public function render_shortcode( $atts ) {
		$site_settings = RSWStudio_Recensioni_Cache_Manager::get_effective_settings();

		$parsed = shortcode_atts(
			array(
				'title'             => isset( $site_settings['title'] ) ? $site_settings['title'] : '',
				'place_id'          => ! empty( $site_settings['place_id'] ) ? $site_settings['place_id'] : '',
				'min_rating'        => isset( $site_settings['min_rating'] ) ? (int) $site_settings['min_rating'] : 4,
				'max_reviews'       => isset( $site_settings['max_reviews'] ) ? (int) $site_settings['max_reviews'] : 6,
				'layout'            => ! empty( $site_settings['layout'] ) ? $site_settings['layout'] : 'grid',
				'columns'           => isset( $site_settings['columns'] ) ? (int) $site_settings['columns'] : 3,
				'theme'             => ! empty( $site_settings['theme'] ) ? $site_settings['theme'] : 'light',
				'card_bg_color'     => isset( $site_settings['card_bg_color'] ) ? $site_settings['card_bg_color'] : '',
				'date_color'        => isset( $site_settings['date_color'] ) ? $site_settings['date_color'] : '',
				'card_shadow'       => ! empty( $site_settings['card_shadow'] ) ? 'true' : 'false',
				'star_size'         => ! empty( $site_settings['star_size'] ) ? $site_settings['star_size'] : 'medium',
				'show_read_more'    => ! empty( $site_settings['show_read_more'] ) ? 'true' : 'false',
				'excerpt_length'    => isset( $site_settings['excerpt_length'] ) ? (int) $site_settings['excerpt_length'] : 160,
				'show_header'       => ! empty( $site_settings['show_header'] ) ? 'true' : 'false',
				'show_avatars'      => ! empty( $site_settings['show_avatars'] ) ? 'true' : 'false',
				'show_date'         => ! empty( $site_settings['show_date'] ) ? 'true' : 'false',
				'hide_empty'        => ! empty( $site_settings['hide_empty_text'] ) ? 'true' : 'false',
				'show_write_button' => ! empty( $site_settings['show_write_review_btn'] ) ? 'true' : 'false',
				'show_schema'       => ! empty( $site_settings['enable_seo_schema'] ) ? 'true' : 'false',
			),
			$atts,
			'rswstudio_recensioni'
		);

		return RSWStudio_Recensioni_Renderer::render( $parsed );
	}
}

register_activation_hook( __FILE__, array( 'RSWStudio_Recensioni_Plugin', 'activate' ) );
register_deactivation_hook( __FILE__, array( 'RSWStudio_Recensioni_Plugin', 'deactivate' ) );

RSWStudio_Recensioni_Plugin::instance();
`;

  const googleApiPhp = `<?php
/**
 * Client per Google Places API (New v1 con fallback automatico e sanificazione Place ID).
 *
 * @package RSWStudio_Recensioni
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class RSWStudio_Recensioni_Google_API {

	/**
	 * Scarica i dettagli della scheda e le recensioni da Google Places API (New v1 con fallback).
	 *
	 * @param string $api_key  Chiave Google Places API.
	 * @param string $place_id Google Place ID della sede.
	 * @param string $language Codice lingua ISO (es. 'it').
	 * @return array|WP_Error Dati normalizzati oppure errore WP_Error.
	 */
	public static function fetch_place_reviews( $api_key, $place_id, $language = 'it' ) {
		$api_key  = trim( (string) $api_key );
		$place_id = trim( (string) $place_id );
		$language = sanitize_key( $language ? $language : 'it' );

		if ( empty( $api_key ) || empty( $place_id ) ) {
			$err = new WP_Error(
				'rsw_missing_credentials',
				__( 'API Key Google o Place ID mancanti nelle impostazioni di RSW Studio Recensioni.', 'rswstudio-recensioni' )
			);
			self::log_api_error( $place_id, 'MISSING_CREDENTIALS', $err->get_error_message(), 400, 'https://places.googleapis.com' );
			return $err;
		}

		// Sanificazione rigorosa del Place ID:
		// - Rimuove eventuale prefisso 'places/' (restituito a volte dal Places API New o autocomplete)
		// - Rimuove spazi, apici o slash iniziali/finali
		$clean_place_id = preg_replace( '#^places/#', '', $place_id );
		$clean_place_id = trim( $clean_place_id, " \\t\\n\\r\\0\\x0B'\\"/" );

		if ( empty( $clean_place_id ) ) {
			$err = new WP_Error(
				'rsw_invalid_place_id',
				__( 'Il formato del Place ID non è valido.', 'rswstudio-recensioni' )
			);
			self::log_api_error( $place_id, 'INVALID_ARGUMENT', $err->get_error_message(), 400, 'https://places.googleapis.com' );
			return $err;
		}

		// 1. TENTATIVO CON GOOGLE PLACES API (NEW v1)
		// Documentazione ufficiale v1: https://developers.google.com/maps/documentation/places/web-service/place-details
		// FieldMask validi in v1: id, displayName, rating, userRatingCount, googleMapsUri, reviews
		// NOTA CRITICA: 'writeAReviewUri' NON è un campo valido in Places API (New) e genera errore 400 INVALID_ARGUMENT!
		$fields_mask = 'id,displayName,rating,userRatingCount,googleMapsUri,reviews';

		$v1_base = sprintf(
			'https://places.googleapis.com/v1/places/%s',
			rawurlencode( $clean_place_id )
		);

		// Passiamo parametri sia via query string (fallback per proxy/firewall hosting che rimuovono header X-Goog-*)
		// sia via HTTP Header conformi alle specifiche Google.
		$v1_url = add_query_arg(
			array(
				'languageCode' => $language,
				'fields'       => $fields_mask,
				'key'          => $api_key,
			),
			$v1_base
		);

		$request_args = array(
			'timeout'     => 15,
			'redirection' => 5,
			'httpversion' => '1.1',
			'user-agent'  => 'RSWStudio-Recensioni/1.4; ' . home_url(),
			'headers'     => array(
				'X-Goog-Api-Key'   => $api_key,
				'X-Goog-FieldMask' => $fields_mask,
				'Accept'           => 'application/json',
				'Referer'          => home_url(),
				'Origin'           => home_url(),
			),
		);

		$response = wp_remote_get( $v1_url, $request_args );

		$v1_success = false;
		$v1_error   = null;
		$v1_code    = 0;
		$v1_body    = '';

		if ( ! is_wp_error( $response ) ) {
			$v1_code = (int) wp_remote_retrieve_response_code( $response );
			$v1_body = wp_remote_retrieve_body( $response );
			$data    = json_decode( $v1_body, true );

			if ( 200 === $v1_code && is_array( $data ) && ! empty( $data['id'] ) ) {
				$v1_success = true;
				return self::normalize_v1_payload( $data, $clean_place_id );
			}

			// Estrazione dettagliata errore Places API (New)
			$error_status  = isset( $data['error']['status'] ) ? $data['error']['status'] : ( 'HTTP_' . $v1_code );
			$error_message = isset( $data['error']['message'] ) ? $data['error']['message'] : ( 'Risposta HTTP ' . $v1_code );
			
			// Se ci sono dettagli specifici nell'array details
			if ( ! empty( $data['error']['details'] ) && is_array( $data['error']['details'] ) ) {
				foreach ( $data['error']['details'] as $detail ) {
					if ( ! empty( $detail['reason'] ) ) {
						$error_status .= ' (' . $detail['reason'] . ')';
					}
				}
			}

			$v1_error = array(
				'code'    => $error_status,
				'message' => $error_message,
				'status'  => $v1_code,
				'payload' => $v1_body,
			);
		} else {
			$v1_code  = 504;
			$v1_error = array(
				'code'    => 'HTTP_TRANSPORT_ERROR',
				'message' => $response->get_error_message(),
				'status'  => 504,
				'payload' => $response->get_error_message(),
			);
		}

		// 2. FALLBACK DI SICUREZZA: GOOGLE PLACES API (LEGACY DETAILS)
		// Se Places API (New) fallisce (es. 400 INVALID_ARGUMENT per Place ID legacy, o 403 PERMISSION_DENIED
		// se l'utente ha abilitato nella console Google Cloud solo la 'Places API' classica e non ancora 'Places API (New)'),
		// tentiamo automaticamente l'endpoint legacy per non interrompere il servizio sul sito.
		$legacy_url = add_query_arg(
			array(
				'place_id' => $clean_place_id,
				'fields'   => 'name,rating,user_ratings_total,url,reviews',
				'language' => $language,
				'key'      => $api_key,
			),
			'https://maps.googleapis.com/maps/api/place/details/json'
		);

		$legacy_response = wp_remote_get(
			$legacy_url,
			array(
				'timeout'    => 15,
				'user-agent' => 'RSWStudio-Recensioni/1.4; ' . home_url(),
				'headers'    => array(
					'Accept'  => 'application/json',
					'Referer' => home_url(),
				),
			)
		);

		if ( ! is_wp_error( $legacy_response ) ) {
			$legacy_code = (int) wp_remote_retrieve_response_code( $legacy_response );
			$legacy_body = wp_remote_retrieve_body( $legacy_response );
			$legacy_data = json_decode( $legacy_body, true );

			if ( 200 === $legacy_code && is_array( $legacy_data ) && ! empty( $legacy_data['status'] ) && 'OK' === $legacy_data['status'] && ! empty( $legacy_data['result'] ) ) {
				// Il fallback ha avuto successo! Registriamo un avviso informativo non bloccante.
				self::log_api_error(
					$clean_place_id,
					'PLACES_V1_FALLBACK_OK',
					sprintf(
						__( 'Places API (New) ha restituito: %s (%s). Sincronizzazione completata con successo tramite fallback legacy Place Details.', 'rswstudio-recensioni' ),
						$v1_error['code'],
						$v1_error['message']
					),
					200,
					$v1_url,
					$v1_body
				);

				return self::normalize_legacy_payload( $legacy_data['result'], $clean_place_id );
			}
		}

		// Se entrambi i metodi falliscono, registriamo l'errore principale dettagliato nei log
		$final_code    = $v1_error ? $v1_error['code'] : 'API_ERROR';
		$final_message = $v1_error ? $v1_error['message'] : __( 'Impossibile completare la richiesta alle Google Places API.', 'rswstudio-recensioni' );

		self::log_api_error(
			$clean_place_id,
			$final_code,
			$final_message,
			$v1_code,
			$v1_url,
			$v1_body
		);

		return new WP_Error( 'rsw_places_api_error', sanitize_text_field( $final_message ) );
	}

	/**
	 * Registra un errore nei log diagnostici API (conservati per singolo sito e aggregati su network).
	 */
	public static function log_api_error( $place_id, $error_code, $error_message, $http_status, $endpoint, $raw_response = '' ) {
		$errors = get_option( 'rswstudio_recensioni_api_errors', array() );
		if ( ! is_array( $errors ) ) {
			$errors = array();
		}

		$entry = array(
			'id'            => uniqid( 'err_', true ),
			'timestamp'     => current_time( 'mysql' ),
			'blog_id'       => get_current_blog_id(),
			'domain'        => is_multisite() ? ( isset( $_SERVER['HTTP_HOST'] ) ? sanitize_text_field( wp_unslash( $_SERVER['HTTP_HOST'] ) ) : get_bloginfo( 'name' ) ) : home_url(),
			'place_id'      => sanitize_text_field( $place_id ),
			'error_code'    => sanitize_text_field( $error_code ),
			'error_message' => sanitize_text_field( $error_message ),
			'http_status'   => (int) $http_status,
			'endpoint'      => esc_url_raw( $endpoint ),
			'solution'      => self::get_recommended_solution( $error_code, $http_status ),
			'raw_payload'   => is_string( $raw_response ) ? mb_substr( $raw_response, 0, 1500 ) : wp_json_encode( $raw_response ),
		);

		array_unshift( $errors, $entry );
		$errors = array_slice( $errors, 0, 50 );
		update_option( 'rswstudio_recensioni_api_errors', $errors, false );

		if ( is_multisite() ) {
			$net_errors = get_site_option( 'rswstudio_recensioni_network_api_errors', array() );
			if ( ! is_array( $net_errors ) ) {
				$net_errors = array();
			}
			array_unshift( $net_errors, $entry );
			$net_errors = array_slice( $net_errors, 0, 100 );
			update_site_option( 'rswstudio_recensioni_network_api_errors', $net_errors );
		}
	}

	/**
	 * Restituisce i log errori registrati per il blog corrente.
	 */
	public static function get_api_errors( $limit = 50 ) {
		$errors = get_option( 'rswstudio_recensioni_api_errors', array() );
		return is_array( $errors ) ? array_slice( $errors, 0, (int) $limit ) : array();
	}

	/**
	 * Svuota i log errori del blog corrente o dell'intero network.
	 */
	public static function clear_api_errors( $network_wide = false ) {
		delete_option( 'rswstudio_recensioni_api_errors' );
		if ( $network_wide && is_multisite() ) {
			delete_site_option( 'rswstudio_recensioni_network_api_errors' );
		}
	}

	/**
	 * Restituisce la diagnosi e la soluzione guidata in base a status HTTP e codice.
	 */
	public static function get_recommended_solution( $error_code, $http_status ) {
		if ( 'PLACES_V1_FALLBACK_OK' === $error_code || 200 === (int) $http_status ) {
			return __( 'Nessuna azione urgente necessaria: il sito sta recuperando le recensioni tramite fallback. Per abilitare la nuova API, attiva "Places API (New)" nella Google Cloud Console.', 'rswstudio-recensioni' );
		}

		if ( false !== stripos( $error_code, 'INVALID_ARGUMENT' ) || 400 === (int) $http_status ) {
			return __( 'Richiesta non valida (400). Verifica che il Place ID inserito sia corretto (es. ChIJ...) senza spazi o prefissi, e che la chiave API appartenga a un progetto Google Cloud abilitato per Places API.', 'rswstudio-recensioni' );
		}

		if ( false !== stripos( $error_code, 'REQUEST_DENIED' ) || false !== stripos( $error_code, 'PERMISSION_DENIED' ) || 403 === (int) $http_status ) {
			return __( 'Accesso negato (403). Verifica che "Places API (New)" o "Places API" sia abilitata in Google Cloud Console e che le restrizioni (IP del server o referrer HTTP) corrispondano a questo dominio.', 'rswstudio-recensioni' );
		}

		if ( false !== stripos( $error_code, 'OVER_QUERY_LIMIT' ) || false !== stripos( $error_code, 'RESOURCE_EXHAUSTED' ) || 429 === (int) $http_status ) {
			return __( 'Quota richieste esaurita (rate limit). La cache locale Stale-While-Error protegge le visite. Aumenta il limite QPM in Google Cloud Console se necessario.', 'rswstudio-recensioni' );
		}

		if ( false !== stripos( $error_code, 'NOT_FOUND' ) || 404 === (int) $http_status ) {
			return __( 'Place ID inesistente o non trovato su Google. Verifica il codice identificativo della scheda su Google Place ID Finder.', 'rswstudio-recensioni' );
		}

		if ( 504 === (int) $http_status || false !== stripos( $error_code, 'timed out' ) ) {
			return __( 'Timeout di connessione con i server Google. La cache locale ha mantenuto le recensioni visibili; la sincronizzazione verrà ritentata in background da WP-Cron.', 'rswstudio-recensioni' );
		}

		return __( 'Controlla la configurazione della chiave in Impostazioni > RSW Recensioni o contatta l\\'amministratore del server.', 'rswstudio-recensioni' );
	}

	/**
	 * Invia una richiesta di test all'API di Google Places per verificare la connessione (v1.2+).
	 *
	 * @param string $api_key  Chiave API.
	 * @param string $place_id Place ID.
	 * @return array Risultato del test di connessione con latenza e stato.
	 */
	public static function verify_api_connection( $api_key, $place_id ) {
		$start_time = microtime( true );
		$res = self::fetch_place_reviews( $api_key, $place_id, 'it' );
		$latency = round( ( microtime( true ) - $start_time ) * 1000 );

		if ( is_wp_error( $res ) ) {
			return array(
				'success'     => false,
				'latency_ms'  => $latency,
				'status_code' => 400,
				'message'     => $res->get_error_message(),
			);
		}

		return array(
			'success'     => true,
			'latency_ms'  => $latency,
			'status_code' => 200,
			'place_name'  => isset( $res['business_name'] ) && ! empty( $res['business_name'] ) ? $res['business_name'] : $place_id,
			'reviews'     => isset( $res['reviews'] ) ? count( $res['reviews'] ) : 0,
			'message'     => sprintf( __( 'Connessione verificata con successo! Latenza: %d ms.', 'rswstudio-recensioni' ), $latency ),
		);
	}

	/**
	 * Normalizza il payload restituito da Google Places API (New v1).
	 *
	 * @param array  $data     Dati JSON decodificati.
	 * @param string $place_id Place ID.
	 * @return array
	 */
	private static function normalize_v1_payload( array $data, $place_id ) {
		$reviews = array();

		if ( ! empty( $data['reviews'] ) && is_array( $data['reviews'] ) ) {
			foreach ( $data['reviews'] as $item ) {
				$rating       = isset( $item['rating'] ) ? max( 1, min( 5, (int) $item['rating'] ) ) : 5;
				$publish_time = isset( $item['publishTime'] ) ? sanitize_text_field( $item['publishTime'] ) : gmdate( 'c' );

				$reviews[] = array(
					'author_name'   => isset( $item['authorAttribution']['displayName'] ) ? sanitize_text_field( $item['authorAttribution']['displayName'] ) : __( 'Utente Google', 'rswstudio-recensioni' ),
					'author_url'    => isset( $item['authorAttribution']['uri'] ) ? esc_url_raw( $item['authorAttribution']['uri'] ) : '',
					'author_avatar' => isset( $item['authorAttribution']['photoUri'] ) ? esc_url_raw( $item['authorAttribution']['photoUri'] ) : '',
					'rating'        => $rating,
					'text'          => isset( $item['text']['text'] ) ? sanitize_textarea_field( $item['text']['text'] ) : '',
					'published_iso' => gmdate( 'c', strtotime( $publish_time ) ),
					'relative_time' => isset( $item['relativePublishTimeDescription'] ) ? sanitize_text_field( $item['relativePublishTimeDescription'] ) : '',
				);
			}
		}

		// URL universale per scrivere recensioni Google
		$write_review_url = 'https://search.google.com/local/writereview?placeid=' . rawurlencode( $place_id );

		return array(
			'place_id'          => $place_id,
			'business_name'     => isset( $data['displayName']['text'] ) ? sanitize_text_field( $data['displayName']['text'] ) : '',
			'aggregate_rating'  => isset( $data['rating'] ) ? round( (float) $data['rating'], 1 ) : 0.0,
			'total_reviews'     => isset( $data['userRatingCount'] ) ? (int) $data['userRatingCount'] : count( $reviews ),
			'maps_url'          => isset( $data['googleMapsUri'] ) ? esc_url_raw( $data['googleMapsUri'] ) : ( 'https://www.google.com/maps/place/?q=place_id:' . rawurlencode( $place_id ) ),
			'write_review_url'  => $write_review_url,
			'reviews'           => $reviews,
			'synced_at'         => current_time( 'mysql' ),
			'expires_at'        => gmdate( 'Y-m-d H:i:s', time() + RSWSTUDIO_RECENSIONI_CACHE_TTL ),
		);
	}

	/**
	 * Normalizza la risposta di Google Places API Legacy.
	 *
	 * @param array  $result   Nodo 'result' della risposta JSON.
	 * @param string $place_id Place ID richiesto.
	 * @return array
	 */
	private static function normalize_legacy_payload( array $result, $place_id ) {
		$reviews = array();

		if ( ! empty( $result['reviews'] ) && is_array( $result['reviews'] ) ) {
			foreach ( $result['reviews'] as $item ) {
				$timestamp = isset( $item['time'] ) ? (int) $item['time'] : time();

				$reviews[] = array(
					'author_name'   => isset( $item['author_name'] ) ? sanitize_text_field( $item['author_name'] ) : __( 'Utente Google', 'rswstudio-recensioni' ),
					'author_url'    => isset( $item['author_url'] ) ? esc_url_raw( $item['author_url'] ) : '',
					'author_avatar' => isset( $item['profile_photo_url'] ) ? esc_url_raw( $item['profile_photo_url'] ) : '',
					'rating'        => isset( $item['rating'] ) ? max( 1, min( 5, (int) $item['rating'] ) ) : 5,
					'text'          => isset( $item['text'] ) ? sanitize_textarea_field( $item['text'] ) : '',
					'published_iso' => gmdate( 'c', $timestamp ),
					'relative_time' => isset( $item['relative_time_description'] ) ? sanitize_text_field( $item['relative_time_description'] ) : '',
				);
			}
		}

		$write_review_url = 'https://search.google.com/local/writereview?placeid=' . rawurlencode( $place_id );

		return array(
			'place_id'          => $place_id,
			'business_name'     => isset( $result['name'] ) ? sanitize_text_field( $result['name'] ) : '',
			'aggregate_rating'  => isset( $result['rating'] ) ? round( (float) $result['rating'], 1 ) : 0.0,
			'total_reviews'     => isset( $result['user_ratings_total'] ) ? (int) $result['user_ratings_total'] : count( $reviews ),
			'maps_url'          => isset( $result['url'] ) ? esc_url_raw( $result['url'] ) : ( 'https://www.google.com/maps/place/?q=place_id:' . rawurlencode( $place_id ) ),
			'write_review_url'  => $write_review_url,
			'reviews'           => $reviews,
			'synced_at'         => current_time( 'mysql' ),
			'expires_at'        => gmdate( 'Y-m-d H:i:s', time() + RSWSTUDIO_RECENSIONI_CACHE_TTL ),
		);
	}
}
`;

  const cacheManagerPhp = `<?php
/**
 * Gestione Cache Mensile (Transients + Backup Persistente Anti-Errore + Multisite).
 *
 * Evita qualsiasi chiamata alle API Google durante le visite normali degli utenti:
 * i dati vengono letti dalla cache locale (durata 1 mese) e aggiornati in background via WP-Cron.
 *
 * @package RSWStudio_Recensioni
 */

if ( ! defined( 'ABSPATH' ) ) {
\texit;
}

class RSWStudio_Recensioni_Cache_Manager {

\t/**
\t * Restituisce le impostazioni effettive del sito corrente tenendo conto della configurazione Multisite Network.
\t *
\t * @return array
\t */
\tpublic static function get_effective_settings() {
\t\t$defaults = array(
\t\t\t'api_key'           => '',
\t\t\t'place_id'          => '${safePlaceId}',
\t\t\t'business_name'     => '${safeBusinessName}',
\t\t\t'business_type'     => '${safeBizType}',
\t\t\t'language'          => '${safeLang}',
\t\t\t'title'             => '${safeTitle}',
\t\t\t'min_rating'        => ${activeWidget.minRating || 4},
\t\t\t'max_reviews'       => ${activeWidget.maxReviews || 6},
\t\t\t'layout'            => '${safeLayout}',
\t\t\t'columns'           => ${activeWidget.columns || 3},
\t\t\t'theme'             => '${safeTheme}',
\t\t\t'card_bg_color'     => '${safeCardBgColor}',
\t\t\t'show_read_more'    => ${activeWidget.showReadMore !== false ? 'true' : 'false'},
\t\t\t'excerpt_length'    => ${activeWidget.excerptLength || 160},
\t\t\t'show_header'       => ${activeWidget.showHeader !== false ? 'true' : 'false'},
\t\t\t'show_avatars'      => ${activeWidget.showAvatars !== false ? 'true' : 'false'},
\t\t\t'show_date'         => ${activeWidget.showDate !== false ? 'true' : 'false'},
\t\t\t'hide_empty'        => ${activeWidget.hideEmptyText !== false ? 'true' : 'false'},
\t\t\t'show_write_button' => ${activeWidget.showWriteReviewBtn !== false ? 'true' : 'false'},
\t\t\t'show_schema'       => ${activeWidget.enableSeoSchema !== false ? 'true' : 'false'},
\t\t);

\t\t$site_settings = wp_parse_args( get_option( 'rswstudio_recensioni_settings', array() ), $defaults );

\t\tif ( is_multisite() ) {
\t\t\t$network_settings = wp_parse_args(
\t\t\t\tget_site_option( 'rswstudio_recensioni_network_settings', array() ),
\t\t\t\tarray(
\t\t\t\t\t'network_api_key'     => '',
\t\t\t\t\t'shared_api_key'      => true,
\t\t\t\t\t'allow_site_override' => true,
\t\t\t\t)
\t\t\t);

\t\t\tif ( ! empty( $network_settings['shared_api_key'] ) && ! empty( $network_settings['network_api_key'] ) ) {
\t\t\t\t$can_override = ! empty( $network_settings['allow_site_override'] );
\t\t\t\tif ( ! $can_override || empty( $site_settings['api_key'] ) ) {
\t\t\t\t\t$site_settings['api_key'] = $network_settings['network_api_key'];
\t\t\t\t}
\t\t\t}
\t\t}

\t\treturn $site_settings;
\t}

\t/**
\t * Costruisce la chiave univoca del transient per Place ID e lingua.
\t *
\t * @param string $place_id Place ID Google.
\t * @param string $language Lingua.
\t * @return string
\t */
\tpublic static function get_cache_key( $place_id, $language = 'it' ) {
\t\treturn 'rsw_g_rev_' . substr( md5( $place_id . '|' . $language ), 0, 16 );
\t}

\t/**
\t * Recupera le recensioni dalla cache mensile.
\t * Se il transient è scaduto (dopo 30 giorni), aggiorna da Google e salva per un altro mese.
\t * In caso di errore di rete temporaneo, restituisce il backup persistente senza rallentare il sito.
\t *
\t * @param string $custom_place_id Place ID specifico (opzionale, es. da widget).
\t * @param bool   $force_refresh   Se true, forza il download immediato da Google.
\t * @return array|WP_Error
\t */
\tpublic static function get_reviews_data( $custom_place_id = '', $force_refresh = false ) {
\t\t$settings = self::get_effective_settings();
\t\t$place_id = ! empty( $custom_place_id ) ? sanitize_text_field( $custom_place_id ) : $settings['place_id'];
\t\t$language = $settings['language'];

\t\tif ( empty( $place_id ) ) {
\t\t\treturn new WP_Error( 'rsw_no_place_id', __( 'Nessun Place ID configurato.', 'rswstudio-recensioni' ) );
\t\t}

\t\t$cache_key  = self::get_cache_key( $place_id, $language );
\t\t$backup_key = $cache_key . '_backup';

\t\tif ( ! $force_refresh ) {
\t\t\t$cached = get_transient( $cache_key );
\t\t\tif ( false !== $cached && is_array( $cached ) ) {
\t\t\t\treturn $cached;
\t\t\t}
\t\t}

\t\t$fresh_data = RSWStudio_Recensioni_Google_API::fetch_place_reviews(
\t\t\t$settings['api_key'],
\t\t\t$place_id,
\t\t\t$language
\t\t);

\t\tif ( is_wp_error( $fresh_data ) ) {
\t\t\t// Stale-while-error: usa l'ultimo backup valido e rimanda il tentativo di 6 ore per non bloccare mai le visite.
\t\t\t$backup = get_option( $backup_key, false );
\t\t\tif ( is_array( $backup ) ) {
\t\t\t\tset_transient( $cache_key, $backup, 6 * HOUR_IN_SECONDS );
\t\t\t\treturn $backup;
\t\t\t}
\t\t\treturn $fresh_data;
\t\t}

\t\t// Salva nella cache transient per 1 mese (30 * DAY_IN_SECONDS) e aggiorna il backup senza autoload pesante.
\t\tset_transient( $cache_key, $fresh_data, RSWSTUDIO_RECENSIONI_CACHE_TTL );
\t\tupdate_option( $backup_key, $fresh_data, false );
\t\tupdate_option( 'rswstudio_recensioni_last_sync', current_time( 'mysql' ), false );

\t\treturn $fresh_data;
\t}

\t/**
\t * Callback eseguita mensilmente da WP-Cron sul singolo blog.
\t */
\tpublic static function run_scheduled_sync() {
\t\t$settings = self::get_effective_settings();
\t\tif ( ! empty( $settings['place_id'] ) && ! empty( $settings['api_key'] ) ) {
\t\t\tself::get_reviews_data( $settings['place_id'], true );
\t\t}
\t}

\t/**
\t * Svuota la cache del sito corrente e forza la sincronizzazione immediata.
\t *
\t * @return array|WP_Error
\t */
\tpublic static function flush_and_sync_current_blog() {
\t\t$settings  = self::get_effective_settings();
\t\t$cache_key = self::get_cache_key( $settings['place_id'], $settings['language'] );
\t\tdelete_transient( $cache_key );
\t\treturn self::get_reviews_data( $settings['place_id'], true );
\t}

\t/**
\t * Sincronizza la cache di tutti i sottositi di un Network WordPress Multisite.
\t *
\t * @return int Numero di siti aggiornati con successo.
\t */
\tpublic static function sync_entire_multisite_network() {
\t\tif ( ! is_multisite() ) {
\t\t\t$res = self::flush_and_sync_current_blog();
\t\t\treturn is_wp_error( $res ) ? 0 : 1;
\t\t}

\t\t$updated  = 0;
\t\t$site_ids = get_sites( array( 'fields' => 'ids', 'number' => 0 ) );
\t\tforeach ( $site_ids as $blog_id ) {
\t\t\tswitch_to_blog( (int) $blog_id );
\t\t\t$result = self::flush_and_sync_current_blog();
\t\t\tif ( ! is_wp_error( $result ) ) {
\t\t\t\t$updated++;
\t\t\t}
\t\t\trestore_current_blog();
\t\t}

\t\treturn $updated;
\t}
}
`;

  const seoSchemaPhp = `<?php
/**
 * Ottimizzazione SEO: generatore JSON-LD Schema.org (LocalBusiness + AggregateRating + Review).
 *
 * @package RSWStudio_Recensioni
 */

if ( ! defined( 'ABSPATH' ) ) {
\texit;
}

class RSWStudio_Recensioni_SEO_Schema {

\t/**
\t * Evita la stampa duplicata dello stesso JSON-LD se più widget compaiono nella medesima pagina.
\t *
\t * @var array
\t */
\tprivate static $printed_places = array();

\t/**
\t * Genera il tag <script type="application/ld+json"> conforme alle linee guida Google Search Central.
\t *
\t * @param array $place_data       Dati complessivi della scheda Google.
\t * @param array $filtered_reviews Lista delle recensioni filtrate mostrate nel blocco.
\t * @return string
\t */
\tpublic static function render_json_ld( array $place_data, array $filtered_reviews ) {
\t\t$place_id = isset( $place_data['place_id'] ) ? $place_data['place_id'] : 'default';

\t\tif ( isset( self::$printed_places[ $place_id ] ) ) {
\t\t\treturn '';
\t\t}

\t\tif ( empty( $place_data['aggregate_rating'] ) || empty( $place_data['total_reviews'] ) ) {
\t\t\treturn '';
\t\t}

\t\tself::$printed_places[ $place_id ] = true;

\t\t$settings      = RSWStudio_Recensioni_Cache_Manager::get_effective_settings();
\t\t$business_name = ! empty( $settings['business_name'] )
\t\t\t? $settings['business_name']
\t\t\t: ( ! empty( $place_data['business_name'] ) ? $place_data['business_name'] : get_bloginfo( 'name' ) );

\t\t$business_type = ! empty( $settings['business_type'] ) ? $settings['business_type'] : 'LocalBusiness';

\t\t$schema_reviews = array();
\t\tforeach ( $filtered_reviews as $rev ) {
\t\t\t$review_node = array(
\t\t\t\t'@type'         => 'Review',
\t\t\t\t'author'        => array(
\t\t\t\t\t'@type' => 'Person',
\t\t\t\t\t'name'  => $rev['author_name'],
\t\t\t\t),
\t\t\t\t'datePublished' => gmdate( 'Y-m-d', strtotime( $rev['published_iso'] ) ),
\t\t\t\t'reviewRating'  => array(
\t\t\t\t\t'@type'       => 'Rating',
\t\t\t\t\t'ratingValue' => (string) $rev['rating'],
\t\t\t\t\t'bestRating'  => '5',
\t\t\t\t\t'worstRating' => '1',
\t\t\t\t),
\t\t\t);

\t\t\tif ( ! empty( $rev['text'] ) ) {
\t\t\t\t$review_node['reviewBody'] = $rev['text'];
\t\t\t}

\t\t\t$schema_reviews[] = $review_node;
\t\t}

\t\t$schema = array(
\t\t\t'@context'        => 'https://schema.org',
\t\t\t'@type'           => $business_type,
\t\t\t'@id'             => home_url( '/#rswstudio-localbusiness' ),
\t\t\t'name'            => $business_name,
\t\t\t'url'             => home_url( '/' ),
\t\t\t'aggregateRating' => array(
\t\t\t\t'@type'       => 'AggregateRating',
\t\t\t\t'ratingValue' => number_format( (float) $place_data['aggregate_rating'], 1, '.', '' ),
\t\t\t\t'reviewCount' => (string) (int) $place_data['total_reviews'],
\t\t\t\t'bestRating'  => '5',
\t\t\t\t'worstRating' => '1',
\t\t\t),
\t\t);

\t\tif ( ! empty( $place_data['maps_url'] ) ) {
\t\t\t$schema['sameAs'] = array( $place_data['maps_url'] );
\t\t}

\t\tif ( ! empty( $schema_reviews ) ) {
\t\t\t$schema['review'] = $schema_reviews;
\t\t}

\t\t/**
\t\t * Filtro WordPress per personalizzare i dati strutturati JSON-LD prima della stampa.
\t\t */
\t\t$schema = apply_filters( 'rswstudio_recensioni_schema_json_ld', $schema, $place_data );

\t\treturn '<script type="application/ld+json">' . wp_json_encode( $schema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ) . '</script>' . "\\n";
\t}
}
`;

  const rendererPhp = `<?php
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
`;

  const widgetPhp = `<?php
/**
 * Widget WordPress personalizzabile: RSWStudio_Recensioni_Widget.
 *
 * Permette di personalizzare titolo, Place ID, filtro stelle minime (es. 4+ stelle),
 * layout, numero di recensioni, tema e Schema SEO direttamente da Aspetto > Widget o Customizer.
 *
 * @package RSWStudio_Recensioni
 */

if ( ! defined( 'ABSPATH' ) ) {
\texit;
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
`;

  const adminPhp = `<?php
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
								<p class="description"><?php esc_html_e( 'Dimensione delle stelle nelle singole recensioni (le stelle dell\\'intestazione riepilogativa restano sempre più grandi in evidenza).', 'rswstudio-recensioni' ); ?></p>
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
									<?php esc_html_e( 'Abilita condivisione automatica dell\\'API Key sui sottositi privi di chiave locale', 'rswstudio-recensioni' ); ?>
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
`;

  const frontendCss = `/**
 * Foglio di stile Frontend — rswstudio-recensioni
 * Scoped con prefisso .rsw- per zero conflitti con temi WordPress.
 */

.rsw-reviews-wrap {
  --rsw-bg: #ffffff;
  --rsw-card-bg: #ffffff;
  --rsw-border: #e2e8f0;
  --rsw-text: #0f172a;
  --rsw-muted: #475569;
  --rsw-date-color: #475569;
  --rsw-accent: #1d4ed8;
  --rsw-star: #f59e0b;
  --rsw-star-empty: #cbd5e1;
  font-family: inherit;
  color: var(--rsw-text);
  margin: 1.5rem 0;
  box-sizing: border-box;
}

.rsw-reviews-wrap.rsw-theme-dark {
  --rsw-bg: #0f172a;
  --rsw-card-bg: #1e293b;
  --rsw-border: #334155;
  --rsw-text: #f8fafc;
  --rsw-muted: #cbd5e1;
  --rsw-date-color: #cbd5e1;
  --rsw-accent: #60a5fa;
  --rsw-star-empty: #475569;
  background: var(--rsw-bg);
  padding: 1.5rem;
  border-radius: 12px;
}

.rsw-reviews-wrap.rsw-theme-minimal {
  --rsw-card-bg: transparent;
}

.rsw-reviews-widget-title {
  margin: 0 0 1rem;
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.3;
}

.rsw-reviews-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0;
  margin-bottom: 1.25rem;
  background: none;
  border: 0;
  border-radius: 10px;
}

.rsw-google-wordmark {
  display: block;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--rsw-muted);
  margin-bottom: 0.25rem;
}

.rsw-reviews-score-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.rsw-reviews-avg {
  font-size: 1.5rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.rsw-reviews-count {
  font-size: 0.875rem;
  color: var(--rsw-muted);
}

.rsw-reviews-cta {
  display: inline-flex;
  align-items: center;
  padding: 0.5rem 1rem;
  font-size: 0.875rem;
  font-weight: 600;
  color: #ffffff;
  background: var(--rsw-accent);
  border-radius: 8px;
  text-decoration: none;
  transition: opacity 0.15s ease;
}

.rsw-reviews-cta:hover {
  opacity: 0.92;
  color: #ffffff;
}

.rsw-reviews-collection {
  display: grid;
  gap: 1rem;
}

.rsw-layout-grid.rsw-cols-2 .rsw-reviews-collection {
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
}

.rsw-layout-grid.rsw-cols-3 .rsw-reviews-collection {
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
}

.rsw-layout-list .rsw-reviews-collection {
  grid-template-columns: 1fr;
}

.rsw-layout-slider .rsw-reviews-collection {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(280px, 340px);
  overflow-x: hidden;
  scroll-snap-type: x mandatory;
  padding-bottom: 0.5rem;
}

.rsw-layout-slider .rsw-review-card {
  background: var(--rsw-card-bg);
  border: 1px solid var(--rsw-border);
  border-radius: 12px;
  padding: 1.35rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

/* Effetto Ombra Schede (Card Shadow v1.4) */
.rsw-has-shadow,
.rsw-cards-has-shadow .rsw-review-card {
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.08), 0 8px 10px -6px rgba(0, 0, 0, 0.04);
  border-color: rgba(226, 232, 240, 0.8);
}

.rsw-has-shadow:hover,
.rsw-cards-has-shadow .rsw-review-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 16px 32px -6px rgba(0, 0, 0, 0.12), 0 10px 14px -5px rgba(0, 0, 0, 0.06);
}

/* Bullet di navigazione carosello (v1.4) */
.rsw-carousel-dots {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 1.25rem;
  padding: 0.5rem 0;
}

.rsw-carousel-dot {
  width: 10px;
  height: 10px;
  border-radius: 9999px;
  border: none;
  background: var(--rsw-border);
  cursor: pointer;
  padding: 0;
  outline: none;
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.rsw-carousel-dot:hover {
  background: var(--rsw-muted);
  transform: scale(1.15);
}

.rsw-carousel-dot.active {
  background: var(--rsw-accent);
  width: 26px;
  border-radius: 6px;
}

.rsw-review-card {
  background: var(--rsw-card-bg);
  border: 1px solid var(--rsw-border);
  border-radius: 10px;
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.rsw-review-card-top {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.rsw-review-avatar {
  width: 40px;
  height: 40px;
  border-radius: 9999px;
  overflow: hidden;
  background: #e2e8f0;
  color: #1e293b;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 0.875rem;
  flex-shrink: 0;
}

.rsw-review-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.rsw-review-author-name {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 600;
}

.rsw-review-date {
  display: block;
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--rsw-date-color, var(--rsw-muted));
}

.rsw-stars {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.rsw-star-filled {
  fill: var(--rsw-star);
}

.rsw-star-empty {
  fill: var(--rsw-star-empty);
}

/* Stelle Intestazione (sempre più grandi e in evidenza v1.4) */
.rsw-stars--header .rsw-star {
  width: 24px;
  height: 24px;
}
.rsw-stars--header {
  gap: 4px;
}

/* Taglie stelle recensione singola: piccole, medie, grandi (v1.4) */
.rsw-stars--small .rsw-star {
  width: 14px;
  height: 14px;
}
.rsw-stars--medium .rsw-star {
  width: 18px;
  height: 18px;
}
.rsw-stars--large .rsw-star {
  width: 24px;
  height: 24px;
}

.rsw-review-body {
  margin: 0;
  padding: 0;
  border: 0;
  font-size: 0.9rem;
  line-height: 1.6;
}

.rsw-review-body p {
  margin: 0;
}

.rsw-review-toggle {
  margin-top: 0.375rem;
  padding: 0;
  background: none;
  border: 0;
  color: var(--rsw-accent);
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
}
`;

  const frontendJs = `/**
 * Script leggero vanilla JS (zero dipendenze) per espansione testo recensioni.
 */
(function () {
  'use strict';

  document.addEventListener('click', function (event) {
    var btn = event.target.closest('.rsw-review-toggle');
    if (!btn) return;

    var blockquote = btn.closest('.rsw-review-body');
    if (!blockquote) return;

    var excerpt = blockquote.querySelector('.rsw-review-excerpt');
    var full = blockquote.querySelector('.rsw-review-full');
    if (!excerpt || !full) return;

    var isExpanded = !full.hasAttribute('hidden');
    if (isExpanded) {
      full.setAttribute('hidden', '');
      excerpt.removeAttribute('hidden');
      btn.textContent = btn.getAttribute('data-more') || 'Leggi tutto';
    } else {
      excerpt.setAttribute('hidden', '');
      full.removeAttribute('hidden');
      btn.textContent = btn.getAttribute('data-less') || 'Mostra meno';
    }
  });

  // Gestione scorrimento carosello con bullet (v1.4)
  function initCarousels() {
    var sliders = document.querySelectorAll('.rsw-layout-slider');
    sliders.forEach(function (sliderWrap) {
      var collection = sliderWrap.querySelector('.rsw-reviews-collection');
      var dots = sliderWrap.querySelectorAll('.rsw-carousel-dot');
      var cards = sliderWrap.querySelectorAll('.rsw-review-card');

      if (!collection || !dots.length || !cards.length) return;

      dots.forEach(function (dot) {
        dot.addEventListener('click', function () {
          var index = parseInt(dot.getAttribute('data-slide-index'), 10);
          if (isNaN(index) || !cards[index]) return;

          cards[index].scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
            inline: 'start'
          });

          updateActiveDot(dots, index);
        });
      });

      var ticking = false;
      collection.addEventListener('scroll', function () {
        if (!ticking) {
          window.requestAnimationFrame(function () {
            var scrollLeft = collection.scrollLeft;
            var closestIdx = 0;
            var minDiff = Infinity;

            cards.forEach(function (card, idx) {
              var diff = Math.abs(card.offsetLeft - collection.offsetLeft - scrollLeft);
              if (diff < minDiff) {
                minDiff = diff;
                closestIdx = idx;
              }
            });

            updateActiveDot(dots, closestIdx);
            ticking = false;
          });
          ticking = true;
        }
      }, { passive: true });
    });
  }

  function updateActiveDot(dots, activeIdx) {
    dots.forEach(function (dot, idx) {
      if (idx === activeIdx) {
        dot.classList.add('active');
        dot.setAttribute('aria-selected', 'true');
      } else {
        dot.classList.remove('active');
        dot.setAttribute('aria-selected', 'false');
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCarousels);
  } else {
    initCarousels();
  }
})();
`;

  const uninstallPhp = `<?php
/**
 * Pulizia completa database alla disinstallazione del plugin (Single Site + WordPress Multisite).
 *
 * @package RSWStudio_Recensioni
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
\texit;
}

/**
 * Rimuove opzioni, transient e backup del singolo blog.
 */
function rswstudio_recensioni_cleanup_blog() {
\tglobal $wpdb;

\tdelete_option( 'rswstudio_recensioni_settings' );
\tdelete_option( 'rswstudio_recensioni_last_sync' );
\tdelete_option( 'widget_rswstudio_recensioni_widget' );
\twp_clear_scheduled_hook( 'rswstudio_recensioni_monthly_sync' );

\t// Rimuove tutti i transient e backup creati dal plugin.
\t$wpdb->query(
\t\t"DELETE FROM {$wpdb->options}
\t\t WHERE option_name LIKE '\\_transient\\_rsw\\_g\\_rev\\_%'
\t\t    OR option_name LIKE '\\_transient\\_timeout\\_rsw\\_g\\_rev\\_%'
\t\t    OR option_name LIKE 'rsw\\_g\\_rev\\_%\\_backup'"
\t);
}

if ( is_multisite() ) {
\tdelete_site_option( 'rswstudio_recensioni_network_settings' );
	delete_site_option( 'rswstudio_recensioni_network_api_errors' );

\t$site_ids = get_sites( array( 'fields' => 'ids', 'number' => 0 ) );
\tforeach ( $site_ids as $blog_id ) {
\t\tswitch_to_blog( (int) $blog_id );
\t\trswstudio_recensioni_cleanup_blog();
\t\trestore_current_blog();
\t}
} else {
\trswstudio_recensioni_cleanup_blog();
}
`;

  const readmeTxt = `=== RSW Studio Recensioni Google ===
Contributors: rswstudio, matteotestoni
Tags: google reviews, recensioni google, seo schema, localbusiness, multisite, api error logs
Requires at least: 6.0
Tested up to: 6.7
Requires PHP: 7.4
Stable tag: 1.4.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Mostra le recensioni Google sul tuo sito WordPress con cache mensile automatica, widget personalizzabile, filtro stelle, SEO JSON-LD e supporto Multisite.

== Description ==

**rswstudio-recensioni** scarica le recensioni ufficiali da Google Places API (New v1 con fallback automatico Legacy) e le salva localmente per **1 mese (30 giorni)** tramite WordPress Transients + backup persistente anti-errore.

Caratteristiche principali:
* **Zero rallentamenti in visita**: nessuna chiamata esterna a Google durante la navigazione degli utenti.
* **Aggiornamento automatico mensile**: task in background registrato su WP-Cron (\`rswstudio_monthly\`).
* **Widget WordPress completo**: personalizza layout (Griglia, Lista, Carosello, Badge), tema (Chiaro, Scuro, Minimale), numero massimo e filtro stelle (es. da 4 stelle in su).
* **Ottimizzazione SEO nativa**: genera dati strutturati \`Schema.org\` JSON-LD (\`LocalBusiness\`, \`AggregateRating\`, \`Review\`) deduplicati e HTML5 semantico.
* **Compatibilità WordPress Multisite Network**: supporto \`Network: true\`, API Key condivisa a livello di rete e Place ID indipendente per ciascun sottosito.

== Installation ==

1. Carica l'archivio \`rswstudio-recensioni.zip\` da **Plugin > Aggiungi nuovo > Carica plugin** (oppure da **Network Admin > Plugin** su WordPress Multisite).
2. Attiva il plugin sul singolo sito o tramite **Attiva sul Network**.
3. Inserisci la tua **Google Places API Key** e il **Google Place ID** in **Impostazioni > RSW Recensioni** (e opzionalmente la chiave condivisa in **Impostazioni Rete > RSW Recensioni Network**).
4. Aggiungi il widget **RSW Studio: Recensioni Google** da **Aspetto > Widget** oppure utilizza lo shortcode:
   \`[rswstudio_recensioni min_rating="4" layout="grid" columns="3" max_reviews="6" show_schema="true"]\`
`;

  return [
    {
      path: 'rswstudio-recensioni/rswstudio-recensioni.php',
      filename: 'rswstudio-recensioni.php',
      language: 'php',
      description: 'Bootstrap principale, header Network: true, attivazione Multisite, WP-Cron mensile e shortcode.',
      content: mainPluginPhp,
    },
    {
      path: 'rswstudio-recensioni/includes/class-rsw-google-api.php',
      filename: 'includes/class-rsw-google-api.php',
      language: 'php',
      description: 'Client HTTP per Google Places API (New v1 + fallback automatico Legacy Place Details).',
      content: googleApiPhp,
    },
    {
      path: 'rswstudio-recensioni/includes/class-rsw-cache-manager.php',
      filename: 'includes/class-rsw-cache-manager.php',
      language: 'php',
      description: 'Motore di cache mensile (30 giorni) con backup persistente stale-while-error e supporto Multisite.',
      content: cacheManagerPhp,
    },
    {
      path: 'rswstudio-recensioni/includes/class-rsw-seo-schema.php',
      filename: 'includes/class-rsw-seo-schema.php',
      language: 'php',
      description: 'Generatore SEO JSON-LD Schema.org (LocalBusiness, AggregateRating, Review) con deduplicazione.',
      content: seoSchemaPhp,
    },
    {
      path: 'rswstudio-recensioni/includes/class-rsw-renderer.php',
      filename: 'includes/class-rsw-renderer.php',
      language: 'php',
      description: 'Renderer HTML5 semantico e accessibile con filtro stelle minime (es. 4+ stelle) e stelle SVG.',
      content: rendererPhp,
    },
    {
      path: 'rswstudio-recensioni/includes/class-rsw-widget.php',
      filename: 'includes/class-rsw-widget.php',
      language: 'php',
      description: 'Classe WP_Widget completa per personalizzare la visualizzazione da Aspetto > Widget e Customizer.',
      content: widgetPhp,
    },
    {
      path: 'rswstudio-recensioni/includes/class-rsw-admin.php',
      filename: 'includes/class-rsw-admin.php',
      language: 'php',
      description: 'Pannello impostazioni Single-Site e Network Admin per WordPress Multisite con controllo cache.',
      content: adminPhp,
    },
    {
      path: 'rswstudio-recensioni/assets/css/frontend.css',
      filename: 'assets/css/frontend.css',
      language: 'css',
      description: 'Foglio di stile frontend scoped (.rsw-*) per layout Griglia, Lista, Carosello e Badge.',
      content: frontendCss,
    },
    {
      path: 'rswstudio-recensioni/assets/js/frontend.js',
      filename: 'assets/js/frontend.js',
      language: 'javascript',
      description: 'Script leggero Vanilla JS senza jQuery per espansione testo recensioni lunghe.',
      content: frontendJs,
    },
    {
      path: 'rswstudio-recensioni/uninstall.php',
      filename: 'uninstall.php',
      language: 'php',
      description: 'Procedura di pulizia opzioni, transient, backup e cron su singolo sito e intero Network Multisite.',
      content: uninstallPhp,
    },
    {
      path: 'rswstudio-recensioni/readme.txt',
      filename: 'readme.txt',
      language: 'text',
      description: 'Documentazione ufficiale WordPress con guida installazione, parametri shortcode e note Multisite.',
      content: readmeTxt,
    },
  ];
}
