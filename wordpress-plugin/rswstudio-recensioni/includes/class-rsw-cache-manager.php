<?php
/**
 * Gestione Cache Mensile (Transients + Backup Persistente Anti-Errore + Multisite).
 *
 * Evita qualsiasi chiamata alle API Google durante le visite normali degli utenti:
 * i dati vengono letti dalla cache locale (durata 1 mese) e aggiornati in background via WP-Cron.
 *
 * @package RSWStudio_Recensioni
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class RSWStudio_Recensioni_Cache_Manager {

	/**
	 * Restituisce le impostazioni effettive del sito corrente tenendo conto della configurazione Multisite Network.
	 *
	 * @return array
	 */
	public static function get_effective_settings() {
		$defaults = array(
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
			'date_color'        => '#475569',
			'show_read_more'    => true,
			'excerpt_length'    => 160,
			'show_header'       => true,
			'show_avatars'      => true,
			'show_date'         => true,
			'hide_empty'        => true,
			'show_write_button' => true,
			'show_schema'       => true,
		);

		$site_settings = wp_parse_args( get_option( 'rswstudio_recensioni_settings', array() ), $defaults );

		if ( is_multisite() ) {
			$network_settings = wp_parse_args(
				get_site_option( 'rswstudio_recensioni_network_settings', array() ),
				array(
					'network_api_key'     => '',
					'shared_api_key'      => true,
					'allow_site_override' => true,
				)
			);

			if ( ! empty( $network_settings['shared_api_key'] ) && ! empty( $network_settings['network_api_key'] ) ) {
				$can_override = ! empty( $network_settings['allow_site_override'] );
				if ( ! $can_override || empty( $site_settings['api_key'] ) ) {
					$site_settings['api_key'] = $network_settings['network_api_key'];
				}
			}
		}

		return $site_settings;
	}

	/**
	 * Costruisce la chiave univoca del transient per Place ID e lingua.
	 *
	 * @param string $place_id Place ID Google.
	 * @param string $language Lingua.
	 * @return string
	 */
	public static function get_cache_key( $place_id, $language = 'it' ) {
		return 'rsw_g_rev_' . substr( md5( $place_id . '|' . $language ), 0, 16 );
	}

	/**
	 * Recupera le recensioni dalla cache mensile.
	 * Se il transient è scaduto (dopo 30 giorni), aggiorna da Google e salva per un altro mese.
	 * In caso di errore di rete temporaneo, restituisce il backup persistente senza rallentare il sito.
	 *
	 * @param string $custom_place_id Place ID specifico (opzionale, es. da widget).
	 * @param bool   $force_refresh   Se true, forza il download immediato da Google.
	 * @return array|WP_Error
	 */
	public static function get_reviews_data( $custom_place_id = '', $force_refresh = false ) {
		$settings = self::get_effective_settings();
		$place_id = ! empty( $custom_place_id ) ? sanitize_text_field( $custom_place_id ) : $settings['place_id'];
		$language = $settings['language'];

		if ( empty( $place_id ) ) {
			return new WP_Error( 'rsw_no_place_id', __( 'Nessun Place ID configurato.', 'rswstudio-recensioni' ) );
		}

		$cache_key  = self::get_cache_key( $place_id, $language );
		$backup_key = $cache_key . '_backup';

		if ( ! $force_refresh ) {
			$cached = get_transient( $cache_key );
			if ( false !== $cached && is_array( $cached ) ) {
				return $cached;
			}
		}

		$fresh_data = RSWStudio_Recensioni_Google_API::fetch_place_reviews(
			$settings['api_key'],
			$place_id,
			$language
		);

		if ( is_wp_error( $fresh_data ) ) {
			// Stale-while-error: usa l'ultimo backup valido e rimanda il tentativo di 6 ore per non bloccare mai le visite.
			$backup = get_option( $backup_key, false );
			if ( is_array( $backup ) ) {
				set_transient( $cache_key, $backup, 6 * HOUR_IN_SECONDS );
				return $backup;
			}
			return $fresh_data;
		}

		// Salva nella cache transient per 1 mese (30 * DAY_IN_SECONDS) e aggiorna il backup senza autoload pesante.
		set_transient( $cache_key, $fresh_data, RSWSTUDIO_RECENSIONI_CACHE_TTL );
		update_option( $backup_key, $fresh_data, false );
		update_option( 'rswstudio_recensioni_last_sync', current_time( 'mysql' ), false );

		return $fresh_data;
	}

	/**
	 * Callback eseguita mensilmente da WP-Cron sul singolo blog.
	 */
	public static function run_scheduled_sync() {
		$settings = self::get_effective_settings();
		if ( ! empty( $settings['place_id'] ) && ! empty( $settings['api_key'] ) ) {
			self::get_reviews_data( $settings['place_id'], true );
		}
	}

	/**
	 * Svuota la cache del sito corrente e forza la sincronizzazione immediata.
	 *
	 * @return array|WP_Error
	 */
	public static function flush_and_sync_current_blog() {
		$settings  = self::get_effective_settings();
		$cache_key = self::get_cache_key( $settings['place_id'], $settings['language'] );
		delete_transient( $cache_key );
		return self::get_reviews_data( $settings['place_id'], true );
	}

	/**
	 * Sincronizza la cache di tutti i sottositi di un Network WordPress Multisite.
	 *
	 * @return int Numero di siti aggiornati con successo.
	 */
	public static function sync_entire_multisite_network() {
		if ( ! is_multisite() ) {
			$res = self::flush_and_sync_current_blog();
			return is_wp_error( $res ) ? 0 : 1;
		}

		$updated  = 0;
		$site_ids = get_sites( array( 'fields' => 'ids', 'number' => 0 ) );
		foreach ( $site_ids as $blog_id ) {
			switch_to_blog( (int) $blog_id );
			$result = self::flush_and_sync_current_blog();
			if ( ! is_wp_error( $result ) ) {
				$updated++;
			}
			restore_current_blog();
		}

		return $updated;
	}
}
