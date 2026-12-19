import { useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, RotateCw, Trash2 } from 'lucide-react';

interface ThumbnailStripProps {
  pageOrder: number[]; // original 1-indexed page numbers
  thumbnails: Record<number, string>;
  rotations: Record<number, number>;
  currentPageIndex: number; // 0-indexed inside pageOrder
  selectedPages: Set<number>;
  onSelectPageIndex: (idx: number) => void;
  onToggleSelectPage: (origPage: number) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onRotatePage: (origPage: number) => void;
  onDeletePage: (indexInOrder: number) => void;
}

export function ThumbnailStrip({
  pageOrder,
  thumbnails,
  rotations,
  currentPageIndex,
  selectedPages,
  onSelectPageIndex,
  onToggleSelectPage,
  onReorder,
  onRotatePage,
  onDeletePage,
}: ThumbnailStripProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  return (
    <div className="w-[148px] shrink-0 bg-[#F8FAFC] border-r border-[#E2E8F0] flex flex-col overflow-hidden">
      <div className="h-10 px-3 flex items-center justify-between border-b border-[#E2E8F0] shrink-0">
        <span className="text-[12px] font-medium text-[#475569]">Pages</span>
        <span className="text-[12px] font-mono text-[#64748B] tabular-nums">{pageOrder.length}</span>
      </div>
      <div className="flex-1 overflow-y-auto workbench-scroll p-3 flex flex-col gap-3">
        {pageOrder.map((origPage, idx) => {
          const isCurrent = idx === currentPageIndex;
          const isSelected = selectedPages.has(origPage);
          const thumbUrl = thumbnails[origPage];
          const rot = rotations[origPage] ?? 0;

          return (
            <div
              key={`${origPage}-${idx}`}
              draggable
              onDragStart={(e) => {
                setDragIndex(idx);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', String(idx));
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (overIndex !== idx) setOverIndex(idx);
              }}
              onDragLeave={() => {
                if (overIndex === idx) setOverIndex(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const from = dragIndex ?? Number(e.dataTransfer.getData('text/plain'));
                if (Number.isInteger(from) && from !== idx && from >= 0 && from < pageOrder.length) {
                  onReorder(from, idx);
                }
                setDragIndex(null);
                setOverIndex(null);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setOverIndex(null);
              }}
              className={`group relative flex flex-col items-center gap-1.5 cursor-grab active:cursor-grabbing ${
                overIndex === idx && dragIndex !== idx ? 'pt-2 border-t-2 border-[#C81E1E]' : ''
              }`}
            >
              <div
                onClick={() => onSelectPageIndex(idx)}
                className={`relative w-full aspect-[8.5/11] bg-white rounded-sm overflow-hidden transition-shadow flex items-center justify-center border ${
                  isCurrent
                    ? 'border-[#C81E1E] ring-2 ring-[#C81E1E]/20 shadow-sm'
                    : 'border-[#CBD5E1] hover:border-[#94A3B8]'
                }`}
              >
                {thumbUrl ? (
                  <img
                    src={thumbUrl}
                    alt={`Page ${idx + 1}`}
                    draggable={false}
                    className="w-full h-full object-contain bg-white"
                    style={rot ? { transform: `rotate(${rot}deg)` } : undefined}
                  />
                ) : (
                  <span className="text-[11px] font-mono text-[#94A3B8] tabular-nums">{idx + 1}</span>
                )}

                <input
                  type="checkbox"
                  checked={isSelected}
                  onClick={(e) => e.stopPropagation()}
                  onChange={() => onToggleSelectPage(origPage)}
                  aria-label={`Select page ${idx + 1}`}
                  className="absolute top-1.5 left-1.5 w-3.5 h-3.5 accent-[#C81E1E] cursor-pointer opacity-80 group-hover:opacity-100"
                />

                <div
                  className={`absolute top-1 right-1 ${
                    isCurrent ? 'flex' : 'hidden group-hover:flex'
                  } items-center gap-0.5 bg-white/95 rounded p-0.5 shadow-sm border border-[#E2E8F0]`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRotatePage(origPage);
                    }}
                    title="Rotate 90°"
                    className="p-1 text-[#475569] hover:text-[#0F172A] cursor-pointer"
                  >
                    <RotateCw className="w-3 h-3" />
                  </button>
                  {pageOrder.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeletePage(idx);
                      }}
                      title="Delete page"
                      className="p-1 text-[#475569] hover:text-[#C81E1E] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {pageOrder.length > 1 && (
                  <div
                    className={`absolute bottom-1 right-1 ${
                      isCurrent ? 'flex' : 'hidden group-hover:flex'
                    } items-center gap-0.5 bg-white/95 rounded p-0.5 shadow-sm border border-[#E2E8F0]`}
                  >
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        onReorder(idx, idx - 1);
                      }}
                      title="Move page up"
                      aria-label={`Move page ${idx + 1} up`}
                      className="p-1 text-[#475569] hover:text-[#0F172A] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === pageOrder.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        onReorder(idx, idx + 1);
                      }}
                      title="Move page down"
                      aria-label={`Move page ${idx + 1} down`}
                      className="p-1 text-[#475569] hover:text-[#0F172A] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1">
                {pageOrder.length > 1 && (
                  <GripVertical className="w-3 h-3 text-[#94A3B8] opacity-60 group-hover:opacity-100" aria-hidden="true" />
                )}
                <span
                  className={`text-[11px] font-mono tabular-nums ${
                    isCurrent ? 'text-[#C81E1E] font-medium' : 'text-[#64748B]'
                  }`}
                >
                  {idx + 1}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
