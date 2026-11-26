<?php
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
	exit;
}

define( 'RSWSTUDIO_RECENSIONI_VERSION', '1.4.0' );
define( 'RSWSTUDIO_RECENSIONI_SLUG', 'rswstudio-recensioni' );
define( 'RSWSTUDIO_RECENSIONI_DIR', plugin_dir_path( __FILE__ ) );
define( 'RSWSTUDIO_RECENSIONI_URL', plugin_dir_url( __FILE__ ) );
define( 'RSWSTUDIO_RECENSIONI_CACHE_DAYS', 30 );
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

	/**
	 * Istanza singleton.
	 *
	 * @var RSWStudio_Recensioni_Plugin|null
	 */
	private static $instance = null;

	/**
	 * Restituisce l'istanza singleton.
	 *
	 * @return RSWStudio_Recensioni_Plugin
	 */
	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}
		return self::$instance;
	}

	/**
	 * Costruttore: registra hook, cron mensile, widget, shortcode e pannello admin/network.
	 */
	private function __construct() {
		add_filter( 'cron_schedules', array( $this, 'register_monthly_cron_schedule' ) );
		add_action( RSWSTUDIO_RECENSIONI_CRON_HOOK, array( 'RSWStudio_Recensioni_Cache_Manager', 'run_scheduled_sync' ) );
		add_action( 'widgets_init', array( $this, 'register_widgets' ) );
		add_action( 'wp_enqueue_scripts', array( $this, 'register_frontend_assets' ) );
		add_shortcode( 'rswstudio_recensioni', array( $this, 'render_shortcode' ) );

		// Compatibilità WordPress Multisite: inizializza automaticamente nuovi sottositi creati nel network.
		add_action( 'wp_initialize_site', array( $this, 'on_initialize_new_multisite_blog' ), 10, 1 );

		if ( is_admin() ) {
			new RSWStudio_Recensioni_Admin();
		}
	}

	/**
	 * Registra l'intervallo WP-Cron mensile (ogni 30 giorni).
	 *
	 * @param array $schedules Intervalli cron registrati.
	 * @return array
	 */
	public function register_monthly_cron_schedule( $schedules ) {
		if ( ! isset( $schedules['rswstudio_monthly'] ) ) {
			$schedules['rswstudio_monthly'] = array(
				'interval' => RSWSTUDIO_RECENSIONI_CACHE_TTL,
				'display'  => __( 'Una volta al mese (RSW Studio Recensioni)', 'rswstudio-recensioni' ),
			);
		}
		return $schedules;
	}

	/**
	 * Attivazione plugin (supporto Single Site e Network-Wide su WordPress Multisite).
	 *
	 * @param bool $network_wide True se attivato a livello di intero Network Multisite.
	 */
	public static function activate( $network_wide ) {
		// Assicura che lo schedule mensile sia registrato prima di wp_schedule_event.
		add_filter(
			'cron_schedules',
			function ( $schedules ) {
				$schedules['rswstudio_monthly'] = array(
					'interval' => RSWSTUDIO_RECENSIONI_CACHE_TTL,
					'display'  => 'Una volta al mese (RSW Studio Recensioni)',
				);
				return $schedules;
			}
		);

		if ( is_multisite() && $network_wide ) {
			if ( false === get_site_option( 'rswstudio_recensioni_network_settings', false ) ) {
				add_site_option(
					'rswstudio_recensioni_network_settings',
					array(
						'network_api_key'     => '',
						'shared_api_key'      => false,
						'allow_site_override' => false,
					)
				);
			}

			$site_ids = get_sites( array( 'fields' => 'ids', 'number' => 0 ) );
			foreach ( $site_ids as $blog_id ) {
				switch_to_blog( (int) $blog_id );
				self::setup_single_blog();
				restore_current_blog();
			}
		} else {
			self::setup_single_blog();
		}
	}

	/**
	 * Configura opzioni predefinite e pianifica il cron mensile per il singolo sito/blog corrente.
	 */
	public static function setup_single_blog() {
		if ( false === get_option( 'rswstudio_recensioni_settings', false ) ) {
			add_option(
				'rswstudio_recensioni_settings',
				array(
					'api_key'           => '',
					'place_id'          => '',
					'business_name'     => 'RSW Studio',
					'business_type'     => 'LocalBusiness',
					'language'          => 'it',
					'title'             => 'Cosa dicono i nostri clienti su Google',
					'min_rating'        => 4,
					'max_reviews'       => 6,
					'layout'            => 'grid',
					'columns'           => 3,
					'theme'             => 'light',
					'card_bg_color'     => '#ffffff',
					'card_shadow'           => true,
					'star_size'             => 'medium',
					'show_read_more'    => true,
					'excerpt_length'    => 160,
					'show_header'       => true,
					'show_avatars'      => true,
					'show_date'         => true,
					'hide_empty'        => true,
					'show_write_button' => true,
					'show_schema'       => true,
				)
			);
		}

		if ( ! wp_next_scheduled( RSWSTUDIO_RECENSIONI_CRON_HOOK ) ) {
			wp_schedule_event( time() + 60, 'rswstudio_monthly', RSWSTUDIO_RECENSIONI_CRON_HOOK );
		}
	}

	/**
	 * Hook Multisite: inizializza opzioni e cron quando viene creato un nuovo sito nella rete.
	 *
	 * @param WP_Site $new_site Oggetto nuovo sito.
	 */
	public function on_initialize_new_multisite_blog( $new_site ) {
		if ( ! function_exists( 'is_plugin_active_for_network' ) ) {
			require_once ABSPATH . 'wp-admin/includes/plugin.php';
		}
		if ( is_plugin_active_for_network( plugin_basename( __FILE__ ) ) ) {
			switch_to_blog( (int) $new_site->blog_id );
			self::setup_single_blog();
			restore_current_blog();
		}
	}

	/**
	 * Disattivazione plugin: rimuove gli eventi cron pianificati su singolo sito o intero network.
	 *
	 * @param bool $network_wide True se disattivato a livello di Network.
	 */
	public static function deactivate( $network_wide ) {
		if ( is_multisite() && $network_wide ) {
			$site_ids = get_sites( array( 'fields' => 'ids', 'number' => 0 ) );
			foreach ( $site_ids as $blog_id ) {
				switch_to_blog( (int) $blog_id );
				wp_clear_scheduled_hook( RSWSTUDIO_RECENSIONI_CRON_HOOK );
				restore_current_blog();
			}
		} else {
			wp_clear_scheduled_hook( RSWSTUDIO_RECENSIONI_CRON_HOOK );
		}
	}

	/**
	 * Registra il widget personalizzabile in Aspetto > Widget.
	 */
	public function register_widgets() {
		register_widget( 'RSWStudio_Recensioni_Widget' );
	}

	/**
	 * Registra CSS e JS frontend (caricati solo nelle pagine dove il widget o lo shortcode è presente).
	 */
	public function register_frontend_assets() {
		wp_register_style(
			'rswstudio-recensioni-frontend',
			RSWSTUDIO_RECENSIONI_URL . 'assets/css/frontend.css',
			array(),
			RSWSTUDIO_RECENSIONI_VERSION
		);

		wp_register_script(
			'rswstudio-recensioni-frontend',
			RSWSTUDIO_RECENSIONI_URL . 'assets/js/frontend.js',
			array(),
			RSWSTUDIO_RECENSIONI_VERSION,
			true
		);
	}

	/**
	 * Renderizza lo shortcode [rswstudio_recensioni].
	 *
	 * @param array $atts Attributi dello shortcode.
	 * @return string HTML renderizzato.
	 */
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
