import React, { useEffect, useRef, useState } from 'react';
import type * as pdfjsLib from 'pdfjs-dist';
import { MessageSquare, Trash2 } from 'lucide-react';
import type {
  AnnotationItem,
  EditorToolMode,
  PdfNativeTextBlock,
  Point2D,
  SavedSignature,
  ToolStyleConfig,
} from '../types/pdf';
import { extractPdfPageTextBlocks, renderPageToCanvas } from '../utils/pdfEngine';

interface PdfPageCanvasProps {
  proxy: pdfjsLib.PDFDocumentProxy;
  pageNumber: number; // 1-based
  zoom: number;
  viewRotation: number;
  toolMode: EditorToolMode;
  toolStyle: ToolStyleConfig;
  annotations: AnnotationItem[];
  selectedAnnotationId: string | null;
  onSelectAnnotation: (id: string | null) => void;
  onAddAnnotation: (ann: AnnotationItem) => void;
  onUpdateAnnotation: (id: string, patch: Partial<AnnotationItem>, commitHistory?: boolean) => void;
  onDeleteAnnotation: (id: string) => void;
  activeSignature: SavedSignature | null;
  pendingImageDataUrl: string | null;
  onRequestImageUpload: () => void;
  onRequestSignatureModal: () => void;
  onPageVisible?: (pageNumber: number) => void;
}

export const PdfPageCanvas: React.FC<PdfPageCanvasProps> = ({
  proxy,
  pageNumber,
  zoom,
  viewRotation,
  toolMode,
  toolStyle,
  annotations,
  selectedAnnotationId,
  onSelectAnnotation,
  onAddAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
  activeSignature,
  pendingImageDataUrl,
  onRequestImageUpload,
  onRequestSignatureModal,
  onPageVisible,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dims, setDims] = useState<{ width: number; height: number }>({
    width: Math.round(612 * zoom),
    height: Math.round(792 * zoom),
  });
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [openNoteId, setOpenNoteId] = useState<string | null>(null);
  const [nativeBlocks, setNativeBlocks] = useState<PdfNativeTextBlock[]>([]);
  const [activeNativeEdit, setActiveNativeEdit] = useState<{
    block: PdfNativeTextBlock;
    text: string;
  } | null>(null);

  // Drawing / dragging temporary state
  const [draftBox, setDraftBox] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);
  const [draftInk, setDraftInk] = useState<Point2D[] | null>(null);
  const [measureLine, setMeasureLine] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);

  const [dragState, setDragState] = useState<{
    id: string;
    mode: 'move' | 'resize';
    startPointerX: number;
    startPointerY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    hasMoved: boolean;
  } | null>(null);

  // Render PDF page and extract native clickable text blocks
  useEffect(() => {
    let cancelled = false;
    const render = async () => {
      if (!canvasRef.current) return;
      try {
        const size = await renderPageToCanvas(
          proxy,
          pageNumber,
          canvasRef.current,
          zoom,
          viewRotation
        );
        if (!cancelled) {
          setDims(size);
          try {
            const blocks = await extractPdfPageTextBlocks(
              proxy,
              pageNumber,
              canvasRef.current,
              zoom,
              viewRotation
            );
            if (!cancelled) {
              setNativeBlocks(blocks);
            }
          } catch {
            // Ignore text extraction errors on image-only PDFs
          }
        }
      } catch {
        // Ignore cancelled render
      }
    };
    render();
    return () => {
      cancelled = true;
    };
  }, [proxy, pageNumber, zoom, viewRotation]);

  // Intersection observer for active page tracking
  useEffect(() => {
    if (!containerRef.current || !onPageVisible) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.45) {
            onPageVisible(pageNumber);
          }
        }
      },
      { threshold: [0.45] }
    );
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [pageNumber, onPageVisible]);

  const getNormalizedCoords = (e: React.PointerEvent<HTMLDivElement>): Point2D => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    return { x, y };
  };

  const pageIndex = pageNumber - 1;
  const pageAnnotations = annotations.filter((a) => a.pageIndex === pageIndex);

  const handleOverlayPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (toolMode === 'pan') return;

    // If clicking empty canvas in select mode, deselect
    if (toolMode === 'select') {
      if (e.target === e.currentTarget) {
        onSelectAnnotation(null);
        setEditingTextId(null);
        setActiveNativeEdit(null);
        setOpenNoteId(null);
      }
      return;
    }

    const pt = getNormalizedCoords(e);

    if (toolMode === 'text') {
      const id = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      onAddAnnotation({
        id,
        pageIndex,
        type: 'text',
        x: Math.min(0.75, pt.x),
        y: Math.min(0.92, pt.y),
        width: 0.28,
        height: 0.06,
        color: toolStyle.color,
        fontSize: toolStyle.fontSize,
        fontFamily: toolStyle.fontFamily,
        bold: toolStyle.bold,
        italic: toolStyle.italic,
        text: 'Type text here',
        createdAt: Date.now(),
      });
      onSelectAnnotation(id);
      setEditingTextId(id);
      return;
    }

    if (toolMode === 'note') {
      const id = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      onAddAnnotation({
        id,
        pageIndex,
        type: 'note',
        x: pt.x,
        y: pt.y,
        width: 0.036,
        height: 0.028,
        color: '#FACC15',
        text: '',
        author: 'Reviewer',
        createdAt: Date.now(),
      });
      onSelectAnnotation(id);
      setOpenNoteId(id);
      return;
    }

    if (toolMode === 'stamp') {
      const id = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const stampColorMap: Record<string, string> = {
        APPROVED: '#16A34A',
        CONFIDENTIAL: '#DC2626',
        DRAFT: '#D97706',
        PAID: '#1473E6',
        FINAL: '#6D28D9',
        VOID: '#4B5563',
      };
      const label = toolStyle.stampLabel || 'APPROVED';
      onAddAnnotation({
        id,
        pageIndex,
        type: 'stamp',
        x: Math.max(0.02, pt.x - 0.11),
        y: Math.max(0.02, pt.y - 0.03),
        width: 0.22,
        height: 0.055,
        color: stampColorMap[label] || toolStyle.color,
        stampLabel: label,
        createdAt: Date.now(),
      });
      onSelectAnnotation(id);
      return;
    }

    if (toolMode === 'signature') {
      if (!activeSignature) {
        onRequestSignatureModal();
        return;
      }
      const id = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const w = activeSignature.kind === 'initials' ? 0.11 : 0.22;
      const h = activeSignature.kind === 'initials' ? 0.065 : 0.085;
      onAddAnnotation({
        id,
        pageIndex,
        type: 'signature',
        x: Math.max(0.02, Math.min(1 - w, pt.x - w / 2)),
        y: Math.max(0.02, Math.min(1 - h, pt.y - h / 2)),
        width: w,
        height: h,
        color: '#111827',
        imageDataUrl: activeSignature.dataUrl,
        createdAt: Date.now(),
      });
      onSelectAnnotation(id);
      return;
    }

    if (toolMode === 'image') {
      if (!pendingImageDataUrl) {
        onRequestImageUpload();
        return;
      }
      const id = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      onAddAnnotation({
        id,
        pageIndex,
        type: 'image',
        x: Math.max(0.02, Math.min(0.7, pt.x - 0.12)),
        y: Math.max(0.02, Math.min(0.75, pt.y - 0.09)),
        width: 0.24,
        height: 0.18,
        color: '#111827',
        imageDataUrl: pendingImageDataUrl,
        createdAt: Date.now(),
      });
      onSelectAnnotation(id);
      return;
    }

    if (toolMode === 'draw') {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDraftInk([pt]);
      return;
    }

    if (toolMode === 'measure') {
      e.currentTarget.setPointerCapture(e.pointerId);
      setMeasureLine({ x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y });
      return;
    }

    if (
      toolMode === 'highlight' ||
      toolMode === 'underline' ||
      toolMode === 'strikeout' ||
      toolMode === 'rect' ||
      toolMode === 'ellipse' ||
      toolMode === 'arrow' ||
      toolMode === 'whiteout' ||
      toolMode === 'redact'
    ) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDraftBox({ startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y });
    }
  };

  const handleOverlayPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const pt = getNormalizedCoords(e);

    if (dragState) {
      const dx = pt.x - dragState.startPointerX;
      const dy = pt.y - dragState.startPointerY;
      if (!dragState.hasMoved && Math.abs(dx) < 0.003 && Math.abs(dy) < 0.003) {
        return;
      }
      if (!dragState.hasMoved) {
        setDragState((prev) => (prev ? { ...prev, hasMoved: true } : null));
      }
      if (dragState.mode === 'move') {
        onUpdateAnnotation(
          dragState.id,
          {
            x: Math.max(0, Math.min(1 - dragState.origW, dragState.origX + dx)),
            y: Math.max(0, Math.min(1 - dragState.origH, dragState.origY + dy)),
          },
          false
        );
      } else {
        onUpdateAnnotation(
          dragState.id,
          {
            width: Math.max(0.03, Math.min(1 - dragState.origX, dragState.origW + dx)),
            height: Math.max(0.02, Math.min(1 - dragState.origY, dragState.origH + dy)),
          },
          false
        );
      }
      return;
    }

    if (draftInk) {
      setDraftInk((prev) => (prev ? [...prev, pt] : [pt]));
      return;
    }

    if (measureLine) {
      setMeasureLine((prev) => (prev ? { ...prev, x2: pt.x, y2: pt.y } : null));
      return;
    }

    if (draftBox) {
      setDraftBox((prev) => (prev ? { ...prev, curX: pt.x, curY: pt.y } : null));
    }
  };

  const handleOverlayPointerUp = () => {
    if (dragState) {
      setDragState(null);
      return;
    }

    if (draftInk) {
      if (draftInk.length >= 2) {
        const xs = draftInk.map((p) => p.x);
        const ys = draftInk.map((p) => p.y);
        const minX = Math.min(...xs);
        const minY = Math.min(...ys);
        const maxX = Math.max(...xs);
        const maxY = Math.max(...ys);
        const id = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        onAddAnnotation({
          id,
          pageIndex,
          type: 'draw',
          x: minX,
          y: minY,
          width: Math.max(0.01, maxX - minX),
          height: Math.max(0.01, maxY - minY),
          color: toolStyle.color,
          strokeWidth: toolStyle.strokeWidth,
          opacity: toolStyle.opacity,
          points: draftInk,
          createdAt: Date.now(),
        });
      }
      setDraftInk(null);
      return;
    }

    if (draftBox) {
      const x = Math.min(draftBox.startX, draftBox.curX);
      const y = Math.min(draftBox.startY, draftBox.curY);
      const width = Math.abs(draftBox.curX - draftBox.startX);
      const height = Math.abs(draftBox.curY - draftBox.startY);

      if (width > 0.008 || height > 0.008) {
        const id = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        if (toolMode === 'arrow') {
          onAddAnnotation({
            id,
            pageIndex,
            type: 'arrow',
            x,
            y,
            width: Math.max(0.01, width),
            height: Math.max(0.01, height),
            color: toolStyle.color,
            strokeWidth: toolStyle.strokeWidth,
            points: [
              { x: draftBox.startX, y: draftBox.startY },
              { x: draftBox.curX, y: draftBox.curY },
            ],
            createdAt: Date.now(),
          });
        } else {
          onAddAnnotation({
            id,
            pageIndex,
            type: toolMode as AnnotationItem['type'],
            x,
            y,
            width: Math.max(0.015, width),
            height:
              toolMode === 'underline' || toolMode === 'strikeout'
                ? Math.max(0.018, height)
                : Math.max(0.015, height),
            color:
              toolMode === 'redact'
                ? '#000000'
                : toolMode === 'whiteout'
                ? '#FFFFFF'
                : toolStyle.color,
            opacity: toolMode === 'highlight' ? 0.36 : toolStyle.opacity,
            strokeWidth: toolStyle.strokeWidth,
            createdAt: Date.now(),
          });
        }
      }
      setDraftBox(null);
    }
  };

  const cursorClass =
    toolMode === 'pan'
      ? 'cursor-grab active:cursor-grabbing'
      : toolMode === 'select'
      ? 'cursor-default'
      : toolMode === 'text'
      ? 'cursor-text'
      : 'cursor-crosshair';

  // Measurement calculation in PDF points (approx 72pt = 1 inch)
  const measureDistance = measureLine
    ? (() => {
        const dxPt = ((measureLine.x2 - measureLine.x1) * dims.width) / zoom;
        const dyPt = ((measureLine.y2 - measureLine.y1) * dims.height) / zoom;
        const distPt = Math.hypot(dxPt, dyPt);
        const distIn = distPt / 72;
        const distMm = distIn * 25.4;
        return {
          pt: distPt.toFixed(1),
          in: distIn.toFixed(2),
          mm: distMm.toFixed(1),
        };
      })()
    : null;

  return (
    <div
      ref={containerRef}
      data-page-number={pageNumber}
      className="relative mx-auto bg-white shadow-[0_2px_12px_rgba(0,0,0,0.14)] dark:shadow-[0_2px_16px_rgba(0,0,0,0.45)] border border-neutral-200 dark:border-neutral-700 select-none"
      style={{ width: dims.width, height: dims.height }}
    >
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* Interactive Overlay Layer */}
      <div
        className={`absolute inset-0 ${cursorClass}`}
        onPointerDown={handleOverlayPointerDown}
        onPointerMove={handleOverlayPointerMove}
        onPointerUp={handleOverlayPointerUp}
      >
        {/* Vector SVG annotations (draw, arrow, rect, ellipse, highlight, underline, strikeout, redact, whiteout, measure) */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
        >
          <defs>
            <marker
              id={`arrowhead-${pageNumber}`}
              markerWidth="6"
              markerHeight="6"
              refX="5"
              refY="3"
              orient="auto"
            >
              <path d="M0,0 L6,3 L0,6 Z" fill="context-stroke" />
            </marker>
          </defs>

          {pageAnnotations.map((ann) => {
            const x = ann.x * 1000;
            const y = ann.y * 1000;
            const w = ann.width * 1000;
            const h = ann.height * 1000;

            if (ann.type === 'highlight') {
              return (
                <rect
                  key={ann.id}
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  fill={ann.color}
                  fillOpacity={ann.opacity ?? 0.36}
                />
              );
            }
            if (ann.type === 'whiteout') {
              return (
                <rect
                  key={ann.id}
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  fill="#FFFFFF"
                  stroke="#E5E7EB"
                  strokeWidth={1}
                />
              );
            }
            if (ann.type === 'redact') {
              return (
                <g key={ann.id}>
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    fill="#000000"
                    fillOpacity={0.85}
                    stroke="#E1251B"
                    strokeWidth={2}
                    strokeDasharray="6 3"
                  />
                </g>
              );
            }
            if (ann.type === 'underline') {
              return (
                <line
                  key={ann.id}
                  x1={x}
                  y1={y + h}
                  x2={x + w}
                  y2={y + h}
                  stroke={ann.color}
                  strokeWidth={(ann.strokeWidth ?? 2) * 1.4}
                />
              );
            }
            if (ann.type === 'strikeout') {
              return (
                <line
                  key={ann.id}
                  x1={x}
                  y1={y + h / 2}
                  x2={x + w}
                  y2={y + h / 2}
                  stroke={ann.color}
                  strokeWidth={(ann.strokeWidth ?? 2) * 1.4}
                />
              );
            }
            if (ann.type === 'rect') {
              return (
                <rect
                  key={ann.id}
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  fill="none"
                  stroke={ann.color}
                  strokeWidth={(ann.strokeWidth ?? 2.5) * 1.4}
                />
              );
            }
            if (ann.type === 'ellipse') {
              return (
                <ellipse
                  key={ann.id}
                  cx={x + w / 2}
                  cy={y + h / 2}
                  rx={w / 2}
                  ry={h / 2}
                  fill="none"
                  stroke={ann.color}
                  strokeWidth={(ann.strokeWidth ?? 2.5) * 1.4}
                />
              );
            }
            if (ann.type === 'draw' && ann.points && ann.points.length > 1) {
              const pts = ann.points.map((p) => `${p.x * 1000},${p.y * 1000}`).join(' ');
              return (
                <polyline
                  key={ann.id}
                  points={pts}
                  fill="none"
                  stroke={ann.color}
                  strokeWidth={(ann.strokeWidth ?? 2.5) * 1.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity={ann.opacity ?? 1}
                />
              );
            }
            if (ann.type === 'arrow' && ann.points && ann.points.length >= 2) {
              return (
                <line
                  key={ann.id}
                  x1={ann.points[0].x * 1000}
                  y1={ann.points[0].y * 1000}
                  x2={ann.points[1].x * 1000}
                  y2={ann.points[1].y * 1000}
                  stroke={ann.color}
                  strokeWidth={(ann.strokeWidth ?? 2.5) * 1.6}
                  markerEnd={`url(#arrowhead-${pageNumber})`}
                />
              );
            }
            return null;
          })}

          {/* Live ink draft */}
          {draftInk && draftInk.length > 1 && (
            <polyline
              points={draftInk.map((p) => `${p.x * 1000},${p.y * 1000}`).join(' ')}
              fill="none"
              stroke={toolStyle.color}
              strokeWidth={toolStyle.strokeWidth * 1.4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Live box / arrow draft */}
          {draftBox &&
            (toolMode === 'arrow' ? (
              <line
                x1={draftBox.startX * 1000}
                y1={draftBox.startY * 1000}
                x2={draftBox.curX * 1000}
                y2={draftBox.curY * 1000}
                stroke={toolStyle.color}
                strokeWidth={toolStyle.strokeWidth * 1.6}
                strokeDasharray="6 4"
              />
            ) : (
              <rect
                x={Math.min(draftBox.startX, draftBox.curX) * 1000}
                y={Math.min(draftBox.startY, draftBox.curY) * 1000}
                width={Math.abs(draftBox.curX - draftBox.startX) * 1000}
                height={Math.abs(draftBox.curY - draftBox.startY) * 1000}
                fill={
                  toolMode === 'highlight'
                    ? toolStyle.color
                    : toolMode === 'redact'
                    ? '#000000'
                    : 'none'
                }
                fillOpacity={toolMode === 'highlight' ? 0.35 : toolMode === 'redact' ? 0.75 : 0}
                stroke={toolMode === 'redact' ? '#E1251B' : toolStyle.color}
                strokeWidth={2}
                strokeDasharray="5 3"
              />
            ))}

          {/* Live measurement ruler */}
          {measureLine && (
            <line
              x1={measureLine.x1 * 1000}
              y1={measureLine.y1 * 1000}
              x2={measureLine.x2 * 1000}
              y2={measureLine.y2 * 1000}
              stroke="#1473E6"
              strokeWidth={2.5}
              strokeDasharray="6 4"
            />
          )}
        </svg>

        {/* Measurement HUD badge */}
        {measureLine && measureDistance && (
          <div
            className="absolute z-20 px-2 py-1 rounded bg-neutral-900 text-white text-[11px] font-mono tabular-nums pointer-events-none shadow-md whitespace-nowrap"
            style={{
              left: `${((measureLine.x1 + measureLine.x2) / 2) * 100}%`,
              top: `${Math.max(2, ((measureLine.y1 + measureLine.y2) / 2) * 100 - 4)}%`,
              transform: 'translate(-50%, -100%)',
            }}
          >
            {measureDistance.in} in · {measureDistance.mm} mm · {measureDistance.pt} pt
          </div>
        )}

        {/* Background Masks for Edited / Replaced Native PDF Text */}
        {pageAnnotations
          .filter(
            (a) =>
              a.replacesOriginal &&
              a.origX !== undefined &&
              a.origY !== undefined &&
              a.origWidth !== undefined &&
              a.origHeight !== undefined
          )
          .map((ann) => (
            <div
              key={`mask_${ann.id}`}
              style={{
                left: `${(ann.origX! - 0.002) * 100}%`,
                top: `${(ann.origY! - 0.002) * 100}%`,
                width: `${(ann.origWidth! + 0.006) * 100}%`,
                height: `${(ann.origHeight! + 0.005) * 100}%`,
                backgroundColor: ann.bgColor || '#FFFFFF',
              }}
              className="absolute pointer-events-none z-5"
            />
          ))}

        {/* Click-to-Edit Native PDF Text Blocks (Zero API Key) */}
        {(toolMode === 'select' || toolMode === 'text') &&
          nativeBlocks
            .filter((blk) => {
              const alreadyReplaced = pageAnnotations.some(
                (a) =>
                  a.replacesOriginal &&
                  a.origX !== undefined &&
                  a.origY !== undefined &&
                  Math.abs(a.origX - blk.x) < 0.008 &&
                  Math.abs(a.origY - blk.y) < 0.008
              );
              return !alreadyReplaced;
            })
            .map((blk) => {
              const isEditingThisNative = activeNativeEdit?.block.id === blk.id;
              const promoteNativeToAnnotation = (nextText: string, hidden = false) => {
                const newId = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
                onAddAnnotation({
                  id: newId,
                  pageIndex,
                  type: 'text',
                  x: blk.x,
                  y: blk.y,
                  width: Math.max(blk.width, 0.14),
                  height: Math.max(blk.height, 0.03),
                  color: blk.color,
                  fontSize: blk.fontSizePt,
                  fontFamily: blk.fontFamily,
                  bold: blk.bold,
                  italic: blk.italic,
                  text: nextText,
                  replacesOriginal: true,
                  origX: blk.x,
                  origY: blk.y,
                  origWidth: blk.width,
                  origHeight: blk.height,
                  bgColor: blk.bgColor,
                  originalText: blk.text,
                  hidden,
                  createdAt: Date.now(),
                });
                setActiveNativeEdit(null);
                if (!hidden) {
                  onSelectAnnotation(newId);
                  setEditingTextId(newId);
                }
              };

              return (
                <div
                  key={blk.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSelectAnnotation(null);
                    setEditingTextId(null);
                    setActiveNativeEdit({ block: blk, text: blk.text });
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveNativeEdit({ block: blk, text: blk.text });
                  }}
                  style={{
                    left: `${blk.x * 100}%`,
                    top: `${blk.y * 100}%`,
                    width: `${blk.width * 100}%`,
                    height: `${blk.height * 100}%`,
                  }}
                  className={`absolute pointer-events-auto cursor-text transition-shadow ${
                    isEditingThisNative
                      ? 'ring-2 ring-[#1473E6] z-25'
                      : 'hover:ring-1 hover:ring-dashed hover:ring-[#1473E6]/75 hover:bg-[#1473E6]/5 z-10'
                  }`}
                  title="Click to edit PDF text"
                >
                  {isEditingThisNative && (
                    <>
                      <textarea
                        autoFocus
                        value={activeNativeEdit.text}
                        onPointerDown={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          if (nextVal !== blk.text) {
                            promoteNativeToAnnotation(nextVal, false);
                          } else {
                            setActiveNativeEdit({ block: blk, text: nextVal });
                          }
                        }}
                        onBlur={() => setActiveNativeEdit(null)}
                        style={{
                          color: blk.color,
                          backgroundColor: blk.bgColor,
                          fontSize: `${blk.fontSizePt * zoom}px`,
                          fontFamily:
                            blk.fontFamily === 'serif'
                              ? 'Georgia, serif'
                              : blk.fontFamily === 'mono'
                              ? 'monospace'
                              : 'Helvetica, Arial, sans-serif',
                          fontWeight: blk.bold ? 700 : 400,
                          fontStyle: blk.italic ? 'italic' : 'normal',
                          lineHeight: 1.2,
                        }}
                        className="w-full h-full p-0 m-0 border-0 resize-none focus:outline-none overflow-hidden"
                      />
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          promoteNativeToAnnotation('', true);
                        }}
                        className="absolute -top-6 right-0 px-1.5 py-0.5 rounded bg-neutral-900 text-white hover:bg-[#E1251B] shadow text-[10px] cursor-pointer whitespace-nowrap"
                        title="Remove original text"
                      >
                        Erase
                      </button>
                    </>
                  )}
                </div>
              );
            })}

        {/* Interactive DOM Elements & Selection Frames for all annotations */}
        {pageAnnotations
          .filter((ann) => !ann.hidden)
          .map((ann) => {
          const isSelected = selectedAnnotationId === ann.id;
          const isEditableText = ann.type === 'text' && editingTextId === ann.id;

          return (
            <div
              key={ann.id}
              onPointerDown={(e) => {
                if (toolMode !== 'select' && !(toolMode === 'text' && ann.type === 'text')) return;
                e.stopPropagation();
                setActiveNativeEdit(null);
                onSelectAnnotation(ann.id);
                const pt = getNormalizedCoords(e as unknown as React.PointerEvent<HTMLDivElement>);
                setDragState({
                  id: ann.id,
                  mode: 'move',
                  startPointerX: pt.x,
                  startPointerY: pt.y,
                  origX: ann.x,
                  origY: ann.y,
                  origW: ann.width,
                  origH: ann.height,
                  hasMoved: false,
                });
              }}
              onClick={(e) => {
                if (toolMode !== 'select' && !(toolMode === 'text' && ann.type === 'text')) return;
                e.stopPropagation();
                if (ann.type === 'text') {
                  onSelectAnnotation(ann.id);
                  setEditingTextId(ann.id);
                } else if (ann.type === 'note') {
                  onSelectAnnotation(ann.id);
                  setOpenNoteId(ann.id);
                }
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (ann.type === 'text') {
                  onSelectAnnotation(ann.id);
                  setEditingTextId(ann.id);
                } else if (ann.type === 'note') {
                  onSelectAnnotation(ann.id);
                  setOpenNoteId(ann.id);
                }
              }}
              style={{
                left: `${ann.x * 100}%`,
                top: `${ann.y * 100}%`,
                width: `${ann.width * 100}%`,
                height: `${ann.height * 100}%`,
              }}
              className={`absolute ${
                toolMode === 'select' || (toolMode === 'text' && ann.type === 'text')
                  ? 'pointer-events-auto cursor-text'
                  : 'pointer-events-none'
              } ${
                isSelected
                  ? 'ring-2 ring-[#1473E6] ring-offset-1 z-20'
                  : 'hover:ring-1 hover:ring-[#1473E6]/40 z-15'
              }`}
            >
              {/* Text box content */}
              {ann.type === 'text' &&
                (isEditableText ? (
                  <textarea
                    autoFocus
                    value={ann.text || ''}
                    onChange={(e) =>
                      onUpdateAnnotation(ann.id, { text: e.target.value }, false)
                    }
                    onBlur={() => setEditingTextId(null)}
                    onPointerDown={(e) => e.stopPropagation()}
                    style={{
                      color: ann.color,
                      fontSize: `${(ann.fontSize || 14) * zoom}px`,
                      fontFamily:
                        ann.fontFamily === 'serif'
                          ? 'Georgia, serif'
                          : ann.fontFamily === 'mono'
                          ? 'monospace'
                          : 'Helvetica, Arial, sans-serif',
                      fontWeight: ann.bold ? 700 : 400,
                      fontStyle: ann.italic ? 'italic' : 'normal',
                      lineHeight: 1.25,
                    }}
                    className="w-full h-full bg-white/85 dark:bg-neutral-900/80 border border-[#1473E6] rounded-xs p-0.5 resize-none focus:outline-none"
                  />
                ) : (
                  <div
                    style={{
                      color: ann.color,
                      fontSize: `${(ann.fontSize || 14) * zoom}px`,
                      fontFamily:
                        ann.fontFamily === 'serif'
                          ? 'Georgia, serif'
                          : ann.fontFamily === 'mono'
                          ? 'monospace'
                          : 'Helvetica, Arial, sans-serif',
                      fontWeight: ann.bold ? 700 : 400,
                      fontStyle: ann.italic ? 'italic' : 'normal',
                      lineHeight: 1.25,
                    }}
                    className="w-full h-full whitespace-pre-wrap break-words overflow-hidden"
                  >
                    {ann.text}
                  </div>
                ))}

              {/* Stamp */}
              {ann.type === 'stamp' && (
                <div
                  style={{
                    borderColor: ann.color,
                    color: ann.color,
                    backgroundColor: `${ann.color}14`,
                  }}
                  className="w-full h-full border-2 rounded flex items-center justify-center font-display font-bold tracking-wider uppercase text-center px-1"
                >
                  <span style={{ fontSize: `${Math.max(10, dims.height * ann.height * 0.45)}px` }}>
                    {ann.stampLabel || 'APPROVED'}
                  </span>
                </div>
              )}

              {/* Image or Signature */}
              {(ann.type === 'image' || ann.type === 'signature') && ann.imageDataUrl && (
                <img
                  src={ann.imageDataUrl}
                  alt={ann.type === 'signature' ? 'Signature' : 'Inserted graphic'}
                  draggable={false}
                  className="w-full h-full object-contain pointer-events-none"
                />
              )}

              {/* Sticky Note */}
              {ann.type === 'note' && (
                <div className="relative w-full h-full flex items-center justify-center">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenNoteId(openNoteId === ann.id ? null : ann.id);
                    }}
                    className="w-full h-full rounded bg-amber-300 border border-amber-500 text-amber-950 flex items-center justify-center shadow-xs pointer-events-auto cursor-pointer"
                    title={ann.text || 'Sticky Note'}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                  </button>

                  {openNoteId === ann.id && (
                    <div
                      onPointerDown={(e) => e.stopPropagation()}
                      className="absolute left-full top-0 ml-2 w-56 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-neutral-800 shadow-lg p-2.5 z-30 pointer-events-auto"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[11px] font-semibold text-amber-900 dark:text-amber-300">
                          Comment Note
                        </span>
                        <button
                          type="button"
                          onClick={() => setOpenNoteId(null)}
                          className="text-[11px] text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 cursor-pointer"
                        >
                          Done
                        </button>
                      </div>
                      <textarea
                        autoFocus
                        rows={3}
                        value={ann.text || ''}
                        onChange={(e) =>
                          onUpdateAnnotation(ann.id, { text: e.target.value }, false)
                        }
                        placeholder="Write review comment..."
                        className="w-full rounded border border-amber-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 p-1.5 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:border-[#1473E6]"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Selection floating toolbar & resize handle */}
              {isSelected && toolMode === 'select' && (
                <>
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteAnnotation(ann.id);
                    }}
                    className="absolute -top-7 right-0 px-1.5 py-1 rounded bg-neutral-900 text-white hover:bg-[#E1251B] shadow flex items-center gap-1 text-[10px] font-medium cursor-pointer"
                    title="Delete item"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Delete</span>
                  </button>

                  {ann.type !== 'draw' && ann.type !== 'arrow' && (
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        const pt = getNormalizedCoords(
                          e as unknown as React.PointerEvent<HTMLDivElement>
                        );
                        setDragState({
                          id: ann.id,
                          mode: 'resize',
                          startPointerX: pt.x,
                          startPointerY: pt.y,
                          origX: ann.x,
                          origY: ann.y,
                          origW: ann.width,
                          origH: ann.height,
                          hasMoved: false,
                        });
                      }}
                      className="absolute -right-1.5 -bottom-1.5 w-3 h-3 rounded-xs bg-[#1473E6] border border-white cursor-nwse-resize shadow"
                    />
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
