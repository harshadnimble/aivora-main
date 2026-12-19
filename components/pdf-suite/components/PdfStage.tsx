import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Minus,
  Plus,
  Redo2,
  RotateCw,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type {
  ActiveTool,
  AnnotationKind,
  AnnotationRecord,
  NormalizedPoint,
} from '../types';
import { renderPageToCanvas, type PdfJsDocument, type WatermarkConfig } from '../lib/pdfClient';

interface PdfStageProps {
  doc: PdfJsDocument | null;
  fileName: string;
  pageOrder: number[];
  rotations: Record<number, number>;
  currentPageIndex: number;
  zoom: number;
  activeTool: ActiveTool;
  annotateMode: AnnotationKind;
  annotateColor: string;
  strokeWidth: number;
  annotations: AnnotationRecord[];
  pendingText: string;
  pendingSignature: { dataUrl?: string; text?: string } | null;
  watermark: WatermarkConfig;
  canUndo: boolean;
  canRedo: boolean;
  isExporting: boolean;
  onChangePageIndex: (idx: number) => void;
  onChangeZoom: (z: number) => void;
  onRotateCurrent: () => void;
  onAddAnnotation: (ann: Omit<AnnotationRecord, 'id' | 'createdAt'>) => void;
  onRemoveAnnotation: (id: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onExport: () => void;
}

export function PdfStage({
  doc,
  fileName,
  pageOrder,
  rotations,
  currentPageIndex,
  zoom,
  activeTool,
  annotateMode,
  annotateColor,
  strokeWidth,
  annotations,
  pendingText,
  pendingSignature,
  watermark,
  canUndo,
  canRedo,
  isExporting,
  onChangePageIndex,
  onChangeZoom,
  onRotateCurrent,
  onAddAnnotation,
  onRemoveAnnotation,
  onUndo,
  onRedo,
  onExport,
}: PdfStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [pageSize, setPageSize] = useState({ width: 612, height: 792 });
  const [draftRect, setDraftRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [draftPoints, setDraftPoints] = useState<NormalizedPoint[] | null>(null);
  const startPtRef = useRef<NormalizedPoint | null>(null);

  const origPageNum = pageOrder[currentPageIndex] ?? 1;
  const rotOffset = rotations[origPageNum] ?? 0;

  useEffect(() => {
    if (!doc || !canvasRef.current) return;
    let cancelled = false;
    renderPageToCanvas(doc, origPageNum, canvasRef.current, zoom, rotOffset)
      .then((size) => {
        if (!cancelled) setPageSize(size);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [doc, origPageNum, zoom, rotOffset]);

  const effectiveDrawMode: AnnotationKind | null =
    activeTool === 'redact'
      ? 'redact'
      : activeTool === 'annotate'
        ? annotateMode
        : activeTool === 'sign'
          ? pendingSignature
            ? 'signature'
            : annotateMode === 'date' || annotateMode === 'checkmark' || annotateMode === 'text'
              ? annotateMode
              : 'signature'
          : null;

  const getNormalizedPoint = (e: React.PointerEvent): NormalizedPoint | null => {
    const el = overlayRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!effectiveDrawMode) return;
    if ((e.target as HTMLElement).closest('button')) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;

    // One-click stamps
    if (effectiveDrawMode === 'note') {
      onAddAnnotation({
        pageNumber: origPageNum,
        type: 'note',
        x: Math.min(0.76, pt.x),
        y: Math.min(0.88, pt.y),
        width: 0.2,
        height: 0.08,
        color: '#F59E0B',
        text: pendingText.trim() || 'Review note',
        authorName: 'Workspace User',
      });
      return;
    }
    if (effectiveDrawMode === 'text') {
      onAddAnnotation({
        pageNumber: origPageNum,
        type: 'text',
        x: pt.x,
        y: pt.y,
        width: 0.28,
        height: 0.04,
        color: annotateColor,
        text: pendingText.trim() || 'Added text',
        fontSize: 14,
        authorName: 'Workspace User',
      });
      return;
    }
    if (effectiveDrawMode === 'date') {
      onAddAnnotation({
        pageNumber: origPageNum,
        type: 'date',
        x: pt.x,
        y: pt.y,
        width: 0.16,
        height: 0.035,
        color: '#0F172A',
        text: new Date().toISOString().slice(0, 10),
        fontSize: 13,
        authorName: 'Workspace User',
      });
      return;
    }
    if (effectiveDrawMode === 'checkmark') {
      onAddAnnotation({
        pageNumber: origPageNum,
        type: 'checkmark',
        x: pt.x,
        y: pt.y,
        width: 0.035,
        height: 0.035,
        color: '#15803D',
        authorName: 'Workspace User',
      });
      return;
    }
    if (effectiveDrawMode === 'signature') {
      const sigText = pendingSignature?.text || 'Signature';
      onAddAnnotation({
        pageNumber: origPageNum,
        type: 'signature',
        x: Math.min(0.72, Math.max(0, pt.x - 0.12)),
        y: Math.min(0.88, Math.max(0, pt.y - 0.04)),
        width: 0.26,
        height: 0.085,
        color: '#0F172A',
        imageDataUrl: pendingSignature?.dataUrl,
        text: pendingSignature?.dataUrl ? undefined : sigText,
        authorName: 'Workspace User',
      });
      return;
    }

    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    startPtRef.current = pt;
    if (effectiveDrawMode === 'draw') {
      setDraftPoints([pt]);
    } else {
      setDraftRect({ x: pt.x, y: pt.y, w: 0, h: 0 });
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!startPtRef.current || !effectiveDrawMode) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;
    if (effectiveDrawMode === 'draw') {
      setDraftPoints((prev) => (prev ? [...prev, pt] : [pt]));
    } else {
      const sx = startPtRef.current.x;
      const sy = startPtRef.current.y;
      setDraftRect({
        x: Math.min(sx, pt.x),
        y: Math.min(sy, pt.y),
        w: Math.abs(pt.x - sx),
        h: Math.abs(pt.y - sy),
      });
    }
  };

  const handlePointerUp = () => {
    if (!startPtRef.current || !effectiveDrawMode) return;
    if (effectiveDrawMode === 'draw' && draftPoints && draftPoints.length > 1) {
      onAddAnnotation({
        pageNumber: origPageNum,
        type: 'draw',
        x: 0,
        y: 0,
        width: 1,
        height: 1,
        color: annotateColor,
        strokeWidth,
        opacity: 0.92,
        points: draftPoints,
        authorName: 'Workspace User',
      });
    } else if (draftRect && draftRect.w > 0.012 && draftRect.h > 0.008) {
      onAddAnnotation({
        pageNumber: origPageNum,
        type: effectiveDrawMode,
        x: draftRect.x,
        y: draftRect.y,
        width: draftRect.w,
        height: draftRect.h,
        color: effectiveDrawMode === 'redact' ? '#000000' : annotateColor,
        opacity: effectiveDrawMode === 'highlight' ? 0.34 : 1,
        authorName: 'Workspace User',
      });
    }
    startPtRef.current = null;
    setDraftPoints(null);
    setDraftRect(null);
  };

  const pageAnnots = annotations.filter((a) => a.pageNumber === origPageNum);

  return (
    <div className="flex-1 min-w-0 flex flex-col bg-[#E5E7EB] overflow-hidden">
      {/* Compact Document Controls Bar */}
      <div className="h-11 shrink-0 bg-white border-b border-[#E2E8F0] px-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[13px] font-medium text-[#0F172A] truncate max-w-[240px]">
            {fileName}
          </span>
          <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={currentPageIndex <= 0}
              onClick={() => onChangePageIndex(currentPageIndex - 1)}
              className="p-1 rounded hover:bg-[#F1F5F9] disabled:opacity-35 text-[#334155] cursor-pointer"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-[12.5px] font-mono text-[#334155] tabular-nums px-1 whitespace-nowrap">
              {currentPageIndex + 1} / {pageOrder.length}
            </span>
            <button
              type="button"
              disabled={currentPageIndex >= pageOrder.length - 1}
              onClick={() => onChangePageIndex(currentPageIndex + 1)}
              className="p-1 rounded hover:bg-[#F1F5F9] disabled:opacity-35 text-[#334155] cursor-pointer"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo"
            className="p-1.5 rounded hover:bg-[#F1F5F9] disabled:opacity-35 text-[#475569] cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo"
            className="p-1.5 rounded hover:bg-[#F1F5F9] disabled:opacity-35 text-[#475569] cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <span className="w-px h-4 bg-[#E2E8F0] mx-1" aria-hidden="true" />
          <button
            type="button"
            onClick={() => onChangeZoom(Math.max(0.5, Number((zoom - 0.15).toFixed(2))))}
            title="Zoom out"
            className="p-1.5 rounded hover:bg-[#F1F5F9] text-[#475569] cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onChangeZoom(1.1)}
            title="Reset zoom"
            className="text-[12px] font-mono tabular-nums text-[#334155] hover:bg-[#F1F5F9] px-1.5 py-1 rounded cursor-pointer whitespace-nowrap"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => onChangeZoom(Math.min(2.4, Number((zoom + 0.15).toFixed(2))))}
            title="Zoom in"
            className="p-1.5 rounded hover:bg-[#F1F5F9] text-[#475569] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRotateCurrent}
            title="Rotate current page"
            className="p-1.5 rounded hover:bg-[#F1F5F9] text-[#475569] cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <span className="w-px h-4 bg-[#E2E8F0] mx-1" aria-hidden="true" />
          <button
            type="button"
            disabled={isExporting}
            onClick={onExport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-50 text-white text-[12.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? 'Exporting…' : 'Export PDF'}</span>
          </button>
        </div>
      </div>

      {/* Interactive Mode Hint Strip */}
      {effectiveDrawMode && (
        <div className="h-8 shrink-0 bg-[#FEF2F2] border-b border-[#FECACA] px-4 flex items-center justify-between text-[12px] text-[#991B1B]">
          <span>
            {effectiveDrawMode === 'redact'
              ? 'Drag a rectangle over sensitive text to mark it for permanent pixel redaction on export.'
              : effectiveDrawMode === 'draw'
                ? 'Click and drag on the page to draw freehand.'
                : effectiveDrawMode === 'highlight' ||
                    effectiveDrawMode === 'underline' ||
                    effectiveDrawMode === 'strikethrough'
                  ? `Drag a box on the page to apply ${effectiveDrawMode}.`
                  : `Click anywhere on the page to place ${effectiveDrawMode}.`}
          </span>
          <span className="font-mono text-[11px] tabular-nums shrink-0">
            {pageAnnots.length} item{pageAnnots.length === 1 ? '' : 's'} on page
          </span>
        </div>
      )}

      {/* Scrollable Page Stage */}
      <div className="flex-1 overflow-auto workbench-scroll p-6 sm:p-8 flex justify-center items-start">
        <div
          className="relative bg-white shadow-[0_6px_28px_rgba(15,23,42,0.14)] ring-1 ring-black/5 shrink-0 select-none"
          style={{ width: pageSize.width, height: pageSize.height }}
        >
          <canvas ref={canvasRef} className="block" />

          {/* Live Watermark Preview */}
          {watermark.enabled && watermark.text.trim() && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden flex items-center justify-center">
              <span
                className="font-display font-bold whitespace-nowrap select-none"
                style={{
                  color: watermark.color,
                  opacity: watermark.opacity,
                  fontSize: `${watermark.fontSize * zoom}px`,
                  transform: `rotate(${-watermark.rotation}deg)`,
                }}
              >
                {watermark.text}
              </span>
            </div>
          )}

          {/* Interactive Overlay Layer */}
          <div
            ref={overlayRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className={`absolute inset-0 ${
              effectiveDrawMode ? 'cursor-crosshair touch-none' : 'pointer-events-none'
            }`}
          >
            {/* Existing SVG freehand strokes */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
              {pageAnnots
                .filter((a) => a.type === 'draw' && a.points && a.points.length > 1)
                .map((a) => (
                  <polyline
                    key={a.id}
                    fill="none"
                    stroke={a.color}
                    strokeWidth={(a.strokeWidth ?? 2.2) * 0.18}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={a.opacity ?? 0.92}
                    points={a.points!.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')}
                  />
                ))}
              {draftPoints && draftPoints.length > 1 && (
                <polyline
                  fill="none"
                  stroke={annotateColor}
                  strokeWidth={strokeWidth * 0.18}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={0.85}
                  points={draftPoints.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')}
                />
              )}
            </svg>

            {/* Box / Stamp Annotations */}
            {pageAnnots.map((ann) => {
              if (ann.type === 'draw') return null;
              const style: React.CSSProperties = {
                left: `${ann.x * 100}%`,
                top: `${ann.y * 100}%`,
                width: `${ann.width * 100}%`,
                height: `${ann.height * 100}%`,
              };

              return (
                <div
                  key={ann.id}
                  className="group absolute pointer-events-auto"
                  style={style}
                >
                  {ann.type === 'highlight' && (
                    <div
                      className="w-full h-full"
                      style={{ backgroundColor: ann.color, opacity: ann.opacity ?? 0.34 }}
                    />
                  )}
                  {ann.type === 'underline' && (
                    <div
                      className="absolute bottom-0 left-0 right-0 h-[2.5px]"
                      style={{ backgroundColor: ann.color }}
                    />
                  )}
                  {ann.type === 'strikethrough' && (
                    <div
                      className="absolute top-1/2 left-0 right-0 h-[2.5px] -translate-y-1/2"
                      style={{ backgroundColor: ann.color }}
                    />
                  )}
                  {ann.type === 'redact' && (
                    <div className="w-full h-full bg-black border border-red-500/80 flex items-center justify-center">
                      <span className="text-[10px] font-mono text-white/80 tracking-wide">
                        REDACT
                      </span>
                    </div>
                  )}
                  {ann.type === 'note' && (
                    <div className="w-full h-full bg-[#FEF3C7] border border-[#D97706]/50 rounded-sm p-1.5 text-[11px] leading-snug text-[#451A03] overflow-hidden shadow-sm">
                      {ann.text}
                    </div>
                  )}
                  {(ann.type === 'text' || ann.type === 'date') && (
                    <div
                      className="font-sans whitespace-nowrap leading-tight"
                      style={{ color: ann.color, fontSize: `${(ann.fontSize ?? 13) * zoom}px` }}
                    >
                      {ann.text}
                    </div>
                  )}
                  {ann.type === 'checkmark' && (
                    <span className="text-[#15803D] font-bold text-xl leading-none">✓</span>
                  )}
                  {ann.type === 'signature' && (
                    <div className="w-full h-full flex items-center justify-center border border-dashed border-[#0F172A]/25 rounded-sm px-1">
                      {ann.imageDataUrl ? (
                        <img
                          src={ann.imageDataUrl}
                          alt="Placed signature"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <span className="font-signature text-[28px] text-[#0F172A] leading-none truncate">
                          {ann.text}
                        </span>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveAnnotation(ann.id);
                    }}
                    title="Remove item"
                    className="hidden group-hover:flex absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-[#0F172A] text-white items-center justify-center shadow cursor-pointer"
                  >
                    {ann.type === 'redact' ? <Trash2 className="w-3 h-3" /> : <X className="w-3 h-3" />}
                  </button>
                </div>
              );
            })}

            {/* Live Drag Preview */}
            {draftRect && (
              <div
                className="pointer-events-none absolute border"
                style={{
                  left: `${draftRect.x * 100}%`,
                  top: `${draftRect.y * 100}%`,
                  width: `${draftRect.w * 100}%`,
                  height: `${draftRect.h * 100}%`,
                  backgroundColor:
                    effectiveDrawMode === 'redact'
                      ? 'rgba(0,0,0,0.85)'
                      : effectiveDrawMode === 'highlight'
                        ? annotateColor
                        : 'transparent',
                  borderColor: effectiveDrawMode === 'redact' ? '#EF4444' : annotateColor,
                  opacity: effectiveDrawMode === 'highlight' ? 0.35 : 0.9,
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
