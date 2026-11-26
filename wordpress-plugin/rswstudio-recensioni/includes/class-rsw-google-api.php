<?php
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
		$clean_place_id = trim( $clean_place_id, " \t\n\r\0\x0B'\"/" );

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

		return __( 'Controlla la configurazione della chiave in Impostazioni > RSW Recensioni o contatta l\'amministratore del server.', 'rswstudio-recensioni' );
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
