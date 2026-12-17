import React, { useState } from 'react';
import { Download, FolderOpen, Minimize2, Upload, X } from 'lucide-react';
import type { PdfDocumentTab } from '../../types/pdf';
import { compressPdf, downloadBytes, formatBytes, getPdfInfo } from '../../utils/pdfEngine';

interface CompressModalProps {
  activeDoc: PdfDocumentTab | null;
  onClose: () => void;
  onApplyCompressedToDoc: (newBytes: Uint8Array) => void;
  onOpenNewPdf: (name: string, bytes: Uint8Array) => void;
}

export const CompressModal: React.FC<CompressModalProps> = ({
  activeDoc,
  onClose,
  onApplyCompressedToDoc,
  onOpenNewPdf,
}) => {
  const [srcName, setSrcName] = useState(activeDoc?.name || '');
  const [srcBytes, setSrcBytes] = useState<Uint8Array | null>(activeDoc?.bytes || null);
  const [preset, setPreset] = useState<'extreme' | 'balanced' | 'high'>('balanced');
  const [quality, setQuality] = useState(0.65);
  const [scale, setScale] = useState(1.25);
  const [progress, setProgress] = useState('');
  const [isCompressing, setIsCompressing] = useState(false);
  const [compressedBytes, setCompressedBytes] = useState<Uint8Array | null>(null);

  const selectPreset = (p: 'extreme' | 'balanced' | 'high') => {
    setPreset(p);
    if (p === 'extreme') {
      setQuality(0.45);
      setScale(1.0);
    } else if (p === 'balanced') {
      setQuality(0.65);
      setScale(1.3);
    } else {
      setQuality(0.82);
      setScale(1.7);
    }
  };

  const handleSelectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const bytes = new Uint8Array(await f.arrayBuffer());
    await getPdfInfo(bytes);
    setSrcName(f.name);
    setSrcBytes(bytes);
    setCompressedBytes(null);
  };

  const handleCompress = async () => {
    if (!srcBytes) return;
    setIsCompressing(true);
    setCompressedBytes(null);
    try {
      const out = await compressPdf(srcBytes, quality, scale, (cur, tot) =>
        setProgress(`Optimizing page ${cur} of ${tot}...`)
      );
      setCompressedBytes(out);
    } finally {
      setIsCompressing(false);
      setProgress('');
    }
  };

  const origSize = srcBytes?.byteLength || 0;
  const newSize = compressedBytes?.byteLength || 0;
  const savedPct =
    origSize > 0 && newSize > 0
      ? Math.round(((origSize - newSize) / origSize) * 100)
      : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-xl bg-white dark:bg-[#232428] border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Minimize2 className="w-4 h-4 text-violet-600" />
            <h3 className="font-display text-sm font-bold text-neutral-900 dark:text-white">
              Compress & Optimize PDF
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

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60">
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">
                {srcName || 'No PDF selected'}
              </div>
              <div className="text-[11px] text-neutral-500 font-mono tabular-nums">
                {srcBytes ? `Current Size: ${formatBytes(origSize)}` : 'Select a PDF to compress'}
              </div>
            </div>
            <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-medium cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5" />
              <span>{srcBytes ? 'Change' : 'Select PDF'}</span>
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleSelectFile}
                className="hidden"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'extreme' as const, title: 'Smallest Size', sub: '1.0x · 45% JPEG' },
              { id: 'balanced' as const, title: 'Balanced', sub: '1.3x · 65% JPEG' },
              { id: 'high' as const, title: 'High Quality', sub: '1.7x · 82% JPEG' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => selectPreset(p.id)}
                className={`p-2.5 rounded-lg border text-left cursor-pointer ${
                  preset === p.id
                    ? 'border-[#1473E6] bg-blue-50/50 dark:bg-blue-950/30'
                    : 'border-neutral-200 dark:border-neutral-700'
                }`}
              >
                <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                  {p.title}
                </div>
                <div className="text-[11px] text-neutral-500 font-mono mt-0.5">{p.sub}</div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <label className="space-y-1">
              <div className="flex justify-between text-[11px] text-neutral-500">
                <span>Image Quality</span>
                <span className="font-mono tabular-nums">{Math.round(quality * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.25}
                max={0.95}
                step={0.05}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full accent-[#1473E6]"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px] text-neutral-500">
                <span>Render Scale</span>
                <span className="font-mono tabular-nums">{scale}x</span>
              </div>
              <input
                type="range"
                min={0.75}
                max={2.25}
                step={0.25}
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
                className="w-full accent-[#1473E6]"
              />
            </label>
          </div>

          {progress && (
            <div className="text-xs font-medium text-[#1473E6]">{progress}</div>
          )}

          {compressedBytes && (
            <div className="p-3.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                  Compression Complete
                </div>
                <div className="text-xs font-mono tabular-nums text-emerald-800 dark:text-emerald-400 mt-0.5">
                  {formatBytes(origSize)} → {formatBytes(newSize)} ({savedPct >= 0 ? `${savedPct}% smaller` : 're-encoded'})
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    downloadBytes(
                      compressedBytes,
                      `${(srcName || 'doc').replace(/\.pdf$/i, '')}_compressed.pdf`
                    )
                  }
                  className="p-2 rounded-md bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 cursor-pointer"
                  title="Download compressed PDF"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (activeDoc && srcName === activeDoc.name) {
                      onApplyCompressedToDoc(compressedBytes);
                    } else {
                      onOpenNewPdf(
                        `${(srcName || 'doc').replace(/\.pdf$/i, '')}_compressed.pdf`,
                        compressedBytes
                      );
                    }
                    onClose();
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-md bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Use Result</span>
                </button>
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
            disabled={!srcBytes || isCompressing}
            onClick={handleCompress}
            className="px-4 py-1.5 rounded-md bg-violet-700 hover:bg-violet-800 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
          >
            {isCompressing ? 'Compressing...' : 'Compress PDF'}
          </button>
        </div>
      </div>
    </div>
  );
};
