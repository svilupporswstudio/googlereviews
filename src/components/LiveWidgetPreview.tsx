import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-react';
import { GoogleReview, PluginConfig, WidgetLayout, WidgetSettings, WidgetTheme } from '../types/plugin';
import { StarRating, ReviewerAvatar } from './StarRating';

interface LiveWidgetPreviewProps {
  reviews: GoogleReview[];
  config: PluginConfig;
  widget: WidgetSettings;
  onChangeWidget: (next: WidgetSettings) => void;
  onResetWidget: () => void;
}

export const LiveWidgetPreview: React.FC<LiveWidgetPreviewProps> = ({
  reviews,
  config,
  widget,
  onChangeWidget,
  onResetWidget,
}) => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [copiedClean, setCopiedClean] = useState(false);
  const [copiedFull, setCopiedFull] = useState(false);
  const [sliderOffset, setSliderOffset] = useState(0);

  const filteredReviews = useMemo(() => {
    return reviews
      .filter((r) => r.rating >= widget.minRating)
      .filter((r) => (widget.hideEmptyText ? r.text.trim().length > 0 : true))
      .slice(0, widget.maxReviews);
  }, [reviews, widget.minRating, widget.hideEmptyText, widget.maxReviews]);

  const excludedByStarCount = useMemo(() => {
    return reviews.filter((r) => r.rating < widget.minRating).length;
  }, [reviews, widget.minRating]);

  const shortcodeString = useMemo(() => {
    const parts = [
      `min_rating="${widget.minRating}"`,
      `layout="${widget.layout}"`,
      widget.layout === 'grid' ? `columns="${widget.columns}"` : null,
      `max_reviews="${widget.maxReviews}"`,
      `theme="${widget.theme}"`,
      widget.cardBgColor ? `card_bg_color="${widget.cardBgColor}"` : null,
      widget.showReadMore === false ? `show_read_more="false"` : null,
      `excerpt_length="${widget.excerptLength}"`,
      `show_header="${widget.showHeader}"`,
      `hide_empty="${widget.hideEmptyText}"`,
      `show_write_button="${widget.showWriteReviewBtn}"`,
      `show_schema="${widget.enableSeoSchema}"`,
    ].filter(Boolean);
    return `[rswstudio_recensioni ${parts.join(' ')}]`;
  }, [widget]);

  const handleCopyText = async (text: string, isFull = false) => {
    await navigator.clipboard.writeText(text);
    if (isFull) {
      setCopiedFull(true);
      setTimeout(() => setCopiedFull(false), 1800);
    } else {
      setCopiedClean(true);
      setTimeout(() => setCopiedClean(false), 1800);
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const isDark = widget.theme === 'dark';
  const isMinimal = widget.theme === 'minimal';

  const maxSlideOffset = Math.max(0, filteredReviews.length - 2);
  const clampedSliderOffset = Math.min(sliderOffset, maxSlideOffset);

  const visibleReviews =
    widget.layout === 'slider'
      ? filteredReviews.slice(clampedSliderOffset, clampedSliderOffset + 2)
      : filteredReviews;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Colonna Sinistra: Configuratore Widget WordPress */}
      <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Impostazioni Generali &amp; Grafica
              </h2>
              <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                v1.4 Centralizzato
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Titolo unico, ombra, taglia stelle, layout e colonne si applicano a Widget e Shortcode.
            </p>
          </div>
          <button
            type="button"
            onClick={onResetWidget}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Ripristina
          </button>
        </div>

        {/* Titolo Unico Recensioni (per Widget e Shortcode) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="widget-title" className="block text-xs font-semibold text-slate-900">
              Titolo Unico Recensioni
            </label>
            <span className="text-[10px] text-blue-700 font-semibold bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
              Widget &amp; Shortcode
            </span>
          </div>
          <input
            id="widget-title"
            type="text"
            value={widget.title}
            onChange={(e) => onChangeWidget({ ...widget, title: e.target.value })}
            placeholder="Es. Cosa dicono i nostri clienti su Google"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 font-medium"
          />
          <p className="text-[11px] text-slate-500">
            In conformità con la v1.3, questo titolo è unico ed è condiviso da tutte le istanze del Widget e dallo Shortcode sul sito.
          </p>
        </div>

        {/* Filtro Stelle Minime */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">
              Filtro stelle minime
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {excludedByStarCount} escluse
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { value: 1, label: 'Tutte' },
              { value: 3, label: '3+ ★' },
              { value: 4, label: '4+ ★' },
              { value: 5, label: 'Solo 5 ★' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setSliderOffset(0);
                  onChangeWidget({ ...widget, minRating: opt.value });
                }}
                className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  widget.minRating === opt.value
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500">
            Mostra solo recensioni con valutazione pari o superiore a{' '}
            <strong className="font-semibold text-slate-700 tabular-nums">{widget.minRating}</strong>{' '}
            {widget.minRating === 1 ? 'stella' : 'stelle'}.
          </p>
        </div>

        {/* Layout */}
        <div className="space-y-2">
          <span className="block text-xs font-medium text-slate-700">
            Layout visualizzazione
          </span>
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'grid', label: 'Griglia' },
                { id: 'list', label: 'Lista' },
                { id: 'slider', label: 'Carosello' },
                { id: 'badge', label: 'Badge Compatto' },
              ] as { id: WidgetLayout; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSliderOffset(0);
                  onChangeWidget({ ...widget, layout: item.id });
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  widget.layout === item.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Colonne Griglia + Tema */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">Tema colore</span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'light', label: 'Chiaro' },
                  { id: 'dark', label: 'Scuro' },
                  { id: 'minimal', label: 'Min' },
                ] as { id: WidgetTheme; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onChangeWidget({ ...widget, theme: t.id })}
                  className={`flex-1 px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    widget.theme === t.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">Colonne griglia</span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {([2, 3] as const).map((col) => (
                <button
                  key={col}
                  type="button"
                  disabled={widget.layout !== 'grid'}
                  onClick={() => onChangeWidget({ ...widget, columns: col })}
                  className={`flex-1 px-2 py-1.5 text-xs font-medium rounded-md transition-colors tabular-nums whitespace-nowrap ${
                    widget.layout !== 'grid'
                      ? 'opacity-40 cursor-not-allowed text-slate-500'
                      : widget.columns === col
                      ? 'bg-white text-slate-900 shadow-xs cursor-pointer'
                      : 'text-slate-600 hover:text-slate-900 cursor-pointer'
                  }`}
                >
                  {col} col
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Dimensione Stelle Recensione (v1.4) */}
        <div className="space-y-1.5 pt-2 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <span className="block text-xs font-medium text-slate-700">Dimensione stelle recensione</span>
            <span className="text-[10px] text-slate-500 font-mono">
              {widget.starSize === 'small' ? 'Piccole (14px)' : widget.starSize === 'large' ? 'Grandi (24px)' : 'Medie (18px)'}
            </span>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'small', label: 'Piccole' },
                { id: 'medium', label: 'Medie' },
                { id: 'large', label: 'Grandi' },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onChangeWidget({ ...widget, starSize: s.id })}
                className={`flex-1 px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  widget.starSize === s.id
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-500">
            Valida per le singole card. Le stelle dell&apos;intestazione restano automaticamente più grandi.
          </p>
        </div>

        {/* Colore Sfondo Recensione */}
        <div className="space-y-2 pt-2 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <label htmlFor="card-bg-color" className="block text-xs font-medium text-slate-700">
              Colore sfondo recensione
            </label>
            {widget.cardBgColor && (
              <button
                type="button"
                onClick={() => onChangeWidget({ ...widget, cardBgColor: undefined })}
                className="text-[11px] text-blue-600 hover:text-blue-800 font-medium cursor-pointer"
              >
                Predefinito
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="color"
              id="card-bg-color-picker"
              aria-label="Scegli colore sfondo recensione"
              value={widget.cardBgColor || (isDark ? '#1e293b' : '#ffffff')}
              onChange={(e) => onChangeWidget({ ...widget, cardBgColor: e.target.value })}
              className="w-9 h-8 p-0.5 border border-slate-300 rounded-lg cursor-pointer bg-white shrink-0"
              title="Selettore colore"
            />
            <input
              id="card-bg-color"
              type="text"
              value={widget.cardBgColor || ''}
              onChange={(e) => onChangeWidget({ ...widget, cardBgColor: e.target.value })}
              placeholder={isDark ? '#1e293b' : '#ffffff'}
              className="flex-1 px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div className="flex items-center gap-1.5 pt-0.5">
            {[
              { label: 'Bianco', color: '#ffffff' },
              { label: 'Grigio chiaro', color: '#f8fafc' },
              { label: 'Caldo', color: '#fefbf6' },
              { label: 'Crema', color: '#fffbeb' },
              { label: 'Scuro', color: '#1e293b' },
            ].map((preset) => (
              <button
                key={preset.color}
                type="button"
                onClick={() => onChangeWidget({ ...widget, cardBgColor: preset.color })}
                title={preset.label}
                className={`w-6 h-6 rounded-md border text-[10px] transition-transform hover:scale-110 cursor-pointer ${
                  widget.cardBgColor === preset.color
                    ? 'border-blue-600 ring-2 ring-blue-500/30'
                    : 'border-slate-300'
                }`}
                style={{ backgroundColor: preset.color }}
              />
            ))}
          </div>
        </div>

        {/* Colore Data Recensione (Accessibilità WAVE / WCAG AAA) */}
        <div className="space-y-2 pt-2 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <label htmlFor="date-color" className="block text-xs font-medium text-slate-700">
              Colore data recensione
            </label>
            {widget.dateColor && (
              <button
                type="button"
                onClick={() => onChangeWidget({ ...widget, dateColor: undefined })}
                className="text-[11px] text-blue-600 hover:text-blue-800 font-medium cursor-pointer"
              >
                Predefinito (Alto contrasto)
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="color"
              id="date-color-picker"
              aria-label="Scegli colore data recensione"
              value={widget.dateColor || (isDark ? '#cbd5e1' : '#475569')}
              onChange={(e) => onChangeWidget({ ...widget, dateColor: e.target.value })}
              className="w-9 h-8 p-0.5 border border-slate-300 rounded-lg cursor-pointer bg-white shrink-0"
              title="Selettore colore data"
            />
            <input
              id="date-color"
              type="text"
              value={widget.dateColor || ''}
              onChange={(e) => onChangeWidget({ ...widget, dateColor: e.target.value })}
              placeholder={isDark ? '#cbd5e1' : '#475569'}
              className="flex-1 px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div className="flex items-center gap-1.5 pt-0.5">
            {[
              { label: 'Grigio Scuro AAA', color: '#334155' },
              { label: 'Slate 600', color: '#475569' },
              { label: 'Nero Carbone', color: '#0f172a' },
              { label: 'Blu Notte', color: '#1e3a8a' },
              { label: 'Chiaro per Scuro', color: '#cbd5e1' },
            ].map((preset) => (
              <button
                key={preset.color}
                type="button"
                onClick={() => onChangeWidget({ ...widget, dateColor: preset.color })}
                title={preset.label}
                className={`w-6 h-6 rounded-md border text-[10px] transition-transform hover:scale-110 cursor-pointer ${
                  widget.dateColor === preset.color
                    ? 'border-blue-600 ring-2 ring-blue-500/30'
                    : 'border-slate-300'
                }`}
                style={{ backgroundColor: preset.color }}
              />
            ))}
          </div>
          <p className="text-[11px] text-slate-500">
            Predefinito ad alto contrasto conforme a WAVE e WCAG AA/AAA.
          </p>
        </div>

        {/* Sliders: Numero massimo recensioni & Lunghezza estratto */}
        <div className="space-y-4 pt-2 border-t border-slate-200">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="max-reviews-range" className="font-medium text-slate-700">
                Numero massimo recensioni
              </label>
              <span className="font-mono font-medium text-slate-900 tabular-nums">
                {widget.maxReviews}
              </span>
            </div>
            <input
              id="max-reviews-range"
              type="range"
              min={1}
              max={8}
              value={widget.maxReviews}
              onChange={(e) =>
                onChangeWidget({ ...widget, maxReviews: Number(e.target.value) })
              }
              className="w-full accent-blue-600 cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="excerpt-range" className="font-medium text-slate-700">
                Lunghezza anteprima testo
              </label>
              <span className="font-mono font-medium text-slate-900 tabular-nums">
                {widget.excerptLength} car.
              </span>
            </div>
            <input
              id="excerpt-range"
              type="range"
              min={80}
              max={280}
              step={20}
              value={widget.excerptLength}
              onChange={(e) =>
                onChangeWidget({ ...widget, excerptLength: Number(e.target.value) })
              }
              className="w-full accent-blue-600 cursor-pointer"
            />
          </div>
        </div>

        {/* Opzioni Booleane */}
        <div className="space-y-2.5 pt-2 border-t border-slate-200">
          {[
            {
              key: 'cardShadow' as const,
              label: 'Ombreggiatura schede (Card Shadow)',
            },
            {
              key: 'showHeader' as const,
              label: 'Mostra intestazione con media Google',
            },
            {
              key: 'hideEmptyText' as const,
              label: 'Nascondi recensioni prive di testo',
            },
            {
              key: 'showAvatars' as const,
              label: 'Mostra foto profilo recensori',
            },
            {
              key: 'showWriteReviewBtn' as const,
              label: 'Mostra pulsante Lascia una recensione',
            },
            {
              key: 'showReadMore' as const,
              label: 'Mostra pulsante "Leggi tutto"',
            },
            {
              key: 'enableSeoSchema' as const,
              label: 'Includi JSON-LD Schema.org (SEO)',
            },
          ].map((toggle) => (
            <label
              key={toggle.key}
              className="flex items-center justify-between gap-3 text-xs text-slate-700 cursor-pointer select-none py-0.5"
            >
              <span>{toggle.label}</span>
              <input
                type="checkbox"
                checked={widget[toggle.key]}
                onChange={(e) =>
                  onChangeWidget({ ...widget, [toggle.key]: e.target.checked })
                }
                className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 cursor-pointer"
              />
            </label>
          ))}
        </div>
      </aside>

      {/* Colonna Destra: Anteprima Live sul Sito WordPress + Shortcode */}
      <div className="lg:col-span-8 space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 bg-slate-50/70">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span className="font-semibold text-slate-900">Anteprima Frontend WordPress</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {filteredReviews.length} recensioni visibili
              </span>
              <span aria-hidden="true">·</span>
              <span>Cache Transient 30 giorni attiva</span>
            </div>

            {widget.layout === 'slider' && filteredReviews.length > 2 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSliderOffset((prev) => Math.max(0, prev - 1))}
                  disabled={clampedSliderOffset === 0}
                  aria-label="Recensione precedente"
                  className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSliderOffset((prev) => Math.min(maxSlideOffset, prev + 1))
                  }
                  disabled={clampedSliderOffset >= maxSlideOffset}
                  aria-label="Recensione successiva"
                  className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Banner informativa v1.4 */}
          <div className="px-6 py-3 bg-blue-50/70 border-b border-blue-100/80 text-xs text-blue-900 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
              <span>
                <strong>Novità v1.4:</strong> Google Places API (New v1), bullet di navigazione carosello, ombra schede e stelle personalizzate. Titolo unico <em>&ldquo;{widget.title}&rdquo;</em> condiviso.
              </span>
            </div>
            <span className="font-mono text-[10px] text-blue-700 font-semibold bg-white px-2 py-0.5 rounded border border-blue-200 shrink-0">
              Widget &amp; [rswstudio_recensioni]
            </span>
          </div>

          {/* Canvas simulazione output HTML5 del plugin */}
          <div
            className={`p-6 md:p-8 transition-colors ${
              isDark ? 'bg-slate-900 text-slate-50' : 'bg-white text-slate-900'
            }`}
          >
            {widget.title.trim() !== '' && (
              <h3
                className={`text-xl font-bold tracking-tight mb-5 ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}
              >
                {widget.title}
              </h3>
            )}

            {/* Header Riepilogo Google con stelle grandi (v1.4) */}
            {(widget.showHeader || widget.layout === 'badge') && (
              <div
                className={`flex flex-wrap items-center justify-between gap-4 p-5 rounded-xl mb-6 border ${
                  isDark
                    ? 'bg-slate-800/80 border-slate-700'
                    : isMinimal
                    ? 'bg-transparent border-slate-200'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                    <span className={isDark ? 'text-slate-300 font-semibold' : 'text-slate-700 font-semibold'}>
                      {config.businessName || 'RSW Studio'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>
                       Profilo Google Business
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-3xl font-extrabold tabular-nums">4,8</span>
                    <StarRating
                      rating={5}
                      size={24}
                      emptyColorClass={isDark ? 'text-slate-600' : 'text-slate-300'}
                    />
                    <span
                      className={`text-sm tabular-nums ${
                        isDark ? 'text-slate-400' : 'text-slate-600'
                      }`}
                    >
                      Basato su 142 recensioni Google
                    </span>
                  </div>
                </div>

                {widget.showWriteReviewBtn && (
                  <a
                    href={`https://search.google.com/local/writereview?placeid=${encodeURIComponent(
                      config.defaultPlaceId || 'ChIJdd4hrwug2EcRmSrV3Vo6llI'
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Lascia una recensione
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}

            {/* Collezione Recensioni Filtrate */}
            {widget.layout !== 'badge' && (
              <>
                {visibleReviews.length === 0 ? (
                  <div
                    className={`py-12 px-6 text-center rounded-xl border ${
                      isDark ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'
                    }`}
                  >
                    <p className="text-sm font-medium">
                      Nessuna recensione soddisfa il filtro selezionato ({widget.minRating}+ stelle).
                    </p>
                    <button
                      type="button"
                      onClick={() => onChangeWidget({ ...widget, minRating: 1 })}
                      className="mt-3 px-4 py-2 text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                    >
                      Mostra tutte le recensioni
                    </button>
                  </div>
                ) : (
                  <div
                    className={
                      widget.layout === 'list'
                        ? 'space-y-4'
                        : widget.layout === 'slider'
                        ? 'grid grid-cols-1 md:grid-cols-2 gap-4'
                        : widget.columns === 3
                        ? 'grid grid-cols-1 md:grid-cols-3 gap-4'
                        : 'grid grid-cols-1 md:grid-cols-2 gap-4'
                    }
                  >
                    {visibleReviews.map((review) => {
                      const showReadMore = widget.showReadMore !== false;
                      const isExpanded = !!expandedIds[review.id];
                      const needsTruncation = showReadMore && review.text.length > widget.excerptLength;
                      const displayedText =
                        !showReadMore
                          ? review.text
                          : !isExpanded && needsTruncation
                          ? `${review.text.slice(0, widget.excerptLength).trim()}…`
                          : review.text;

                      const starPixelSize = widget.starSize === 'small' ? 14 : widget.starSize === 'large' ? 24 : 18;

                      return (
                        <article
                          key={review.id}
                          style={widget.cardBgColor ? { backgroundColor: widget.cardBgColor } : undefined}
                          className={`p-5 rounded-xl border flex flex-col justify-between gap-3 transition-all duration-200 ${
                            widget.cardShadow ? 'shadow-md hover:shadow-xl hover:-translate-y-0.5' : ''
                          } ${
                            widget.cardBgColor
                              ? 'border-slate-200'
                              : isDark
                              ? 'bg-slate-800/70 border-slate-700'
                              : isMinimal
                              ? 'bg-transparent border-slate-200'
                              : 'bg-white border-slate-200'
                          }`}
                        >
                          <div className="space-y-3">
                            <div className="flex items-center gap-3">
                              {widget.showAvatars && (
                                <ReviewerAvatar
                                  name={review.authorName}
                                  avatarUrl={review.authorAvatar}
                                  darkTheme={isDark}
                                />
                              )}
                              <div className="min-w-0">
                                <h4 className="text-sm font-semibold truncate">
                                  {review.authorName}
                                </h4>
                                <div
                                  className={`flex items-center gap-1.5 text-xs ${
                                    isDark ? 'text-slate-300' : 'text-slate-700 font-medium'
                                  }`}
                                >
                                  {widget.showDate && (
                                    <time
                                      dateTime={review.publishedAtIso}
                                      style={widget.dateColor ? { color: widget.dateColor } : undefined}
                                      className={!widget.dateColor ? (isDark ? 'text-slate-300' : 'text-slate-700 font-medium') : ''}
                                    >
                                      {review.relativeTime}
                                    </time>
                                  )}
                                  {review.verifiedGuide && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="text-blue-600 font-medium">Local Guide</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <StarRating
                                rating={review.rating}
                                size={starPixelSize}
                                emptyColorClass={isDark ? 'text-slate-600' : 'text-slate-300'}
                              />
                              <span
                                className={`text-xs font-mono tabular-nums ${
                                  isDark ? 'text-slate-400' : 'text-slate-500'
                                }`}
                              >
                                {review.rating}/5
                              </span>
                            </div>

                            {review.text.trim() !== '' ? (
                              <blockquote className="text-sm leading-relaxed">
                                <p className={isDark ? 'text-slate-200' : 'text-slate-700'}>
                                  {displayedText}
                                </p>
                                {showReadMore && needsTruncation && (
                                  <button
                                    type="button"
                                    onClick={() => toggleExpand(review.id)}
                                    className={`mt-1.5 text-xs font-semibold hover:underline cursor-pointer ${
                                      isDark ? 'text-blue-400' : 'text-blue-700'
                                    }`}
                                  >
                                    {isExpanded ? 'Mostra meno' : 'Leggi tutto'}
                                  </button>
                                )}
                              </blockquote>
                            ) : (
                              <p
                                className={`text-xs italic ${
                                  isDark ? 'text-slate-400' : 'text-slate-500'
                                }`}
                              >
                                Valutazione a stelle senza commento testuale.
                              </p>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}

                {/* Bullet per scorrimento carosello (v1.4) */}
                {widget.layout === 'slider' && filteredReviews.length > 1 && (
                  <div className="flex items-center justify-center gap-2 mt-6 pt-2">
                    {filteredReviews.map((r, idx) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setSliderOffset(idx)}
                        aria-label={`Vai alla recensione ${idx + 1}`}
                        className={`transition-all duration-200 cursor-pointer ${
                          clampedSliderOffset === idx
                            ? 'w-7 h-2.5 bg-blue-600 rounded-full'
                            : 'w-2.5 h-2.5 bg-slate-300 hover:bg-slate-400 rounded-full'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Barra Shortcode WordPress generato in tempo reale (v1.4) */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  Shortcode Diretto (senza attributi)
                </span>
                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                  v1.4 Eredità 100% Automatica
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Eredita automaticamente il titolo unico e tutte le opzioni grafiche (layout, colonne, ombra, taglia stelle, colori) configurate nelle impostazioni generali del plugin.
              </p>
              <code className="inline-block text-xs font-mono font-semibold text-blue-800 bg-blue-50/80 border border-blue-200 px-3 py-1.5 rounded-lg">
                [rswstudio_recensioni]
              </code>
            </div>
            <button
              type="button"
              onClick={() => handleCopyText('[rswstudio_recensioni]', false)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              {copiedClean ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Copiato
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copia [rswstudio_recensioni]
                </>
              )}
            </button>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
            <div className="min-w-0 truncate">
              <span className="text-slate-500 mr-1">Sintassi opzionale con attributi espliciti:</span>
              <code className="font-mono text-slate-700 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                {shortcodeString}
              </code>
            </div>
            <button
              type="button"
              onClick={() => handleCopyText(shortcodeString, true)}
              className="text-blue-700 hover:text-blue-900 font-medium whitespace-nowrap cursor-pointer shrink-0"
            >
              {copiedFull ? 'Copiato!' : 'Copia con attributi'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
