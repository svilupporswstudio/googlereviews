=== RSW Studio Recensioni Google ===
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
* **Aggiornamento automatico mensile**: task in background registrato su WP-Cron (`rswstudio_monthly`).
* **Widget WordPress completo**: personalizza layout (Griglia, Lista, Carosello, Badge), tema (Chiaro, Scuro, Minimale), numero massimo e filtro stelle (es. da 4 stelle in su).
* **Ottimizzazione SEO nativa**: genera dati strutturati `Schema.org` JSON-LD (`LocalBusiness`, `AggregateRating`, `Review`) deduplicati e HTML5 semantico.
* **Compatibilità WordPress Multisite Network**: supporto `Network: true`, API Key condivisa a livello di rete e Place ID indipendente per ciascun sottosito.

== Installation ==

1. Carica l'archivio `rswstudio-recensioni.zip` da **Plugin > Aggiungi nuovo > Carica plugin** (oppure da **Network Admin > Plugin** su WordPress Multisite).
2. Attiva il plugin sul singolo sito o tramite **Attiva sul Network**.
3. Inserisci la tua **Google Places API Key** e il **Google Place ID** in **Impostazioni > RSW Recensioni** (e opzionalmente la chiave condivisa in **Impostazioni Rete > RSW Recensioni Network**).
4. Aggiungi il widget **RSW Studio: Recensioni Google** da **Aspetto > Widget** oppure utilizza lo shortcode:
   `[rswstudio_recensioni min_rating="4" layout="grid" columns="3" max_reviews="6" show_schema="true"]`
