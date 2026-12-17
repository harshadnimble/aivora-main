import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowRight,
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  Combine,
  Crop,
  Download,
  Eraser,
  EyeOff,
  FileImage,
  FileText,
  Hand,
  Highlighter,
  ImagePlus,
  Info,
  Layers,
  LayoutGrid,
  MessageSquare,
  MessageSquarePlus,
  Minimize2,
  MousePointer,
  PanelLeftClose,
  PanelLeftOpen,
  PenLine,
  PenTool,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Ruler,
  Scissors,
  Search,
  Square,
  Stamp,
  Strikethrough,
  Trash2,
  Type,
  Underline,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  AnnotationItem,
  EditorToolMode,
  OcrTextRegion,
  PdfDocumentTab,
  PdfMetadata,
  SavedSignature,
  StudioModalType,
  ToolStyleConfig,
} from '../types/pdf';
import {
  destroyPdfProxy,
  formatBytes,
  loadPdfProxy,
  renderPageToCanvas,
  searchPdfText,
} from '../utils/pdfEngine';
import { AVAILABLE_WEB_FONTS, isRegionModified } from '../utils/imageInpainter';
import { PdfPageCanvas } from './PdfPageCanvas';
import { ImageOcrCanvas } from './ImageOcrCanvas';

interface PdfWorkspaceProps {
  doc: PdfDocumentTab;
  toolMode: EditorToolMode;
  setToolMode: (mode: EditorToolMode) => void;
  toolStyle: ToolStyleConfig;
  setToolStyle: React.Dispatch<React.SetStateAction<ToolStyleConfig>>;
  selectedAnnotationId: string | null;
  setSelectedAnnotationId: (id: string | null) => void;
  onAddAnnotation: (ann: AnnotationItem) => void;
  onUpdateAnnotation: (
    id: string,
    patch: Partial<AnnotationItem>,
    commitHistory?: boolean
  ) => void;
  onDeleteAnnotation: (id: string) => void;
  onApplyRedactionsNow: () => void;
  onUpdateMetadata: (meta: PdfMetadata) => void;
  onOpenModal: (modal: StudioModalType) => void;
  savedSignatures: SavedSignature[];
  activeSignatureId: string | null;
  setActiveSignatureId: (id: string) => void;
  pendingImageDataUrl: string | null;
  onRequestImageUpload: () => void;
  selectedOcrRegionId: string | null;
  onSelectOcrRegion: (id: string | null) => void;
  onUpdateOcrRegion: (
    id: string,
    patch: Partial<OcrTextRegion>,
    options?: { commitHistory?: boolean; triggerInpaint?: boolean }
  ) => void;
  onResetOcrRegion: (id: string) => void;
  onDeleteOcrRegion: (id: string) => void;
  onRetryOcrScan: () => void;
  onExportImage: (format: 'png' | 'jpeg') => void;
}

const ThumbnailItem: React.FC<{
  proxy: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  isCurrent: boolean;
  onJump: (p: number) => void;
}> = ({ proxy, pageNumber, isCurrent, onJump }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const render = async () => {
      if (!canvasRef.current) return;
      try {
        await renderPageToCanvas(proxy, pageNumber, canvasRef.current, 0.22);
      } catch {
        // Ignore
      }
    };
    if (!cancelled) render();
    return () => {
      cancelled = true;
    };
  }, [proxy, pageNumber]);

  return (
    <button
      type="button"
      onClick={() => onJump(pageNumber)}
      className={`w-full flex flex-col items-center gap-1.5 p-2 rounded-lg border transition-colors cursor-pointer ${
        isCurrent
          ? 'border-[#1473E6] bg-blue-50/50 dark:bg-blue-950/30'
          : 'border-transparent hover:bg-neutral-100 dark:hover:bg-neutral-800'
      }`}
    >
      <div className="bg-white border border-neutral-200 dark:border-neutral-700 shadow-xs overflow-hidden max-w-[130px]">
        <canvas ref={canvasRef} className="block max-w-full h-auto" />
      </div>
      <span className="text-[11px] font-mono tabular-nums text-neutral-600 dark:text-neutral-300">
        {pageNumber}
      </span>
    </button>
  );
};

const COLOR_SWATCHES = [
  '#111827',
  '#E1251B',
  '#1473E6',
  '#16A34A',
  '#FACC15',
  '#EA580C',
  '#7C3AED',
];

const STAMP_OPTIONS = ['APPROVED', 'CONFIDENTIAL', 'DRAFT', 'PAID', 'FINAL', 'VOID'];

export const PdfWorkspace: React.FC<PdfWorkspaceProps> = ({
  doc,
  toolMode,
  setToolMode,
  toolStyle,
  setToolStyle,
  selectedAnnotationId,
  setSelectedAnnotationId,
  onAddAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
  onApplyRedactionsNow,
  onUpdateMetadata,
  onOpenModal,
  savedSignatures,
  activeSignatureId,
  setActiveSignatureId,
  pendingImageDataUrl,
  onRequestImageUpload,
  selectedOcrRegionId,
  onSelectOcrRegion,
  onUpdateOcrRegion,
  onResetOcrRegion,
  onDeleteOcrRegion,
  onRetryOcrScan,
  onExportImage,
}) => {
  const [proxy, setProxy] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [isLoadingPdf, setIsLoadingPdf] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1.1);
  const [viewRotation, setViewRotation] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [leftRailOpen, setLeftRailOpen] = useState(true);
  const [rightTab, setRightTab] = useState<'thumbnails' | 'comments' | 'properties' | null>(
    'thumbnails'
  );

  // Search state
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHits, setSearchHits] = useState<
    Array<{ pageNumber: number; matchCount: number; snippets: string[] }>
  >([]);
  const [isSearching, setIsSearching] = useState(false);

  // Metadata local draft
  const [metaDraft, setMetaDraft] = useState<PdfMetadata>(doc.metadata);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const panDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);

  useEffect(() => {
    setMetaDraft(doc.metadata);
  }, [doc.id, doc.metadata]);

  // Load PDF proxy whenever doc bytes change (skip for image-ocr mode)
  useEffect(() => {
    if (doc.kind === 'image-ocr' && doc.imageOcr) {
      setProxy(null);
      setIsLoadingPdf(false);
      setLoadError(null);
      const fitZoom = Math.min(1, Math.max(0.4, 720 / doc.imageOcr.naturalWidth));
      setZoom(Number(fitZoom.toFixed(2)));
      return;
    }

    let active = true;
    let loadedProxy: pdfjsLib.PDFDocumentProxy | null = null;
    setIsLoadingPdf(true);
    setLoadError(null);

    loadPdfProxy(doc.bytes)
      .then((p) => {
        if (!active) {
          destroyPdfProxy(p);
          return;
        }
        loadedProxy = p;
        setProxy(p);
        setIsLoadingPdf(false);
        setCurrentPage((prev) => Math.min(prev, p.numPages) || 1);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Unable to parse PDF file.');
        setIsLoadingPdf(false);
      });

    return () => {
      active = false;
      destroyPdfProxy(loadedProxy);
    };
  }, [doc.bytes, doc.kind]);

  // Keyboard shortcuts (Ctrl+F, Delete selected annotation)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        selectedAnnotationId &&
        !(
          document.activeElement instanceof HTMLInputElement ||
          document.activeElement instanceof HTMLTextAreaElement
        )
      ) {
        e.preventDefault();
        onDeleteAnnotation(selectedAnnotationId);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedAnnotationId, onDeleteAnnotation]);

  const jumpToPage = useCallback(
    (p: number) => {
      const clamped = Math.max(1, Math.min(doc.pageCount, p));
      setCurrentPage(clamped);
      setPageInput(String(clamped));
      const el = viewportRef.current?.querySelector(`[data-page-number="${clamped}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [doc.pageCount]
  );

  const handlePageVisible = useCallback((p: number) => {
    setCurrentPage(p);
    setPageInput(String(p));
  }, []);

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!searchQuery.trim()) {
      setSearchHits([]);
      return;
    }
    setIsSearching(true);
    try {
      const hits = await searchPdfText(doc.bytes, searchQuery);
      setSearchHits(hits);
      if (hits.length > 0) jumpToPage(hits[0].pageNumber);
    } finally {
      setIsSearching(false);
    }
  };

  const activeSignature =
    savedSignatures.find((s) => s.id === activeSignatureId) || savedSignatures[0] || null;
  const redactionCount = doc.annotations.filter((a) => a.type === 'redact').length;
  const isImageOcr = doc.kind === 'image-ocr' && Boolean(doc.imageOcr);
  const selectedTextAnnotation =
    !isImageOcr && selectedAnnotationId
      ? doc.annotations.find(
          (a) => a.id === selectedAnnotationId && a.type === 'text' && !a.hidden
        ) || null
      : null;
  const selectedOcrRegion =
    isImageOcr && selectedOcrRegionId
      ? doc.imageOcr?.regions.find((r) => r.id === selectedOcrRegionId && !r.hidden) || null
      : null;

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden bg-[#EAECEF] dark:bg-[#17181B]">
      {/* Left Acrobat "All Tools" Panel */}
      {leftRailOpen ? (
        <aside className="w-[252px] bg-white dark:bg-[#232428] border-r border-neutral-200 dark:border-neutral-800 flex flex-col shrink-0 select-none">
          <div className="h-10 px-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
            <span className="font-display text-xs font-semibold text-neutral-800 dark:text-neutral-200">
              Acrobat Tools
            </span>
            <button
              type="button"
              onClick={() => setLeftRailOpen(false)}
              className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 cursor-pointer"
              title="Collapse tools panel"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-4">
            {/* Edit & Markup Tools */}
            <div>
              <div className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 mb-1.5 px-1">
                Edit & Annotate
              </div>
              <div className="grid grid-cols-2 gap-1">
                {[
                  { id: 'select', label: 'Select', icon: <MousePointer className="w-3.5 h-3.5" /> },
                  { id: 'text', label: 'Add Text', icon: <Type className="w-3.5 h-3.5" /> },
                  { id: 'highlight', label: 'Highlight', icon: <Highlighter className="w-3.5 h-3.5" /> },
                  { id: 'underline', label: 'Underline', icon: <Underline className="w-3.5 h-3.5" /> },
                  { id: 'strikeout', label: 'Strikeout', icon: <Strikethrough className="w-3.5 h-3.5" /> },
                  { id: 'draw', label: 'Draw Ink', icon: <PenLine className="w-3.5 h-3.5" /> },
                  { id: 'rect', label: 'Rectangle', icon: <Square className="w-3.5 h-3.5" /> },
                  { id: 'ellipse', label: 'Ellipse', icon: <Circle className="w-3.5 h-3.5" /> },
                  { id: 'arrow', label: 'Arrow', icon: <ArrowRight className="w-3.5 h-3.5" /> },
                  { id: 'note', label: 'Comment', icon: <MessageSquarePlus className="w-3.5 h-3.5" /> },
                  { id: 'stamp', label: 'Stamp', icon: <Stamp className="w-3.5 h-3.5" /> },
                  { id: 'image', label: 'Image', icon: <ImagePlus className="w-3.5 h-3.5" /> },
                  { id: 'whiteout', label: 'Whiteout', icon: <Eraser className="w-3.5 h-3.5" /> },
                  { id: 'signature', label: 'Fill & Sign', icon: <PenTool className="w-3.5 h-3.5" /> },
                  { id: 'redact', label: 'Redact', icon: <EyeOff className="w-3.5 h-3.5" /> },
                  { id: 'measure', label: 'Measure', icon: <Ruler className="w-3.5 h-3.5" /> },
                ].map((item) => {
                  const active = toolMode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setToolMode(item.id as EditorToolMode)}
                      className={`flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer truncate ${
                        active
                          ? 'bg-[#1473E6] text-white'
                          : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                      }`}
                    >
                      <span className="shrink-0">{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Contextual Tool Options */}
            <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
              <div className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 px-1">
                Active Tool Options
              </div>

              {/* Color Swatches */}
              {(selectedTextAnnotation ||
                (toolMode !== 'select' &&
                  toolMode !== 'pan' &&
                  toolMode !== 'whiteout' &&
                  toolMode !== 'redact' &&
                  toolMode !== 'signature' &&
                  toolMode !== 'image')) && (
                  <div className="space-y-1.5 px-1">
                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      Color
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {COLOR_SWATCHES.map((hex) => {
                        const activeHex = selectedTextAnnotation
                          ? selectedTextAnnotation.color
                          : toolStyle.color;
                        return (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => {
                              if (selectedTextAnnotation) {
                                onUpdateAnnotation(selectedTextAnnotation.id, { color: hex }, true);
                              }
                              setToolStyle((s) => ({ ...s, color: hex }));
                            }}
                            style={{ backgroundColor: hex }}
                            className={`w-5 h-5 rounded-full border cursor-pointer transition-transform ${
                              activeHex === hex
                                ? 'scale-110 ring-2 ring-[#1473E6] ring-offset-1 border-white'
                                : 'border-neutral-300 dark:border-neutral-600'
                            }`}
                            aria-label={`Color ${hex}`}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}

              {/* Text Options (supports both Add Text and clicking existing PDF text) */}
              {(toolMode === 'text' || selectedTextAnnotation) && (
                <div className="space-y-2 px-1">
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={selectedTextAnnotation?.fontFamily || toolStyle.fontFamily}
                      onChange={(e) => {
                        const nextFamily = e.target.value as ToolStyleConfig['fontFamily'];
                        if (selectedTextAnnotation) {
                          onUpdateAnnotation(
                            selectedTextAnnotation.id,
                            { fontFamily: nextFamily },
                            true
                          );
                        }
                        setToolStyle((s) => ({ ...s, fontFamily: nextFamily }));
                      }}
                      className="px-2 py-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs"
                    >
                      <option value="sans">Helvetica</option>
                      <option value="serif">Times</option>
                      <option value="mono">Courier</option>
                    </select>
                    <select
                      value={selectedTextAnnotation?.fontSize || toolStyle.fontSize}
                      onChange={(e) => {
                        const nextSize = Number(e.target.value);
                        if (selectedTextAnnotation) {
                          onUpdateAnnotation(
                            selectedTextAnnotation.id,
                            { fontSize: nextSize },
                            true
                          );
                        }
                        setToolStyle((s) => ({ ...s, fontSize: nextSize }));
                      }}
                      className="px-2 py-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs tabular-nums"
                    >
                      {[8, 9, 10, 11, 12, 14, 16, 18, 22, 24, 28, 36, 48].map((sz) => (
                        <option key={sz} value={sz}>
                          {sz} pt
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const nextBold = !(selectedTextAnnotation
                          ? selectedTextAnnotation.bold
                          : toolStyle.bold);
                        if (selectedTextAnnotation) {
                          onUpdateAnnotation(
                            selectedTextAnnotation.id,
                            { bold: nextBold },
                            true
                          );
                        }
                        setToolStyle((s) => ({ ...s, bold: nextBold }));
                      }}
                      className={`px-2.5 py-1 rounded border text-xs font-bold cursor-pointer ${
                        (selectedTextAnnotation ? selectedTextAnnotation.bold : toolStyle.bold)
                          ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-neutral-900'
                          : 'border-neutral-300 dark:border-neutral-700'
                      }`}
                    >
                      B
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const nextItalic = !(selectedTextAnnotation
                          ? selectedTextAnnotation.italic
                          : toolStyle.italic);
                        if (selectedTextAnnotation) {
                          onUpdateAnnotation(
                            selectedTextAnnotation.id,
                            { italic: nextItalic },
                            true
                          );
                        }
                        setToolStyle((s) => ({ ...s, italic: nextItalic }));
                      }}
                      className={`px-2.5 py-1 rounded border text-xs italic cursor-pointer ${
                        (selectedTextAnnotation ? selectedTextAnnotation.italic : toolStyle.italic)
                          ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-neutral-900'
                          : 'border-neutral-300 dark:border-neutral-700'
                      }`}
                    >
                      I
                    </button>
                    <span className="text-[11px] text-neutral-500 ml-1 truncate">
                      {selectedTextAnnotation ? 'Editing text' : 'Click any text'}
                    </span>
                  </div>
                  {selectedTextAnnotation?.replacesOriginal && (
                    <button
                      type="button"
                      onClick={() => onDeleteAnnotation(selectedTextAnnotation.id)}
                      className="w-full flex items-center justify-center gap-1 py-1.5 px-2 rounded border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[11px] font-medium cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Restore Original Text</span>
                    </button>
                  )}
                </div>
              )}

              {/* Stroke Width */}
              {(toolMode === 'draw' ||
                toolMode === 'rect' ||
                toolMode === 'ellipse' ||
                toolMode === 'arrow' ||
                toolMode === 'underline' ||
                toolMode === 'strikeout') && (
                <div className="space-y-1 px-1">
                  <div className="flex justify-between text-[11px] text-neutral-500">
                    <span>Stroke Thickness</span>
                    <span className="font-mono tabular-nums">{toolStyle.strokeWidth}px</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={8}
                    step={0.5}
                    value={toolStyle.strokeWidth}
                    onChange={(e) =>
                      setToolStyle((s) => ({ ...s, strokeWidth: Number(e.target.value) }))
                    }
                    className="w-full accent-[#1473E6]"
                  />
                </div>
              )}

              {/* Stamp selector */}
              {toolMode === 'stamp' && (
                <div className="space-y-1.5 px-1">
                  <div className="text-[11px] text-neutral-500">Select Stamp</div>
                  <div className="grid grid-cols-2 gap-1">
                    {STAMP_OPTIONS.map((lbl) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => setToolStyle((s) => ({ ...s, stampLabel: lbl }))}
                        className={`px-2 py-1 rounded border text-[10px] font-bold tracking-wider cursor-pointer ${
                          toolStyle.stampLabel === lbl
                            ? 'border-[#1473E6] bg-blue-50 dark:bg-blue-950/40 text-[#1473E6]'
                            : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Signature selector */}
              {toolMode === 'signature' && (
                <div className="space-y-2 px-1">
                  {savedSignatures.length > 0 ? (
                    <div className="space-y-1.5">
                      <div className="text-[11px] text-neutral-500">
                        Click page to place signature:
                      </div>
                      {savedSignatures.map((sig) => (
                        <button
                          key={sig.id}
                          type="button"
                          onClick={() => setActiveSignatureId(sig.id)}
                          className={`w-full p-1.5 rounded border bg-white flex items-center justify-between gap-2 cursor-pointer ${
                            activeSignature?.id === sig.id
                              ? 'border-[#1473E6] ring-1 ring-[#1473E6]'
                              : 'border-neutral-200'
                          }`}
                        >
                          <img
                            src={sig.dataUrl}
                            alt={sig.label}
                            className="h-7 object-contain max-w-[140px]"
                          />
                          {activeSignature?.id === sig.id && (
                            <Check className="w-3.5 h-3.5 text-[#1473E6] shrink-0" />
                          )}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-neutral-500">
                      Create a signature or initials to sign pages.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenModal('signature')}
                    className="w-full py-1.5 px-2.5 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium cursor-pointer"
                  >
                    + Add / Draw Signature
                  </button>
                </div>
              )}

              {/* Image upload prompt */}
              {toolMode === 'image' && (
                <div className="space-y-2 px-1">
                  {pendingImageDataUrl && (
                    <div className="p-1.5 rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900">
                      <img
                        src={pendingImageDataUrl}
                        alt="Ready to place"
                        className="h-14 mx-auto object-contain"
                      />
                      <div className="text-[10px] text-center text-neutral-500 mt-1">
                        Click on any page to place
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={onRequestImageUpload}
                    className="w-full py-1.5 px-2.5 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium cursor-pointer"
                  >
                    {pendingImageDataUrl ? 'Choose Different Image' : 'Upload Image (PNG/JPG)'}
                  </button>
                </div>
              )}

              {/* AI Image Text Recognition & Live Font Editor */}
              {isImageOcr && doc.imageOcr && (
                <div className="space-y-3 px-1">
                  {selectedOcrRegion ? (
                    <div className="space-y-2.5">
                      <div className="p-2 rounded-md border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200 truncate">
                            {selectedOcrRegion.detectedFontDescription}
                          </span>
                          <span className="font-mono tabular-nums text-[#1473E6] shrink-0">
                            {Math.round(selectedOcrRegion.confidence * 100)}%
                          </span>
                        </div>
                        <div className="text-[10px] text-neutral-500 capitalize">
                          Match: {selectedOcrRegion.fontFamily} · {selectedOcrRegion.category.replace('_', ' ')}
                        </div>
                      </div>

                      <label className="block space-y-1">
                        <span className="text-[11px] text-neutral-500">Text Content</span>
                        <textarea
                          rows={2}
                          value={selectedOcrRegion.text}
                          onChange={(e) =>
                            onUpdateOcrRegion(
                              selectedOcrRegion.id,
                              { text: e.target.value, isModified: true },
                              { commitHistory: false, triggerInpaint: true }
                            )
                          }
                          onBlur={() =>
                            onUpdateOcrRegion(
                              selectedOcrRegion.id,
                              {},
                              { commitHistory: true, triggerInpaint: true }
                            )
                          }
                          className="w-full px-2 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs focus:outline-none focus:border-[#1473E6]"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[11px] text-neutral-500">Font Family</span>
                        <select
                          value={selectedOcrRegion.fontFamily}
                          onChange={(e) =>
                            onUpdateOcrRegion(
                              selectedOcrRegion.id,
                              { fontFamily: e.target.value, isModified: true },
                              { commitHistory: true, triggerInpaint: true }
                            )
                          }
                          className="w-full px-2 py-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs"
                        >
                          {AVAILABLE_WEB_FONTS.map((f) => (
                            <option key={f} value={f}>
                              {f}
                            </option>
                          ))}
                        </select>
                      </label>

                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="space-y-1">
                          <span className="text-[11px] text-neutral-500">Weight</span>
                          <select
                            value={selectedOcrRegion.fontWeight}
                            onChange={(e) =>
                              onUpdateOcrRegion(
                                selectedOcrRegion.id,
                                { fontWeight: Number(e.target.value), isModified: true },
                                { commitHistory: true, triggerInpaint: true }
                              )
                            }
                            className="w-full px-2 py-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-mono"
                          >
                            {[300, 400, 500, 600, 700, 800, 900].map((w) => (
                              <option key={w} value={w}>
                                {w}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="space-y-1">
                          <span className="text-[11px] text-neutral-500">Size (px)</span>
                          <input
                            type="number"
                            min={8}
                            max={240}
                            value={selectedOcrRegion.fontSizePx}
                            onChange={(e) =>
                              onUpdateOcrRegion(
                                selectedOcrRegion.id,
                                {
                                  fontSizePx: Math.max(8, Number(e.target.value) || 12),
                                  isModified: true,
                                },
                                { commitHistory: false, triggerInpaint: true }
                              )
                            }
                            className="w-full px-2 py-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-mono tabular-nums"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="space-y-1">
                          <span className="text-[11px] text-neutral-500">Text Color</span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={selectedOcrRegion.color}
                              onChange={(e) =>
                                onUpdateOcrRegion(
                                  selectedOcrRegion.id,
                                  { color: e.target.value, isModified: true },
                                  { commitHistory: true, triggerInpaint: true }
                                )
                              }
                              className="w-7 h-7 rounded border border-neutral-300 dark:border-neutral-700 cursor-pointer shrink-0"
                            />
                            <span className="text-[11px] font-mono text-neutral-600 dark:text-neutral-300 truncate">
                              {selectedOcrRegion.color}
                            </span>
                          </div>
                        </label>

                        <div className="space-y-1">
                          <span className="text-[11px] text-neutral-500">Align & Style</span>
                          <div className="flex items-center gap-1">
                            {(['left', 'center', 'right'] as const).map((al) => (
                              <button
                                key={al}
                                type="button"
                                onClick={() =>
                                  onUpdateOcrRegion(
                                    selectedOcrRegion.id,
                                    { alignment: al, isModified: true },
                                    { commitHistory: true, triggerInpaint: true }
                                  )
                                }
                                className={`p-1 rounded border cursor-pointer ${
                                  selectedOcrRegion.alignment === al
                                    ? 'border-[#1473E6] bg-blue-50 dark:bg-blue-950/40 text-[#1473E6]'
                                    : 'border-neutral-300 dark:border-neutral-700'
                                }`}
                                title={`Align ${al}`}
                              >
                                {al === 'left' ? (
                                  <AlignLeft className="w-3 h-3" />
                                ) : al === 'center' ? (
                                  <AlignCenter className="w-3 h-3" />
                                ) : (
                                  <AlignRight className="w-3 h-3" />
                                )}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateOcrRegion(
                                  selectedOcrRegion.id,
                                  { italic: !selectedOcrRegion.italic, isModified: true },
                                  { commitHistory: true, triggerInpaint: true }
                                )
                              }
                              className={`px-1.5 py-0.5 rounded border text-[11px] italic cursor-pointer ${
                                selectedOcrRegion.italic
                                  ? 'border-[#1473E6] bg-blue-50 dark:bg-blue-950/40 text-[#1473E6]'
                                  : 'border-neutral-300 dark:border-neutral-700'
                              }`}
                              title="Italic"
                            >
                              I
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="space-y-0.5">
                          <div className="flex justify-between text-[10px] text-neutral-500">
                            <span>Tracking</span>
                            <span className="font-mono tabular-nums">
                              {selectedOcrRegion.letterSpacingEm.toFixed(2)}em
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-0.06}
                            max={0.35}
                            step={0.01}
                            value={selectedOcrRegion.letterSpacingEm}
                            onChange={(e) =>
                              onUpdateOcrRegion(
                                selectedOcrRegion.id,
                                {
                                  letterSpacingEm: Number(e.target.value),
                                  isModified: true,
                                },
                                { commitHistory: false, triggerInpaint: true }
                              )
                            }
                            className="w-full accent-[#1473E6]"
                          />
                        </label>

                        <label className="space-y-0.5">
                          <div className="flex justify-between text-[10px] text-neutral-500">
                            <span>Rotation</span>
                            <span className="font-mono tabular-nums">
                              {selectedOcrRegion.rotationDeg}°
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-180}
                            max={180}
                            step={1}
                            value={selectedOcrRegion.rotationDeg}
                            onChange={(e) =>
                              onUpdateOcrRegion(
                                selectedOcrRegion.id,
                                {
                                  rotationDeg: Number(e.target.value),
                                  isModified: true,
                                },
                                { commitHistory: false, triggerInpaint: true }
                              )
                            }
                            className="w-full accent-[#1473E6]"
                          />
                        </label>
                      </div>

                      <div className="flex items-center gap-1.5 pt-1">
                        {isRegionModified(selectedOcrRegion) && (
                          <button
                            type="button"
                            onClick={() => onResetOcrRegion(selectedOcrRegion.id)}
                            className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-[11px] font-medium cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Restore</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteOcrRegion(selectedOcrRegion.id)}
                          className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded border border-red-200 dark:border-red-900/60 text-[#E1251B] hover:bg-red-50 dark:hover:bg-red-950/30 text-[11px] font-medium cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Erase Text</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
                        Click directly on any visible text in the image to edit text, font, size, color, or position.
                      </p>
                      <button
                        type="button"
                        disabled={doc.imageOcr.isScanning}
                        onClick={onRetryOcrScan}
                        className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 text-xs font-medium cursor-pointer"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${
                            doc.imageOcr.isScanning ? 'animate-spin' : ''
                          }`}
                        />
                        <span>
                          {doc.imageOcr.isScanning
                            ? 'Scanning...'
                            : `Re-scan Text (${doc.imageOcr.regions.length})`}
                        </span>
                      </button>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onExportImage('png')}
                          className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-md bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-[11px] font-semibold cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          <span>Export PNG</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onExportImage('jpeg')}
                          className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-md border border-neutral-300 dark:border-neutral-700 text-[11px] font-semibold cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          <span>Export JPG</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Redact Apply CTA */}
              {(toolMode === 'redact' || redactionCount > 0) && (
                <div className="p-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 space-y-2">
                  <div className="text-[11px] font-semibold text-red-800 dark:text-red-300">
                    Redaction Marks ({redactionCount})
                  </div>
                  <p className="text-[11px] text-red-700 dark:text-red-400 leading-snug">
                    Drag boxes over sensitive content, then apply to permanently remove underlying text.
                  </p>
                  <button
                    type="button"
                    disabled={redactionCount === 0}
                    onClick={onApplyRedactionsNow}
                    className="w-full py-1.5 px-2.5 rounded-md bg-[#E1251B] hover:bg-[#C81E15] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                  >
                    Apply Redactions
                  </button>
                </div>
              )}
            </div>

            {/* Document Actions (Organize / Convert / Protect) */}
            <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-1">
              <div className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 mb-1.5 px-1">
                Pages, Convert & Protect
              </div>
              {[
                { modal: 'organize' as const, label: 'Organize Pages', icon: <LayoutGrid className="w-3.5 h-3.5 text-[#1473E6]" /> },
                { modal: 'merge' as const, label: 'Combine Files', icon: <Combine className="w-3.5 h-3.5 text-[#1473E6]" /> },
                { modal: 'split' as const, label: 'Split PDF', icon: <Scissors className="w-3.5 h-3.5 text-[#1473E6]" /> },
                { modal: 'watermark' as const, label: 'Add Watermark', icon: <Layers className="w-3.5 h-3.5 text-[#E1251B]" /> },
                { modal: 'headerFooter' as const, label: 'Header & Page Numbers', icon: <FileText className="w-3.5 h-3.5 text-[#E1251B]" /> },
                { modal: 'crop' as const, label: 'Crop Pages', icon: <Crop className="w-3.5 h-3.5 text-[#E1251B]" /> },
                { modal: 'compress' as const, label: 'Compress PDF', icon: <Minimize2 className="w-3.5 h-3.5 text-violet-600" /> },
                { modal: 'convert' as const, label: 'Export / Convert PDF', icon: <FileImage className="w-3.5 h-3.5 text-teal-600" /> },
                { modal: 'compare' as const, label: 'Compare Files', icon: <ArrowLeftRight className="w-3.5 h-3.5 text-amber-600" /> },
              ].map((action) => (
                <button
                  key={action.modal}
                  type="button"
                  onClick={() => onOpenModal(action.modal)}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  {action.icon}
                  <span>{action.label}</span>
                </button>
              ))}
            </div>
          </div>
        </aside>
      ) : (
        <div className="w-10 bg-white dark:bg-[#232428] border-r border-neutral-200 dark:border-neutral-800 flex flex-col items-center py-2 shrink-0">
          <button
            type="button"
            onClick={() => setLeftRailOpen(true)}
            className="p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer"
            title="Expand Acrobat Tools"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Center PDF Viewport Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Contextual Document Toolbar */}
        <div className="h-11 bg-white dark:bg-[#232428] border-b border-neutral-200 dark:border-neutral-800 px-3 flex items-center justify-between gap-3 shrink-0 overflow-x-auto no-scrollbar">
          {/* Quick Tool Pills */}
          <div className="flex items-center gap-1 shrink-0">
            {[
              { id: 'select', label: 'Select', icon: <MousePointer className="w-3.5 h-3.5" /> },
              { id: 'pan', label: 'Hand Pan', icon: <Hand className="w-3.5 h-3.5" /> },
              { id: 'text', label: 'Text', icon: <Type className="w-3.5 h-3.5" /> },
              { id: 'highlight', label: 'Highlight', icon: <Highlighter className="w-3.5 h-3.5" /> },
              { id: 'draw', label: 'Draw', icon: <PenLine className="w-3.5 h-3.5" /> },
              { id: 'signature', label: 'Sign', icon: <PenTool className="w-3.5 h-3.5" /> },
              { id: 'redact', label: 'Redact', icon: <EyeOff className="w-3.5 h-3.5" /> },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setToolMode(t.id as EditorToolMode)}
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  toolMode === t.id
                    ? 'bg-[#1473E6]/12 text-[#1473E6]'
                    : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                }`}
                title={t.label}
              >
                {t.icon}
              </button>
            ))}
          </div>

          {/* Page Stepper */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => jumpToPage(currentPage - 1)}
              disabled={currentPage <= 1}
              className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-35 cursor-pointer"
              title="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = parseInt(pageInput, 10);
                if (!isNaN(parsed)) jumpToPage(parsed);
              }}
              className="flex items-center gap-1 text-xs font-mono tabular-nums"
            >
              <input
                type="text"
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                onBlur={() => {
                  const parsed = parseInt(pageInput, 10);
                  if (!isNaN(parsed)) jumpToPage(parsed);
                  else setPageInput(String(currentPage));
                }}
                className="w-9 text-center py-0.5 rounded border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs focus:outline-none focus:border-[#1473E6]"
              />
              <span className="text-neutral-500">/ {doc.pageCount}</span>
            </form>
            <button
              type="button"
              onClick={() => jumpToPage(currentPage + 1)}
              disabled={currentPage >= doc.pageCount}
              className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-35 cursor-pointer"
              title="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Zoom & View Controls */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))}
              className="p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <select
              value={Math.round(zoom * 100)}
              onChange={(e) => setZoom(Number(e.target.value) / 100)}
              className="px-2 py-1 rounded border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs font-mono tabular-nums cursor-pointer"
            >
              {[50, 75, 90, 100, 110, 125, 150, 175, 200].map((pct) => (
                <option key={pct} value={pct}>
                  {pct}%
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.15).toFixed(2))))}
              className="p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewRotation((r) => (r + 90) % 360)}
              className="p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 cursor-pointer"
              title="Rotate View 90°"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen((s) => !s)}
              className={`p-1.5 rounded transition-colors cursor-pointer ${
                searchOpen
                  ? 'bg-[#1473E6]/12 text-[#1473E6]'
                  : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
              title="Find Text in PDF (Ctrl+F)"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Collapsible Find Bar */}
        {searchOpen && (
          <div className="bg-white dark:bg-[#232428] border-b border-neutral-200 dark:border-neutral-800 px-4 py-2 flex flex-wrap items-center gap-3 shrink-0">
            <form onSubmit={handleSearch} className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Find text in document..."
                  className="pl-8 pr-3 py-1 rounded border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs w-60 focus:outline-none focus:border-[#1473E6]"
                />
              </div>
              <button
                type="submit"
                disabled={isSearching}
                className="px-3 py-1 rounded bg-[#1473E6] text-white text-xs font-medium cursor-pointer"
              >
                {isSearching ? 'Searching...' : 'Find'}
              </button>
            </form>

            {searchHits.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto text-xs">
                <span className="text-neutral-500 font-mono tabular-nums">
                  {searchHits.reduce((acc, h) => acc + h.matchCount, 0)} matches:
                </span>
                {searchHits.map((hit) => (
                  <button
                    key={hit.pageNumber}
                    type="button"
                    onClick={() => jumpToPage(hit.pageNumber)}
                    className="px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 hover:bg-[#1473E6]/15 text-neutral-700 dark:text-neutral-200 font-mono text-[11px] cursor-pointer"
                    title={hit.snippets[0]}
                  >
                    p.{hit.pageNumber} ({hit.matchCount})
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              className="ml-auto p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Scrollable Multi-Page PDF Canvas */}
        <div
          ref={viewportRef}
          className={`flex-1 overflow-auto p-6 space-y-6 ${
            toolMode === 'pan' ? 'cursor-grab active:cursor-grabbing' : ''
          }`}
          onPointerDown={(e) => {
            if (toolMode !== 'pan' || !viewportRef.current) return;
            panDragRef.current = {
              active: true,
              startX: e.clientX,
              startY: e.clientY,
              scrollLeft: viewportRef.current.scrollLeft,
              scrollTop: viewportRef.current.scrollTop,
            };
          }}
          onPointerMove={(e) => {
            if (!panDragRef.current?.active || !viewportRef.current) return;
            viewportRef.current.scrollLeft =
              panDragRef.current.scrollLeft - (e.clientX - panDragRef.current.startX);
            viewportRef.current.scrollTop =
              panDragRef.current.scrollTop - (e.clientY - panDragRef.current.startY);
          }}
          onPointerUp={() => {
            panDragRef.current = null;
          }}
        >
          {isLoadingPdf && (
            <div className="max-w-[640px] mx-auto bg-white dark:bg-[#232428] rounded-lg border border-neutral-200 dark:border-neutral-800 p-12 text-center text-sm text-neutral-500">
              Rendering PDF pages...
            </div>
          )}

          {loadError && (
            <div className="max-w-[540px] mx-auto bg-white dark:bg-[#232428] rounded-lg border border-red-300 dark:border-red-900 p-6 text-center space-y-2">
              <div className="text-sm font-semibold text-red-700 dark:text-red-400">
                Could not render PDF
              </div>
              <p className="text-xs text-neutral-600 dark:text-neutral-400">{loadError}</p>
            </div>
          )}

          {isImageOcr && doc.imageOcr ? (
            <ImageOcrCanvas
              imageOcr={doc.imageOcr}
              zoom={zoom}
              viewRotation={viewRotation}
              toolMode={toolMode}
              toolStyle={toolStyle}
              selectedRegionId={selectedOcrRegionId}
              onSelectRegion={onSelectOcrRegion}
              onUpdateRegion={onUpdateOcrRegion}
              onResetRegion={onResetOcrRegion}
              onDeleteRegion={onDeleteOcrRegion}
              onRetryScan={onRetryOcrScan}
              annotations={doc.annotations}
              selectedAnnotationId={selectedAnnotationId}
              onSelectAnnotation={setSelectedAnnotationId}
              onAddAnnotation={onAddAnnotation}
              onDeleteAnnotation={onDeleteAnnotation}
              activeSignature={activeSignature}
              pendingImageDataUrl={pendingImageDataUrl}
              onRequestImageUpload={onRequestImageUpload}
              onRequestSignatureModal={() => onOpenModal('signature')}
            />
          ) : (
            !isLoadingPdf &&
            !loadError &&
            proxy &&
            Array.from({ length: proxy.numPages }, (_, i) => i + 1).map((pageNum) => (
              <PdfPageCanvas
                key={`${doc.id}-p${pageNum}`}
                proxy={proxy}
                pageNumber={pageNum}
                zoom={zoom}
                viewRotation={viewRotation}
                toolMode={toolMode}
                toolStyle={toolStyle}
                annotations={doc.annotations}
                selectedAnnotationId={selectedAnnotationId}
                onSelectAnnotation={setSelectedAnnotationId}
                onAddAnnotation={onAddAnnotation}
                onUpdateAnnotation={onUpdateAnnotation}
                onDeleteAnnotation={onDeleteAnnotation}
                activeSignature={activeSignature}
                pendingImageDataUrl={pendingImageDataUrl}
                onRequestImageUpload={onRequestImageUpload}
                onRequestSignatureModal={() => onOpenModal('signature')}
                onPageVisible={handlePageVisible}
              />
            ))
          )}
        </div>
      </div>

      {/* Right Expandable Drawer + Icon Rail (Acrobat Pro Inspector) */}
      {rightTab && (
        <aside className="w-[248px] bg-white dark:bg-[#232428] border-l border-neutral-200 dark:border-neutral-800 flex flex-col shrink-0">
          <div className="h-10 px-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
            <span className="font-display text-xs font-semibold text-neutral-800 dark:text-neutral-200">
              {rightTab === 'thumbnails'
                ? 'Page Thumbnails'
                : rightTab === 'comments'
                ? `Edits & Comments (${doc.annotations.length})`
                : 'Document Properties'}
            </span>
            <button
              type="button"
              onClick={() => setRightTab(null)}
              className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 cursor-pointer"
              title="Close panel"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            {rightTab === 'thumbnails' && isImageOcr && doc.imageOcr && (
              <div className="space-y-2.5">
                <div className="w-full flex flex-col items-center gap-1.5 p-2 rounded-lg border border-[#1473E6] bg-blue-50/50 dark:bg-blue-950/30">
                  <img
                    src={doc.imageOcr.reconstructedBgDataUrl || doc.imageOcr.originalDataUrl}
                    alt={doc.name}
                    className="max-w-[130px] max-h-40 object-contain bg-white border border-neutral-200 dark:border-neutral-700"
                  />
                  <span className="text-[11px] font-mono tabular-nums text-neutral-600 dark:text-neutral-300">
                    {doc.imageOcr.naturalWidth} × {doc.imageOcr.naturalHeight} px
                  </span>
                </div>
              </div>
            )}

            {rightTab === 'thumbnails' && !isImageOcr && proxy && (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => onOpenModal('organize')}
                  className="w-full py-1.5 px-2.5 rounded-md border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-medium text-[#1473E6] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Open Page Organizer</span>
                </button>
                <div className="space-y-2">
                  {Array.from({ length: proxy.numPages }, (_, i) => i + 1).map((p) => (
                    <ThumbnailItem
                      key={p}
                      proxy={proxy}
                      pageNumber={p}
                      isCurrent={currentPage === p}
                      onJump={jumpToPage}
                    />
                  ))}
                </div>
              </div>
            )}

            {rightTab === 'comments' && (
              <div className="space-y-2">
                {isImageOcr && doc.imageOcr && doc.imageOcr.regions.length > 0 && (
                  <div className="space-y-1.5 mb-3">
                    <div className="text-[11px] font-semibold text-neutral-500">
                      Detected Text ({doc.imageOcr.regions.filter((r) => !r.hidden).length})
                    </div>
                    {doc.imageOcr.regions
                      .filter((r) => !r.hidden)
                      .map((reg) => (
                        <div
                          key={reg.id}
                          onClick={() => {
                            onSelectOcrRegion(reg.id);
                            setToolMode('select');
                          }}
                          className={`p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                            selectedOcrRegionId === reg.id
                              ? 'border-[#1473E6] bg-blue-50/40 dark:bg-blue-950/30'
                              : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-neutral-800 dark:text-neutral-200 truncate">
                              {reg.text}
                            </span>
                            <span className="text-[10px] font-mono text-neutral-500 shrink-0">
                              {reg.fontFamily}
                            </span>
                          </div>
                          <div className="text-[10px] text-neutral-500 mt-0.5 font-mono tabular-nums">
                            {reg.fontSizePx}px · w{reg.fontWeight} · {Math.round(reg.confidence * 100)}%
                            {isRegionModified(reg) ? ' · Edited' : ''}
                          </div>
                        </div>
                      ))}
                  </div>
                )}

                {doc.annotations.length === 0 && (!isImageOcr || (doc.imageOcr?.regions.length || 0) === 0) ? (
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 text-center py-8">
                    No annotations or edits yet. Pick a tool on the left to start editing.
                  </p>
                ) : (
                  doc.annotations.map((ann) => (
                    <div
                      key={ann.id}
                      onClick={() => {
                        jumpToPage(ann.pageIndex + 1);
                        setSelectedAnnotationId(ann.id);
                        setToolMode('select');
                      }}
                      className={`p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                        selectedAnnotationId === ann.id
                          ? 'border-[#1473E6] bg-blue-50/40 dark:bg-blue-950/30'
                          : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold capitalize text-neutral-800 dark:text-neutral-200">
                          {ann.type} · p.{ann.pageIndex + 1}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteAnnotation(ann.id);
                          }}
                          className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-950 text-neutral-400 hover:text-[#E1251B] cursor-pointer"
                          title="Remove"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                      {(ann.text || ann.stampLabel) && (
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-1 truncate">
                          {ann.text || ann.stampLabel}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {rightTab === 'properties' && (
              <div className="space-y-3 text-xs">
                <div className="pb-3 border-b border-neutral-200 dark:border-neutral-800 space-y-1 text-neutral-600 dark:text-neutral-400">
                  <div className="flex justify-between">
                    <span>File Size</span>
                    <span className="font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
                      {formatBytes(doc.bytes.byteLength)}
                    </span>
                  </div>
                  {isImageOcr && doc.imageOcr ? (
                    <>
                      <div className="flex justify-between">
                        <span>Dimensions</span>
                        <span className="font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
                          {doc.imageOcr.naturalWidth} × {doc.imageOcr.naturalHeight} px
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Detected Text</span>
                        <span className="font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
                          {doc.imageOcr.regions.length} blocks
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between">
                      <span>Page Count</span>
                      <span className="font-mono tabular-nums text-neutral-900 dark:text-neutral-100">
                        {doc.pageCount}
                      </span>
                    </div>
                  )}
                </div>

                {(['title', 'author', 'subject', 'keywords'] as const).map((field) => (
                  <label key={field} className="block space-y-1">
                    <span className="capitalize text-[11px] font-medium text-neutral-600 dark:text-neutral-400">
                      {field}
                    </span>
                    <input
                      type="text"
                      value={metaDraft[field]}
                      onChange={(e) =>
                        setMetaDraft((m) => ({ ...m, [field]: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs focus:outline-none focus:border-[#1473E6]"
                    />
                  </label>
                ))}

                <button
                  type="button"
                  onClick={() => onUpdateMetadata(metaDraft)}
                  className="w-full py-1.5 px-3 rounded-md bg-[#1473E6] hover:bg-[#0D62CC] text-white text-xs font-semibold cursor-pointer"
                >
                  Update Properties
                </button>
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Right Narrow Rail */}
      <div className="w-11 bg-white dark:bg-[#232428] border-l border-neutral-200 dark:border-neutral-800 flex flex-col items-center py-2 gap-1.5 shrink-0">
        {[
          { id: 'thumbnails' as const, label: 'Page Thumbnails', icon: <LayoutGrid className="w-4 h-4" /> },
          { id: 'comments' as const, label: 'Comments & Edits', icon: <MessageSquare className="w-4 h-4" /> },
          { id: 'properties' as const, label: 'Document Properties', icon: <Info className="w-4 h-4" /> },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setRightTab((cur) => (cur === tab.id ? null : tab.id))}
            className={`p-2 rounded-md transition-colors cursor-pointer ${
              rightTab === tab.id
                ? 'bg-[#1473E6]/12 text-[#1473E6]'
                : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-800 dark:hover:text-neutral-200'
            }`}
            title={tab.label}
          >
            {tab.icon}
          </button>
        ))}
      </div>
    </div>
  );
};
