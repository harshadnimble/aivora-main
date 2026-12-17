import React, { useRef, useState } from 'react';
import { RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import type {
  AnnotationItem,
  EditorToolMode,
  ImageOcrState,
  OcrTextRegion,
  Point2D,
  SavedSignature,
  ToolStyleConfig,
} from '../types/pdf';
import { isRegionModified } from '../utils/imageInpainter';

interface ImageOcrCanvasProps {
  imageOcr: ImageOcrState;
  zoom: number;
  viewRotation: number;
  toolMode: EditorToolMode;
  toolStyle: ToolStyleConfig;
  selectedRegionId: string | null;
  onSelectRegion: (id: string | null) => void;
  onUpdateRegion: (
    id: string,
    patch: Partial<OcrTextRegion>,
    options?: { commitHistory?: boolean; triggerInpaint?: boolean }
  ) => void;
  onResetRegion: (id: string) => void;
  onDeleteRegion: (id: string) => void;
  onRetryScan: () => void;
  annotations: AnnotationItem[];
  selectedAnnotationId: string | null;
  onSelectAnnotation: (id: string | null) => void;
  onAddAnnotation: (ann: AnnotationItem) => void;
  onDeleteAnnotation: (id: string) => void;
  activeSignature: SavedSignature | null;
  pendingImageDataUrl: string | null;
  onRequestImageUpload: () => void;
  onRequestSignatureModal: () => void;
}

export const ImageOcrCanvas: React.FC<ImageOcrCanvasProps> = ({
  imageOcr,
  zoom,
  viewRotation,
  toolMode,
  toolStyle,
  selectedRegionId,
  onSelectRegion,
  onUpdateRegion,
  onResetRegion,
  onDeleteRegion,
  onRetryScan,
  annotations,
  selectedAnnotationId,
  onSelectAnnotation,
  onAddAnnotation,
  onDeleteAnnotation,
  activeSignature,
  pendingImageDataUrl,
  onRequestImageUpload,
  onRequestSignatureModal,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [editingRegionId, setEditingRegionId] = useState<string | null>(null);

  const [dragState, setDragState] = useState<{
    id: string;
    mode: 'move' | 'resize' | 'rotate';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    origRot: number;
    centerPxX: number;
    centerPxY: number;
    hasMoved: boolean;
  } | null>(null);

  const [draftBox, setDraftBox] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);
  const [draftInk, setDraftInk] = useState<Point2D[] | null>(null);

  const displayW = Math.round(imageOcr.naturalWidth * zoom);
  const displayH = Math.round(imageOcr.naturalHeight * zoom);

  const getNormCoords = (clientX: number, clientY: number): Point2D => {
    const rect = containerRef.current!.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
  };

  const handleBackgroundPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || toolMode === 'pan') return;

    if (toolMode === 'select') {
      if (e.target === e.currentTarget) {
        onSelectRegion(null);
        onSelectAnnotation(null);
        setEditingRegionId(null);
      }
      return;
    }

    const pt = getNormCoords(e.clientX, e.clientY);

    if (toolMode === 'text') {
      const id = `ann_${Date.now()}`;
      onAddAnnotation({
        id,
        pageIndex: 0,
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
      return;
    }

    if (toolMode === 'stamp') {
      const id = `ann_${Date.now()}`;
      onAddAnnotation({
        id,
        pageIndex: 0,
        type: 'stamp',
        x: Math.max(0.02, pt.x - 0.11),
        y: Math.max(0.02, pt.y - 0.03),
        width: 0.22,
        height: 0.055,
        color: '#16A34A',
        stampLabel: toolStyle.stampLabel || 'APPROVED',
        createdAt: Date.now(),
      });
      return;
    }

    if (toolMode === 'signature') {
      if (!activeSignature) {
        onRequestSignatureModal();
        return;
      }
      onAddAnnotation({
        id: `ann_${Date.now()}`,
        pageIndex: 0,
        type: 'signature',
        x: Math.max(0.02, pt.x - 0.1),
        y: Math.max(0.02, pt.y - 0.04),
        width: 0.2,
        height: 0.08,
        color: '#111827',
        imageDataUrl: activeSignature.dataUrl,
        createdAt: Date.now(),
      });
      return;
    }

    if (toolMode === 'image') {
      if (!pendingImageDataUrl) {
        onRequestImageUpload();
        return;
      }
      onAddAnnotation({
        id: `ann_${Date.now()}`,
        pageIndex: 0,
        type: 'image',
        x: Math.max(0.02, pt.x - 0.12),
        y: Math.max(0.02, pt.y - 0.09),
        width: 0.24,
        height: 0.18,
        color: '#111827',
        imageDataUrl: pendingImageDataUrl,
        createdAt: Date.now(),
      });
      return;
    }

    if (toolMode === 'draw') {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDraftInk([pt]);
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

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragState) {
      if (dragState.mode === 'rotate') {
        const angleRad = Math.atan2(
          e.clientY - dragState.centerPxY,
          e.clientX - dragState.centerPxX
        );
        const deg = Math.round(((angleRad * 180) / Math.PI + 90) % 360);
        const normalizedDeg = deg > 180 ? deg - 360 : deg;
        if (!dragState.hasMoved && Math.abs(normalizedDeg - dragState.origRot) < 1) {
          return;
        }
        if (!dragState.hasMoved) {
          setDragState((prev) => (prev ? { ...prev, hasMoved: true } : null));
        }
        onUpdateRegion(
          dragState.id,
          { rotationDeg: normalizedDeg, isModified: true },
          { commitHistory: false, triggerInpaint: false }
        );
        return;
      }

      const pt = getNormCoords(e.clientX, e.clientY);
      const dx = pt.x - dragState.startX;
      const dy = pt.y - dragState.startY;
      if (!dragState.hasMoved && Math.abs(dx) < 0.003 && Math.abs(dy) < 0.003) {
        return;
      }
      if (!dragState.hasMoved) {
        setDragState((prev) => (prev ? { ...prev, hasMoved: true } : null));
      }
      if (dragState.mode === 'move') {
        onUpdateRegion(
          dragState.id,
          {
            x: Math.max(0, Math.min(1 - dragState.origW, dragState.origX + dx)),
            y: Math.max(0, Math.min(1 - dragState.origH, dragState.origY + dy)),
            isModified: true,
          },
          { commitHistory: false, triggerInpaint: false }
        );
      } else {
        onUpdateRegion(
          dragState.id,
          {
            width: Math.max(0.03, Math.min(1 - dragState.origX, dragState.origW + dx)),
            height: Math.max(0.02, Math.min(1 - dragState.origY, dragState.origH + dy)),
            isModified: true,
          },
          { commitHistory: false, triggerInpaint: false }
        );
      }
      return;
    }

    const pt = getNormCoords(e.clientX, e.clientY);
    if (draftInk) {
      setDraftInk((prev) => (prev ? [...prev, pt] : [pt]));
    } else if (draftBox) {
      setDraftBox((prev) => (prev ? { ...prev, curX: pt.x, curY: pt.y } : null));
    }
  };

  const handlePointerUp = () => {
    if (dragState) {
      const targetId = dragState.id;
      const moved = dragState.hasMoved;
      setDragState(null);
      if (moved) {
        onUpdateRegion(
          targetId,
          { isModified: true },
          { commitHistory: true, triggerInpaint: true }
        );
      }
      return;
    }

    if (draftInk) {
      if (draftInk.length >= 2) {
        const xs = draftInk.map((p) => p.x);
        const ys = draftInk.map((p) => p.y);
        onAddAnnotation({
          id: `ann_${Date.now()}`,
          pageIndex: 0,
          type: 'draw',
          x: Math.min(...xs),
          y: Math.min(...ys),
          width: Math.max(0.01, Math.max(...xs) - Math.min(...xs)),
          height: Math.max(0.01, Math.max(...ys) - Math.min(...ys)),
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
      const w = Math.abs(draftBox.curX - draftBox.startX);
      const h = Math.abs(draftBox.curY - draftBox.startY);
      if (w > 0.008 || h > 0.008) {
        onAddAnnotation({
          id: `ann_${Date.now()}`,
          pageIndex: 0,
          type: toolMode as AnnotationItem['type'],
          x,
          y,
          width: Math.max(0.015, w),
          height: Math.max(0.015, h),
          color: toolMode === 'whiteout' ? '#FFFFFF' : toolStyle.color,
          opacity: toolMode === 'highlight' ? 0.36 : toolStyle.opacity,
          strokeWidth: toolStyle.strokeWidth,
          points:
            toolMode === 'arrow'
              ? [
                  { x: draftBox.startX, y: draftBox.startY },
                  { x: draftBox.curX, y: draftBox.curY },
                ]
              : undefined,
          createdAt: Date.now(),
        });
      }
      setDraftBox(null);
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Subtle inline status strip when scanning / reconstructing or on OCR error */}
      {imageOcr.isScanning && (
        <div className="px-3.5 py-1.5 rounded-md bg-white dark:bg-[#232428] border border-neutral-200 dark:border-neutral-700 shadow-xs text-xs text-neutral-700 dark:text-neutral-200 flex items-center gap-2">
          <RefreshCw className="w-3.5 h-3.5 text-[#1473E6] animate-spin" />
          <span>Scanning image for text, bounding boxes, and fonts...</span>
        </div>
      )}

      {imageOcr.scanError && (
        <div className="max-w-xl px-4 py-2 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-3">
          <span>{imageOcr.scanError}</span>
          <button
            type="button"
            onClick={onRetryScan}
            className="px-2.5 py-1 rounded bg-[#E1251B] text-white font-semibold shrink-0 cursor-pointer"
          >
            Retry OCR
          </button>
        </div>
      )}

      {/* Main Image Frame (Matches PdfPageCanvas framing) */}
      <div
        ref={containerRef}
        style={{
          width: displayW,
          height: displayH,
          transform: viewRotation ? `rotate(${viewRotation}deg)` : undefined,
        }}
        className="relative mx-auto bg-white shadow-[0_2px_12px_rgba(0,0,0,0.14)] dark:shadow-[0_2px_16px_rgba(0,0,0,0.45)] border border-neutral-200 dark:border-neutral-700 select-none transition-transform"
        onPointerDown={handleBackgroundPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        {/* Base Layer: Original or Reconstructed Background */}
        <img
          src={imageOcr.reconstructedBgDataUrl || imageOcr.originalDataUrl}
          alt="Uploaded graphic"
          draggable={false}
          className="block w-full h-full object-fill pointer-events-none select-none"
        />

        {/* SVG Overlay for freehand/shape markup annotations */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
        >
          {annotations.map((ann) => {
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
              return (
                <polyline
                  key={ann.id}
                  points={ann.points.map((p) => `${p.x * 1000},${p.y * 1000}`).join(' ')}
                  fill="none"
                  stroke={ann.color}
                  strokeWidth={(ann.strokeWidth ?? 2.5) * 1.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              );
            }
            return null;
          })}

          {draftInk && draftInk.length > 1 && (
            <polyline
              points={draftInk.map((p) => `${p.x * 1000},${p.y * 1000}`).join(' ')}
              fill="none"
              stroke={toolStyle.color}
              strokeWidth={toolStyle.strokeWidth * 1.4}
              strokeLinecap="round"
            />
          )}

          {draftBox && (
            <rect
              x={Math.min(draftBox.startX, draftBox.curX) * 1000}
              y={Math.min(draftBox.startY, draftBox.curY) * 1000}
              width={Math.abs(draftBox.curX - draftBox.startX) * 1000}
              height={Math.abs(draftBox.curY - draftBox.startY) * 1000}
              fill={toolMode === 'highlight' ? toolStyle.color : 'none'}
              fillOpacity={toolMode === 'highlight' ? 0.35 : 0}
              stroke={toolStyle.color}
              strokeWidth={2}
              strokeDasharray="5 3"
            />
          )}
        </svg>

        {/* Image/Signature Stamp overlays */}
        {annotations
          .filter((a) => a.type === 'stamp' || a.type === 'signature' || a.type === 'image')
          .map((ann) => (
            <div
              key={ann.id}
              onClick={(e) => {
                e.stopPropagation();
                onSelectAnnotation(ann.id);
              }}
              style={{
                left: `${ann.x * 100}%`,
                top: `${ann.y * 100}%`,
                width: `${ann.width * 100}%`,
                height: `${ann.height * 100}%`,
              }}
              className={`absolute ${
                selectedAnnotationId === ann.id ? 'ring-2 ring-[#1473E6]' : ''
              }`}
            >
              {ann.type === 'stamp' && (
                <div
                  style={{ borderColor: ann.color, color: ann.color }}
                  className="w-full h-full border-2 rounded flex items-center justify-center font-bold text-xs uppercase"
                >
                  {ann.stampLabel}
                </div>
              )}
              {(ann.type === 'image' || ann.type === 'signature') && ann.imageDataUrl && (
                <img
                  src={ann.imageDataUrl}
                  alt="Overlay"
                  className="w-full h-full object-contain"
                />
              )}
              {selectedAnnotationId === ann.id && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteAnnotation(ann.id);
                  }}
                  className="absolute -top-6 right-0 px-1.5 py-0.5 rounded bg-neutral-900 text-white text-[10px] cursor-pointer"
                >
                  Delete
                </button>
              )}
            </div>
          ))}

        {/* Click-to-Edit Detected Text Overlay Regions */}
        {imageOcr.regions
          .filter((r) => !r.hidden)
          .map((reg) => {
            const isSelected = selectedRegionId === reg.id;
            const isEditing = editingRegionId === reg.id;
            const modified = isRegionModified(reg);
            const scaledFontSize = Math.max(8, reg.fontSizePx * zoom);

            return (
              <div
                key={reg.id}
                onPointerDown={(e) => {
                  if (toolMode !== 'select' && toolMode !== 'text') return;
                  e.stopPropagation();
                  onSelectAnnotation(null);
                  onSelectRegion(reg.id);

                  // Start move drag if already selected and not clicking inside active textarea
                  if (isSelected && !isEditing) {
                    const pt = getNormCoords(e.clientX, e.clientY);
                    const boxRect = e.currentTarget.getBoundingClientRect();
                    setDragState({
                      id: reg.id,
                      mode: 'move',
                      startX: pt.x,
                      startY: pt.y,
                      origX: reg.x,
                      origY: reg.y,
                      origW: reg.width,
                      origH: reg.height,
                      origRot: reg.rotationDeg,
                      centerPxX: boxRect.left + boxRect.width / 2,
                      centerPxY: boxRect.top + boxRect.height / 2,
                      hasMoved: false,
                    });
                  }
                }}
                onClick={(e) => {
                  if (toolMode !== 'select' && toolMode !== 'text') return;
                  e.stopPropagation();
                  onSelectRegion(reg.id);
                  setEditingRegionId(reg.id);
                }}
                style={{
                  left: `${reg.x * 100}%`,
                  top: `${reg.y * 100}%`,
                  width: `${reg.width * 100}%`,
                  height: `${reg.height * 100}%`,
                  transform: reg.rotationDeg ? `rotate(${reg.rotationDeg}deg)` : undefined,
                  transformOrigin: 'center center',
                }}
                className={`group absolute transition-shadow ${
                  toolMode === 'select' || toolMode === 'text'
                    ? 'pointer-events-auto cursor-text'
                    : 'pointer-events-none'
                } ${
                  isSelected
                    ? 'ring-2 ring-[#1473E6] z-30'
                    : 'hover:ring-1 hover:ring-dashed hover:ring-[#1473E6]/85 hover:bg-[#1473E6]/5 z-20'
                }`}
                title={`${reg.fontFamily} · ${Math.round(reg.fontSizePx)}px · Click to edit`}
              >
                {/* Live Edited Text Layer (transparent until modified or actively editing) */}
                {isEditing ? (
                  <textarea
                    autoFocus
                    value={reg.text}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      onUpdateRegion(
                        reg.id,
                        { text: nextVal, isModified: true },
                        { commitHistory: false, triggerInpaint: true }
                      );
                    }}
                    onBlur={() => {
                      setEditingRegionId(null);
                      if (modified) {
                        onUpdateRegion(
                          reg.id,
                          {},
                          { commitHistory: true, triggerInpaint: true }
                        );
                      }
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                    style={{
                      fontFamily: `"${reg.fontFamily}", sans-serif`,
                      fontWeight: reg.fontWeight,
                      fontStyle: reg.italic ? 'italic' : 'normal',
                      fontSize: `${scaledFontSize}px`,
                      lineHeight: reg.lineHeight,
                      letterSpacing: `${reg.letterSpacingEm}em`,
                      color: reg.color,
                      textAlign: reg.alignment,
                      background: modified
                        ? 'transparent'
                        : 'rgba(15, 23, 42, 0.08)',
                    }}
                    className="w-full h-full p-0 m-0 border-0 resize-none focus:outline-none overflow-hidden"
                  />
                ) : (
                  modified && (
                    <div
                      style={{
                        fontFamily: `"${reg.fontFamily}", sans-serif`,
                        fontWeight: reg.fontWeight,
                        fontStyle: reg.italic ? 'italic' : 'normal',
                        fontSize: `${scaledFontSize}px`,
                        lineHeight: reg.lineHeight,
                        letterSpacing: `${reg.letterSpacingEm}em`,
                        color: reg.color,
                        textAlign: reg.alignment,
                      }}
                      className="w-full h-full whitespace-pre-wrap break-words pointer-events-none"
                    >
                      {reg.text}
                    </div>
                  )
                )}

                {/* Selection handles (Move, Resize, Rotate, Reset, Delete) */}
                {isSelected && (
                  <>
                    {/* Top Rotate Handle */}
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        const parentRect = e.currentTarget.parentElement!.getBoundingClientRect();
                        setDragState({
                          id: reg.id,
                          mode: 'rotate',
                          startX: 0,
                          startY: 0,
                          origX: reg.x,
                          origY: reg.y,
                          origW: reg.width,
                          origH: reg.height,
                          origRot: reg.rotationDeg,
                          centerPxX: parentRect.left + parentRect.width / 2,
                          centerPxY: parentRect.top + parentRect.height / 2,
                          hasMoved: false,
                        });
                      }}
                      className="absolute -top-6 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#1473E6] cursor-grab shadow z-40"
                      title="Drag to rotate text"
                    />

                    {/* Mini Floating Action Pill */}
                    <div
                      onPointerDown={(e) => e.stopPropagation()}
                      className="absolute -top-7 right-0 flex items-center gap-1 bg-neutral-900 text-white rounded px-1.5 py-0.5 shadow text-[10px] z-40 whitespace-nowrap"
                    >
                      {modified && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingRegionId(null);
                            onResetRegion(reg.id);
                          }}
                          className="p-0.5 hover:text-amber-300 cursor-pointer"
                          title="Restore original text & background"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingRegionId(null);
                          onDeleteRegion(reg.id);
                        }}
                        className="p-0.5 hover:text-red-400 cursor-pointer"
                        title="Remove text & reconstruct background"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>

                    {/* Bottom-Right Resize Handle */}
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        const pt = getNormCoords(e.clientX, e.clientY);
                        const boxRect = e.currentTarget.parentElement!.getBoundingClientRect();
                        setDragState({
                          id: reg.id,
                          mode: 'resize',
                          startX: pt.x,
                          startY: pt.y,
                          origX: reg.x,
                          origY: reg.y,
                          origW: reg.width,
                          origH: reg.height,
                          origRot: reg.rotationDeg,
                          centerPxX: boxRect.left + boxRect.width / 2,
                          centerPxY: boxRect.top + boxRect.height / 2,
                          hasMoved: false,
                        });
                      }}
                      className="absolute -right-1.5 -bottom-1.5 w-3 h-3 rounded-xs bg-[#1473E6] border border-white cursor-nwse-resize shadow z-40"
                      title="Drag to resize text box"
                    />
                  </>
                )}
              </div>
            );
          })}
      </div>
    </div>
  );
};
