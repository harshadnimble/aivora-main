import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { ArrowLeftRight, ChevronLeft, ChevronRight, Upload, X } from 'lucide-react';
import type { PdfDocumentTab } from '../../types/pdf';
import {
  destroyPdfProxy,
  extractPdfTextByPage,
  loadPdfProxy,
  renderPageToCanvas,
} from '../../utils/pdfEngine';

interface ComparePdfModalProps {
  activeDoc: PdfDocumentTab | null;
  onClose: () => void;
}

export const ComparePdfModal: React.FC<ComparePdfModalProps> = ({
  activeDoc,
  onClose,
}) => {
  const [nameA, setNameA] = useState(activeDoc?.name || '');
  const [bytesA, setBytesA] = useState<Uint8Array | null>(activeDoc?.bytes || null);
  const [nameB, setNameB] = useState('');
  const [bytesB, setBytesB] = useState<Uint8Array | null>(null);

  const [proxyA, setProxyA] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [proxyB, setProxyB] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [diffSummary, setDiffSummary] = useState<
    Array<{ page: number; added: string[]; removed: string[] }>
  >([]);

  const canvasARef = useRef<HTMLCanvasElement | null>(null);
  const canvasBRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!bytesA) return;
    let active = true;
    let pRef: pdfjsLib.PDFDocumentProxy | null = null;
    loadPdfProxy(bytesA).then((p) => {
      if (!active) {
        destroyPdfProxy(p);
        return;
      }
      pRef = p;
      setProxyA(p);
    });
    return () => {
      active = false;
      destroyPdfProxy(pRef);
    };
  }, [bytesA]);

  useEffect(() => {
    if (!bytesB) return;
    let active = true;
    let pRef: pdfjsLib.PDFDocumentProxy | null = null;
    loadPdfProxy(bytesB).then((p) => {
      if (!active) {
        destroyPdfProxy(p);
        return;
      }
      pRef = p;
      setProxyB(p);
    });
    return () => {
      active = false;
      destroyPdfProxy(pRef);
    };
  }, [bytesB]);

  useEffect(() => {
    if (proxyA && canvasARef.current && pageNum <= proxyA.numPages) {
      renderPageToCanvas(proxyA, pageNum, canvasARef.current, 0.72).catch(() => {});
    }
    if (proxyB && canvasBRef.current && pageNum <= proxyB.numPages) {
      renderPageToCanvas(proxyB, pageNum, canvasBRef.current, 0.72).catch(() => {});
    }
  }, [proxyA, proxyB, pageNum]);

  useEffect(() => {
    if (!bytesA || !bytesB) return;
    Promise.all([extractPdfTextByPage(bytesA), extractPdfTextByPage(bytesB)]).then(
      ([pagesA, pagesB]) => {
        const maxP = Math.max(pagesA.length, pagesB.length);
        const diffs: Array<{ page: number; added: string[]; removed: string[] }> = [];
        for (let i = 0; i < maxP; i++) {
          const linesA = new Set(pagesA[i]?.lines || []);
          const linesB = new Set(pagesB[i]?.lines || []);
          const removed = Array.from(linesA).filter((l) => l && !linesB.has(l));
          const added = Array.from(linesB).filter((l) => l && !linesA.has(l));
          if (added.length > 0 || removed.length > 0) {
            diffs.push({ page: i + 1, added, removed });
          }
        }
        setDiffSummary(diffs);
      }
    );
  }, [bytesA, bytesB]);

  const maxPages = Math.max(proxyA?.numPages || 1, proxyB?.numPages || 1);

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-6xl h-[88vh] rounded-xl bg-[#F4F5F7] dark:bg-[#1B1C1F] border border-neutral-200 dark:border-neutral-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 bg-white dark:bg-[#232428] border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-amber-600" />
            <h3 className="font-display text-sm font-bold text-neutral-900 dark:text-white">
              Compare PDF Files
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pageNum <= 1}
              onClick={() => setPageNum((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded border border-neutral-300 dark:border-neutral-700 disabled:opacity-35 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono tabular-nums">
              Page {pageNum} / {maxPages}
            </span>
            <button
              type="button"
              disabled={pageNum >= maxPages}
              onClick={() => setPageNum((p) => Math.min(maxPages, p + 1))}
              className="p-1.5 rounded border border-neutral-300 dark:border-neutral-700 disabled:opacity-35 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Side-by-Side Previews */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              {
                label: 'Original Document (A)',
                name: nameA,
                hasProxy: Boolean(proxyA),
                ref: canvasARef,
                onPick: async (f: File) => {
                  setNameA(f.name);
                  setBytesA(new Uint8Array(await f.arrayBuffer()));
                },
              },
              {
                label: 'Revised Document (B)',
                name: nameB,
                hasProxy: Boolean(proxyB),
                ref: canvasBRef,
                onPick: async (f: File) => {
                  setNameB(f.name);
                  setBytesB(new Uint8Array(await f.arrayBuffer()));
                },
              },
            ].map((side, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#232428] p-3 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-neutral-500">
                      {side.label}
                    </div>
                    <div className="text-xs font-medium truncate">
                      {side.name || 'No file chosen'}
                    </div>
                  </div>
                  <label className="flex items-center gap-1 px-2.5 py-1 rounded border border-neutral-300 dark:border-neutral-700 text-xs font-medium cursor-pointer shrink-0">
                    <Upload className="w-3 h-3" />
                    <span>Select</span>
                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) side.onPick(f);
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="flex-1 min-h-[340px] bg-neutral-100 dark:bg-neutral-900 rounded-lg flex items-center justify-center overflow-auto p-2">
                  {side.hasProxy ? (
                    <canvas ref={side.ref} className="shadow-sm max-w-full h-auto" />
                  ) : (
                    <span className="text-xs text-neutral-400">Select a PDF to preview</span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Text Diff Report */}
          <div className="lg:col-span-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#232428] p-4 flex flex-col">
            <h4 className="font-display text-xs font-bold text-neutral-900 dark:text-white mb-2">
              Text Differences Summary
            </h4>
            {!bytesA || !bytesB ? (
              <p className="text-xs text-neutral-500 py-8 text-center">
                Load both Original and Revised PDFs to inspect line-by-line text changes.
              </p>
            ) : diffSummary.length === 0 ? (
              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-700 dark:text-emerald-300">
                No text differences detected between these two PDFs.
              </div>
            ) : (
              <div className="space-y-3 overflow-y-auto flex-1 pr-1">
                {diffSummary.map((d) => (
                  <div
                    key={d.page}
                    className="p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => setPageNum(d.page)}
                      className="text-xs font-semibold text-[#1473E6] hover:underline cursor-pointer"
                    >
                      Page {d.page}
                    </button>
                    {d.removed.map((line, i) => (
                      <div
                        key={`r-${i}`}
                        className="text-[11px] bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 px-2 py-1 rounded font-mono break-words"
                      >
                        - {line}
                      </div>
                    ))}
                    {d.added.map((line, i) => (
                      <div
                        key={`a-${i}`}
                        className="text-[11px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-2 py-1 rounded font-mono break-words"
                      >
                        + {line}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
