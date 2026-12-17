import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Download,
  FilePlus,
  FileUp,
  RotateCcw,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  applyOrganizePages,
  destroyPdfProxy,
  downloadBytes,
  loadPdfProxy,
  OrganizePageOp,
  renderPageToCanvas,
} from '../../utils/pdfEngine';
import { PDFDocument } from 'pdf-lib';

interface OrganizePagesModalProps {
  docName: string;
  docBytes: Uint8Array;
  onClose: () => void;
  onApplyToDocument: (newBytes: Uint8Array) => void;
}

interface PageCardState extends OrganizePageOp {
  label: string;
}

const PageGridThumb: React.FC<{
  proxy: pdfjsLib.PDFDocumentProxy | null;
  item: PageCardState;
  index: number;
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onRotate: (id: string, delta: number) => void;
  onMove: (index: number, dir: -1 | 1) => void;
  onDuplicate: (index: number) => void;
  onDelete: (id: string) => void;
}> = ({
  proxy,
  item,
  index,
  selected,
  onToggleSelect,
  onRotate,
  onMove,
  onDuplicate,
  onDelete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;
    if (item.sourceIndex === -1 || item.externalBytes || !proxy || !canvasRef.current) return;
    renderPageToCanvas(proxy, item.sourceIndex + 1, canvasRef.current, 0.34, item.rotationDelta).catch(
      () => {}
    );
    return () => {
      active = false;
      void active;
    };
  }, [proxy, item.sourceIndex, item.rotationDelta, item.externalBytes]);

  return (
    <div
      onClick={() => onToggleSelect(item.id)}
      className={`group rounded-xl border p-3 bg-white dark:bg-[#232428] flex flex-col items-center gap-2 transition-all cursor-pointer ${
        selected
          ? 'border-[#1473E6] ring-2 ring-[#1473E6]/30'
          : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-600'
      }`}
    >
      <div className="w-full h-44 bg-neutral-100 dark:bg-neutral-900 rounded-md flex items-center justify-center overflow-hidden border border-neutral-200 dark:border-neutral-800">
        {item.sourceIndex === -1 && !item.externalBytes ? (
          <div className="text-[11px] font-medium text-neutral-400">Blank Page</div>
        ) : item.externalBytes ? (
          <div className="text-[11px] font-medium text-[#1473E6] px-2 text-center">
            {item.label}
          </div>
        ) : (
          <canvas ref={canvasRef} className="max-w-full max-h-full object-contain" />
        )}
      </div>

      <div className="w-full flex items-center justify-between text-xs">
        <span className="font-mono tabular-nums text-neutral-600 dark:text-neutral-300">
          #{index + 1} <span className="text-neutral-400">({item.label})</span>
        </span>
      </div>

      <div
        className="w-full flex items-center justify-center gap-1 pt-1 border-t border-neutral-100 dark:border-neutral-800"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => onMove(index, -1)}
          className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer"
          title="Move Left"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onMove(index, 1)}
          className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer"
          title="Move Right"
        >
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onRotate(item.id, -90)}
          className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer"
          title="Rotate Left 90°"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onRotate(item.id, 90)}
          className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer"
          title="Rotate Right 90°"
        >
          <RotateCw className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onDuplicate(index)}
          className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer"
          title="Duplicate Page"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(item.id)}
          className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-950 text-neutral-500 hover:text-[#E1251B] cursor-pointer"
          title="Delete Page"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export const OrganizePagesModal: React.FC<OrganizePagesModalProps> = ({
  docName,
  docBytes,
  onClose,
  onApplyToDocument,
}) => {
  const [proxy, setProxy] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [items, setItems] = useState<PageCardState[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isApplying, setIsApplying] = useState(false);

  useEffect(() => {
    let active = true;
    let pRef: pdfjsLib.PDFDocumentProxy | null = null;
    loadPdfProxy(docBytes).then((p) => {
      if (!active) {
        destroyPdfProxy(p);
        return;
      }
      pRef = p;
      setProxy(p);
      setItems(
        Array.from({ length: p.numPages }, (_, idx) => ({
          id: `pg_${idx}_${Date.now()}`,
          sourceIndex: idx,
          rotationDelta: 0,
          label: `p.${idx + 1}`,
        }))
      );
    });
    return () => {
      active = false;
      destroyPdfProxy(pRef);
    };
  }, [docBytes]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const rotateItem = (id: string, delta: number) => {
    setItems((prev) =>
      prev.map((it) =>
        it.id === id ? { ...it, rotationDelta: (it.rotationDelta + delta + 360) % 360 } : it
      )
    );
  };

  const moveItem = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const copy = [...prev];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  };

  const duplicateItem = (index: number) => {
    setItems((prev) => {
      const copy = [...prev];
      const orig = copy[index];
      copy.splice(index + 1, 0, {
        ...orig,
        id: `pg_dup_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      });
      return copy;
    });
  };

  const deleteItem = (id: string) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((it) => it.id !== id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const insertBlankPage = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `pg_blank_${Date.now()}`,
        sourceIndex: -1,
        rotationDelta: 0,
        label: 'Blank',
      },
    ]);
  };

  const insertExternalPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const extDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const count = extDoc.getPageCount();
    const added: PageCardState[] = Array.from({ length: count }, (_, idx) => ({
      id: `pg_ext_${Date.now()}_${idx}`,
      sourceIndex: -2,
      rotationDelta: 0,
      externalBytes: bytes,
      externalPageIndex: idx,
      label: `${file.name.slice(0, 14)} p.${idx + 1}`,
    }));
    setItems((prev) => [...prev, ...added]);
  };

  const handleExtractSelected = async () => {
    const chosen = items.filter((it) => selectedIds.has(it.id));
    if (chosen.length === 0) return;
    setIsApplying(true);
    try {
      const outBytes = await applyOrganizePages(docBytes, chosen);
      downloadBytes(outBytes, `${docName.replace(/\.pdf$/i, '')}_extracted.pdf`);
    } finally {
      setIsApplying(false);
    }
  };

  const handleApply = async () => {
    setIsApplying(true);
    try {
      const outBytes = await applyOrganizePages(docBytes, items);
      onApplyToDocument(outBytes);
      onClose();
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-5xl h-[88vh] rounded-xl bg-[#F4F5F7] dark:bg-[#1B1C1F] border border-neutral-200 dark:border-neutral-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 bg-white dark:bg-[#232428] border-b border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold text-neutral-900 dark:text-white">
              Organize Pages — {docName}
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Reorder, rotate, duplicate, insert, delete, or extract pages ({items.length} total)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={insertBlankPage}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-medium cursor-pointer"
            >
              <FilePlus className="w-3.5 h-3.5" />
              <span>Insert Blank</span>
            </button>

            <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-medium cursor-pointer">
              <FileUp className="w-3.5 h-3.5" />
              <span>Insert PDF</span>
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={insertExternalPdf}
                className="hidden"
              />
            </label>

            {selectedIds.size > 0 && (
              <button
                type="button"
                onClick={handleExtractSelected}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#1473E6] text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Extract ({selectedIds.size})</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {items.map((item, idx) => (
              <PageGridThumb
                key={item.id}
                proxy={proxy}
                item={item}
                index={idx}
                selected={selectedIds.has(item.id)}
                onToggleSelect={toggleSelect}
                onRotate={rotateItem}
                onMove={moveItem}
                onDuplicate={duplicateItem}
                onDelete={deleteItem}
              />
            ))}
          </div>
        </div>

        <div className="px-5 py-3.5 bg-white dark:bg-[#232428] border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <span className="text-xs text-neutral-500">
            Click cards to select pages for extraction.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isApplying}
              onClick={handleApply}
              className="px-4 py-1.5 rounded-md bg-[#E1251B] hover:bg-[#C81E15] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              {isApplying ? 'Applying...' : 'Apply Page Changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
