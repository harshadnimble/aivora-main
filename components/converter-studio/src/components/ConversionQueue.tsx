import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Download,
  Trash2,
  SlidersHorizontal,
  Play,
  Archive,
  Disc,
  Eye,
  X,
  FileImage,
  FileText,
  Database,
  Subtitles,
  Music,
  Palette,
  FolderArchive,
} from 'lucide-react';
import { ConversionOptions, FileCategory, QueuedFile, formatBytes } from '../lib/converter/types';

interface ConversionQueueProps {
  files: QueuedFile[];
  options: ConversionOptions;
  onOptionsChange: (next: ConversionOptions) => void;
  onTargetChange: (id: string, targetExt: string) => void;
  onConvertOne: (id: string) => void;
  onConvertAll: () => void;
  onOpenDonutForFile: (id: string) => void;
  onRemoveFile: (id: string) => void;
  onClearAll: () => void;
  onDownloadZipBundle: () => void;
  isBundling: boolean;
}

function CategoryIcon({ category }: { category: FileCategory }) {
  switch (category) {
    case 'image':
      return <FileImage className="w-4 h-4 text-slate-500 dark:text-slate-400" />;
    case 'document':
      return <FileText className="w-4 h-4 text-slate-500 dark:text-slate-400" />;
    case 'data':
      return <Database className="w-4 h-4 text-slate-500 dark:text-slate-400" />;
    case 'subtitle':
      return <Subtitles className="w-4 h-4 text-slate-500 dark:text-slate-400" />;
    case 'audio':
      return <Music className="w-4 h-4 text-slate-500 dark:text-slate-400" />;
    case 'palette':
      return <Palette className="w-4 h-4 text-slate-500 dark:text-slate-400" />;
    default:
      return <FolderArchive className="w-4 h-4 text-slate-500 dark:text-slate-400" />;
  }
}

export const ConversionQueue: React.FC<ConversionQueueProps> = ({
  files,
  options,
  onOptionsChange,
  onTargetChange,
  onConvertOne,
  onConvertAll,
  onOpenDonutForFile,
  onRemoveFile,
  onClearAll,
  onDownloadZipBundle,
  isBundling,
}) => {
  const [showSettings, setShowSettings] = useState(false);
  const [previewItem, setPreviewItem] = useState<{
    name: string;
    mime: string;
    url: string;
    textPreview?: string;
  } | null>(null);

  if (files.length === 0) {
    return null;
  }

  const completedCount = files.filter((f) => f.status === 'done').length;
  const pendingCount = files.filter((f) => f.status === 'idle' || f.status === 'error').length;

  const openPreview = async (item: QueuedFile) => {
    if (!item.resultBlob || !item.resultUrl || !item.resultName) return;
    const mime = item.resultBlob.type;
    let textPreview: string | undefined;
    if (
      mime.startsWith('text/') ||
      mime.includes('json') ||
      mime.includes('xml') ||
      mime.includes('yaml') ||
      mime.includes('toml') ||
      mime.includes('sql') ||
      mime.includes('rtf') ||
      mime.includes('subrip')
    ) {
      const raw = await item.resultBlob.text();
      textPreview = raw.slice(0, 14000);
    }
    setPreviewItem({
      name: item.resultName,
      mime,
      url: item.resultUrl,
      textPreview,
    });
  };

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Conversion Queue
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {files.length} {files.length === 1 ? 'file' : 'files'} · {completedCount} converted
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              showSettings
                ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Options</span>
          </button>

          {pendingCount > 0 && (
            <button
              type="button"
              onClick={onConvertAll}
              className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Convert All</span>
            </button>
          )}

          {completedCount > 0 && (
            <button
              type="button"
              onClick={onDownloadZipBundle}
              disabled={isBundling}
              className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>{isBundling ? 'Bundling...' : 'Download All (.zip)'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClearAll}
            className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Collapsible Conversion Options */}
      {showSettings && (
        <div className="px-5 py-4 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {files.some((f) => f.category === 'image') && <>
          <label className="block space-y-1.5">
            <span className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
              <span>Image Quality (JPG / WEBP)</span>
              <span className="font-mono tabular-nums text-slate-500">{options.quality}%</span>
            </span>
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              value={options.quality}
              onChange={(e) => onOptionsChange({ ...options, quality: Number(e.target.value) })}
              className="w-full accent-indigo-600 cursor-pointer"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 block">
              Max Image Width
            </span>
            <select
              value={options.maxWidth}
              onChange={(e) => onOptionsChange({ ...options, maxWidth: Number(e.target.value) })}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200"
            >
              <option value={0}>Original dimensions</option>
              <option value={1920}>1920 px (HD)</option>
              <option value={1280}>1280 px (Web)</option>
              <option value={800}>800 px (Blog)</option>
              <option value={512}>512 px (Thumbnail)</option>
            </select>
          </label>
          </>}

          {files.some((f) => f.category === 'data') && <>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 block">
              CSV Delimiter
            </span>
            <select
              value={options.csvDelimiter}
              onChange={(e) =>
                onOptionsChange({ ...options, csvDelimiter: e.target.value as ',' | ';' | '\t' })
              }
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200"
            >
              <option value=",">Comma (,)</option>
              <option value=";">Semicolon (;)</option>
              <option value={'\t'}>Tab (\t)</option>
            </select>
          </label>

          <div className="flex items-end pb-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={options.prettyPrint}
                onChange={(e) => onOptionsChange({ ...options, prettyPrint: e.target.checked })}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Pretty-print JSON output</span>
            </label>
          </div>
          </>}
        </div>
      )}

      {/* Queue Rows */}
      <div className="divide-y divide-slate-200 dark:divide-slate-800">
        {files.map((item) => (
          <div
            key={item.id}
            className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
          >
            {/* Left: File identity */}
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {item.previewUrl ? (
                <img
                  src={item.previewUrl}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100 dark:bg-slate-800"
                />
              ) : (
                <div className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center shrink-0">
                  <CategoryIcon category={item.category} />
                </div>
              )}

              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                  {item.name}
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  <span className="font-mono uppercase">{item.ext || 'file'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{formatBytes(item.size)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{item.category}</span>
                  {item.detectedMime && <><span aria-hidden="true">·</span><span>{item.detectedMime}</span></>}
                  {item.imageWidth && item.imageHeight && <><span aria-hidden="true">·</span><span>{item.imageWidth} × {item.imageHeight}</span></>}
                </div>
                {item.signatureStatus === 'mismatch' && <p className="mt-1 text-xs text-red-600">File contents do not match the .{item.ext} extension.</p>}
                {!item.compatibleTargets.length && item.signatureStatus !== 'mismatch' && <p className="mt-1 text-xs text-amber-700">No supported conversion is available for this file type.</p>}
              </div>
            </div>

            {/* Center: Status */}
            <div className="flex items-center gap-3 md:w-64 shrink-0">
              {item.status === 'idle' && (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Ready to convert
                </span>
              )}
              {item.status === 'converting' && (
                <div className="flex items-center gap-2 w-full">
                  <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 transition-all duration-150"
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                  <span className="text-xs font-mono text-indigo-600 dark:text-indigo-400 tabular-nums">
                    {item.progress}%
                  </span>
                </div>
              )}
              {item.status === 'done' && (
                <div className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span className="truncate font-mono tabular-nums">
                    {item.resultSize !== undefined ? formatBytes(item.resultSize) : 'Done'}
                    {item.durationMs !== undefined ? ` · ${item.durationMs}ms` : ''}
                  </span>
                </div>
              )}
              {item.status === 'error' && (
                <div className="flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span className="truncate" title={item.error}>
                    {item.error || 'Conversion failed'}
                  </span>
                </div>
              )}
            </div>

            {/* Right: Target selector & actions */}
            <div className="flex items-center gap-2 shrink-0">
              {item.compatibleTargets.length > 0 && <button
                type="button"
                onClick={() => onOpenDonutForFile(item.id)}
                title="Open radial donut picker for this file"
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label={`Open donut menu for ${item.name}`}
              >
                <Disc className="w-4 h-4" />
              </button>}

              {item.compatibleTargets.length > 0 && <select
                value={item.selectedTarget}
                onChange={(e) => onTargetChange(item.id, e.target.value)}
                aria-label={`Target format for ${item.name}`}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-medium text-slate-900 dark:text-slate-100 cursor-pointer"
              >
                {item.compatibleTargets.map((t) => (
                  <option key={t.ext} value={t.ext}>
                    → {t.label}
                  </option>
                ))}
              </select>}

              {item.status === 'done' && item.resultUrl ? (
                <>
                  <button
                    type="button"
                    onClick={() => openPreview(item)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview</span>
                  </button>
                  <a
                    href={item.resultUrl}
                    download={item.resultName}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </a>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onConvertOne(item.id)}
                  disabled={item.status === 'converting' || item.compatibleTargets.length === 0}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {item.status === 'converting' ? 'Working...' : 'Convert'}
                </button>
              )}

              <button
                type="button"
                onClick={() => onRemoveFile(item.id)}
                aria-label={`Remove ${item.name}`}
                className="p-2 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Converted Output Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {previewItem.name}
                </div>
                <div className="text-xs font-mono text-slate-500">{previewItem.mime}</div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewItem.url}
                  download={previewItem.name}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-5 max-h-[70vh] overflow-auto bg-slate-50 dark:bg-slate-950">
              {previewItem.mime.startsWith('image/') ? (
                <img
                  src={previewItem.url}
                  alt={previewItem.name}
                  referrerPolicy="no-referrer"
                  className="max-w-full max-h-[55vh] mx-auto rounded-lg border border-slate-200 dark:border-slate-800"
                />
              ) : previewItem.mime.startsWith('audio/') ? (
                <audio controls src={previewItem.url} className="w-full" />
              ) : previewItem.mime === 'application/pdf' ? (
                <iframe
                  src={previewItem.url}
                  title={previewItem.name}
                  className="w-full h-[55vh] rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
                />
              ) : previewItem.textPreview !== undefined ? (
                <pre className="text-xs font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words leading-relaxed">
                  {previewItem.textPreview}
                </pre>
              ) : (
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Binary archive ready for download.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
