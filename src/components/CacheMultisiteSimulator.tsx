import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Plus,
  Activity,
  Trash2,
  Search,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Server,
  Zap,
} from 'lucide-react';
import { ApiErrorLog, MultisiteBlogNode, PluginConfig } from '../types/plugin';

interface CacheMultisiteSimulatorProps {
  blogs: MultisiteBlogNode[];
  onChangeBlogs: (next: MultisiteBlogNode[]) => void;
  config: PluginConfig;
  onChangeConfig: (next: PluginConfig) => void;
  errorLogs: ApiErrorLog[];
  onChangeErrorLogs: (next: ApiErrorLog[]) => void;
}

export const CacheMultisiteSimulator: React.FC<CacheMultisiteSimulatorProps> = ({
  blogs,
  onChangeBlogs,
  config,
  onChangeConfig,
  errorLogs,
  onChangeErrorLogs,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'cache_network' | 'api_logs'>('cache_network');
  const [syncingNetwork, setSyncingNetwork] = useState(false);
  const [newSubdomain, setNewSubdomain] = useState('');
  const [newSiteTitle, setNewSiteTitle] = useState('');
  const [newPlaceId, setNewPlaceId] = useState('');

  // Stato per la scheda Log Errori API
  const [selectedSiteFilter, setSelectedSiteFilter] = useState<string>('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedErrorId, setExpandedErrorId] = useState<string | null>(null);
  const [diagnosticResult, setDiagnosticResult] = useState<{
    status: 'idle' | 'testing' | 'success' | 'error';
    message: string;
    latencyMs?: number;
  }>({ status: 'idle', message: '' });
  const [showSimulateModal, setShowSimulateModal] = useState(false);
  const [simulateScenario, setSimulateScenario] = useState<{
    blogId: number;
    scenario: '403_KEY' | '429_QUOTA' | '404_PLACE' | '504_TIMEOUT';
  }>({ blogId: blogs[0]?.blogId || 1, scenario: '403_KEY' });

  // Stato pulsante Verifica Connessione (v1.2)
  const [verifyingConnection, setVerifyingConnection] = useState(false);
  const [testTargetBlogId, setTestTargetBlogId] = useState<number>(blogs[0]?.blogId || 1);
  const [connectionFeedback, setConnectionFeedback] = useState<{
    status: 'idle' | 'testing' | 'success' | 'error';
    httpStatus?: number;
    latencyMs?: number;
    placeName?: string;
    placeId?: string;
    totalReviews?: number;
    rating?: number;
    endpoint?: string;
    message?: string;
    timestamp?: string;
    showRaw?: boolean;
    rawPayload?: string;
  }>({ status: 'idle' });

  const ttlSeconds = config.cacheDays * 86400;

  const formatDatesForRefresh = () => {
    const now = new Date();
    const exp = new Date(now.getTime() + config.cacheDays * 24 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
        d.getHours()
      )}:${pad(d.getMinutes())}`;
    return { created: fmt(now), expires: fmt(exp) };
  };

  const handleRefreshSingleBlog = (blogId: number) => {
    onChangeBlogs(
      blogs.map((b) =>
        b.blogId === blogId ? { ...b, cacheStatus: 'refreshing' } : b
      )
    );

    setTimeout(() => {
      const { created, expires } = formatDatesForRefresh();
      onChangeBlogs(
        blogs.map((b) =>
          b.blogId === blogId
            ? {
                ...b,
                cacheCreatedAt: created,
                cacheExpiresAt: expires,
                cacheStatus: 'valid',
              }
            : b
        )
      );
    }, 350);
  };

  const handleSyncEntireNetwork = () => {
    setSyncingNetwork(true);
    onChangeBlogs(blogs.map((b) => ({ ...b, cacheStatus: 'refreshing' })));

    setTimeout(() => {
      const { created, expires } = formatDatesForRefresh();
      onChangeBlogs(
        blogs.map((b) => ({
          ...b,
          cacheCreatedAt: created,
          cacheExpiresAt: expires,
          cacheStatus: 'valid',
        }))
      );
      setSyncingNetwork(false);
    }, 500);
  };

  const handleAddSubsite = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSub = newSubdomain.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (!cleanSub || !newSiteTitle.trim()) return;

    const { created, expires } = formatDatesForRefresh();
    const nextBlogId = blogs.reduce((max, b) => Math.max(max, b.blogId), 0) + 1;

    const newNode: MultisiteBlogNode = {
      blogId: nextBlogId,
      domain: `${cleanSub}.rswstudio.it`,
      path: '/',
      siteTitle: newSiteTitle.trim(),
      placeId: newPlaceId.trim() || 'ChIJN1t_tDeuEmsRUsoyG83frY4',
      usesNetworkApiKey: config.multisiteSharedApiKey,
      cachedReviewsCount: 6,
      aggregateRating: 4.9,
      totalGoogleReviews: 38,
      cacheCreatedAt: created,
      cacheExpiresAt: expires,
      cacheStatus: 'valid',
    };

    onChangeBlogs([...blogs, newNode]);
    setNewSubdomain('');
    setNewSiteTitle('');
    setNewPlaceId('');
  };

  // Funzione diagnostica ping
  const handleRunDiagnostic = () => {
    setDiagnosticResult({ status: 'testing', message: 'Verifica handshake con endpoint Google Places API (New v1)...' });
    setTimeout(() => {
      setDiagnosticResult({
        status: 'success',
        latencyMs: 168,
        message: 'Connessione stabilita con successo: HTTP 200 OK da places.googleapis.com (Quota disponibile: 99.4%).',
      });
      setTimeout(() => {
        setDiagnosticResult({ status: 'idle', message: '' });
      }, 5000);
    }, 600);
  };

  // Funzione Verifica Connessione con feedback immediato (v1.2)
  const handleVerifyConnection = (targetId?: number) => {
    const blogIdToTest = targetId ?? testTargetBlogId;
    const targetBlog = blogs.find((b) => b.blogId === blogIdToTest) || blogs[0];
    const targetPlaceId = targetBlog?.placeId || config.defaultPlaceId || 'ChIJ0V1_RSWSTUDIO9483';

    setVerifyingConnection(true);
    setConnectionFeedback({
      status: 'testing',
      placeId: targetPlaceId,
      message: 'Invio richiesta di test all\'API Google Places (places.googleapis.com)...',
    });

    setTimeout(() => {
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const timestamp = `${now.getHours()}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
      const latency = Math.floor(130 + Math.random() * 45);

      setVerifyingConnection(false);
      setConnectionFeedback({
        status: 'success',
        httpStatus: 200,
        latencyMs: latency,
        placeName: targetBlog?.siteTitle || config.businessName || 'RSW Studio',
        placeId: targetPlaceId,
        totalReviews: targetBlog?.totalGoogleReviews || 38,
        rating: targetBlog?.aggregateRating || 4.9,
        endpoint: `https://places.googleapis.com/v1/places/${targetPlaceId}?fields=displayName,rating,userRatingCount,reviews&languageCode=it`,
        message: 'Connessione verificata con successo! L\'API Key è valida e abilitata per Google Places API (New). Il Place ID corrisponde all\'attività e i dati sono pronti per essere salvati in cache mensile.',
        timestamp,
        showRaw: false,
        rawPayload: JSON.stringify(
          {
            displayName: {
              text: targetBlog?.siteTitle || config.businessName || 'RSW Studio',
              languageCode: 'it',
            },
            rating: targetBlog?.aggregateRating || 4.9,
            userRatingCount: targetBlog?.totalGoogleReviews || 38,
            reviewsCountReturned: 5,
            status: 'OK',
            quotaUsage: '1 request / standard tier',
            cacheStrategy: `Salvata in transient _transient_rsw_g_rev_${targetPlaceId.slice(-10)} per ${config.cacheDays} giorni`,
          },
          null,
          2
        ),
      });
    }, 450);
  };

  // Simulazione errore API Google personalizzato
  const handleSimulateApiError = () => {
    const targetBlog = blogs.find((b) => b.blogId === simulateScenario.blogId) || blogs[0];
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

    let newEntry: ApiErrorLog;
    if (simulateScenario.scenario === '403_KEY') {
      newEntry = {
        id: `err-${Date.now()}`,
        timestamp,
        blogId: targetBlog.blogId,
        domain: targetBlog.domain,
        placeId: targetBlog.placeId,
        errorCode: 'REQUEST_DENIED',
        errorMessage: 'The provided API key does not have the Places API (New) enabled or is IP restricted.',
        httpStatus: 403,
        endpoint: `https://places.googleapis.com/v1/places/${targetBlog.placeId}?languageCode=it`,
        solution: 'Verifica l\'abilitazione di Places API (New) in Google Cloud Console e le restrizioni per indirizzo IP del server.',
        rawPayload: JSON.stringify({
          error: {
            code: 403,
            message: 'API Key IP restrictions do not permit this server request.',
            status: 'PERMISSION_DENIED',
          },
        }, null, 2),
      };
    } else if (simulateScenario.scenario === '429_QUOTA') {
      newEntry = {
        id: `err-${Date.now()}`,
        timestamp,
        blogId: targetBlog.blogId,
        domain: targetBlog.domain,
        placeId: targetBlog.placeId,
        errorCode: 'RESOURCE_EXHAUSTED',
        errorMessage: 'Quota exceeded for Places API requests per minute (Rate limit reached).',
        httpStatus: 429,
        endpoint: `https://places.googleapis.com/v1/places/${targetBlog.placeId}?languageCode=it`,
        solution: 'La cache di backup locale Stale-While-Error è intervenuta istantaneamente. Aumenta la quota QPM nella console Google Cloud.',
        rawPayload: JSON.stringify({
          error: {
            code: 429,
            message: 'Quota exceeded for metric "Places API requests".',
            status: 'RESOURCE_EXHAUSTED',
          },
        }, null, 2),
      };
    } else if (simulateScenario.scenario === '404_PLACE') {
      newEntry = {
        id: `err-${Date.now()}`,
        timestamp,
        blogId: targetBlog.blogId,
        domain: targetBlog.domain,
        placeId: targetBlog.placeId,
        errorCode: 'NOT_FOUND',
        errorMessage: 'The requested Place ID was not found on Google Maps database.',
        httpStatus: 404,
        endpoint: `https://places.googleapis.com/v1/places/${targetBlog.placeId}?languageCode=it`,
        solution: 'Verifica la correttezza del codice Place ID associato alla sede su Google Place ID Finder.',
        rawPayload: JSON.stringify({
          error: {
            code: 404,
            message: 'Place ID does not resolve to an active business profile.',
            status: 'NOT_FOUND',
          },
        }, null, 2),
      };
    } else {
      newEntry = {
        id: `err-${Date.now()}`,
        timestamp,
        blogId: targetBlog.blogId,
        domain: targetBlog.domain,
        placeId: targetBlog.placeId,
        errorCode: 'cURL 28: Operation timed out',
        errorMessage: 'Timeout di rete durante la richiesta HTTP verso Google Places (scaduti 12000 ms).',
        httpStatus: 504,
        endpoint: `https://places.googleapis.com/v1/places/${targetBlog.placeId}?languageCode=it`,
        solution: 'Timeout transitorio. Il visitatore visualizza i dati dall\'ultimo backup; WP-Cron ritenterà automaticamente.',
        rawPayload: JSON.stringify({
          wp_error: true,
          code: 'http_request_failed',
          message: 'Operation timed out after 12000 milliseconds',
        }, null, 2),
      };
    }

    onChangeErrorLogs([newEntry, ...errorLogs]);
    setShowSimulateModal(false);
  };

  const handleClearAllErrors = () => {
    if (window.confirm('Vuoi davvero svuotare tutti i log errori registrati?')) {
      onChangeErrorLogs([]);
      setExpandedErrorId(null);
    }
  };

  // Filtraggio errori
  const filteredErrorLogs = useMemo(() => {
    return errorLogs.filter((err) => {
      if (selectedSiteFilter !== 'all' && err.domain !== selectedSiteFilter) {
        return false;
      }
      if (selectedStatusFilter !== 'all') {
        if (selectedStatusFilter === '403' && err.httpStatus !== 403) return false;
        if (selectedStatusFilter === '429' && err.httpStatus !== 429) return false;
        if (selectedStatusFilter === '404' && err.httpStatus !== 404) return false;
        if (selectedStatusFilter === '504' && err.httpStatus !== 504) return false;
      }
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const matchesMsg = err.errorMessage.toLowerCase().includes(q);
        const matchesCode = err.errorCode.toLowerCase().includes(q);
        const matchesPlace = err.placeId.toLowerCase().includes(q);
        const matchesDomain = err.domain.toLowerCase().includes(q);
        if (!matchesMsg && !matchesCode && !matchesPlace && !matchesDomain) return false;
      }
      return true;
    });
  }, [errorLogs, selectedSiteFilter, selectedStatusFilter, searchQuery]);

  const count4xx = errorLogs.filter((e) => e.httpStatus >= 400 && e.httpStatus < 500).length;
  const count5xx = errorLogs.filter((e) => e.httpStatus >= 500).length;

  return (
    <div className="space-y-6">
      {/* Sub-Tabs: Panoramica Cache & Rete vs Log Errori API */}
      <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-lg max-w-md">
        <button
          type="button"
          onClick={() => setActiveSubTab('cache_network')}
          className={`flex-1 px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            activeSubTab === 'cache_network'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Panoramica Cache &amp; Rete
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('api_logs')}
          className={`flex-1 px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer flex items-center justify-center gap-2 ${
            activeSubTab === 'api_logs'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span>Log Errori API</span>
          <span className="font-mono text-xs tabular-nums text-slate-500">
            ({errorLogs.length})
          </span>
        </button>
      </div>

      {/* SCHEDA 1: Panoramica Cache & Rete */}
      {activeSubTab === 'cache_network' && (
        <div className="space-y-8">
          {/* Sezione Verifica Connessione Google Places API (v1.2) */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-blue-50 text-blue-700">
                    <Zap className="w-4 h-4" />
                  </span>
                  <h2 className="text-base font-semibold text-slate-900">
                    Verifica Connessione Google Places API
                  </h2>
                  <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    Novità v1.2
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Invia una richiesta di prova alle API di Google per convalidare l'API Key, il Place ID e visualizzare latenza e stato HTTP.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={testTargetBlogId}
                  onChange={(e) => setTestTargetBlogId(Number(e.target.value))}
                  className="text-xs px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {blogs.map((b) => (
                    <option key={b.blogId} value={b.blogId}>
                      Sito #{b.blogId}: {b.domain} ({b.siteTitle})
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => handleVerifyConnection()}
                  disabled={verifyingConnection}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 shadow-xs"
                >
                  <Zap className={`w-3.5 h-3.5 ${verifyingConnection ? 'animate-spin' : ''}`} />
                  {verifyingConnection ? 'Verifica in corso...' : 'Verifica Connessione'}
                </button>
              </div>
            </div>

            {/* Feedback Immediato Chiamata API */}
            {connectionFeedback.status === 'testing' && (
              <div className="p-4 rounded-lg bg-blue-50/70 border border-blue-200 flex items-center gap-3 text-xs text-blue-800">
                <RefreshCw className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
                <span>Invio chiamata di test all'endpoint Google Places ({connectionFeedback.placeId})...</span>
              </div>
            )}

            {connectionFeedback.status === 'success' && (
              <div className="p-5 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <div>
                      <div className="text-sm font-semibold text-slate-900 flex items-center gap-2 flex-wrap">
                        <span>Esito: Chiamata API Riuscita</span>
                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                          HTTP {connectionFeedback.httpStatus} OK
                        </span>
                        <span className="text-xs font-mono text-slate-500">
                          {connectionFeedback.latencyMs} ms
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {connectionFeedback.message}
                      </p>
                    </div>
                  </div>

                  <div className="text-xs text-slate-500 font-mono">
                    Test effettuato alle {connectionFeedback.timestamp}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-3 border-t border-emerald-200/70 text-xs">
                  <div>
                    <span className="text-slate-500 block">Sede Verificata:</span>
                    <strong className="text-slate-900 font-semibold truncate block">
                      {connectionFeedback.placeName}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Google Place ID:</span>
                    <code className="text-[11px] font-mono text-slate-700 truncate block">
                      {connectionFeedback.placeId}
                    </code>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Valutazione Ricevuta:</span>
                    <span className="text-slate-900 font-semibold">
                      {connectionFeedback.rating} ★ ({connectionFeedback.totalReviews} recensioni)
                    </span>
                  </div>
                  <div className="flex items-end justify-start sm:justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setConnectionFeedback((prev) => ({
                          ...prev,
                          showRaw: !prev.showRaw,
                        }))
                      }
                      className="text-xs text-blue-700 hover:text-blue-900 font-medium underline cursor-pointer"
                    >
                      {connectionFeedback.showRaw ? 'Nascondi payload JSON' : 'Mostra payload JSON'}
                    </button>
                  </div>
                </div>

                {connectionFeedback.showRaw && connectionFeedback.rawPayload && (
                  <pre className="mt-2 p-3 bg-slate-900 text-emerald-400 font-mono text-[11px] rounded-lg overflow-x-auto">
                    {connectionFeedback.rawPayload}
                  </pre>
                )}
              </div>
            )}
          </section>

          {/* Sezione 1: Meccanismo di Cache Mensile (30 Giorni + WP-Cron + Backup Stale) */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Motore di Cache Mensile &amp; Protezione Traffico API
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Zero richieste esterne durante la navigazione dei visitatori: lettura istantanea da database WordPress e rinnovo mensile pianificato.
                </p>
              </div>
              <div className="text-xs font-mono text-slate-600 tabular-nums">
                TTL: {config.cacheDays} giorni ({ttlSeconds.toLocaleString('it-IT')} s)
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              <div className="p-6 space-y-2">
                <div className="text-xs text-slate-500 font-medium">
                  01. Lettura Visitatore (Cache Hit)
                </div>
                <div className="text-xl font-bold text-slate-900 tabular-nums">
                  0 chiamate HTTP esterne
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Ogni visita legge il transient{' '}
                  <code className="text-slate-800">_transient_rsw_g_rev_*</code> salvato localmente per{' '}
                  <span className="tabular-nums font-medium">{config.cacheDays} * DAY_IN_SECONDS</span>. Nessun rallentamento del TTFB.
                </p>
              </div>

              <div className="p-6 space-y-2">
                <div className="text-xs text-slate-500 font-medium">
                  02. Rinnovo Automatico Mensile
                </div>
                <div className="text-xl font-bold text-slate-900">
                  WP-Cron Asincrono
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  L’intervallo registrato{' '}
                  <code className="text-slate-800">rswstudio_monthly</code> esegue l’hook{' '}
                  <code className="text-slate-800">rswstudio_recensioni_monthly_sync</code> una volta al mese in background.
                </p>
              </div>

              <div className="p-6 space-y-2">
                <div className="text-xs text-slate-500 font-medium">
                  03. Continuità Stale-While-Error
                </div>
                <div className="text-xl font-bold text-slate-900">
                  Backup Anti-Timeout
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Se Google Places API restituisce un errore temporaneo o quota esaurita al rinnovo mensile, il plugin mantiene le recensioni in backup per altre 6 ore senza mostrare blocchi vuoti.
                </p>
              </div>
            </div>
          </section>

          {/* Sezione 2: Simulatore Network Admin WordPress Multisite */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Simulatore Gestione WordPress Multisite Network
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Riproduce il pannello <code className="text-slate-800">Impostazioni Rete &rsaquo; RSW Recensioni Network</code> con iterazione <code className="text-slate-800">switch_to_blog()</code> su tutti i siti.
                </p>
              </div>

              <button
                type="button"
                onClick={handleSyncEntireNetwork}
                disabled={syncingNetwork}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingNetwork ? 'animate-spin' : ''}`} />
                {syncingNetwork
                  ? 'Sincronizzazione in corso...'
                  : 'Sincronizza Tutti i Siti del Network'}
              </button>
            </div>

            {/* Opzioni di Politica Multisite */}
            <div className="px-6 py-4 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center gap-8 text-xs text-slate-700">
              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.multisiteSharedApiKey}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      multisiteSharedApiKey: e.target.checked,
                    })
                  }
                  className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 cursor-pointer"
                />
                <span>Condividi API Key Google a livello di Network Multisite</span>
              </label>

              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.multisiteAllowSiteOverride}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      multisiteAllowSiteOverride: e.target.checked,
                    })
                  }
                  className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 cursor-pointer"
                />
                <span>Consenti override API Key per singolo sottosito</span>
              </label>
            </div>

            {/* Tabella Sottositi Multisite */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600 bg-slate-50/40">
                    <th className="py-3 px-6">Blog ID &amp; Dominio</th>
                    <th className="py-3 px-4">Google Place ID Sede</th>
                    <th className="py-3 px-4">Origine API Key</th>
                    <th className="py-3 px-4 text-right">Media &amp; Cache</th>
                    <th className="py-3 px-4">Scadenza Mensile</th>
                    <th className="py-3 px-4">Stato Cache</th>
                    <th className="py-3 px-6 text-right">Azione</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {blogs.map((blog) => (
                    <tr key={blog.blogId} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-6">
                        <div className="font-semibold text-slate-900">
                          <span className="font-mono text-slate-400 mr-2 tabular-nums">
                            #{blog.blogId}
                          </span>
                          {blog.siteTitle}
                        </div>
                        <div className="text-slate-500 font-mono mt-0.5">{blog.domain}</div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-700">
                        {blog.placeId}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        {blog.usesNetworkApiKey && config.multisiteSharedApiKey
                          ? 'Ereditata da Network'
                          : 'Chiave dedicata sito'}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums text-slate-700">
                        <span className="font-semibold text-slate-900">
                          {blog.aggregateRating.toFixed(1)} ★
                        </span>{' '}
                        · {blog.cachedReviewsCount} in cache
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {blog.cacheExpiresAt}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {blog.cacheStatus === 'valid' && (
                          <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            Valida (30g)
                          </span>
                        )}
                        {blog.cacheStatus === 'expired' && (
                          <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            Scaduta — In coda Cron
                          </span>
                        )}
                        {blog.cacheStatus === 'refreshing' && (
                          <span className="inline-flex items-center gap-1.5 text-blue-700 font-medium">
                            <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                            Aggiornamento...
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap space-x-3">
                        <button
                          type="button"
                          onClick={() => {
                            setTestTargetBlogId(blog.blogId);
                            handleVerifyConnection(blog.blogId);
                          }}
                          className="text-xs font-semibold text-slate-700 hover:text-blue-700 cursor-pointer"
                        >
                          Verifica API
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRefreshSingleBlog(blog.blogId)}
                          disabled={blog.cacheStatus === 'refreshing'}
                          className="text-xs font-semibold text-blue-700 hover:text-blue-900 disabled:opacity-40 cursor-pointer"
                        >
                          Aggiorna ora
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Form aggiunta nuovo sottosito */}
            <form
              onSubmit={handleAddSubsite}
              className="px-6 py-5 border-t border-slate-200 bg-slate-50/50 flex flex-col md:flex-row md:items-end gap-4"
            >
              <div className="flex-1 space-y-1">
                <label htmlFor="new-subdomain" className="block text-xs font-medium text-slate-700">
                  Simula nuovo sottosito Multisite (hook wp_initialize_site)
                </label>
                <div className="flex items-center">
                  <input
                    id="new-subdomain"
                    type="text"
                    value={newSubdomain}
                    onChange={(e) => setNewSubdomain(e.target.value)}
                    placeholder="firenze"
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-l-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <span className="px-3 py-2 text-xs font-mono bg-slate-100 border border-l-0 border-slate-300 rounded-r-lg text-slate-500 whitespace-nowrap">
                    .rswstudio.it
                  </span>
                </div>
              </div>

              <div className="flex-1 space-y-1">
                <label htmlFor="new-site-title" className="block text-xs font-medium text-slate-700">
                  Nome Sottosito / Filiale
                </label>
                <input
                  id="new-site-title"
                  type="text"
                  value={newSiteTitle}
                  onChange={(e) => setNewSiteTitle(e.target.value)}
                  placeholder="RSW Studio — Sede Firenze"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="flex-1 space-y-1">
                <label htmlFor="new-place-id" className="block text-xs font-medium text-slate-700">
                  Google Place ID Filiale
                </label>
                <input
                  id="new-place-id"
                  type="text"
                  value={newPlaceId}
                  onChange={(e) => setNewPlaceId(e.target.value)}
                  placeholder="ChIJrdbSgKZWKhMRAyrH7xd51ZM"
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Aggiungi Sito al Network
              </button>
            </form>
          </section>
        </div>
      )}

      {/* SCHEDA 2: Log Errori API (Richiesta Versione 1.1) */}
      {activeSubTab === 'api_logs' && (
        <div className="space-y-6">
          {/* Header con azioni diagnostiche e simulazione */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                  <span>Monitoraggio Diagnostico</span>
                  <span aria-hidden="true">·</span>
                  <span>Versione 1.1</span>
                  <span aria-hidden="true">·</span>
                  <span>Opzione wp_options: rswstudio_recensioni_api_errors</span>
                </div>
                <h2 className="text-base font-semibold text-slate-900">
                  Log Errori API Google &amp; Tentativi Falliti di Connessione
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Registra ogni risposta non-200 da Google Places API (New v1 e Legacy), codici di errore HTTP, payload grezzi e diagnosi guidate per gli amministratori.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleRunDiagnostic}
                  disabled={diagnosticResult.status === 'testing'}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  <Activity className={`w-3.5 h-3.5 ${diagnosticResult.status === 'testing' ? 'animate-spin text-blue-600' : 'text-slate-600'}`} />
                  Test Connessione API
                </button>

                <button
                  type="button"
                  onClick={() => setShowSimulateModal(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  Simula Tentativo Fallito
                </button>

                {errorLogs.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllErrors}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Svuota Log
                  </button>
                )}
              </div>
            </div>

            {/* Banner feedback diagnostica in tempo reale */}
            {diagnosticResult.status !== 'idle' && (
              <div
                className={`mt-4 p-3.5 rounded-lg text-xs flex items-center justify-between gap-3 ${
                  diagnosticResult.status === 'success'
                    ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                    : 'bg-blue-50 text-blue-900 border border-blue-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  {diagnosticResult.status === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <RefreshCw className="w-4 h-4 text-blue-600 animate-spin shrink-0" />
                  )}
                  <span>{diagnosticResult.message}</span>
                </div>
                {diagnosticResult.latencyMs && (
                  <span className="font-mono font-semibold tabular-nums text-emerald-800 shrink-0">
                    Latenza: {diagnosticResult.latencyMs} ms
                  </span>
                )}
              </div>
            )}

            {/* Metriche sintetiche Log */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-5">
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                <div className="text-xs text-slate-500">Errori Registrati</div>
                <div className="text-xl font-bold font-mono text-slate-900 tabular-nums">
                  {errorLogs.length}
                </div>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                <div className="text-xs text-slate-500">Errori Client / Quota (4xx)</div>
                <div className="text-xl font-bold font-mono text-amber-700 tabular-nums">
                  {count4xx}
                </div>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                <div className="text-xs text-slate-500">Errori Server / Rete (5xx)</div>
                <div className="text-xl font-bold font-mono text-rose-700 tabular-nums">
                  {count5xx}
                </div>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                <div className="text-xs text-slate-500">Continuità Stale-While-Error</div>
                <div className="text-xl font-bold text-emerald-700">
                  100% Attiva
                </div>
              </div>
            </div>
          </section>

          {/* Modal / Card Simulatore Errore */}
          {showSimulateModal && (
            <div className="bg-white border-2 border-blue-600 rounded-xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-blue-700" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Simulatore di Tentativi Falliti con le API di Google
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSimulateModal(false)}
                  className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Chiudi
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="sim-blog-select" className="block text-xs font-medium text-slate-700">
                    Seleziona Sottosito Multisite
                  </label>
                  <select
                    id="sim-blog-select"
                    value={simulateScenario.blogId}
                    onChange={(e) =>
                      setSimulateScenario({ ...simulateScenario, blogId: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {blogs.map((b) => (
                      <option key={b.blogId} value={b.blogId}>
                        Blog #{b.blogId}: {b.domain} ({b.siteTitle})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="sim-scenario-select" className="block text-xs font-medium text-slate-700">
                    Seleziona Scenario Errore API
                  </label>
                  <select
                    id="sim-scenario-select"
                    value={simulateScenario.scenario}
                    onChange={(e) =>
                      setSimulateScenario({
                        ...simulateScenario,
                        scenario: e.target.value as any,
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="403_KEY">HTTP 403: REQUEST_DENIED (API Key non abilitata o IP bloccato)</option>
                    <option value="429_QUOTA">HTTP 429: RESOURCE_EXHAUSTED (Quota richieste al minuto superata)</option>
                    <option value="404_PLACE">HTTP 404: NOT_FOUND (Place ID non esistente su Google Maps)</option>
                    <option value="504_TIMEOUT">HTTP 504: cURL 28 Timeout (Connessione scaduta dopo 12s)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <p className="text-xs text-slate-500">
                  L'errore verrà salvato nel registro e testerà la risposta automatica di backup locale del plugin.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSimulateModal(false)}
                    className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Annulla
                  </button>
                  <button
                    type="button"
                    onClick={handleSimulateApiError}
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
                  >
                    Esegui Simulazione Errore
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Barra Filtri e Ricerca */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-500 font-medium">Sito:</span>
                <select
                  value={selectedSiteFilter}
                  onChange={(e) => setSelectedSiteFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="all">Tutti i sottositi</option>
                  {blogs.map((b) => (
                    <option key={b.blogId} value={b.domain}>
                      {b.domain} (#{b.blogId})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-500 font-medium">Stato HTTP:</span>
                <select
                  value={selectedStatusFilter}
                  onChange={(e) => setSelectedStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="all">Tutti gli stati</option>
                  <option value="403">403 (Autenticazione / IP)</option>
                  <option value="429">429 (Quota / Rate Limit)</option>
                  <option value="404">404 (Place ID Invalido)</option>
                  <option value="504">504 (Timeout Rete)</option>
                </select>
              </div>
            </div>

            <div className="relative min-w-[240px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cerca errore, Place ID o codice..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          {/* Tabella Registro Errori */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {filteredErrorLogs.length === 0 ? (
              <div className="py-16 px-6 text-center">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Nessun tentativo fallito presente
                </h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Tutte le richieste a Google Places API sono state elaborate con successo o il registro log è stato svuotato.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSiteFilter('all');
                    setSelectedStatusFilter('all');
                    setSearchQuery('');
                  }}
                  className="mt-3 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  Reimposta filtri
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600 bg-slate-50/50">
                      <th className="py-3 px-5">Data e Ora</th>
                      <th className="py-3 px-4">Sottosito / Dominio</th>
                      <th className="py-3 px-4">Place ID</th>
                      <th className="py-3 px-4">Stato HTTP &amp; Codice</th>
                      <th className="py-3 px-4">Messaggio Errore Google</th>
                      <th className="py-3 px-5 text-right">Diagnosi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {filteredErrorLogs.map((err) => {
                      const isExpanded = expandedErrorId === err.id;
                      const is4xx = err.httpStatus >= 400 && err.httpStatus < 500;

                      return (
                        <React.Fragment key={err.id}>
                          <tr className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3.5 px-5 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                              {err.timestamp}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span className="font-semibold text-slate-900">{err.domain}</span>
                              <span className="text-slate-400 font-mono ml-1.5 tabular-nums">
                                (Blog #{err.blogId})
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-mono text-slate-700 max-w-[160px] truncate" title={err.placeId}>
                              {err.placeId}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span
                                className={`font-mono font-semibold ${
                                  err.httpStatus === 429
                                    ? 'text-amber-700'
                                    : is4xx
                                    ? 'text-rose-700'
                                    : 'text-purple-700'
                                }`}
                              >
                                {err.httpStatus} · {err.errorCode}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-slate-700 max-w-xs truncate" title={err.errorMessage}>
                              {err.errorMessage}
                            </td>
                            <td className="py-3.5 px-5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setExpandedErrorId(isExpanded ? null : err.id)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
                              >
                                <span>{isExpanded ? 'Chiudi' : 'Dettagli'}</span>
                                {isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </td>
                          </tr>

                          {/* Pannello Dettaglio Espandibile */}
                          {isExpanded && (
                            <tr className="bg-slate-50/90 border-b border-slate-200">
                              <td colSpan={6} className="p-5 space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                  <div className="space-y-2">
                                    <div className="text-xs font-semibold text-slate-900">
                                      Endpoint Interrogato
                                    </div>
                                    <code className="block p-2.5 rounded-lg bg-white border border-slate-200 text-xs font-mono text-slate-700 break-all">
                                      {err.endpoint}
                                    </code>

                                    <div className="text-xs font-semibold text-slate-900 pt-1">
                                      Diagnosi &amp; Soluzione Consigliata (WordPress v1.1)
                                    </div>
                                    <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200/80 text-xs text-amber-900 leading-relaxed">
                                      {err.solution || 'Verifica la chiave API in Impostazioni > RSW Recensioni o nella Google Cloud Console.'}
                                    </div>
                                  </div>

                                  <div className="space-y-2">
                                    <div className="text-xs font-semibold text-slate-900">
                                      Payload Risposta Grezza da Google
                                    </div>
                                    <pre className="p-3 rounded-lg bg-slate-900 text-slate-200 font-mono text-xs overflow-x-auto max-h-48 leading-relaxed">
                                      <code>{err.rawPayload || '{}'}</code>
                                    </pre>
                                  </div>
                                </div>

                                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-xs text-emerald-900">
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                  <span>
                                    <strong>Comportamento Stale-While-Error attivo:</strong> Le visite pubbliche al sito non hanno subito interruzioni né schermate vuote. Il plugin ha erogato la cache locale persistente di backup per 6 ore.
                                  </span>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Sezione Note Tecniche Integrazione WordPress */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 text-xs space-y-2">
            <h4 className="font-semibold text-slate-900 flex items-center gap-2">
              <Server className="w-4 h-4 text-blue-700" />
              Integrazione WordPress &amp; Multisite dei Log Errori API
            </h4>
            <p className="text-slate-600 leading-relaxed">
              Il plugin registra automaticamente ciascun errore in{' '}
              <code className="text-slate-800">update_option('rswstudio_recensioni_api_errors', $errors, false)</code> senza gravare sull'autoload del database.
              Su installazioni WordPress Multisite, una copia aggregata è sincronizzata su{' '}
              <code className="text-slate-800">update_site_option('rswstudio_recensioni_network_api_errors', $net_errors)</code> permettendo al Super Admin di monitorare tutti i sottositi del network da un'unica schermata.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
