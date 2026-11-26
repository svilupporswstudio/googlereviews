<?php
/**
 * Pulizia completa database alla disinstallazione del plugin (Single Site + WordPress Multisite).
 *
 * @package RSWStudio_Recensioni
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

/**
 * Rimuove opzioni, transient e backup del singolo blog.
 */
function rswstudio_recensioni_cleanup_blog() {
	global $wpdb;

	delete_option( 'rswstudio_recensioni_settings' );
	delete_option( 'rswstudio_recensioni_last_sync' );
	delete_option( 'widget_rswstudio_recensioni_widget' );
	wp_clear_scheduled_hook( 'rswstudio_recensioni_monthly_sync' );

	// Rimuove tutti i transient e backup creati dal plugin.
	$wpdb->query(
		"DELETE FROM {$wpdb->options}
		 WHERE option_name LIKE '\_transient\_rsw\_g\_rev\_%'
		    OR option_name LIKE '\_transient\_timeout\_rsw\_g\_rev\_%'
		    OR option_name LIKE 'rsw\_g\_rev\_%\_backup'"
	);
}

if ( is_multisite() ) {
	delete_site_option( 'rswstudio_recensioni_network_settings' );
	delete_site_option( 'rswstudio_recensioni_network_api_errors' );

	$site_ids = get_sites( array( 'fields' => 'ids', 'number' => 0 ) );
	foreach ( $site_ids as $blog_id ) {
		switch_to_blog( (int) $blog_id );
		rswstudio_recensioni_cleanup_blog();
		restore_current_blog();
	}
} else {
	rswstudio_recensioni_cleanup_blog();
}
