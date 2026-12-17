import { Moon, Play, RotateCcw, Sun } from 'lucide-react';
import {
  formatBytes,
  LANGUAGES,
  type MinifyOptions,
  type MinifyResult,
  type SupportedLanguage,
} from '../lib/minifiers';

interface OptionsBarProps {
  language: SupportedLanguage;
  onSelectLanguage: (lang: SupportedLanguage) => void;
  options: MinifyOptions;
  onChangeOptions: (next: MinifyOptions) => void;
  autoMinify: boolean;
  onToggleAutoMinify: () => void;
  onManualMinify: () => void;
  onLoadSample: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  result: MinifyResult;
  gzipBytes: number | null;
}

export function OptionsBar({
  language,
  onSelectLanguage,
  options,
  onChangeOptions,
  autoMinify,
  onToggleAutoMinify,
  onManualMinify,
  onLoadSample,
  theme,
  onToggleTheme,
  result,
  gzipBytes,
}: OptionsBarProps) {
  const toggle = (key: keyof MinifyOptions) => {
    onChangeOptions({
      ...options,
      [key]: !options[key],
    });
  };

  return (
    <section className="space-y-4">
      {/* Primary Toolbar Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Target code language"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900"
        >
          {LANGUAGES.map((lang) => {
            const active = lang.id === language;
            return (
              <button
                key={lang.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectLanguage(lang.id)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {lang.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Load Sample</span>
          </button>

          <button
            type="button"
            onClick={onToggleAutoMinify}
            aria-pressed={autoMinify}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
              autoMinify
                ? 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/70 dark:bg-blue-950/60 dark:text-blue-300'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <span>Auto-Minify: {autoMinify ? 'On' : 'Off'}</span>
          </button>

          {!autoMinify && (
            <button
              type="button"
              onClick={onManualMinify}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Minify Now</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-700 transition-colors duration-150 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Contextual Options & Quantitative Metrics Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900 lg:flex-row lg:items-center lg:justify-between">
        {/* Language-specific options */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-700 dark:text-slate-300">
          {(language === 'javascript' || language === 'css') && (
            <label className="inline-flex cursor-pointer items-center gap-2 select-none">
              <input
                type="checkbox"
                checked={options.preserveLicenseComments}
                onChange={() => toggle('preserveLicenseComments')}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
              />
              <span>Keep /*! license */ comments</span>
            </label>
          )}

          {language === 'javascript' && (
            <>
              <label className="inline-flex cursor-pointer items-center gap-2 select-none">
                <input
                  type="checkbox"
                  checked={options.dropConsole}
                  onChange={() => toggle('dropConsole')}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
                />
                <span>Strip console.* calls</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 select-none">
                <input
                  type="checkbox"
                  checked={options.dropDebugger}
                  onChange={() => toggle('dropDebugger')}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
                />
                <span>Strip debugger</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 select-none">
                <input
                  type="checkbox"
                  checked={options.preserveNewlines}
                  onChange={() => toggle('preserveNewlines')}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
                />
                <span>Keep line breaks</span>
              </label>
            </>
          )}

          {language === 'css' && (
            <>
              <label className="inline-flex cursor-pointer items-center gap-2 select-none">
                <input
                  type="checkbox"
                  checked={options.shortenHex}
                  onChange={() => toggle('shortenHex')}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
                />
                <span>Shorten hex (#ffffff to #fff)</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 select-none">
                <input
                  type="checkbox"
                  checked={options.stripZeroUnits}
                  onChange={() => toggle('stripZeroUnits')}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
                />
                <span>Strip 0px units</span>
              </label>
            </>
          )}

          {language === 'html' && (
            <>
              <label className="inline-flex cursor-pointer items-center gap-2 select-none">
                <input
                  type="checkbox"
                  checked={options.minifyInlineAssets}
                  onChange={() => toggle('minifyInlineAssets')}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
                />
                <span>Minify inline CSS &amp; JS</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 select-none">
                <input
                  type="checkbox"
                  checked={options.collapseBooleanAttributes}
                  onChange={() => toggle('collapseBooleanAttributes')}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
                />
                <span>Collapse boolean attributes</span>
              </label>
            </>
          )}

          {language === 'json' && (
            <>
              <label className="inline-flex cursor-pointer items-center gap-2 select-none">
                <input
                  type="checkbox"
                  checked={options.stripJsonComments}
                  onChange={() => toggle('stripJsonComments')}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
                />
                <span>Allow JSONC comments &amp; trailing commas</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 select-none">
                <input
                  type="checkbox"
                  checked={options.sortJsonKeys}
                  onChange={() => toggle('sortJsonKeys')}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
                />
                <span>Sort object keys A–Z</span>
              </label>
            </>
          )}

          {language === 'svg' && (
            <>
              <label className="inline-flex cursor-pointer items-center gap-2 select-none">
                <input
                  type="checkbox"
                  checked={options.stripSvgMetadata}
                  onChange={() => toggle('stripSvgMetadata')}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
                />
                <span>Remove editor metadata</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 select-none">
                <input
                  type="checkbox"
                  checked={options.roundSvgDecimals}
                  onChange={() => toggle('roundSvgDecimals')}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
                />
                <span>Round coordinates ({options.svgPrecision} decimals)</span>
              </label>
            </>
          )}

          {language === 'sql' && (
            <label className="inline-flex cursor-pointer items-center gap-2 select-none">
              <input
                type="checkbox"
                checked={options.uppercaseSqlKeywords}
                onChange={() => toggle('uppercaseSqlKeywords')}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 dark:border-slate-700 dark:bg-slate-800"
              />
              <span>Uppercase SQL keywords</span>
            </label>
          )}
        </div>

        {/* Unboxed Tabular Metrics */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-600 tabular-nums lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5 dark:border-slate-800 dark:text-slate-400">
          <div>
            <span className="text-slate-500 dark:text-slate-400">Original </span>
            <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
              {formatBytes(result.originalBytes)}
            </span>
          </div>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">/</span>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Minified </span>
            <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
              {formatBytes(result.minifiedBytes)}
            </span>
          </div>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">/</span>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Saved </span>
            <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
              {formatBytes(result.savedBytes)} ({result.reductionPercent.toFixed(1)}%)
            </span>
          </div>
          {gzipBytes !== null && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">/</span>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Gzip </span>
                <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                  {formatBytes(gzipBytes)}
                </span>
              </div>
            </>
          )}
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">/</span>
          <div>
            <span className="font-mono text-slate-500 dark:text-slate-400">
              {result.durationMs.toFixed(1)} ms
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
