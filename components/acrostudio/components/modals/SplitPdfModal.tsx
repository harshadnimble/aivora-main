import React, { useState } from 'react';
import JSZip from 'jszip';
import { Download, FileArchive, Scissors, Upload, X } from 'lucide-react';
import type { PdfDocumentTab } from '../../types/pdf';
import { downloadBytes, formatBytes, getPdfInfo, splitPdfFile } from '../../utils/pdfEngine';

interface SplitPdfModalProps {
  activeDoc: PdfDocumentTab | null;
  onClose: () => void;
  onOpenPdf: (name: string, bytes: Uint8Array) => void;
}

export const SplitPdfModal: React.FC<SplitPdfModalProps> = ({
  activeDoc,
  onClose,
  onOpenPdf,
}) => {
  const [sourceName, setSourceName] = useState(activeDoc?.name || '');
  const [sourceBytes, setSourceBytes] = useState<Uint8Array | null>(
    activeDoc?.bytes || null
  );
  const [pageCount, setPageCount] = useState(activeDoc?.pageCount || 0);
  const [mode, setMode] = useState<'everyN' | 'ranges' | 'allPages'>('everyN');
  const [everyN, setEveryN] = useState(1);
  const [ranges, setRanges] = useState('1-2; 3-4');
  const [results, setResults] = useState<Array<{ name: string; bytes: Uint8Array }>>([]);
  const [isSplitting, setIsSplitting] = useState(false);

  const handleSelectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const bytes = new Uint8Array(await f.arrayBuffer());
    const info = await getPdfInfo(bytes);
    setSourceName(f.name);
    setSourceBytes(bytes);
    setPageCount(info.pageCount);
    setResults([]);
  };

  const handleSplit = async () => {
    if (!sourceBytes) return;
    setIsSplitting(true);
    try {
      const out = await splitPdfFile(
        sourceBytes,
        sourceName || 'Document.pdf',
        mode,
        mode === 'everyN' ? everyN : ranges
      );
      setResults(out);
    } finally {
      setIsSplitting(false);
    }
  };

  const handleDownloadAllZip = async () => {
    if (results.length === 0) return;
    const zip = new JSZip();
    results.forEach((r) => zip.file(r.name, r.bytes));
    const blob = await zip.generateAsync({ type: 'blob' });
    downloadBytes(blob, `${(sourceName || 'split').replace(/\.pdf$/i, '')}_split.zip`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-xl bg-white dark:bg-[#232428] border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden flex flex-col max-h-[86vh]">
        <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scissors className="w-4 h-4 text-[#1473E6]" />
            <h3 className="font-display text-sm font-bold text-neutral-900 dark:text-white">
              Split PDF
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                {sourceName || 'No PDF selected'}
              </div>
              <div className="text-[11px] text-neutral-500 tabular-nums">
                {sourceBytes ? `${pageCount} pages · ${formatBytes(sourceBytes.byteLength)}` : 'Choose a PDF to split'}
              </div>
            </div>
            <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-medium cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5" />
              <span>{sourceBytes ? 'Change PDF' : 'Select PDF'}</span>
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleSelectFile}
                className="hidden"
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Split Method
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'everyN' as const, label: 'By Page Count' },
                { id: 'ranges' as const, label: 'Custom Ranges' },
                { id: 'allPages' as const, label: 'Every Single Page' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`py-2 px-2.5 rounded-lg border text-xs font-medium cursor-pointer ${
                    mode === m.id
                      ? 'border-[#1473E6] bg-blue-50/50 dark:bg-blue-950/30 text-[#1473E6]'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {mode === 'everyN' && (
            <label className="block space-y-1">
              <span className="text-xs text-neutral-600 dark:text-neutral-400">
                Pages per split file
              </span>
              <input
                type="number"
                min={1}
                max={Math.max(1, pageCount)}
                value={everyN}
                onChange={(e) => setEveryN(Math.max(1, Number(e.target.value)))}
                className="w-32 px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-mono tabular-nums"
              />
            </label>
          )}

          {mode === 'ranges' && (
            <label className="block space-y-1">
              <span className="text-xs text-neutral-600 dark:text-neutral-400">
                Semicolon-separated page groups (e.g. <span className="font-mono">1-2; 3, 5-7</span>)
              </span>
              <input
                type="text"
                value={ranges}
                onChange={(e) => setRanges(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-mono"
              />
            </label>
          )}

          {results.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                  Generated Files ({results.length})
                </span>
                <button
                  type="button"
                  onClick={handleDownloadAllZip}
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#1473E6] hover:underline cursor-pointer"
                >
                  <FileArchive className="w-3.5 h-3.5" />
                  <span>Download All as ZIP</span>
                </button>
              </div>
              <div className="max-h-44 overflow-y-auto divide-y divide-neutral-200 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-lg">
                {results.map((r, idx) => (
                  <div
                    key={idx}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="truncate font-medium">{r.name}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-neutral-400 font-mono tabular-nums">
                        {formatBytes(r.bytes.byteLength)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onOpenPdf(r.name, r.bytes);
                          onClose();
                        }}
                        className="text-[#1473E6] hover:underline cursor-pointer"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadBytes(r.bytes, r.name)}
                        className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                        title="Download"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-neutral-200 dark:border-neutral-800 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            disabled={!sourceBytes || isSplitting}
            onClick={handleSplit}
            className="px-4 py-1.5 rounded-md bg-[#1473E6] hover:bg-[#0D62CC] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
          >
            {isSplitting ? 'Splitting...' : 'Split Document'}
          </button>
        </div>
      </div>
    </div>
  );
};
