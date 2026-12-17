import React, { useState } from 'react';
import { Check, Copy, X, Code2 } from 'lucide-react';

interface EmbedWidgetModalProps {
  open: boolean;
  onClose: () => void;
}

export const EmbedWidgetModal: React.FC<EmbedWidgetModalProps> = ({ open, onClose }) => {
  const [embedTheme, setEmbedTheme] = useState<'light' | 'dark'>('light');
  const [compactMode, setCompactMode] = useState(true);
  const [heightPx, setHeightPx] = useState(580);
  const [copiedType, setCopiedType] = useState<'iframe' | 'react' | null>(null);

  if (!open) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://your-domain.com';
  const embedSrc = `${origin}/tools/file-converter?embed=1&theme=${embedTheme}&compact=${compactMode ? '1' : '0'}`;

  const iframeSnippet = `<iframe
  src="${embedSrc}"
  title="Aivora File Studio"
  width="100%"
  height="${heightPx}"
  style="border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;"
  loading="lazy"
></iframe>`;

  const reactSnippet = `export function FileConverterEmbed() {
  return (
    <iframe
      src="${embedSrc}"
      title="Aivora File Studio"
      className="w-full rounded-2xl border border-slate-200"
      style={{ height: ${heightPx} }}
      loading="lazy"
    />
  );
}`;

  const handleCopy = async (text: string, type: 'iframe' | 'react') => {
    await navigator.clipboard.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Code2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Embed Converter on Your Website
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close embed modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Host this app or embed it directly inside any existing site using the snippet below. When loaded with{' '}
            <code className="text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">?embed=1</code>, the navigation chrome hides automatically so only the converter canvas appears.
          </p>

          {/* Config controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300 block">
                Widget Theme
              </span>
              <select
                value={embedTheme}
                onChange={(e) => setEmbedTheme(e.target.value as 'light' | 'dark')}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="light">Light Canvas</option>
                <option value="dark">Dark Slate</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300 block">
                Layout Density
              </span>
              <select
                value={compactMode ? 'compact' : 'full'}
                onChange={(e) => setCompactMode(e.target.value === 'compact')}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="compact">Compact Drop Widget</option>
                <option value="full">Full Converter + Matrix</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300 block">
                Height (px)
              </span>
              <input
                type="number"
                min={420}
                max={1200}
                step={20}
                value={heightPx}
                onChange={(e) => setHeightPx(Number(e.target.value) || 580)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          {/* HTML Iframe Snippet */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                HTML Embed Code
              </span>
              <button
                type="button"
                onClick={() => handleCopy(iframeSnippet, 'iframe')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                {copiedType === 'iframe' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy HTML</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-4 rounded-xl bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
              {iframeSnippet}
            </pre>
          </div>

          {/* React Snippet */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                React / Next.js Component
              </span>
              <button
                type="button"
                onClick={() => handleCopy(reactSnippet, 'react')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                {copiedType === 'react' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy JSX</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-4 rounded-xl bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
              {reactSnippet}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
