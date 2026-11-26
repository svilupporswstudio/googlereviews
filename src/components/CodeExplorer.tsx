import React, { useState } from 'react';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import { PluginConfig, PluginFile, SchemaBusinessType } from '../types/plugin';

interface CodeExplorerProps {
  files: PluginFile[];
  config: PluginConfig;
  onChangeConfig: (next: PluginConfig) => void;
  onDownloadZip: () => void;
  isDownloading: boolean;
}

export const CodeExplorer: React.FC<CodeExplorerProps> = ({
  files,
  config,
  onChangeConfig,
  onDownloadZip,
  isDownloading,
}) => {
  const [selectedPath, setSelectedPath] = useState<string>(files[0]?.path || '');
  const [copiedFile, setCopiedFile] = useState(false);

  const activeFile = files.find((f) => f.path === selectedPath) || files[0];

  const handleCopyFile = async () => {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopiedFile(true);
    setTimeout(() => setCopiedFile(false), 1800);
  };

  const totalBytes = files.reduce((acc, f) => acc + new Blob([f.content]).size, 0);

  return (
    <div className="space-y-8">
      {/* Barra Configurazione Predefinita che aggiorna il codice PHP generato */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Parametri Predefiniti del Pacchetto Plugin
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Personalizza i valori iniziali inclusi nel file ZIP di{' '}
              <code className="text-slate-800">rswstudio-recensioni</code> (modificabili in qualsiasi momento anche da WP Admin).
            </p>
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {files.length} file sorgente · {(totalBytes / 1024).toFixed(1)} KB totali
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-5">
          <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
            <label htmlFor="cfg-title" className="block text-xs font-semibold text-slate-900">
              Titolo Unico (v1.4)
            </label>
            <input
              id="cfg-title"
              type="text"
              value={config.title || ''}
              onChange={(e) =>
                onChangeConfig({ ...config, title: e.target.value })
              }
              placeholder="Cosa dicono i nostri clienti"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 font-medium"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cfg-biz-name" className="block text-xs font-medium text-slate-700">
              Nome Attività
            </label>
            <input
              id="cfg-biz-name"
              type="text"
              value={config.businessName}
              onChange={(e) =>
                onChangeConfig({ ...config, businessName: e.target.value })
              }
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cfg-place-id" className="block text-xs font-medium text-slate-700">
              Google Place ID Predefinito
            </label>
            <input
              id="cfg-place-id"
              type="text"
              value={config.defaultPlaceId}
              onChange={(e) =>
                onChangeConfig({ ...config, defaultPlaceId: e.target.value })
              }
              placeholder="ChIJ..."
              className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cfg-schema-type" className="block text-xs font-medium text-slate-700">
              Entità SEO Schema.org
            </label>
            <select
              id="cfg-schema-type"
              value={config.businessType}
              onChange={(e) =>
                onChangeConfig({
                  ...config,
                  businessType: e.target.value as SchemaBusinessType,
                })
              }
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="LocalBusiness">LocalBusiness</option>
              <option value="ProfessionalService">ProfessionalService</option>
              <option value="Store">Store</option>
              <option value="Organization">Organization</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cfg-cache-days" className="block text-xs font-medium text-slate-700">
              Durata Cache (Giorni)
            </label>
            <input
              id="cfg-cache-days"
              type="number"
              min={1}
              max={90}
              value={config.cacheDays}
              onChange={(e) =>
                onChangeConfig({
                  ...config,
                  cacheDays: Math.max(1, Math.min(90, Number(e.target.value) || 30)),
                })
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>
      </section>

      {/* Esploratore Codice Sorgente */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900">
              Struttura rswstudio-recensioni/
            </span>
            <button
              type="button"
              onClick={onDownloadZip}
              disabled={isDownloading}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              {isDownloading ? 'Creazione...' : 'Scarica .zip'}
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {files.map((file) => {
              const isSelected = file.path === activeFile?.path;
              const sizeKb = (new Blob([file.content]).size / 1024).toFixed(1);
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`w-full text-left px-5 py-3 transition-colors flex items-start justify-between gap-3 cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50/70 text-blue-950'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <FileCode2
                        className={`w-4 h-4 shrink-0 ${
                          isSelected ? 'text-blue-700' : 'text-slate-400'
                        }`}
                      />
                      <span className="text-xs font-mono font-medium truncate">
                        {file.filename}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                      {file.description}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                    {sizeKb} KB
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Visualizzatore Codice */}
        <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden text-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-800 bg-slate-950/60">
            <div className="min-w-0">
              <div className="text-xs font-mono font-semibold text-white truncate">
                {activeFile?.path}
              </div>
              <p className="text-xs text-slate-400 mt-0.5 truncate">
                {activeFile?.description}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyFile}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedFile ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  Codice copiato
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copia file
                </>
              )}
            </button>
          </div>

          <pre className="p-5 text-xs font-mono leading-relaxed overflow-x-auto max-h-[640px] overflow-y-auto text-slate-200">
            <code>{activeFile?.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
};
