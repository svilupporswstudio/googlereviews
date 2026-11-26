import React, { useMemo, useState } from 'react';
import { Download, Check } from 'lucide-react';
import {
  ApiErrorLog,
  MultisiteBlogNode,
  PluginConfig,
  WidgetSettings,
} from './types/plugin';
import {
  INITIAL_API_ERROR_LOGS,
  INITIAL_MULTISITE_BLOGS,
  SAMPLE_GOOGLE_REVIEWS,
} from './data/mockReviews';
import { generatePluginFiles } from './generator/pluginFiles';
import { downloadPluginZip } from './utils/zipExporter';
import { LiveWidgetPreview } from './components/LiveWidgetPreview';
import { CodeExplorer } from './components/CodeExplorer';
import { SeoSchemaInspector } from './components/SeoSchemaInspector';
import { CacheMultisiteSimulator } from './components/CacheMultisiteSimulator';
import { InstallationGuide } from './components/InstallationGuide';

type ActiveSection = 'preview' | 'code' | 'seo' | 'multisite' | 'guide';

const DEFAULT_CONFIG: PluginConfig = {
  title: 'Cosa dicono i nostri clienti su Google',
  businessName: 'RSW Studio',
  defaultPlaceId: 'ChIJdd4hrwug2EcRmSrV3Vo6llI',
  businessType: 'LocalBusiness',
  language: 'it',
  cacheDays: 30,
  multisiteSharedApiKey: true,
  multisiteAllowSiteOverride: true,
  minRating: 4,
  maxReviews: 6,
  layout: 'grid',
  columns: 3,
  theme: 'light',
  cardBgColor: '#ffffff',
  cardShadow: true,
  starSize: 'medium',
  showReadMore: true,
  excerptLength: 160,
  showHeader: true,
  showAvatars: true,
  showDate: true,
  hideEmptyText: true,
  showWriteReviewBtn: true,
  enableSeoSchema: true,
};

const DEFAULT_WIDGET: WidgetSettings = {
  ...DEFAULT_CONFIG,
};

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveSection>('preview');
  const [config, setConfig] = useState<PluginConfig>(DEFAULT_CONFIG);
  const [widget, setWidget] = useState<WidgetSettings>(DEFAULT_WIDGET);
  const [blogs, setBlogs] = useState<MultisiteBlogNode[]>(INITIAL_MULTISITE_BLOGS);
  const [errorLogs, setErrorLogs] = useState<ApiErrorLog[]>(INITIAL_API_ERROR_LOGS);
  const [isDownloading, setIsDownloading] = useState(false);
  const [justDownloaded, setJustDownloaded] = useState(false);

  const pluginFiles = useMemo(
    () => generatePluginFiles(config, widget),
    [config, widget]
  );

  const handleDownloadZip = async () => {
    setIsDownloading(true);
    try {
      await downloadPluginZip(pluginFiles);
      setJustDownloaded(true);
      setTimeout(() => setJustDownloaded(false), 2500);
    } finally {
      setIsDownloading(false);
    }
  };

  const navItems: { id: ActiveSection; label: string }[] = [
    { id: 'preview', label: 'Impostazioni & Anteprima' },
    { id: 'code', label: 'Codice Plugin' },
    { id: 'seo', label: 'SEO & Schema' },
    { id: 'multisite', label: 'Cache & Multisite' },
    { id: 'guide', label: 'Installazione' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 Zone (Brand wordmark — 5 nav links — 1 primary action) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-8 px-6 py-3.5">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('preview');
            }}
            className="text-base font-bold tracking-tight text-slate-900 font-mono whitespace-nowrap shrink-0"
          >
            rswstudio-recensioni
          </a>

          {/* Zone 2: 5 concise single-line text navigation links */}
          <nav
            aria-label="Sezioni del generatore plugin"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    isActive
                      ? 'text-slate-900 border-blue-700 font-semibold'
                      : 'border-transparent hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={isDownloading}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {justDownloaded ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  ZIP Scaricato
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  Scarica Plugin (.zip)
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Intestazione Contestuale & Metriche Architetturali */}
      <div id="top" className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-8 md:py-10 space-y-6">
          <div className="max-w-3xl space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Plugin WordPress 6.0+</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                Versione 1.4
              </span>
              <span aria-hidden="true">·</span>
              <span>Autori: RSW Studio &amp; Matteo Testoni</span>
              <span aria-hidden="true">·</span>
              <span>Places API (New v1)</span>
              <span aria-hidden="true">·</span>
              <span>Bullet Carosello</span>
              <span aria-hidden="true">·</span>
              <span>Ombra &amp; Taglia Stelle</span>
              <span aria-hidden="true">·</span>
              <span>Multisite Ready</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              Plugin WordPress <span className="font-mono text-blue-700">rswstudio-recensioni</span> v1.4
            </h1>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              In conformità con la versione 1.4, il plugin è migrato alle nuove <strong>Google Places API (New v1)</strong>, include bullet interattivi per lo scorrimento del carosello, garantisce la totale eredità dinamica nello shortcode <code>[rswstudio_recensioni]</code>, introduce l'effetto ombreggiatura schede (Card Shadow), la dimensione delle stelle (piccole, medie, grandi) e stelle dell'intestazione più grandi e visibili.
            </p>
          </div>

          {/* Griglia Riepilogativa Specifiche Reali del Plugin */}
          <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-slate-50/50">
            <div className="p-4 space-y-0.5">
              <div className="text-xs text-slate-500">Aggiornamento Cache</div>
              <div className="text-sm font-semibold text-slate-900 tabular-nums">
                Ogni {config.cacheDays} giorni (WP-Cron)
              </div>
            </div>
            <div className="p-4 space-y-0.5">
              <div className="text-xs text-slate-500">Filtro Valutazione Attivo</div>
              <div className="text-sm font-semibold text-slate-900 tabular-nums">
                Da {widget.minRating} {widget.minRating === 1 ? 'stella' : 'stelle'} in su
              </div>
            </div>
            <div className="p-4 space-y-0.5">
              <div className="text-xs text-slate-500">Diagnostica API</div>
              <div className="text-sm font-semibold text-slate-900 tabular-nums">
                {errorLogs.length} errori nel registro v1.1
              </div>
            </div>
            <div className="p-4 space-y-0.5">
              <div className="text-xs text-slate-500">Architettura Rete</div>
              <div className="text-sm font-semibold text-slate-900 tabular-nums">
                Multisite ({blogs.length} siti simulati)
              </div>
            </div>
          </div>

          {/* Navigazione Mobile (visibile solo sotto md, non sticky per rispettare il 15% Mobile Sticky Cap) */}
          <div className="flex md:hidden items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === item.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Contenuto Principale */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 md:py-10">
        {activeTab === 'preview' && (
          <LiveWidgetPreview
            reviews={SAMPLE_GOOGLE_REVIEWS}
            config={config}
            widget={widget}
            onChangeWidget={setWidget}
            onResetWidget={() => setWidget(DEFAULT_WIDGET)}
          />
        )}

        {activeTab === 'code' && (
          <CodeExplorer
            files={pluginFiles}
            config={config}
            onChangeConfig={setConfig}
            onDownloadZip={handleDownloadZip}
            isDownloading={isDownloading}
          />
        )}

        {activeTab === 'seo' && (
          <SeoSchemaInspector
            reviews={SAMPLE_GOOGLE_REVIEWS}
            config={config}
            widget={widget}
          />
        )}

        {activeTab === 'multisite' && (
          <CacheMultisiteSimulator
            blogs={blogs}
            onChangeBlogs={setBlogs}
            config={config}
            onChangeConfig={setConfig}
            errorLogs={errorLogs}
            onChangeErrorLogs={setErrorLogs}
          />
        )}

        {activeTab === 'guide' && (
          <InstallationGuide
            onDownloadZip={handleDownloadZip}
            isDownloading={isDownloading}
          />
        )}
      </main>

      {/* Footer Pulito */}
      <footer className="bg-white border-t border-slate-200 mt-auto">
        <div className="max-w-7xl mx-auto px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono font-medium text-slate-700">
              rswstudio-recensioni v1.3.0
            </span>
            <span aria-hidden="true">·</span>
            <span>Licenza GPLv2+</span>
            <span aria-hidden="true">·</span>
            <span>Autori: RSW Studio &amp; Matteo Testoni</span>
          </div>

          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('code')}
              className="hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
            >
              Esplora sorgenti PHP
            </button>
            <button
              type="button"
              onClick={handleDownloadZip}
              className="font-semibold text-blue-700 hover:text-blue-900 transition-colors cursor-pointer whitespace-nowrap"
            >
              Scarica rswstudio-recensioni.zip
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
