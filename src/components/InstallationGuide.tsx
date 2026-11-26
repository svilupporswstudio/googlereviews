import React from 'react';
import { Download } from 'lucide-react';

interface InstallationGuideProps {
  onDownloadZip: () => void;
  isDownloading: boolean;
}

export const InstallationGuide: React.FC<InstallationGuideProps> = ({
  onDownloadZip,
  isDownloading,
}) => {
  const steps = [
    {
      num: '01',
      title: 'Abilita Google Places API e recupera il Place ID',
      body: 'Accedi a Google Cloud Console, abilita "Places API (New)" sul tuo progetto e genera una API Key con restrizione per indirizzo IP del tuo server web. Recupera poi il Place ID univoco della tua scheda Google Business Profile (formato ChIJ...).',
    },
    {
      num: '02',
      title: 'Installa rswstudio-recensioni.zip su WordPress o Multisite',
      body: 'Su installazione singola vai in Plugin › Aggiungi nuovo › Carica plugin e seleziona rswstudio-recensioni.zip. Su WordPress Multisite accedi a Il mio sito › Gestione Network › Plugin › Aggiungi nuovo e clicca su "Attiva sul Network" per inizializzare automaticamente opzioni e cron mensile su tutti i blog.',
    },
    {
      num: '03',
      title: 'Configura API Key (Sito Singolo o Condivisa di Rete)',
      body: 'In ambiente Multisite puoi inserire un’unica API Key centralizzata in Impostazioni Rete › RSW Recensioni Network e assegnare a ciascun sottosito il proprio Place ID locale in Impostazioni › RSW Recensioni. Salva e clicca una prima volta su "Svuota Cache e Scarica Ora da Google".',
    },
    {
      num: '04',
      title: 'Configura Titolo Unico & Opzioni Grafiche (v1.4)',
      body: 'In conformità con la versione 1.4, definisci il Titolo Unico, l\'effetto ombra (Card Shadow), la dimensione delle stelle (piccole, medie, grandi) e tutte le opzioni di visualizzazione in Impostazioni › RSW Recensioni. Sia il Widget sia lo shortcode pulito [rswstudio_recensioni] ereditano automaticamente questa configurazione in modo identico.',
    },
    {
      num: '05',
      title: 'Verifica i Dati Strutturati SEO su Google Rich Results Test',
      body: 'Apri il Test dei risultati multimediali di Google inserendo l’URL pubblico della pagina: verificherai la presenza del nodo LocalBusiness con AggregateRating e l’elenco delle recensioni filtrate pronte per i Rich Snippet.',
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {steps.map((step) => (
          <div key={step.num} className="p-6 flex items-start gap-5">
            <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums shrink-0 pt-0.5">
              {step.num}.
            </span>
            <div className="space-y-1.5">
              <h3 className="text-sm font-semibold text-slate-900">{step.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{step.body}</p>
            </div>
          </div>
        ))}
      </div>

      <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="space-y-1.5">
          <h3 className="text-base font-semibold text-slate-900">
            Riepilogo Tecnico Pacchetto
          </h3>
          <p className="text-xs text-slate-500">
            Archivio pronto per il caricamento diretto in WordPress.
          </p>
        </div>

        <dl className="divide-y divide-slate-200 text-xs">
          {[
            { k: 'Slug / Cartella', v: 'rswstudio-recensioni' },
            { k: 'Versione Plugin', v: '1.4.0' },
            { k: 'Autori', v: 'RSW Studio, Matteo Testoni' },
            { k: 'API Google', v: 'Places API (New v1)' },
            { k: 'Versione WordPress', v: '6.0 o superiore' },
            { k: 'Versione PHP', v: '7.4 — 8.3+' },
            { k: 'Aggiornamento Cache', v: '1 volta al mese (30 giorni)' },
            { k: 'Carosello', v: 'Scorrimento con bullet interattivi' },
            { k: 'Grafica & Effetti', v: 'Ombra schede + Taglia stelle (v1.4)' },
            { k: 'Eredità Shortcode', v: '100% automatica da Impostazioni' },
            { k: 'Verifica Connessione', v: 'Test API Google con feedback live' },
            { k: 'Supporto Multisite', v: 'Network: true + switch_to_blog' },
            { k: 'SEO Rich Snippets', v: 'Schema.org JSON-LD integrato' },
          ].map((row) => (
            <div key={row.k} className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500">{row.k}</dt>
              <dd className="font-medium text-slate-900 text-right">{row.v}</dd>
            </div>
          ))}
        </dl>

        <button
          type="button"
          onClick={onDownloadZip}
          disabled={isDownloading}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
        >
          <Download className="w-4 h-4" />
          {isDownloading
            ? 'Generazione archivio ZIP...'
            : 'Scarica rswstudio-recensioni.zip'}
        </button>
      </aside>
    </div>
  );
};
