import React, { useState } from 'react';
import { Crop, FileText, Layers, X } from 'lucide-react';
import type {
  CropOptions,
  HeaderFooterOptions,
  WatermarkOptions,
} from '../../types/pdf';
import {
  applyCrop,
  applyHeaderFooter,
  applyWatermark,
} from '../../utils/pdfEngine';

interface PageEnhancementsModalProps {
  mode: 'watermark' | 'headerFooter' | 'crop';
  docName: string;
  docBytes: Uint8Array;
  pageCount: number;
  onClose: () => void;
  onApplyBytes: (newBytes: Uint8Array) => void;
}

export const PageEnhancementsModal: React.FC<PageEnhancementsModalProps> = ({
  mode,
  docName,
  docBytes,
  pageCount,
  onClose,
  onApplyBytes,
}) => {
  const [isApplying, setIsApplying] = useState(false);

  const [wm, setWm] = useState<WatermarkOptions>({
    text: 'CONFIDENTIAL',
    fontSize: 48,
    opacity: 0.25,
    rotation: 45,
    color: '#E1251B',
    position: 'diagonal',
    pageRange: 'all',
  });

  const [hf, setHf] = useState<HeaderFooterOptions>({
    headerLeft: '',
    headerCenter: '',
    headerRight: '',
    footerLeft: '',
    footerCenter: '',
    footerRight: '',
    includePageNumbers: true,
    pageNumberFormat: 'Page {n} of {total}',
    startNumber: 1,
    fontSize: 10,
    color: '#374151',
    margin: 32,
  });

  const [crop, setCrop] = useState<CropOptions>({
    top: 36,
    right: 36,
    bottom: 36,
    left: 36,
    applyTo: 'all',
    currentPageIndex: 0,
  });

  const handleApply = async () => {
    setIsApplying(true);
    try {
      let out: Uint8Array;
      if (mode === 'watermark') {
        out = await applyWatermark(docBytes, wm);
      } else if (mode === 'headerFooter') {
        out = await applyHeaderFooter(docBytes, hf);
      } else {
        out = await applyCrop(docBytes, crop);
      }
      onApplyBytes(out);
      onClose();
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-xl bg-white dark:bg-[#232428] border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {mode === 'watermark' ? (
              <Layers className="w-4 h-4 text-[#E1251B]" />
            ) : mode === 'headerFooter' ? (
              <FileText className="w-4 h-4 text-[#E1251B]" />
            ) : (
              <Crop className="w-4 h-4 text-[#E1251B]" />
            )}
            <h3 className="font-display text-sm font-bold text-neutral-900 dark:text-white">
              {mode === 'watermark'
                ? 'Add Watermark'
                : mode === 'headerFooter'
                ? 'Header, Footer & Page Numbers'
                : 'Crop Page Margins'}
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

        <div className="p-5 space-y-4">
          <div className="text-xs text-neutral-500">
            Target document: <span className="font-medium text-neutral-800 dark:text-neutral-200">{docName}</span> ({pageCount} pages)
          </div>

          {mode === 'watermark' && (
            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium">Watermark Text</span>
                <input
                  type="text"
                  value={wm.text}
                  onChange={(e) => setWm((s) => ({ ...s, text: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-xs font-medium">Placement</span>
                  <select
                    value={wm.position}
                    onChange={(e) =>
                      setWm((s) => ({
                        ...s,
                        position: e.target.value as WatermarkOptions['position'],
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                  >
                    <option value="diagonal">Diagonal Across Page</option>
                    <option value="center">Horizontal Center</option>
                    <option value="top">Top Header</option>
                    <option value="bottom">Bottom Footer</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-medium">Page Range</span>
                  <input
                    type="text"
                    value={wm.pageRange}
                    onChange={(e) => setWm((s) => ({ ...s, pageRange: e.target.value }))}
                    placeholder="all or 1-3, 5"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-mono"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="text-xs">Size ({wm.fontSize}pt)</span>
                  <input
                    type="range"
                    min={18}
                    max={96}
                    value={wm.fontSize}
                    onChange={(e) => setWm((s) => ({ ...s, fontSize: Number(e.target.value) }))}
                    className="w-full accent-[#1473E6]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs">Opacity ({Math.round(wm.opacity * 100)}%)</span>
                  <input
                    type="range"
                    min={0.08}
                    max={0.85}
                    step={0.05}
                    value={wm.opacity}
                    onChange={(e) => setWm((s) => ({ ...s, opacity: Number(e.target.value) }))}
                    className="w-full accent-[#1473E6]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs">Color</span>
                  <input
                    type="color"
                    value={wm.color}
                    onChange={(e) => setWm((s) => ({ ...s, color: e.target.value }))}
                    className="w-full h-8 rounded border border-neutral-300 dark:border-neutral-700 cursor-pointer"
                  />
                </label>
              </div>
            </div>
          )}

          {mode === 'headerFooter' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="Header Left"
                  value={hf.headerLeft}
                  onChange={(e) => setHf((s) => ({ ...s, headerLeft: e.target.value }))}
                  className="px-2.5 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                />
                <input
                  type="text"
                  placeholder="Header Center"
                  value={hf.headerCenter}
                  onChange={(e) => setHf((s) => ({ ...s, headerCenter: e.target.value }))}
                  className="px-2.5 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                />
                <input
                  type="text"
                  placeholder="Header Right"
                  value={hf.headerRight}
                  onChange={(e) => setHf((s) => ({ ...s, headerRight: e.target.value }))}
                  className="px-2.5 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="Footer Left"
                  value={hf.footerLeft}
                  onChange={(e) => setHf((s) => ({ ...s, footerLeft: e.target.value }))}
                  className="px-2.5 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                />
                <input
                  type="text"
                  placeholder="Footer Center (auto page #)"
                  value={hf.footerCenter}
                  onChange={(e) => setHf((s) => ({ ...s, footerCenter: e.target.value }))}
                  className="px-2.5 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                />
                <input
                  type="text"
                  placeholder="Footer Right"
                  value={hf.footerRight}
                  onChange={(e) => setHf((s) => ({ ...s, footerRight: e.target.value }))}
                  className="px-2.5 py-1.5 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hf.includePageNumbers}
                    onChange={(e) =>
                      setHf((s) => ({ ...s, includePageNumbers: e.target.checked }))
                    }
                    className="accent-[#1473E6]"
                  />
                  <span>Auto-insert page numbers</span>
                </label>

                <select
                  value={hf.pageNumberFormat}
                  onChange={(e) =>
                    setHf((s) => ({
                      ...s,
                      pageNumberFormat: e.target.value as HeaderFooterOptions['pageNumberFormat'],
                    }))
                  }
                  className="px-2.5 py-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                >
                  <option value="Page {n} of {total}">Page 1 of N</option>
                  <option value="{n} / {total}">1 / N</option>
                  <option value="Bates {n}">Bates 1, 2, 3...</option>
                </select>
              </div>
            </div>
          )}

          {mode === 'crop' && (
            <div className="space-y-3">
              <p className="text-xs text-neutral-500">
                Specify margin trim in PDF points (72 points = 1 inch):
              </p>
              <div className="grid grid-cols-2 gap-3">
                {(['top', 'bottom', 'left', 'right'] as const).map((side) => (
                  <label key={side} className="space-y-1">
                    <span className="capitalize text-xs font-medium">{side} Trim (pt)</span>
                    <input
                      type="number"
                      min={0}
                      max={250}
                      value={crop[side]}
                      onChange={(e) =>
                        setCrop((s) => ({ ...s, [side]: Math.max(0, Number(e.target.value)) }))
                      }
                      className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-mono tabular-nums"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}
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
            disabled={isApplying}
            onClick={handleApply}
            className="px-4 py-1.5 rounded-md bg-[#E1251B] hover:bg-[#C81E15] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
          >
            {isApplying ? 'Applying...' : 'Apply to Document'}
          </button>
        </div>
      </div>
    </div>
  );
};
