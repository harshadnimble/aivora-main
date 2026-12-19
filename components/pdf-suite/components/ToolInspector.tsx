import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  ExternalLink,
  GripVertical,
  Highlighter,
  ImagePlus,
  Lock,
  Minus,
  PenTool,
  RotateCw,
  Search,
  StickyNote,
  Strikethrough,
  Trash2,
  Type,
  Underline,
  Unlock,
} from 'lucide-react';
import type {
  ActiveTool,
  AnnotationKind,
  AnnotationRecord,
  CompressionPreset,
  JobRecord,
  PdfFileRecord,
  SystemCapabilities,
} from '../types';
import { formatBytes } from '../lib/format';
import type { PageSearchMatch, WatermarkConfig } from '../lib/pdfClient';

interface ToolInspectorProps {
  activeTool: ActiveTool;
  activeFileRecord: PdfFileRecord | null;
  allFiles: PdfFileRecord[];
  pageOrder: number[];
  totalOriginalPages: number;
  currentPageIndex: number;
  selectedPages: Set<number>;
  pageTexts: string[];
  searchQuery: string;
  searchResults: PageSearchMatch[];
  annotateMode: AnnotationKind;
  annotateColor: string;
  strokeWidth: number;
  pendingText: string;
  pendingSignature: { dataUrl?: string; text?: string } | null;
  annotations: AnnotationRecord[];
  watermark: WatermarkConfig;
  capabilities: SystemCapabilities | null;
  activeToolJob: JobRecord | null;
  onChangeSearch: (q: string) => void;
  onJumpToOrigPage: (origPage: number) => void;
  onSelectPageIndex: (idx: number) => void;
  onReorderPage: (fromIndex: number, toIndex: number) => void;
  onApplyCustomOrder: (newOrder: number[]) => void;
  onRotateAll: () => void;
  onReversePages: () => void;
  onDeleteSelectedPages: () => void;
  onResetPageOrder: () => void;
  onChangeAnnotateMode: (m: AnnotationKind) => void;
  onChangeAnnotateColor: (c: string) => void;
  onChangeStrokeWidth: (w: number) => void;
  onChangePendingText: (t: string) => void;
  onChangePendingSignature: (sig: { dataUrl?: string; text?: string } | null) => void;
  onRemoveAnnotation: (id: string) => void;
  onChangeWatermark: (wm: WatermarkConfig) => void;
  onExportEdited: () => void;
  onRunServerJob: (type: JobRecord['type'], params: Record<string, unknown>, inputFileIds?: string[]) => void;
  onOpenFileById: (fileId: string) => void;
  onDownloadFileById: (fileId: string) => void;
  onImagesToPdf: (files: File[]) => void;
  onExportPdfImages: (format: 'png' | 'jpeg') => void;
  onCreateSignRequest: (signerName: string, signerEmail: string) => Promise<string>;
}

const COLOR_SWATCHES = ['#FACC15', '#C81E1E', '#0F172A', '#1D4ED8', '#15803D'];

export function ToolInspector({
  activeTool,
  activeFileRecord,
  allFiles,
  pageOrder,
  totalOriginalPages,
  currentPageIndex,
  selectedPages,
  pageTexts,
  searchQuery,
  searchResults,
  annotateMode,
  annotateColor,
  strokeWidth,
  pendingText,
  pendingSignature,
  annotations,
  watermark,
  capabilities,
  activeToolJob,
  onChangeSearch,
  onJumpToOrigPage,
  onSelectPageIndex,
  onReorderPage,
  onApplyCustomOrder,
  onRotateAll,
  onReversePages,
  onDeleteSelectedPages,
  onResetPageOrder,
  onChangeAnnotateMode,
  onChangeAnnotateColor,
  onChangeStrokeWidth,
  onChangePendingText,
  onChangePendingSignature,
  onRemoveAnnotation,
  onChangeWatermark,
  onExportEdited,
  onRunServerJob,
  onOpenFileById,
  onDownloadFileById,
  onImagesToPdf,
  onExportPdfImages,
  onCreateSignRequest,
}: ToolInspectorProps) {
  // Local tool form states
  const [mergeIds, setMergeIds] = useState<string[]>(() =>
    activeFileRecord ? [activeFileRecord.id] : []
  );
  useEffect(() => {
    const valid = new Set(allFiles.map((f) => f.id));
    setMergeIds((prev) => {
      const cleaned = prev.filter((id) => valid.has(id));
      if (cleaned.length === 0 && activeFileRecord && valid.has(activeFileRecord.id)) {
        return [activeFileRecord.id];
      }
      return cleaned;
    });
  }, [allFiles, activeFileRecord]);
  const [splitMode, setSplitMode] = useState<'ranges' | 'every_n'>('ranges');
  const [splitRanges, setSplitRanges] = useState('1-2');
  const [splitEveryN, setSplitEveryN] = useState(1);
  const [preset, setPreset] = useState<CompressionPreset>('ebook');
  const [protectMode, setProtectMode] = useState<'lock' | 'unlock'>('lock');
  const [password, setPassword] = useState('');
  const [allowPrint, setAllowPrint] = useState(true);
  const [allowCopy, setAllowCopy] = useState(false);
  const [allowEdit, setAllowEdit] = useState(false);

  // Page reorder controls state
  const [customOrderInput, setCustomOrderInput] = useState(() => pageOrder.join(', '));
  const [customOrderError, setCustomOrderError] = useState('');
  const [moveTargetPos, setMoveTargetPos] = useState(1);
  const [dragRowIdx, setDragRowIdx] = useState<number | null>(null);
  const [overRowIdx, setOverRowIdx] = useState<number | null>(null);

  useEffect(() => {
    setCustomOrderInput(pageOrder.join(', '));
    setCustomOrderError('');
  }, [pageOrder]);

  useEffect(() => {
    setMoveTargetPos(currentPageIndex + 1);
  }, [currentPageIndex, pageOrder.length]);

  const applyCustomOrderFromInput = () => {
    const rawTokens = customOrderInput
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (rawTokens.length === 0) {
      setCustomOrderError('Enter at least one page number (e.g. 3, 1, 2).');
      return;
    }
    const maxPage = Math.max(totalOriginalPages, pageOrder.length);
    const parsed: number[] = [];
    for (const token of rawTokens) {
      if (!/^\d+$/.test(token)) {
        setCustomOrderError(`Invalid page number "${token}".`);
        return;
      }
      const num = parseInt(token, 10);
      if (num < 1 || num > maxPage) {
        setCustomOrderError(`Page ${num} is out of range (1–${maxPage}).`);
        return;
      }
      parsed.push(num);
    }
    setCustomOrderError('');
    onApplyCustomOrder(parsed);
  };

  // Signature panel state
  const [sigTab, setSigTab] = useState<'draw' | 'type' | 'upload'>('draw');
  const [typedSig, setTypedSig] = useState('A. Morgan');
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingSigRef = useRef(false);
  const [signerName, setSignerName] = useState('');
  const [signerEmail, setSignerEmail] = useState('');
  const [signAuditMsg, setSignAuditMsg] = useState('');

  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const sigUploadRef = useRef<HTMLInputElement | null>(null);

  if (activeTool === 'view') {
    return null;
  }

  const pdfFiles = allFiles.filter((f) => f.mimeType === 'application/pdf');
  const redactionCount = annotations.filter((a) => a.type === 'redact').length;

  const toggleMergeId = (id: string) => {
    setMergeIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const moveMergeId = (idx: number, dir: -1 | 1) => {
    setMergeIds((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const renderJobBanner = () => {
    if (!activeToolJob) return null;
    const isRunning = activeToolJob.status === 'queued' || activeToolJob.status === 'processing';
    const isDone = activeToolJob.status === 'done';
    const isFailed = activeToolJob.status === 'failed';
    const savedPct =
      activeToolJob.originalSizeBytes && activeToolJob.outputSizeBytes
        ? Math.round(
            ((activeToolJob.originalSizeBytes - activeToolJob.outputSizeBytes) /
              activeToolJob.originalSizeBytes) *
              100
          )
        : null;

    return (
      <div className="mt-4 pt-4 border-t border-[#E2E8F0]">
        <div className="flex items-center justify-between text-[12px] mb-1.5">
          <span
            className={`font-medium ${
              isFailed ? 'text-[#C81E1E]' : isDone ? 'text-[#15803D]' : 'text-[#0F172A]'
            }`}
          >
            {activeToolJob.stage}
          </span>
          <span className="font-mono text-[#64748B] tabular-nums">
            {activeToolJob.progressPct}%
          </span>
        </div>
        <div className="h-1.5 w-full bg-[#E2E8F0] rounded-full overflow-hidden">
          <div
            className={`h-full transition-[width] duration-200 ${
              isFailed ? 'bg-[#C81E1E]' : isDone ? 'bg-[#15803D]' : 'bg-[#0F172A]'
            }`}
            style={{ width: `${activeToolJob.progressPct}%` }}
          />
        </div>
        {isFailed && activeToolJob.errorMessage && (
          <p className="mt-2 text-[12px] text-[#C81E1E]">{activeToolJob.errorMessage}</p>
        )}
        {isDone && (
          <div className="mt-3 space-y-2.5">
            {activeToolJob.originalSizeBytes && activeToolJob.outputSizeBytes && (
              <div className="grid grid-cols-2 gap-2 text-[12px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-md p-2.5">
                <div>
                  <span className="block text-[#64748B]">Before</span>
                  <span className="font-mono font-medium text-[#0F172A] tabular-nums">
                    {formatBytes(activeToolJob.originalSizeBytes)}
                  </span>
                </div>
                <div>
                  <span className="block text-[#64748B]">After</span>
                  <span className="font-mono font-medium text-[#15803D] tabular-nums">
                    {formatBytes(activeToolJob.outputSizeBytes)}
                    {savedPct !== null && savedPct > 0 ? ` (-${savedPct}%)` : ''}
                  </span>
                </div>
              </div>
            )}
            {activeToolJob.engine && (
              <p className="text-[11.5px] text-[#64748B]">Engine: {activeToolJob.engine}</p>
            )}
            <div className="flex flex-col gap-1.5">
              {(activeToolJob.outputFileIds && activeToolJob.outputFileIds.length > 0
                ? activeToolJob.outputFileIds
                : activeToolJob.outputFileId
                  ? [activeToolJob.outputFileId]
                  : []
              ).map((fid, i) => (
                <div key={fid} className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenFileById(fid)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[12px] font-medium text-[#0F172A] cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open {i > 0 ? `Part ${i + 1}` : 'Result'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownloadFileById(fid)}
                    className="inline-flex items-center justify-center px-2.5 py-1.5 rounded-md bg-[#0F172A] hover:bg-[#1E293B] text-white cursor-pointer"
                    title="Download output"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
        {isRunning && (
          <p className="mt-2 text-[11.5px] text-[#64748B]">
            Streaming live progress via Server-Sent Events.
          </p>
        )}
      </div>
    );
  };

  const titleMap: Record<ActiveTool, string> = {
    view: 'View',
    search: 'Search Document',
    organize: 'Organize & Reorder Pages',
    annotate: 'Annotate',
    sign: 'Fill & Sign',
    merge: 'Merge PDFs',
    split: 'Split & Extract',
    compress: 'Compress PDF',
    watermark: 'Watermark',
    redact: 'Permanent Redact',
    convert: 'Convert Files',
    protect: 'Password & Permissions',
    ocr: 'Text Layer / OCR',
  };

  return (
    <aside className="w-[300px] shrink-0 bg-white border-l border-[#E2E8F0] flex flex-col overflow-hidden">
      <div className="h-11 px-4 border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
        <h2 className="font-display text-[14px] font-semibold text-[#0F172A]">{titleMap[activeTool]}</h2>
      </div>

      <div className="flex-1 overflow-y-auto workbench-scroll p-4 text-[13px] text-[#334155]">
        {/* SEARCH */}
        {activeTool === 'search' && (
          <div className="space-y-4">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onChangeSearch(e.target.value)}
                placeholder="Find text in document…"
                className="w-full h-9 pl-8 pr-3 rounded-md border border-[#CBD5E1] text-[13px] focus:outline-none focus:border-[#0F172A]"
              />
            </div>
            {searchQuery.trim() && (
              <p className="text-[12px] text-[#64748B] tabular-nums">
                {searchResults.reduce((acc, r) => acc + r.count, 0)} match(es) across {searchResults.length} page(s)
              </p>
            )}
            <div className="divide-y divide-[#F1F5F9]">
              {searchResults.map((res) => (
                <button
                  key={res.pageNumber}
                  type="button"
                  onClick={() => onJumpToOrigPage(res.pageNumber)}
                  className="w-full py-2.5 text-left hover:bg-[#F8FAFC] px-1 rounded cursor-pointer"
                >
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-medium text-[#0F172A] tabular-nums">Page {res.pageNumber}</span>
                    <span className="font-mono text-[#64748B] tabular-nums">{res.count} hit{res.count === 1 ? '' : 's'}</span>
                  </div>
                  <p className="mt-1 text-[12px] text-[#475569] line-clamp-2">{res.snippet}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ORGANIZE */}
        {activeTool === 'organize' && (
          <div className="space-y-4">
            <p className="text-[12.5px] text-[#64748B]">
              Drag rows below, use the arrows, or enter a custom page sequence. Changes stay local until you export.
            </p>

            {/* Move current page to exact position */}
            {pageOrder.length > 1 && (
              <div className="space-y-1.5">
                <label className="block text-[12px] font-medium text-[#475569]">
                  Move Page {currentPageIndex + 1} to Position
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={pageOrder.length}
                    value={moveTargetPos}
                    onChange={(e) =>
                      setMoveTargetPos(Math.max(1, Math.min(pageOrder.length, Number(e.target.value) || 1)))
                    }
                    className="w-20 h-9 px-2.5 rounded-md border border-[#CBD5E1] font-mono text-[13px] tabular-nums"
                  />
                  <button
                    type="button"
                    disabled={moveTargetPos - 1 === currentPageIndex}
                    onClick={() => onReorderPage(currentPageIndex, moveTargetPos - 1)}
                    className="flex-1 h-9 px-3 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 text-[12.5px] font-medium text-[#0F172A] cursor-pointer"
                  >
                    Move Page
                  </button>
                </div>
              </div>
            )}

            {/* Custom page order input */}
            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[#475569]">
                Custom Page Order (original pages)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={customOrderInput}
                  onChange={(e) => {
                    setCustomOrderInput(e.target.value);
                    if (customOrderError) setCustomOrderError('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') applyCustomOrderFromInput();
                  }}
                  placeholder={`e.g. ${pageOrder.slice().reverse().join(', ')}`}
                  className="flex-1 min-w-0 h-9 px-2.5 rounded-md border border-[#CBD5E1] font-mono text-[12.5px]"
                />
                <button
                  type="button"
                  onClick={applyCustomOrderFromInput}
                  className="h-9 px-3 rounded-md bg-[#0F172A] hover:bg-[#1E293B] text-white text-[12.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Apply
                </button>
              </div>
              {customOrderError ? (
                <p className="text-[11.5px] text-[#C81E1E]">{customOrderError}</p>
              ) : (
                <p className="text-[11.5px] text-[#64748B]">
                  Comma-separated original page numbers (1–{Math.max(totalOriginalPages, pageOrder.length)}).
                </p>
              )}
            </div>

            {/* Drag & arrow reorder list */}
            <div className="pt-3 border-t border-[#E2E8F0]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[12px] font-medium text-[#475569]">Current Order</span>
                <span className="text-[11.5px] font-mono text-[#64748B] tabular-nums">
                  {pageOrder.length} page{pageOrder.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="space-y-1 max-h-[220px] overflow-y-auto workbench-scroll pr-0.5">
                {pageOrder.map((origPage, idx) => {
                  const isCurrent = idx === currentPageIndex;
                  return (
                    <div
                      key={`${origPage}-${idx}`}
                      draggable={pageOrder.length > 1}
                      onDragStart={(e) => {
                        setDragRowIdx(idx);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', String(idx));
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (overRowIdx !== idx) setOverRowIdx(idx);
                      }}
                      onDragLeave={() => {
                        if (overRowIdx === idx) setOverRowIdx(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const from = dragRowIdx ?? Number(e.dataTransfer.getData('text/plain'));
                        if (Number.isInteger(from) && from !== idx && from >= 0 && from < pageOrder.length) {
                          onReorderPage(from, idx);
                        }
                        setDragRowIdx(null);
                        setOverRowIdx(null);
                      }}
                      onDragEnd={() => {
                        setDragRowIdx(null);
                        setOverRowIdx(null);
                      }}
                      className={`flex items-center gap-2 px-2 py-1.5 rounded-md border text-[12.5px] cursor-grab active:cursor-grabbing transition-colors ${
                        overRowIdx === idx && dragRowIdx !== idx
                          ? 'border-[#C81E1E] border-t-2 bg-[#FEF2F2]/60'
                          : isCurrent
                            ? 'border-[#C81E1E]/60 bg-[#FEF2F2]/50'
                            : 'border-[#E2E8F0] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <GripVertical className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                      <button
                        type="button"
                        onClick={() => onSelectPageIndex(idx)}
                        className="flex-1 min-w-0 text-left flex items-center gap-1.5 cursor-pointer"
                      >
                        <span className="font-mono text-[#64748B] tabular-nums w-5">{idx + 1}.</span>
                        <span className="font-medium text-[#0F172A] truncate tabular-nums">
                          Original p.{origPage}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onReorderPage(idx, idx - 1)}
                        title="Move up"
                        aria-label={`Move position ${idx + 1} up`}
                        className="p-1 rounded hover:bg-[#E2E8F0]/70 disabled:opacity-30 text-[#475569] cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === pageOrder.length - 1}
                        onClick={() => onReorderPage(idx, idx + 1)}
                        title="Move down"
                        aria-label={`Move position ${idx + 1} down`}
                        className="p-1 rounded hover:bg-[#E2E8F0]/70 disabled:opacity-30 text-[#475569] cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] flex flex-col gap-2">
              <button
                type="button"
                onClick={onRotateAll}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[13px] font-medium text-[#0F172A] cursor-pointer"
              >
                <RotateCw className="w-4 h-4 text-[#475569]" />
                <span>Rotate All Pages 90°</span>
              </button>
              <button
                type="button"
                onClick={onReversePages}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[13px] font-medium text-[#0F172A] cursor-pointer"
              >
                <ArrowUp className="w-4 h-4 text-[#475569]" />
                <span>Reverse Page Order</span>
              </button>
              <button
                type="button"
                disabled={selectedPages.size === 0 || selectedPages.size >= pageOrder.length}
                onClick={onDeleteSelectedPages}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-[#FECACA] text-[#C81E1E] hover:bg-[#FEF2F2] disabled:opacity-40 text-[13px] font-medium cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Selected ({selectedPages.size})</span>
              </button>
              <button
                type="button"
                onClick={onResetPageOrder}
                className="px-3 py-2 rounded-md text-[12.5px] text-[#475569] hover:text-[#0F172A] cursor-pointer"
              >
                Reset to Original Order
              </button>
            </div>
            <button
              type="button"
              onClick={onExportEdited}
              className="w-full py-2.5 rounded-md bg-[#C81E1E] hover:bg-[#A51818] text-white text-[13px] font-medium cursor-pointer"
            >
              Export Organized PDF
            </button>
          </div>
        )}

        {/* ANNOTATE */}
        {activeTool === 'annotate' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['highlight', 'Highlight', Highlighter],
                  ['underline', 'Underline', Underline],
                  ['strikethrough', 'Strike', Strikethrough],
                  ['draw', 'Draw', PenTool],
                  ['note', 'Sticky Note', StickyNote],
                  ['text', 'Text Box', Type],
                ] as const
              ).map(([mode, label, Icon]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeAnnotateMode(mode)}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-md border text-[12.5px] font-medium cursor-pointer ${
                    annotateMode === mode
                      ? 'border-[#C81E1E] bg-[#FEF2F2] text-[#C81E1E]'
                      : 'border-[#E2E8F0] hover:bg-[#F8FAFC] text-[#334155]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1.5">Color</label>
              <div className="flex items-center gap-2">
                {COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onChangeAnnotateColor(hex)}
                    style={{ backgroundColor: hex }}
                    className={`w-6 h-6 rounded-full cursor-pointer border ${
                      annotateColor === hex ? 'ring-2 ring-offset-2 ring-[#0F172A] border-white' : 'border-black/15'
                    }`}
                    aria-label={`Color ${hex}`}
                  />
                ))}
              </div>
            </div>

            {annotateMode === 'draw' && (
              <div>
                <label className="flex items-center justify-between text-[12px] font-medium text-[#475569] mb-1">
                  <span>Stroke Width</span>
                  <span className="font-mono tabular-nums">{strokeWidth}px</span>
                </label>
                <input
                  type="range"
                  min={1}
                  max={8}
                  step={0.5}
                  value={strokeWidth}
                  onChange={(e) => onChangeStrokeWidth(Number(e.target.value))}
                  className="w-full accent-[#C81E1E]"
                />
              </div>
            )}

            {(annotateMode === 'note' || annotateMode === 'text') && (
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">
                  {annotateMode === 'note' ? 'Note Content' : 'Text to Insert'}
                </label>
                <textarea
                  rows={2}
                  value={pendingText}
                  onChange={(e) => onChangePendingText(e.target.value)}
                  placeholder={annotateMode === 'note' ? 'Type note then click page…' : 'Type text then click page…'}
                  className="w-full px-2.5 py-2 rounded-md border border-[#CBD5E1] text-[12.5px] focus:outline-none focus:border-[#0F172A]"
                />
              </div>
            )}

            <button
              type="button"
              onClick={onExportEdited}
              className="w-full py-2 rounded-md bg-[#0F172A] hover:bg-[#1E293B] text-white text-[13px] font-medium cursor-pointer"
            >
              Bake Annotations & Export
            </button>

            <div className="pt-3 border-t border-[#E2E8F0]">
              <h3 className="text-[12px] font-medium text-[#64748B] mb-2 tabular-nums">
                Markup on Document ({annotations.length})
              </h3>
              {annotations.length === 0 ? (
                <p className="text-[12px] text-[#94A3B8]">No markup added yet.</p>
              ) : (
                <div className="space-y-1.5 max-h-[200px] overflow-y-auto workbench-scroll">
                  {annotations.map((ann) => (
                    <div
                      key={ann.id}
                      className="flex items-center justify-between gap-2 text-[12px] py-1.5 border-b border-[#F1F5F9]"
                    >
                      <button
                        type="button"
                        onClick={() => onJumpToOrigPage(ann.pageNumber)}
                        className="truncate text-left hover:text-[#C81E1E] cursor-pointer"
                      >
                        P.{ann.pageNumber} · {ann.type}
                        {ann.text ? ` — ${ann.text}` : ''}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveAnnotation(ann.id)}
                        className="text-[#94A3B8] hover:text-[#C81E1E] cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* FILL & SIGN */}
        {activeTool === 'sign' && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#F1F5F9] rounded-md">
              {(['draw', 'type', 'upload'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSigTab(tab)}
                  className={`py-1.5 text-[12px] font-medium rounded capitalize cursor-pointer ${
                    sigTab === tab ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {sigTab === 'draw' && (
              <div className="space-y-2">
                <canvas
                  ref={sigCanvasRef}
                  width={260}
                  height={100}
                  onPointerDown={(e) => {
                    const c = sigCanvasRef.current;
                    if (!c) return;
                    const ctx = c.getContext('2d')!;
                    const r = c.getBoundingClientRect();
                    drawingSigRef.current = true;
                    ctx.strokeStyle = '#0F172A';
                    ctx.lineWidth = 2.4;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height);
                  }}
                  onPointerMove={(e) => {
                    if (!drawingSigRef.current || !sigCanvasRef.current) return;
                    const c = sigCanvasRef.current;
                    const ctx = c.getContext('2d')!;
                    const r = c.getBoundingClientRect();
                    ctx.lineTo(((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height);
                    ctx.stroke();
                  }}
                  onPointerUp={() => {
                    drawingSigRef.current = false;
                  }}
                  onPointerLeave={() => {
                    drawingSigRef.current = false;
                  }}
                  className="w-full h-[100px] border border-[#CBD5E1] rounded-md bg-white touch-none cursor-crosshair"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const c = sigCanvasRef.current;
                      if (!c) return;
                      c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
                      onChangePendingSignature(null);
                    }}
                    className="px-3 py-1.5 rounded-md border border-[#CBD5E1] text-[12px] text-[#475569] cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const c = sigCanvasRef.current;
                      if (!c) return;
                      onChangePendingSignature({ dataUrl: c.toDataURL('image/png') });
                    }}
                    className="flex-1 py-1.5 rounded-md bg-[#C81E1E] text-white text-[12px] font-medium cursor-pointer"
                  >
                    Use Drawn Signature
                  </button>
                </div>
              </div>
            )}

            {sigTab === 'type' && (
              <div className="space-y-2.5">
                <input
                  type="text"
                  value={typedSig}
                  onChange={(e) => setTypedSig(e.target.value)}
                  className="w-full h-9 px-3 rounded-md border border-[#CBD5E1] text-[13px]"
                  placeholder="Your full name"
                />
                <div className="h-16 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-center font-signature text-[32px] text-[#0F172A]">
                  {typedSig || 'Signature'}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const canvas = document.createElement('canvas');
                    canvas.width = 420;
                    canvas.height = 120;
                    const ctx = canvas.getContext('2d')!;
                    ctx.font = '600 68px Caveat, cursive';
                    ctx.fillStyle = '#0F172A';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(typedSig.trim() || 'Signature', 20, 62);
                    onChangePendingSignature({ dataUrl: canvas.toDataURL('image/png') });
                  }}
                  className="w-full py-1.5 rounded-md bg-[#C81E1E] text-white text-[12px] font-medium cursor-pointer"
                >
                  Use Typed Signature
                </button>
              </div>
            )}

            {sigTab === 'upload' && (
              <div>
                <input
                  ref={sigUploadRef}
                  type="file"
                  accept="image/png,image/jpeg"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        onChangePendingSignature({ dataUrl: reader.result });
                      }
                    };
                    reader.readAsDataURL(f);
                  }}
                />
                <button
                  type="button"
                  onClick={() => sigUploadRef.current?.click()}
                  className="w-full py-6 rounded-md border border-dashed border-[#CBD5E1] hover:bg-[#F8FAFC] flex flex-col items-center gap-1.5 text-[#475569] cursor-pointer"
                >
                  <ImagePlus className="w-5 h-5" />
                  <span className="text-[12.5px] font-medium">Upload Signature PNG/JPG</span>
                </button>
              </div>
            )}

            {pendingSignature && (
              <p className="text-[12px] text-[#15803D] font-medium">
                Signature ready — click anywhere on the PDF page to stamp it.
              </p>
            )}

            <div className="pt-3 border-t border-[#E2E8F0]">
              <span className="block text-[12px] font-medium text-[#475569] mb-2">Quick Stamps</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onChangePendingSignature(null);
                    onChangeAnnotateMode('date');
                  }}
                  className="py-1.5 px-2.5 rounded-md border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[12px] font-medium cursor-pointer"
                >
                  Add Date
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangePendingSignature(null);
                    onChangeAnnotateMode('checkmark');
                  }}
                  className="py-1.5 px-2.5 rounded-md border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[12px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 text-[#15803D]" /> Checkmark
                </button>
              </div>
            </div>

            {activeFileRecord && (
              <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
                <span className="block text-[12px] font-medium text-[#0F172A]">
                  Create E-Sign Request (Audit Hash)
                </span>
                <input
                  type="text"
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  placeholder="Signer name"
                  className="w-full h-8 px-2.5 rounded border border-[#CBD5E1] text-[12px]"
                />
                <input
                  type="email"
                  value={signerEmail}
                  onChange={(e) => setSignerEmail(e.target.value)}
                  placeholder="signer@company.com"
                  className="w-full h-8 px-2.5 rounded border border-[#CBD5E1] text-[12px]"
                />
                <button
                  type="button"
                  disabled={!signerName.trim() || !signerEmail.trim()}
                  onClick={async () => {
                    const hash = await onCreateSignRequest(signerName.trim(), signerEmail.trim());
                    setSignAuditMsg(`Logged · SHA-256: ${hash.slice(0, 14)}…`);
                    setSignerName('');
                    setSignerEmail('');
                  }}
                  className="w-full py-1.5 rounded-md bg-[#0F172A] disabled:opacity-40 text-white text-[12px] font-medium cursor-pointer"
                >
                  Log Signature Request
                </button>
                {signAuditMsg && <p className="text-[11.5px] font-mono text-[#15803D]">{signAuditMsg}</p>}
              </div>
            )}
          </div>
        )}

        {/* MERGE */}
        {activeTool === 'merge' && (
          <div className="space-y-4">
            <p className="text-[12.5px] text-[#64748B]">
              Select two or more uploaded workspace PDFs, arrange their order, and run the server merge job.
            </p>
            <div className="space-y-1.5 max-h-[220px] overflow-y-auto workbench-scroll">
              {pdfFiles.length === 0 ? (
                <p className="text-[12px] text-[#94A3B8]">Upload PDF files to enable merging.</p>
              ) : (
                pdfFiles.map((f) => {
                  const checked = mergeIds.includes(f.id);
                  return (
                    <label
                      key={f.id}
                      className={`flex items-center gap-2.5 p-2 rounded-md border cursor-pointer ${
                        checked ? 'border-[#C81E1E] bg-[#FEF2F2]/60' : 'border-[#E2E8F0] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMergeId(f.id)}
                        className="accent-[#C81E1E]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[12.5px] font-medium text-[#0F172A] truncate">
                          {f.originalName}
                        </span>
                        <span className="block text-[11px] font-mono text-[#64748B] tabular-nums">
                          {f.pageCount}p · {formatBytes(f.sizeBytes)}
                        </span>
                      </span>
                    </label>
                  );
                })
              )}
            </div>

            {mergeIds.length > 0 && (
              <div className="pt-2 border-t border-[#E2E8F0] space-y-1">
                <span className="block text-[11.5px] font-medium text-[#64748B] mb-1">
                  Output Order ({mergeIds.length})
                </span>
                {mergeIds.map((id, idx) => {
                  const file = pdfFiles.find((x) => x.id === id);
                  if (!file) return null;
                  return (
                    <div key={id} className="flex items-center gap-1.5 text-[12px] py-1">
                      <span className="font-mono text-[#64748B] w-4 tabular-nums">{idx + 1}.</span>
                      <span className="truncate flex-1">{file.originalName}</span>
                      <button type="button" onClick={() => moveMergeId(idx, -1)} className="p-0.5 hover:bg-[#F1F5F9] rounded cursor-pointer">
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button type="button" onClick={() => moveMergeId(idx, 1)} className="p-0.5 hover:bg-[#F1F5F9] rounded cursor-pointer">
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              disabled={mergeIds.length < 2}
              onClick={() => onRunServerJob('merge', {}, mergeIds)}
              className="w-full py-2.5 rounded-md bg-[#C81E1E] hover:bg-[#A51818] disabled:opacity-40 text-white text-[13px] font-medium cursor-pointer"
            >
              Merge {mergeIds.length} PDFs
            </button>
            {renderJobBanner()}
          </div>
        )}

        {/* SPLIT */}
        {activeTool === 'split' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-md">
              <button
                type="button"
                onClick={() => setSplitMode('ranges')}
                className={`py-1.5 text-[12px] font-medium rounded cursor-pointer ${
                  splitMode === 'ranges' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B]'
                }`}
              >
                Page Ranges
              </button>
              <button
                type="button"
                onClick={() => setSplitMode('every_n')}
                className={`py-1.5 text-[12px] font-medium rounded cursor-pointer ${
                  splitMode === 'every_n' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B]'
                }`}
              >
                Every N Pages
              </button>
            </div>

            {splitMode === 'ranges' ? (
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">
                  Pages to extract (e.g. 1-2, 4)
                </label>
                <input
                  type="text"
                  value={splitRanges}
                  onChange={(e) => setSplitRanges(e.target.value)}
                  className="w-full h-9 px-3 rounded-md border border-[#CBD5E1] font-mono text-[13px]"
                />
                {selectedPages.size > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSplitRanges(Array.from(selectedPages).sort((a, b) => a - b).join(', '))
                    }
                    className="mt-1.5 text-[11.5px] text-[#C81E1E] hover:underline cursor-pointer"
                  >
                    Use checked thumbnail pages ({selectedPages.size})
                  </button>
                )}
              </div>
            ) : (
              <div>
                <label className="block text-[12px] font-medium text-[#475569] mb-1">
                  Pages per output PDF
                </label>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, pageOrder.length)}
                  value={splitEveryN}
                  onChange={(e) => setSplitEveryN(Math.max(1, Number(e.target.value)))}
                  className="w-full h-9 px-3 rounded-md border border-[#CBD5E1] font-mono text-[13px]"
                />
              </div>
            )}

            <button
              type="button"
              disabled={!activeFileRecord}
              onClick={() =>
                onRunServerJob('split', {
                  mode: splitMode,
                  ranges: splitRanges,
                  everyN: splitEveryN,
                })
              }
              className="w-full py-2.5 rounded-md bg-[#C81E1E] hover:bg-[#A51818] disabled:opacity-40 text-white text-[13px] font-medium cursor-pointer"
            >
              Run Split Job
            </button>
            {!activeFileRecord && (
              <p className="text-[11.5px] text-[#64748B]">
                Upload the open document to the workspace to run server split jobs.
              </p>
            )}
            {renderJobBanner()}
          </div>
        )}

        {/* COMPRESS */}
        {activeTool === 'compress' && (
          <div className="space-y-4">
            <p className="text-[12.5px] text-[#64748B]">
              Uses {capabilities?.ghostscriptAvailable ? `Ghostscript ${capabilities.ghostscriptVersion}` : 'pdf-lib optimizer'} in the worker queue with live SSE progress.
            </p>
            <div className="space-y-2">
              {(
                [
                  ['screen', 'Maximum Compression', '72 dpi · smallest email size'],
                  ['ebook', 'Balanced (Recommended)', '150 dpi · sharp web reading'],
                  ['printer', 'High Quality', '300 dpi · crisp print output'],
                  ['prepress', 'Minimal Loss', 'Color-preserving optimization'],
                ] as const
              ).map(([id, label, desc]) => (
                <label
                  key={id}
                  className={`flex items-start gap-2.5 p-2.5 rounded-md border cursor-pointer ${
                    preset === id ? 'border-[#C81E1E] bg-[#FEF2F2]/60' : 'border-[#E2E8F0] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <input
                    type="radio"
                    name="preset"
                    checked={preset === id}
                    onChange={() => setPreset(id)}
                    className="mt-0.5 accent-[#C81E1E]"
                  />
                  <span>
                    <span className="block text-[12.5px] font-medium text-[#0F172A]">{label}</span>
                    <span className="block text-[11.5px] text-[#64748B]">{desc}</span>
                  </span>
                </label>
              ))}
            </div>
            <button
              type="button"
              disabled={!activeFileRecord}
              onClick={() => onRunServerJob('compress', { preset })}
              className="w-full py-2.5 rounded-md bg-[#C81E1E] hover:bg-[#A51818] disabled:opacity-40 text-white text-[13px] font-medium cursor-pointer"
            >
              Compress PDF
            </button>
            {renderJobBanner()}
          </div>
        )}

        {/* WATERMARK */}
        {activeTool === 'watermark' && (
          <div className="space-y-4">
            <label className="flex items-center justify-between text-[13px] font-medium text-[#0F172A] cursor-pointer">
              <span>Enable Live Watermark</span>
              <input
                type="checkbox"
                checked={watermark.enabled}
                onChange={(e) => onChangeWatermark({ ...watermark, enabled: e.target.checked })}
                className="w-4 h-4 accent-[#C81E1E]"
              />
            </label>
            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">Text</label>
              <input
                type="text"
                value={watermark.text}
                onChange={(e) => onChangeWatermark({ ...watermark, text: e.target.value, enabled: true })}
                className="w-full h-9 px-3 rounded-md border border-[#CBD5E1] text-[13px]"
              />
            </div>
            <div>
              <label className="flex justify-between text-[12px] text-[#475569] mb-1">
                <span>Opacity</span>
                <span className="font-mono tabular-nums">{Math.round(watermark.opacity * 100)}%</span>
              </label>
              <input
                type="range"
                min={0.05}
                max={0.85}
                step={0.05}
                value={watermark.opacity}
                onChange={(e) => onChangeWatermark({ ...watermark, opacity: Number(e.target.value), enabled: true })}
                className="w-full accent-[#C81E1E]"
              />
            </div>
            <div>
              <label className="flex justify-between text-[12px] text-[#475569] mb-1">
                <span>Rotation</span>
                <span className="font-mono tabular-nums">{watermark.rotation}°</span>
              </label>
              <input
                type="range"
                min={-60}
                max={60}
                step={5}
                value={watermark.rotation}
                onChange={(e) => onChangeWatermark({ ...watermark, rotation: Number(e.target.value), enabled: true })}
                className="w-full accent-[#C81E1E]"
              />
            </div>
            <div>
              <label className="flex justify-between text-[12px] text-[#475569] mb-1">
                <span>Font Size</span>
                <span className="font-mono tabular-nums">{watermark.fontSize}pt</span>
              </label>
              <input
                type="range"
                min={20}
                max={96}
                step={4}
                value={watermark.fontSize}
                onChange={(e) => onChangeWatermark({ ...watermark, fontSize: Number(e.target.value), enabled: true })}
                className="w-full accent-[#C81E1E]"
              />
            </div>
            <div className="flex items-center gap-2">
              {COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onChangeWatermark({ ...watermark, color: hex, enabled: true })}
                  style={{ backgroundColor: hex }}
                  className={`w-6 h-6 rounded-full cursor-pointer border ${
                    watermark.color === hex ? 'ring-2 ring-offset-2 ring-[#0F172A] border-white' : 'border-black/15'
                  }`}
                />
              ))}
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onExportEdited}
                className="w-full py-2 rounded-md bg-[#0F172A] hover:bg-[#1E293B] text-white text-[13px] font-medium cursor-pointer"
              >
                Export Watermarked PDF
              </button>
              {activeFileRecord && (
                <button
                  type="button"
                  onClick={() => onRunServerJob('watermark', { ...watermark })}
                  className="w-full py-2 rounded-md border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[12.5px] font-medium text-[#0F172A] cursor-pointer"
                >
                  Run via Server Worker
                </button>
              )}
            </div>
            {renderJobBanner()}
          </div>
        )}

        {/* REDACT */}
        {activeTool === 'redact' && (
          <div className="space-y-4">
            <p className="text-[12.5px] leading-relaxed text-[#475569]">
              Drag solid boxes over sensitive lines on the page. On export, redacted pages are
              flattened to high-resolution images with permanent black masks so underlying text
              cannot be copied or searched.
            </p>
            <div className="p-3 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
              <span className="text-[12.5px] text-[#475569]">Marked Regions</span>
              <span className="font-mono font-semibold text-[#0F172A] tabular-nums">{redactionCount}</span>
            </div>
            <button
              type="button"
              disabled={redactionCount === 0}
              onClick={onExportEdited}
              className="w-full py-2.5 rounded-md bg-[#C81E1E] hover:bg-[#A51818] disabled:opacity-40 text-white text-[13px] font-medium cursor-pointer"
            >
              Apply Redactions & Export
            </button>
          </div>
        )}

        {/* CONVERT */}
        {activeTool === 'convert' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <h3 className="text-[12.5px] font-semibold text-[#0F172A]">PDF to Images (ZIP)</h3>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onExportPdfImages('png')}
                  className="py-2 rounded-md border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[12.5px] font-medium cursor-pointer"
                >
                  Export PNGs
                </button>
                <button
                  type="button"
                  onClick={() => onExportPdfImages('jpeg')}
                  className="py-2 rounded-md border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[12.5px] font-medium cursor-pointer"
                >
                  Export JPGs
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
              <h3 className="text-[12.5px] font-semibold text-[#0F172A]">Images to PDF</h3>
              <input
                ref={imgInputRef}
                type="file"
                multiple
                accept="image/png,image/jpeg"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onImagesToPdf(Array.from(e.target.files));
                    e.target.value = '';
                  }
                }}
              />
              <button
                type="button"
                onClick={() => imgInputRef.current?.click()}
                className="w-full py-2.5 rounded-md bg-[#0F172A] hover:bg-[#1E293B] text-white text-[13px] font-medium cursor-pointer"
              >
                Select PNG/JPG Images
              </button>
            </div>

            <div className="pt-3 border-t border-[#E2E8F0] text-[12px] text-[#64748B] leading-relaxed">
              Office conversion (Word / Excel / PowerPoint) requires an isolated LibreOffice
              headless worker container ({capabilities?.libreOfficeAvailable ? 'available' : 'not installed in this sandbox'}).
            </div>
          </div>
        )}

        {/* PROTECT */}
        {activeTool === 'protect' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-md">
              <button
                type="button"
                onClick={() => setProtectMode('lock')}
                className={`py-1.5 text-[12px] font-medium rounded inline-flex items-center justify-center gap-1 cursor-pointer ${
                  protectMode === 'lock' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B]'
                }`}
              >
                <Lock className="w-3 h-3" /> Lock
              </button>
              <button
                type="button"
                onClick={() => setProtectMode('unlock')}
                className={`py-1.5 text-[12px] font-medium rounded inline-flex items-center justify-center gap-1 cursor-pointer ${
                  protectMode === 'unlock' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#64748B]'
                }`}
              >
                <Unlock className="w-3 h-3" /> Unlock
              </button>
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#475569] mb-1">
                {protectMode === 'lock' ? 'Set Document Password' : 'Current Password'}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full h-9 px-3 rounded-md border border-[#CBD5E1] text-[13px]"
              />
            </div>

            {protectMode === 'lock' && (
              <div className="space-y-2 text-[12.5px]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={allowPrint} onChange={(e) => setAllowPrint(e.target.checked)} className="accent-[#C81E1E]" />
                  <span>Allow printing</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={allowCopy} onChange={(e) => setAllowCopy(e.target.checked)} className="accent-[#C81E1E]" />
                  <span>Allow text copying</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={allowEdit} onChange={(e) => setAllowEdit(e.target.checked)} className="accent-[#C81E1E]" />
                  <span>Allow annotations & edits</span>
                </label>
              </div>
            )}

            <button
              type="button"
              disabled={!activeFileRecord || !password || !capabilities?.ghostscriptAvailable}
              onClick={() =>
                protectMode === 'lock'
                  ? onRunServerJob('protect', {
                      userPassword: password,
                      ownerPassword: password,
                      allowPrint,
                      allowCopy,
                      allowEdit,
                    })
                  : onRunServerJob('unlock', { password })
              }
              className="w-full py-2.5 rounded-md bg-[#C81E1E] hover:bg-[#A51818] disabled:opacity-40 text-white text-[13px] font-medium cursor-pointer"
            >
              {protectMode === 'lock' ? 'Encrypt PDF' : 'Remove Password'}
            </button>
            <p className="text-[11.5px] text-[#64748B]">
              Engine: {capabilities?.engines.serverEncrypt ?? 'Checking server…'}
            </p>
            {renderJobBanner()}
          </div>
        )}

        {/* OCR TEXT LAYER INSPECTION */}
        {activeTool === 'ocr' && (
          <div className="space-y-4">
            <p className="text-[12.5px] text-[#64748B] leading-relaxed">
              Live text layer extracted by PDF.js. Pages with 0 characters are likely scanned images
              and require the Tesseract OCR worker container.
            </p>
            <div className="space-y-2.5">
              {pageTexts.map((txt, idx) => (
                <div key={idx} className="p-2.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0]">
                  <div className="flex items-center justify-between text-[11.5px] mb-1">
                    <span className="font-medium text-[#0F172A] tabular-nums">Page {idx + 1}</span>
                    <span className={`font-mono tabular-nums ${txt.length > 0 ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
                      {txt.length > 0 ? `${txt.length} chars` : 'No text layer'}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[#475569] line-clamp-3">
                    {txt || 'No selectable text detected on this page.'}
                  </p>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-[#E2E8F0] text-[11.5px] text-[#64748B] flex items-start gap-2">
              <Minus className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{capabilities?.engines.serverOcr ?? 'Checking OCR worker availability…'}</span>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
