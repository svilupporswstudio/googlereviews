<?php
/**
 * Ottimizzazione SEO: generatore JSON-LD Schema.org (LocalBusiness + AggregateRating + Review).
 *
 * @package RSWStudio_Recensioni
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class RSWStudio_Recensioni_SEO_Schema {

	/**
	 * Evita la stampa duplicata dello stesso JSON-LD se più widget compaiono nella medesima pagina.
	 *
	 * @var array
	 */
	private static $printed_places = array();

	/**
	 * Genera il tag <script type="application/ld+json"> conforme alle linee guida Google Search Central.
	 *
	 * @param array $place_data       Dati complessivi della scheda Google.
	 * @param array $filtered_reviews Lista delle recensioni filtrate mostrate nel blocco.
	 * @return string
	 */
	public static function render_json_ld( array $place_data, array $filtered_reviews ) {
		$place_id = isset( $place_data['place_id'] ) ? $place_data['place_id'] : 'default';

		if ( isset( self::$printed_places[ $place_id ] ) ) {
			return '';
		}

		if ( empty( $place_data['aggregate_rating'] ) || empty( $place_data['total_reviews'] ) ) {
			return '';
		}

		self::$printed_places[ $place_id ] = true;

		$settings      = RSWStudio_Recensioni_Cache_Manager::get_effective_settings();
		$business_name = ! empty( $settings['business_name'] )
			? $settings['business_name']
			: ( ! empty( $place_data['business_name'] ) ? $place_data['business_name'] : get_bloginfo( 'name' ) );

		$business_type = ! empty( $settings['business_type'] ) ? $settings['business_type'] : 'LocalBusiness';

		$schema_reviews = array();
		foreach ( $filtered_reviews as $rev ) {
			$review_node = array(
				'@type'         => 'Review',
				'author'        => array(
					'@type' => 'Person',
					'name'  => $rev['author_name'],
				),
				'datePublished' => gmdate( 'Y-m-d', strtotime( $rev['published_iso'] ) ),
				'reviewRating'  => array(
					'@type'       => 'Rating',
					'ratingValue' => (string) $rev['rating'],
					'bestRating'  => '5',
					'worstRating' => '1',
				),
			);

			if ( ! empty( $rev['text'] ) ) {
				$review_node['reviewBody'] = $rev['text'];
			}

			$schema_reviews[] = $review_node;
		}

		$schema = array(
			'@context'        => 'https://schema.org',
			'@type'           => $business_type,
			'@id'             => home_url( '/#rswstudio-localbusiness' ),
			'name'            => $business_name,
			'url'             => home_url( '/' ),
			'aggregateRating' => array(
				'@type'       => 'AggregateRating',
				'ratingValue' => number_format( (float) $place_data['aggregate_rating'], 1, '.', '' ),
				'reviewCount' => (string) (int) $place_data['total_reviews'],
				'bestRating'  => '5',
				'worstRating' => '1',
			),
		);

		if ( ! empty( $place_data['maps_url'] ) ) {
			$schema['sameAs'] = array( $place_data['maps_url'] );
		}

		if ( ! empty( $schema_reviews ) ) {
			$schema['review'] = $schema_reviews;
		}

		/**
		 * Filtro WordPress per personalizzare i dati strutturati JSON-LD prima della stampa.
		 */
		$schema = apply_filters( 'rswstudio_recensioni_schema_json_ld', $schema, $place_data );

		return '<script type="application/ld+json">' . wp_json_encode( $schema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ) . '</script>' . "\n";
	}
}
