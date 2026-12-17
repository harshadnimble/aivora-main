import React, { useEffect, useState } from 'react';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import JSZip from 'jszip';
import { Upload, Download, ArrowUp, ArrowDown, Trash2, FileText } from 'lucide-react';
import { formatBytes } from '../../lib/converter/types';

export type PdfMode =
  | 'merge'
  | 'images-to-pdf'
  | 'split'
  | 'compress'
  | 'rotate'
  | 'delete'
  | 'watermark'
  | 'page-numbers';

interface PdfStudioProps {
  initialMode?: PdfMode;
}

interface LoadedPdf {
  id: string;
  file: File;
  pageCount: number;
}

const MODES: { id: PdfMode; label: string }[] = [
  { id: 'merge', label: 'Merge PDF' },
  { id: 'images-to-pdf', label: 'Images to PDF' },
  { id: 'split', label: 'Split / Extract' },
  { id: 'compress', label: 'Compress PDF' },
  { id: 'rotate', label: 'Rotate Pages' },
  { id: 'delete', label: 'Delete Pages' },
  { id: 'watermark', label: 'Watermark' },
  { id: 'page-numbers', label: 'Page Numbers' },
];

function parsePageRange(input: string, maxPages: number): number[] {
  const result = new Set<number>();
  const parts = input.split(',').map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    if (part.includes('-')) {
      const [a, b] = part.split('-').map((n) => parseInt(n.trim(), 10));
      if (!Number.isNaN(a) && !Number.isNaN(b)) {
        const start = Math.max(1, Math.min(a, b));
        const end = Math.min(maxPages, Math.max(a, b));
        for (let p = start; p <= end; p++) result.add(p - 1);
      }
    } else {
      const n = parseInt(part, 10);
      if (!Number.isNaN(n) && n >= 1 && n <= maxPages) result.add(n - 1);
    }
  }
  return Array.from(result).sort((a, b) => a - b);
}

export const PdfStudio: React.FC<PdfStudioProps> = ({ initialMode = 'merge' }) => {
  const [mode, setMode] = useState<PdfMode>(initialMode);
  const [pdfs, setPdfs] = useState<LoadedPdf[]>([]);
  const [images, setImages] = useState<File[]>([]);
  const [pageRange, setPageRange] = useState('1-2');
  const [splitAllZip, setSplitAllZip] = useState(false);
  const [rotateAngle, setRotateAngle] = useState<90 | 180 | 270>(90);
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL');
  const [watermarkOpacity, setWatermarkOpacity] = useState(25);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<{ url: string; name: string; size: number; note?: string } | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setError(null);
  }, [initialMode]);

  const handleFiles = async (incoming: File[]) => {
    setError(null);
    if (mode === 'images-to-pdf') {
      const imgs = incoming.filter((f) => f.type.startsWith('image/'));
      setImages((prev) => [...prev, ...imgs]);
      return;
    }

    const loaded: LoadedPdf[] = [];
    for (const file of incoming) {
      if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') continue;
      try {
        const bytes = await file.arrayBuffer();
        const doc = await PDFDocument.load(bytes);
        loaded.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          pageCount: doc.getPageCount(),
        });
      } catch {
        setError(`Could not read "${file.name}" as a valid PDF.`);
      }
    }
    if (loaded.length > 0) {
      setPdfs((prev) => (mode === 'merge' ? [...prev, ...loaded] : [loaded[0]]));
    }
  };

  const createSamplePdf = async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    const bodyFont = await doc.embedFont(StandardFonts.Helvetica);
    for (let i = 1; i <= 3; i++) {
      const page = doc.addPage([595, 842]);
      page.drawText(`Sample Document — Page ${i}`, { x: 56, y: 760, size: 22, font, color: rgb(0.06, 0.09, 0.16) });
      page.drawText(
        `Generated locally in browser memory to test Filee Web PDF Studio (${mode} mode).`,
        { x: 56, y: 724, size: 12, font: bodyFont, color: rgb(0.35, 0.4, 0.48) }
      );
    }
    const bytes = await doc.save();
    const sampleFile = new File([bytes.buffer as ArrayBuffer], `sample-doc-${pdfs.length + 1}.pdf`, {
      type: 'application/pdf',
    });
    await handleFiles([sampleFile]);
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    setPdfs((prev) => {
      const next = [...prev];
      const swap = idx + dir;
      if (swap < 0 || swap >= next.length) return prev;
      [next[idx], next[swap]] = [next[swap], next[idx]];
      return next;
    });
  };

  const runPdfAction = async () => {
    setError(null);
    setProcessing(true);
    try {
      if (output?.url) URL.revokeObjectURL(output.url);

      if (mode === 'images-to-pdf') {
        if (images.length === 0) throw new Error('Add at least one PNG or JPG image first.');
        const doc = await PDFDocument.create();
        for (const imgFile of images) {
          const url = URL.createObjectURL(imgFile);
          const imgEl = await new Promise<HTMLImageElement>((res, rej) => {
            const el = new Image();
            el.onload = () => res(el);
            el.onerror = () => rej(new Error(`Failed to decode ${imgFile.name}`));
            el.src = url;
          });
          const canvas = document.createElement('canvas');
          canvas.width = imgEl.naturalWidth || 800;
          canvas.height = imgEl.naturalHeight || 600;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(imgEl, 0, 0);
          URL.revokeObjectURL(url);
          const pngBlob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/png'));
          const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
          const embedded = await doc.embedPng(pngBytes);
          const page = doc.addPage([canvas.width, canvas.height]);
          page.drawImage(embedded, { x: 0, y: 0, width: canvas.width, height: canvas.height });
        }
        const saved = await doc.save();
        const blob = new Blob([saved.buffer as ArrayBuffer], { type: 'application/pdf' });
        setOutput({ url: URL.createObjectURL(blob), name: 'merged-images.pdf', size: blob.size });
        return;
      }

      if (pdfs.length === 0) throw new Error('Upload or load a sample PDF first.');

      if (mode === 'merge') {
        if (pdfs.length < 2) throw new Error('Add at least 2 PDF files to merge.');
        const merged = await PDFDocument.create();
        for (const item of pdfs) {
          const src = await PDFDocument.load(await item.file.arrayBuffer());
          const copied = await merged.copyPages(src, src.getPageIndices());
          copied.forEach((p) => merged.addPage(p));
        }
        const saved = await merged.save();
        const blob = new Blob([saved.buffer as ArrayBuffer], { type: 'application/pdf' });
        setOutput({ url: URL.createObjectURL(blob), name: 'merged.pdf', size: blob.size });
      } else if (mode === 'split') {
        const src = await PDFDocument.load(await pdfs[0].file.arrayBuffer());
        const total = src.getPageCount();
        if (splitAllZip) {
          const zip = new JSZip();
          for (let i = 0; i < total; i++) {
            const single = await PDFDocument.create();
            const [copied] = await single.copyPages(src, [i]);
            single.addPage(copied);
            const bytes = await single.save();
            zip.file(`page-${i + 1}.pdf`, bytes);
          }
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          setOutput({
            url: URL.createObjectURL(zipBlob),
            name: `${pdfs[0].file.name.replace(/\.pdf$/i, '')}-pages.zip`,
            size: zipBlob.size,
            note: `${total} individual PDFs packed in ZIP`,
          });
        } else {
          const indices = parsePageRange(pageRange, total);
          if (indices.length === 0) throw new Error(`Enter valid page numbers between 1 and ${total}.`);
          const outDoc = await PDFDocument.create();
          const copied = await outDoc.copyPages(src, indices);
          copied.forEach((p) => outDoc.addPage(p));
          const saved = await outDoc.save();
          const blob = new Blob([saved.buffer as ArrayBuffer], { type: 'application/pdf' });
          setOutput({
            url: URL.createObjectURL(blob),
            name: `extracted-${pdfs[0].file.name}`,
            size: blob.size,
            note: `${indices.length} of ${total} pages extracted`,
          });
        }
      } else if (mode === 'compress') {
        const src = await PDFDocument.load(await pdfs[0].file.arrayBuffer());
        src.setTitle('');
        src.setAuthor('');
        src.setSubject('');
        src.setKeywords([]);
        src.setProducer('');
        src.setCreator('');
        const saved = await src.save({ useObjectStreams: true, addDefaultPage: false });
        const blob = new Blob([saved.buffer as ArrayBuffer], { type: 'application/pdf' });
        const delta = pdfs[0].file.size - blob.size;
        setOutput({
          url: URL.createObjectURL(blob),
          name: `compressed-${pdfs[0].file.name}`,
          size: blob.size,
          note: delta > 0 ? `Saved ${formatBytes(delta)}` : 'Re-packed with object streams',
        });
      } else if (mode === 'rotate') {
        const src = await PDFDocument.load(await pdfs[0].file.arrayBuffer());
        src.getPages().forEach((page) => {
          const current = page.getRotation().angle;
          page.setRotation(degrees((current + rotateAngle) % 360));
        });
        const saved = await src.save();
        const blob = new Blob([saved.buffer as ArrayBuffer], { type: 'application/pdf' });
        setOutput({ url: URL.createObjectURL(blob), name: `rotated-${pdfs[0].file.name}`, size: blob.size });
      } else if (mode === 'delete') {
        const src = await PDFDocument.load(await pdfs[0].file.arrayBuffer());
        const total = src.getPageCount();
        const toDelete = new Set(parsePageRange(pageRange, total));
        if (toDelete.size === 0) throw new Error(`Enter page numbers to delete (1–${total}).`);
        if (toDelete.size >= total) throw new Error('Cannot delete every page in the PDF.');
        const keep = src.getPageIndices().filter((i) => !toDelete.has(i));
        const outDoc = await PDFDocument.create();
        const copied = await outDoc.copyPages(src, keep);
        copied.forEach((p) => outDoc.addPage(p));
        const saved = await outDoc.save();
        const blob = new Blob([saved.buffer as ArrayBuffer], { type: 'application/pdf' });
        setOutput({
          url: URL.createObjectURL(blob),
          name: `trimmed-${pdfs[0].file.name}`,
          size: blob.size,
          note: `Removed ${toDelete.size} page(s)`,
        });
      } else if (mode === 'watermark') {
        const src = await PDFDocument.load(await pdfs[0].file.arrayBuffer());
        const font = await src.embedFont(StandardFonts.HelveticaBold);
        src.getPages().forEach((page) => {
          const { width, height } = page.getSize();
          page.drawText(watermarkText || 'WATERMARK', {
            x: width * 0.2,
            y: height * 0.45,
            size: Math.min(48, width * 0.08),
            font,
            color: rgb(0.31, 0.27, 0.9),
            opacity: watermarkOpacity / 100,
            rotate: degrees(35),
          });
        });
        const saved = await src.save();
        const blob = new Blob([saved.buffer as ArrayBuffer], { type: 'application/pdf' });
        setOutput({ url: URL.createObjectURL(blob), name: `watermarked-${pdfs[0].file.name}`, size: blob.size });
      } else if (mode === 'page-numbers') {
        const src = await PDFDocument.load(await pdfs[0].file.arrayBuffer());
        const font = await src.embedFont(StandardFonts.Helvetica);
        const pages = src.getPages();
        pages.forEach((page, idx) => {
          const { width } = page.getSize();
          const label = `Page ${idx + 1} of ${pages.length}`;
          const textW = font.widthOfTextAtSize(label, 10);
          page.drawText(label, {
            x: (width - textW) / 2,
            y: 24,
            size: 10,
            font,
            color: rgb(0.35, 0.4, 0.5),
          });
        });
        const saved = await src.save();
        const blob = new Blob([saved.buffer as ArrayBuffer], { type: 'application/pdf' });
        setOutput({ url: URL.createObjectURL(blob), name: `numbered-${pdfs[0].file.name}`, size: blob.size });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF operation failed.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-x-auto max-w-full">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMode(m.id);
                setError(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                mode === m.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {mode !== 'images-to-pdf' && (
          <button
            type="button"
            onClick={createSamplePdf}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Add Sample PDF
          </button>
        )}
      </div>

      {/* Drop / Select Zone */}
      <label className="flex flex-col items-center justify-center p-8 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 cursor-pointer hover:border-indigo-500 transition-colors">
        <Upload className="w-6 h-6 text-slate-500 mb-2" />
        <span className="text-sm font-medium text-slate-900 dark:text-white">
          {mode === 'images-to-pdf'
            ? 'Click to select PNG, JPG, or WEBP images'
            : mode === 'merge'
            ? 'Click to select 2 or more PDF files to merge'
            : 'Click to select a PDF document'}
        </span>
        <span className="text-xs text-slate-500 mt-1">Processed locally with pdf-lib</span>
        <input
          type="file"
          multiple={mode === 'merge' || mode === 'images-to-pdf'}
          accept={mode === 'images-to-pdf' ? 'image/*' : 'application/pdf,.pdf'}
          className="hidden"
          onChange={(e) => {
            const list = Array.from(e.target.files || []);
            if (list.length > 0) void handleFiles(list);
            e.target.value = '';
          }}
        />
      </label>

      {/* Loaded Files List */}
      {mode === 'images-to-pdf' && images.length > 0 && (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
          {images.map((img, idx) => (
            <div key={`${img.name}-${idx}`} className="flex items-center justify-between px-4 py-2.5 text-xs">
              <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                {idx + 1}. {img.name}
              </span>
              <div className="flex items-center gap-3">
                <span className="font-mono text-slate-500 tabular-nums">{formatBytes(img.size)}</span>
                <button
                  type="button"
                  onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-slate-400 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {mode !== 'images-to-pdf' && pdfs.length > 0 && (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
          {pdfs.map((item, idx) => (
            <div key={item.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                <span className="font-medium text-slate-900 dark:text-slate-100 truncate">{item.file.name}</span>
                <span className="font-mono text-slate-500 tabular-nums whitespace-nowrap">
                  {item.pageCount} pages · {formatBytes(item.file.size)}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {mode === 'merge' && (
                  <>
                    <button
                      type="button"
                      onClick={() => moveItem(idx, -1)}
                      className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(idx, 1)}
                      className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setPdfs((prev) => prev.filter((p) => p.id !== item.id))}
                  className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Mode-specific controls */}
      {(mode === 'split' || mode === 'delete') && (
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex-1 min-w-[220px] space-y-1">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 block">
              {mode === 'split' ? 'Pages to extract (e.g. 1-2, 4)' : 'Pages to delete (e.g. 2, 4-5)'}
            </span>
            <input
              type="text"
              value={pageRange}
              onChange={(e) => setPageRange(e.target.value)}
              disabled={mode === 'split' && splitAllZip}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono disabled:opacity-50"
            />
          </label>
          {mode === 'split' && (
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={splitAllZip}
                onChange={(e) => setSplitAllZip(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              <span>Burst every page into separate PDFs (.zip)</span>
            </label>
          )}
        </div>
      )}

      {mode === 'rotate' && (
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Rotation angle:</span>
          {([90, 180, 270] as const).map((deg) => (
            <button
              key={deg}
              type="button"
              onClick={() => setRotateAngle(deg)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                rotateAngle === deg
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              {deg}°
            </button>
          ))}
        </div>
      )}

      {mode === 'watermark' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1 block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 block">Watermark Text</span>
            <input
              type="text"
              value={watermarkText}
              onChange={(e) => setWatermarkText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 flex justify-between">
              <span>Opacity</span>
              <span className="font-mono tabular-nums">{watermarkOpacity}%</span>
            </span>
            <input
              type="range"
              min={10}
              max={80}
              value={watermarkOpacity}
              onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </label>
        </div>
      )}

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400 font-medium">{error}</p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={runPdfAction}
          disabled={processing}
          className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
        >
          {processing ? 'Processing PDF...' : `Run ${MODES.find((m) => m.id === mode)?.label}`}
        </button>

        {output && (
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
              {formatBytes(output.size)} {output.note ? `· ${output.note}` : ''}
            </span>
            <a
              href={output.url}
              download={output.name}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download {output.name}</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
};
