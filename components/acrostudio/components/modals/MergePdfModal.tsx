import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Combine,
  Download,
  FileText,
  FolderOpen,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { PdfDocumentTab } from '../../types/pdf';
import { downloadBytes, formatBytes, getPdfInfo, mergePdfFiles } from '../../utils/pdfEngine';

interface MergeItem {
  id: string;
  name: string;
  bytes: Uint8Array;
  type: 'pdf' | 'image';
  mime?: string;
  pageCount: number;
}

interface MergePdfModalProps {
  openDocs: PdfDocumentTab[];
  onClose: () => void;
  onOpenMergedPdf: (name: string, bytes: Uint8Array) => void;
}

export const MergePdfModal: React.FC<MergePdfModalProps> = ({
  openDocs,
  onClose,
  onOpenMergedPdf,
}) => {
  const [items, setItems] = useState<MergeItem[]>(() =>
    openDocs.map((d) => ({
      id: `m_${d.id}`,
      name: d.name,
      bytes: d.bytes,
      type: 'pdf',
      pageCount: d.pageCount,
    }))
  );
  const [outputName, setOutputName] = useState('Combined_Document.pdf');
  const [isMerging, setIsMerging] = useState(false);

  const handleAddFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const added: MergeItem[] = [];
    for (const f of Array.from(files)) {
      const bytes = new Uint8Array(await f.arrayBuffer());
      if (f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')) {
        const info = await getPdfInfo(bytes);
        added.push({
          id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: f.name,
          bytes,
          type: 'pdf',
          pageCount: info.pageCount,
        });
      } else if (f.type.startsWith('image/')) {
        added.push({
          id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: f.name,
          bytes,
          type: 'image',
          mime: f.type,
          pageCount: 1,
        });
      }
    }
    setItems((prev) => [...prev, ...added]);
    e.target.value = '';
  };

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  const handleMerge = async (action: 'open' | 'download') => {
    if (items.length === 0) return;
    setIsMerging(true);
    try {
      const merged = await mergePdfFiles(items);
      const finalName = outputName.toLowerCase().endsWith('.pdf')
        ? outputName
        : `${outputName}.pdf`;
      if (action === 'download') {
        downloadBytes(merged, finalName);
      } else {
        onOpenMergedPdf(finalName, merged);
        onClose();
      }
    } finally {
      setIsMerging(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-[#232428] border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden flex flex-col max-h-[86vh]">
        <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Combine className="w-4 h-4 text-[#1473E6]" />
            <h3 className="font-display text-sm font-bold text-neutral-900 dark:text-white">
              Combine Files into PDF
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-dashed border-[#1473E6] bg-blue-50/40 dark:bg-blue-950/20 text-xs font-semibold text-[#1473E6] cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-950/40">
              <Plus className="w-4 h-4" />
              <span>Add PDFs or Images</span>
              <input
                type="file"
                multiple
                accept=".pdf,application/pdf,image/png,image/jpeg,image/webp"
                onChange={handleAddFiles}
                className="hidden"
              />
            </label>

            <div className="text-xs text-neutral-500 font-mono tabular-nums">
              {items.length} files · {items.reduce((a, b) => a + b.pageCount, 0)} total pages
            </div>
          </div>

          {items.length === 0 ? (
            <div className="py-12 text-center text-xs text-neutral-500 border border-neutral-200 dark:border-neutral-800 rounded-lg">
              Add two or more PDF or image files to combine them in order.
            </div>
          ) : (
            <div className="divide-y divide-neutral-200 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-lg overflow-hidden">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white dark:bg-[#232428]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xs font-mono text-neutral-400 w-5">{idx + 1}.</span>
                    <FileText className="w-4 h-4 text-[#E1251B] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-neutral-900 dark:text-neutral-100 truncate">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-neutral-500 tabular-nums">
                        {item.pageCount} {item.pageCount === 1 ? 'page' : 'pages'} ·{' '}
                        {formatBytes(item.bytes.byteLength)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => move(idx, -1)}
                      disabled={idx === 0}
                      className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(idx, 1)}
                      disabled={idx === items.length - 1}
                      className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                      className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-950 text-neutral-400 hover:text-[#E1251B] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
              Output Filename
            </span>
            <input
              type="text"
              value={outputName}
              onChange={(e) => setOutputName(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs focus:outline-none focus:border-[#1473E6]"
            />
          </label>
        </div>

        <div className="px-5 py-3.5 border-t border-neutral-200 dark:border-neutral-800 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isMerging || items.length === 0}
            onClick={() => handleMerge('download')}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-40 text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download</span>
          </button>
          <button
            type="button"
            disabled={isMerging || items.length === 0}
            onClick={() => handleMerge('open')}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#1473E6] hover:bg-[#0D62CC] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>{isMerging ? 'Combining...' : 'Combine & Open'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
