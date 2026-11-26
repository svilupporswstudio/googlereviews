import React, { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { GoogleReview, PluginConfig, WidgetSettings } from '../types/plugin';
import { StarRating } from './StarRating';

interface SeoSchemaInspectorProps {
  reviews: GoogleReview[];
  config: PluginConfig;
  widget: WidgetSettings;
}

export const SeoSchemaInspector: React.FC<SeoSchemaInspectorProps> = ({
  reviews,
  config,
  widget,
}) => {
  const [copiedJson, setCopiedJson] = useState(false);

  const filteredReviews = useMemo(() => {
    return reviews
      .filter((r) => r.rating >= widget.minRating)
      .filter((r) => (widget.hideEmptyText ? r.text.trim().length > 0 : true))
      .slice(0, widget.maxReviews);
  }, [reviews, widget.minRating, widget.hideEmptyText, widget.maxReviews]);

  const jsonLdString = useMemo(() => {
    const schemaObj = {
      '@context': 'https://schema.org',
      '@type': config.businessType,
      '@id': 'https://rswstudio.it/#rswstudio-localbusiness',
      name: config.businessName || 'RSW Studio',
      url: 'https://rswstudio.it/',
      sameAs: [
        `https://maps.google.com/?cid=${encodeURIComponent(
          config.defaultPlaceId || 'ChIJdd4hrwug2EcRmSrV3Vo6llI'
        )}`,
      ],
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: '4.8',
        reviewCount: '142',
        bestRating: '5',
        worstRating: '1',
      },
      review: filteredReviews.map((rev) => ({
        '@type': 'Review',
        author: {
          '@type': 'Person',
          name: rev.authorName,
        },
        datePublished: rev.publishedAtIso.slice(0, 10),
        reviewRating: {
          '@type': 'Rating',
          ratingValue: String(rev.rating),
          bestRating: '5',
          worstRating: '1',
        },
        ...(rev.text.trim() ? { reviewBody: rev.text } : {}),
      })),
    };

    return `<script type="application/ld+json">\n${JSON.stringify(
      schemaObj,
      null,
      2
    )}\n</script>`;
  }, [config, filteredReviews]);

  const handleCopyJson = async () => {
    await navigator.clipboard.writeText(jsonLdString);
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 1800);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Colonna Sinistra: Anteprima SERP Google + Specifiche Tecniche SEO */}
      <div className="lg:col-span-5 space-y-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Anteprima Rich Snippet su Google Search
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Simulazione del risultato arricchito generato da{' '}
              <code className="text-slate-800">class-rsw-seo-schema.php</code>
            </p>
          </div>

          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="text-xs text-slate-600 truncate">
              https://rswstudio.it &rsaquo; chi-siamo
            </div>
            <div className="text-lg font-medium text-blue-800 leading-snug">
              {config.businessName || 'RSW Studio'} — Sviluppo Web &amp; Consulenza Digitale
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700 pt-0.5">
              <StarRating rating={5} size={14} />
              <span className="tabular-nums font-medium">Valutazione: 4,8</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">142 recensioni</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed pt-1">
              Scopri le opinioni verificate dei clienti su {config.businessName || 'RSW Studio'}.
              Progetti WordPress su misura, architetture Multisite ad alte prestazioni e SEO tecnica.
            </p>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">
              Architettura SEO Integrata nel Plugin
            </h3>
          </div>
          <div className="divide-y divide-slate-200 text-xs">
            {[
              {
                title: 'Rendering Server-Side Puro (SSR)',
                detail:
                  'Le recensioni sono stampate direttamente nell’HTML di WordPress dalla cache locale, indicizzabili al primo passaggio di Googlebot senza attendere JavaScript.',
              },
              {
                title: 'JSON-LD Schema.org Deduplicato',
                detail:
                  'Il registro statico $printed_places impedisce conflitti AggregateRating anche quando inserisci sia un widget nel footer sia uno shortcode nella pagina.',
              },
              {
                title: 'Markup HTML5 Semantico e Accessibile',
                detail:
                  'Utilizzo rigoroso di <section>, <article>, <blockquote>, <time datetime="ISO-8601"> e attributi aria-label sulle valutazioni stellari.',
              },
              {
                title: 'Zero Impatto su Core Web Vitals (LCP / CLS)',
                detail:
                  'Stelle vettoriali SVG inline (nessun font di icone esterno), immagini profilo con loading="lazy", decoding="async" e dimensioni esplicite 40x40px.',
              },
            ].map((item) => (
              <div key={item.title} className="px-6 py-4 space-y-1">
                <div className="font-semibold text-slate-900">{item.title}</div>
                <p className="text-slate-600 leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Colonna Destra: Output JSON-LD Schema.org Live */}
      <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden text-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-800 bg-slate-950/60">
          <div>
            <div className="text-xs font-semibold text-white">
              Output Dati Strutturati Schema.org ({config.businessType})
            </div>
            <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
              Sincronizzato con il filtro corrente ({widget.minRating}+ stelle · {filteredReviews.length} nodi Review inclusi)
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedJson ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                JSON-LD copiato
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copia JSON-LD
              </>
            )}
          </button>
        </div>

        <pre className="p-5 text-xs font-mono leading-relaxed overflow-x-auto max-h-[600px] overflow-y-auto text-slate-200">
          <code>{jsonLdString}</code>
        </pre>
      </div>
    </div>
  );
};
