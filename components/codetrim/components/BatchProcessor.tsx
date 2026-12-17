import React, { useRef, useState } from 'react';
import { Download, FilePlus2, FolderUp, Trash2 } from 'lucide-react';
import {
  detectLanguageFromContent,
  detectLanguageFromFilename,
  formatBytes,
  LANGUAGES,
  minifyCode,
  type MinifyOptions,
  type MinifyResult,
  type SupportedLanguage,
} from '../lib/minifiers';

export interface BatchItem {
  id: string;
  filename: string;
  language: SupportedLanguage;
  source: string;
  result: MinifyResult;
}

interface BatchProcessorProps {
  options: MinifyOptions;
  onInspectInEditor: (source: string, language: SupportedLanguage) => void;
}

function buildMinifiedFilename(filename: string, language: SupportedLanguage): string {
  const dotIdx = filename.lastIndexOf('.');
  const meta = LANGUAGES.find((l) => l.id === language) ?? LANGUAGES[0];
  if (dotIdx === -1) return `${filename}.${meta.extension}`;
  const base = filename.slice(0, dotIdx);
  const ext = filename.slice(dotIdx + 1);
  if (base.endsWith('.min')) return filename;
  return `${base}.min.${ext}`;
}

export function BatchProcessor({ options, onInspectInEditor }: BatchProcessorProps) {
  const [items, setItems] = useState<BatchItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFiles = async (fileList: FileList) => {
    const files = Array.from(fileList);
    const nextItems: BatchItem[] = [];

    for (const file of files) {
      const content = await file.text();
      const detected =
        detectLanguageFromFilename(file.name) ??
        detectLanguageFromContent(content) ??
        'javascript';
      const result = minifyCode(content, detected, options);
      nextItems.push({
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
        filename: file.name,
        language: detected,
        source: content,
        result,
      });
    }

    setItems((prev) => [...prev, ...nextItems]);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void processFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void processFiles(e.dataTransfer.files);
    }
  };

  const downloadSingle = (item: BatchItem) => {
    if (item.result.error || !item.result.output) return;
    const meta = LANGUAGES.find((l) => l.id === item.language) ?? LANGUAGES[0];
    const blob = new Blob([item.result.output], { type: `${meta.mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildMinifiedFilename(item.filename, item.language);
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const downloadAll = () => {
    const valid = items.filter((item) => !item.result.error && item.result.output);
    valid.forEach((item, index) => {
      setTimeout(() => downloadSingle(item), index * 120);
    });
  };

  const totalOriginal = items.reduce((acc, it) => acc + it.result.originalBytes, 0);
  const totalMinified = items.reduce((acc, it) => acc + it.result.minifiedBytes, 0);
  const totalSaved = Math.max(0, totalOriginal - totalMinified);
  const totalPercent = totalOriginal > 0 ? (totalSaved / totalOriginal) * 100 : 0;

  return (
    <section id="batch" className="scroll-mt-20 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Batch File Minifier
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Process multiple website assets simultaneously inside your browser with zero server uploads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".js,.mjs,.cjs,.ts,.css,.scss,.html,.htm,.json,.jsonc,.svg,.xml,.sql"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Files</span>
          </button>

          {items.length > 0 && (
            <>
              <button
                type="button"
                onClick={downloadAll}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download All</span>
              </button>
              <button
                type="button"
                onClick={() => setItems([])}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition-colors duration-150 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`overflow-hidden rounded-xl border transition-colors duration-150 ${
          isDragging
            ? 'border-blue-500 bg-blue-50/40 dark:border-blue-400 dark:bg-blue-950/20'
            : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
        }`}
      >
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <FolderUp className="h-8 w-8 text-slate-400 dark:text-slate-500" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Drop JavaScript, CSS, HTML, JSON, SVG, or SQL files here
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Files stay on your device and are minified locally using the active options above.
              </p>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-1 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
            >
              <span>Select Files</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-400">
                  <th className="px-4 py-2.5 font-medium">File Name</th>
                  <th className="px-4 py-2.5 font-medium">Language</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 text-right font-medium">Original</th>
                  <th className="px-4 py-2.5 text-right font-medium">Minified</th>
                  <th className="px-4 py-2.5 text-right font-medium">Saved</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {items.map((item) => {
                  const meta = LANGUAGES.find((l) => l.id === item.language) ?? LANGUAGES[0];
                  return (
                    <tr
                      key={item.id}
                      className="h-10 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-2 font-mono font-medium text-slate-900 dark:text-slate-100">
                        {item.filename}
                      </td>
                      <td className="px-4 py-2 text-slate-600 dark:text-slate-400">
                        {meta.label}
                      </td>
                      <td className="px-4 py-2">
                        {item.result.error ? (
                          <span className="font-medium text-red-600 dark:text-red-400">
                            Error: {item.result.error}
                          </span>
                        ) : (
                          <span className="font-medium text-emerald-700 dark:text-emerald-400">
                            Ready
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {formatBytes(item.result.originalBytes)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatBytes(item.result.minifiedBytes)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                        {item.result.error ? '—' : `-${item.result.reductionPercent.toFixed(1)}%`}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => onInspectInEditor(item.source, item.language)}
                            className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(item.result.error)}
                            onClick={() => downloadSingle(item)}
                            className="font-medium text-slate-700 hover:text-slate-900 hover:underline disabled:opacity-40 dark:text-slate-300 dark:hover:text-slate-100"
                          >
                            Download
                          </button>
                          <button
                            type="button"
                            onClick={() => setItems((prev) => prev.filter((p) => p.id !== item.id))}
                            className="text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
                          >
                            Remove
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50/60 font-medium text-slate-900 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-100">
                  <td colSpan={3} className="px-4 py-2.5">
                    Total across {items.length} {items.length === 1 ? 'file' : 'files'}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                    {formatBytes(totalOriginal)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                    {formatBytes(totalMinified)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    -{totalPercent.toFixed(1)}% ({formatBytes(totalSaved)})
                  </td>
                  <td className="px-4 py-2.5" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
