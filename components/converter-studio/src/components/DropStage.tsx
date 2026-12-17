import React, { useRef, useState } from 'react';
import { Upload, X, MousePointerClick, ArrowUpRight } from 'lucide-react';
import { QueuedFile, TargetFormat, TARGET_FORMATS } from '../lib/converter/types';
import { SAMPLE_SPECS, SampleSpec } from '../lib/converter/samples';
import { RadialDonutMenu, getSliceIndexFromPointer } from './RadialDonutMenu';

interface DropStageProps {
  activeDonutFile: QueuedFile | null;
  onCloseDonut: () => void;
  onFilesAdded: (files: File[], autoConvertTarget?: string, openDonutAt?: { x: number; y: number }) => void;
  onConvertWithTarget: (fileId: string, targetExt: string) => void;
  compact?: boolean;
}

const DEFAULT_FALLBACK_TARGETS: TargetFormat[] = [
  TARGET_FORMATS.png,
  TARGET_FORMATS.webp,
  TARGET_FORMATS.pdf,
  TARGET_FORMATS.json,
  TARGET_FORMATS.csv,
  TARGET_FORMATS.wav,
  TARGET_FORMATS.zip,
  TARGET_FORMATS.txt,
];

function guessTargetsFromDragEvent(e: React.DragEvent): TargetFormat[] {
  const items = e.dataTransfer?.items;
  if (!items || items.length === 0) return DEFAULT_FALLBACK_TARGETS;
  const first = items[0];
  const mime = first.type || '';
  if (mime.startsWith('image/')) {
    return [
      TARGET_FORMATS.png,
      TARGET_FORMATS.jpg,
      TARGET_FORMATS.webp,
      TARGET_FORMATS.pdf,
      TARGET_FORMATS.ico,
      TARGET_FORMATS.bmp,
      TARGET_FORMATS.svg,
      TARGET_FORMATS.zip,
    ];
  }
  if (mime.startsWith('audio/')) {
    return [TARGET_FORMATS.wav, TARGET_FORMATS.aiff, TARGET_FORMATS.png, TARGET_FORMATS.json, TARGET_FORMATS.zip];
  }
  if (mime.includes('json') || mime.includes('csv') || mime.includes('yaml') || mime.includes('xml')) {
    return [
      TARGET_FORMATS.json,
      TARGET_FORMATS.csv,
      TARGET_FORMATS.yaml,
      TARGET_FORMATS.toml,
      TARGET_FORMATS.xml,
      TARGET_FORMATS.md,
      TARGET_FORMATS.sql,
      TARGET_FORMATS.pdf,
    ];
  }
  return DEFAULT_FALLBACK_TARGETS;
}

export const DropStage: React.FC<DropStageProps> = ({
  activeDonutFile,
  onCloseDonut,
  onFilesAdded,
  onConvertWithTarget,
  compact = false,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // OS Drag state
  const [osDragPos, setOsDragPos] = useState<{ x: number; y: number } | null>(null);
  const [osDragTargets, setOsDragTargets] = useState<TargetFormat[]>(DEFAULT_FALLBACK_TARGETS);
  const [osHoverSlice, setOsHoverSlice] = useState<number | null>(null);

  // Interactive Sample Pointer-Drag state
  const [draggingSample, setDraggingSample] = useState<{
    spec: SampleSpec;
    targets: TargetFormat[];
    x: number;
    y: number;
    hoverSlice: number | null;
  } | null>(null);

  // Anchored Donut hover slice
  const [anchoredHoverSlice, setAnchoredHoverSlice] = useState<number | null>(null);
  const [donutAnchorPos, setDonutAnchorPos] = useState<{ x: number; y: number } | null>(null);

  const clampLocalCoords = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 240, y: 180 };
    const pad = 160;
    const x = Math.max(pad, Math.min(rect.width - pad, clientX - rect.left));
    const y = Math.max(pad, Math.min(rect.height - pad, clientY - rect.top));
    return { x, y };
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setOsDragPos({ x, y });
    setOsDragTargets(guessTargetsFromDragEvent(e));
    setOsHoverSlice(null);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!stageRef.current?.contains(e.relatedTarget as Node)) {
      setOsDragPos(null);
      setOsHoverSlice(null);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const pos = clampLocalCoords(e.clientX, e.clientY);
    setOsDragPos(null);
    setOsHoverSlice(null);

    const droppedFiles = Array.from(e.dataTransfer.files || []);
    if (droppedFiles.length === 0) return;

    setDonutAnchorPos(pos);
    onFilesAdded(droppedFiles, undefined, pos);
  };

  const startSamplePointerDrag = async (e: React.PointerEvent, spec: SampleSpec) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    let moved = false;

    const previewTargets =
      spec.id === 'svg'
        ? [TARGET_FORMATS.png, TARGET_FORMATS.jpg, TARGET_FORMATS.webp, TARGET_FORMATS.pdf, TARGET_FORMATS.ico, TARGET_FORMATS.bmp]
        : spec.id === 'json'
        ? [TARGET_FORMATS.csv, TARGET_FORMATS.yaml, TARGET_FORMATS.toml, TARGET_FORMATS.xml, TARGET_FORMATS.md, TARGET_FORMATS.sql, TARGET_FORMATS.pdf]
        : spec.id === 'srt'
        ? [TARGET_FORMATS.vtt, TARGET_FORMATS.lrc, TARGET_FORMATS.txt, TARGET_FORMATS.json, TARGET_FORMATS.csv]
        : spec.id === 'md'
        ? [TARGET_FORMATS.pdf, TARGET_FORMATS.html, TARGET_FORMATS.txt, TARGET_FORMATS.rtf, TARGET_FORMATS.zip]
        : spec.id === 'gpl'
        ? [TARGET_FORMATS.css, TARGET_FORMATS.hex, TARGET_FORMATS.json, TARGET_FORMATS.svg, TARGET_FORMATS.png]
        : [TARGET_FORMATS.wav, TARGET_FORMATS.aiff, TARGET_FORMATS.png, TARGET_FORMATS.json];

    // Fixed donut center inside the stage so dragging onto a slice feels just like Filee!
    const rect = stageRef.current?.getBoundingClientRect();
    const anchorX = rect ? rect.width / 2 : 300;
    const anchorY = rect ? rect.height / 2 : 180;

    const onMove = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
      moved = true;
      const r = stageRef.current?.getBoundingClientRect();
      if (!r) return;
      const localX = ev.clientX - r.left;
      const localY = ev.clientY - r.top;
      const slice = getSliceIndexFromPointer(localX - anchorX, localY - anchorY, previewTargets.length);
      setDraggingSample({
        spec,
        targets: previewTargets,
        x: localX,
        y: localY,
        hoverSlice: slice,
      });
    };

    const onUp = async (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);

      const r = stageRef.current?.getBoundingClientRect();
      if (moved && r) {
        const localX = ev.clientX - r.left;
        const localY = ev.clientY - r.top;
        const slice = getSliceIndexFromPointer(localX - anchorX, localY - anchorY, previewTargets.length);
        setDraggingSample(null);
        const file = await spec.createFile();
        if (slice !== null && previewTargets[slice]) {
          onFilesAdded([file], previewTargets[slice].ext);
        } else {
          setDonutAnchorPos({ x: anchorX, y: anchorY });
          onFilesAdded([file], undefined, { x: anchorX, y: anchorY });
        }
      } else {
        setDraggingSample(null);
        const file = await spec.createFile();
        setDonutAnchorPos({ x: anchorX, y: anchorY });
        onFilesAdded([file], undefined, { x: anchorX, y: anchorY });
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const stageHeight = compact ? 'min-h-[340px]' : 'min-h-[410px]';

  return (
    <div className="space-y-4">
      {/* Main Interactive Donut Drop Canvas */}
      <div
        ref={stageRef}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative w-full ${stageHeight} rounded-2xl border border-dashed transition-colors duration-150 overflow-hidden flex flex-col items-center justify-center p-6 sm:p-10 ${
          osDragPos || draggingSample
            ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/25'
            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            const list = Array.from(e.target.files || []);
            if (list.length > 0) {
              const rect = stageRef.current?.getBoundingClientRect();
              const center = rect ? { x: rect.width / 2, y: rect.height / 2 } : { x: 260, y: 190 };
              setDonutAnchorPos(center);
              onFilesAdded(list, undefined, center);
            }
            e.target.value = '';
          }}
        />

        {/* Default Resting State (hidden when Donut is centered/open) */}
        {!activeDonutFile && !draggingSample && !osDragPos && (
          <div className="max-w-lg text-center space-y-5">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200">
              <Upload className="w-6 h-6" />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-white text-balance">
                Drop files anywhere here to open the format donut
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Inspired by Filee’s cursor-first workflow. Drop an image, PDF, JSON/CSV/YAML dataset,
                subtitle file, audio clip, or color palette — every byte converts locally in your browser.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Choose Files
              </button>
              <button
                type="button"
                onClick={async () => {
                  const file = await SAMPLE_SPECS[0].createFile();
                  const rect = stageRef.current?.getBoundingClientRect();
                  const center = rect ? { x: rect.width / 2, y: rect.height / 2 } : { x: 260, y: 190 };
                  setDonutAnchorPos(center);
                  onFilesAdded([file], undefined, center);
                }}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
              >
                <MousePointerClick className="w-4 h-4" />
                <span>Try Donut Demo</span>
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              No uploads · Zero file limits · Instant local download
            </p>
          </div>
        )}

        {/* Live OS File Drag Preview Ring */}
        {osDragPos && !draggingSample && (
          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-20"
            style={{ left: osDragPos.x, top: osDragPos.y }}
          >
            <RadialDonutMenu
              targets={osDragTargets}
              sourceName="Drop to pick format"
              sourceExt="DROP"
              activeSliceIndex={osHoverSlice}
              onHoverSlice={setOsHoverSlice}
              onSelectTarget={() => {}}
              size={276}
            />
          </div>
        )}

        {/* Interactive Sample Pointer-Drag Live Donut at Stage Center + Ghost Cursor Chip */}
        {draggingSample && (
          <>
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
              <div className="flex flex-col items-center gap-3">
                <RadialDonutMenu
                  targets={draggingSample.targets}
                  sourceName={draggingSample.spec.filename}
                  sourceExt={draggingSample.spec.filename.split('.').pop() || 'file'}
                  activeSliceIndex={draggingSample.hoverSlice}
                  onHoverSlice={() => {}}
                  onSelectTarget={() => {}}
                  size={304}
                />
                <span className="text-xs font-medium text-indigo-700 dark:text-indigo-300 bg-white/90 dark:bg-slate-900/90 px-3 py-1 rounded-lg border border-indigo-200 dark:border-indigo-800">
                  Release over a format slice to convert
                </span>
              </div>
            </div>
            <div
              className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-mono shadow-lg"
              style={{ left: draggingSample.x, top: draggingSample.y }}
            >
              {draggingSample.spec.filename}
            </div>
          </>
        )}

        {/* Anchored Active Donut Wheel after drop or click */}
        {activeDonutFile && !draggingSample && !osDragPos && (
          <div className="relative z-20 flex flex-col items-center justify-center w-full h-full">
            <div
              className="relative flex flex-col items-center"
              style={
                donutAnchorPos && stageRef.current && stageRef.current.clientWidth > 640
                  ? undefined
                  : undefined
              }
            >
              <div className="flex items-center justify-between gap-4 mb-3 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate max-w-[220px]">
                  {activeDonutFile.name}
                </span>
                <span className="text-xs text-slate-400">·</span>
                <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  Click any slice to convert
                </span>
                <button
                  type="button"
                  onClick={onCloseDonut}
                  aria-label="Close donut selector"
                  className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <RadialDonutMenu
                targets={activeDonutFile.compatibleTargets}
                sourceName={activeDonutFile.name}
                sourceExt={activeDonutFile.ext}
                sourceSize={activeDonutFile.size}
                activeSliceIndex={anchoredHoverSlice}
                status={activeDonutFile.status}
                progress={activeDonutFile.progress}
                onHoverSlice={setAnchoredHoverSlice}
                onSelectTarget={(ext) => {
                  onConvertWithTarget(activeDonutFile.id, ext);
                }}
                size={304}
              />

              <div className="mt-3 h-5 text-center">
                {anchoredHoverSlice !== null && activeDonutFile.compatibleTargets[anchoredHoverSlice] ? (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {activeDonutFile.compatibleTargets[anchoredHoverSlice].description}
                  </p>
                ) : activeDonutFile.status === 'done' && activeDonutFile.resultUrl ? (
                  <a
                    href={activeDonutFile.resultUrl}
                    download={activeDonutFile.resultName}
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                  >
                    <span>Download {activeDonutFile.resultName}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Or drop more files to batch convert in the queue below
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Draggable Built-in Sample Cards Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
          Drag or click a sample to test:
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 flex-1">
          {SAMPLE_SPECS.map((spec) => (
            <button
              key={spec.id}
              type="button"
              onPointerDown={(e) => startSamplePointerDrag(e, spec)}
              className="group text-left px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-400 dark:hover:border-indigo-500 transition-colors cursor-grab active:cursor-grabbing select-none"
            >
              <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                {spec.label}
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {spec.filename}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
