import React, { useState } from 'react';
import {
  Download,
  FileArchive,
  FileImage,
  FileInput,
  FileText,
  Upload,
  X,
} from 'lucide-react';
import type { PdfDocumentTab } from '../../types/pdf';
import {
  convertPdfToDocumentFormat,
  convertPdfToImagesZip,
  convertTextOrDocxToPdf,
  downloadBytes,
  formatBytes,
  getPdfInfo,
  mergePdfFiles,
} from '../../utils/pdfEngine';

interface ConvertModalProps {
  activeDoc: PdfDocumentTab | null;
  onClose: () => void;
  onOpenPdf: (name: string, bytes: Uint8Array) => void;
}

export const ConvertModal: React.FC<ConvertModalProps> = ({
  activeDoc,
  onClose,
  onOpenPdf,
}) => {
  const [tab, setTab] = useState<'pdfToImg' | 'pdfToDoc' | 'fileToPdf'>('pdfToImg');

  // PDF source for export tabs
  const [srcName, setSrcName] = useState(activeDoc?.name || '');
  const [srcBytes, setSrcBytes] = useState<Uint8Array | null>(activeDoc?.bytes || null);
  const [srcPages, setSrcPages] = useState(activeDoc?.pageCount || 0);

  // PDF -> Images state
  const [imgFormat, setImgFormat] = useState<'png' | 'jpeg' | 'webp'>('png');
  const [imgScale, setImgScale] = useState(2);
  const [imgProgress, setImgProgress] = useState('');
  const [zipResult, setZipResult] = useState<{
    zipBlob: Blob;
    previews: Array<{ pageNumber: number; url: string; blob: Blob }>;
  } | null>(null);

  // PDF -> Doc state
  const [docFormat, setDocFormat] = useState<'doc' | 'txt' | 'html' | 'csv'>('doc');
  const [docResult, setDocResult] = useState<{
    blob: Blob;
    filename: string;
    previewText: string;
  } | null>(null);

  // File -> PDF state
  const [textInput, setTextInput] = useState('');
  const [textTitle, setTextTitle] = useState('Converted_Document');
  const [isBusy, setIsBusy] = useState(false);

  const handleSelectSourcePdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const bytes = new Uint8Array(await f.arrayBuffer());
    const info = await getPdfInfo(bytes);
    setSrcName(f.name);
    setSrcBytes(bytes);
    setSrcPages(info.pageCount);
    setZipResult(null);
    setDocResult(null);
  };

  const handleConvertImages = async () => {
    if (!srcBytes) return;
    setIsBusy(true);
    setZipResult(null);
    try {
      const res = await convertPdfToImagesZip(
        srcBytes,
        srcName || 'Document.pdf',
        imgFormat,
        imgScale,
        (cur, tot) => setImgProgress(`Rendering page ${cur} of ${tot}...`)
      );
      setZipResult(res);
    } finally {
      setIsBusy(false);
      setImgProgress('');
    }
  };

  const handleConvertDoc = async () => {
    if (!srcBytes) return;
    setIsBusy(true);
    try {
      const res = await convertPdfToDocumentFormat(
        srcBytes,
        srcName || 'Document.pdf',
        docFormat
      );
      setDocResult(res);
    } finally {
      setIsBusy(false);
    }
  };

  const handleFilesToPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsBusy(true);
    try {
      const arr = Array.from(files);
      const allImages = arr.every((f) => f.type.startsWith('image/'));
      if (allImages) {
        const inputs = await Promise.all(
          arr.map(async (f) => ({
            name: f.name,
            bytes: new Uint8Array(await f.arrayBuffer()),
            type: 'image' as const,
            mime: f.type,
          }))
        );
        const pdfBytes = await mergePdfFiles(inputs);
        onOpenPdf(`${arr[0].name.replace(/\.[^/.]+$/, '')}_images.pdf`, pdfBytes);
        onClose();
      } else {
        const first = arr[0];
        if (first.name.toLowerCase().endsWith('.docx')) {
          const pdfBytes = await convertTextOrDocxToPdf({
            title: first.name,
            docxBuffer: await first.arrayBuffer(),
          });
          onOpenPdf(`${first.name.replace(/\.docx$/i, '')}.pdf`, pdfBytes);
          onClose();
        } else {
          const txt = await first.text();
          const pdfBytes = await convertTextOrDocxToPdf({
            title: first.name,
            text: txt,
          });
          onOpenPdf(`${first.name.replace(/\.[^/.]+$/, '')}.pdf`, pdfBytes);
          onClose();
        }
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleCreateFromTypedText = async () => {
    if (!textInput.trim()) return;
    setIsBusy(true);
    try {
      const pdfBytes = await convertTextOrDocxToPdf({
        title: textTitle || 'Document',
        text: textInput,
      });
      onOpenPdf(`${(textTitle || 'Document').replace(/\.pdf$/i, '')}.pdf`, pdfBytes);
      onClose();
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-[#232428] border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-neutral-900 dark:text-white">
            Convert & Export PDF
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-neutral-800">
            {[
              { id: 'pdfToImg' as const, label: 'PDF to Images', icon: <FileImage className="w-3.5 h-3.5" /> },
              { id: 'pdfToDoc' as const, label: 'PDF to Word / Text', icon: <FileText className="w-3.5 h-3.5" /> },
              { id: 'fileToPdf' as const, label: 'Create PDF from Files', icon: <FileInput className="w-3.5 h-3.5" /> },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-xs font-medium cursor-pointer ${
                  tab === t.id
                    ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {t.icon}
                <span className="truncate">{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {(tab === 'pdfToImg' || tab === 'pdfToDoc') && (
            <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60">
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">
                  {srcName || 'No PDF selected'}
                </div>
                <div className="text-[11px] text-neutral-500 tabular-nums">
                  {srcBytes ? `${srcPages} pages · ${formatBytes(srcBytes.byteLength)}` : 'Select a PDF to convert'}
                </div>
              </div>
              <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-medium cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" />
                <span>{srcBytes ? 'Change PDF' : 'Select PDF'}</span>
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handleSelectSourcePdf}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {tab === 'pdfToImg' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                    Image Format
                  </span>
                  <select
                    value={imgFormat}
                    onChange={(e) => setImgFormat(e.target.value as 'png' | 'jpeg' | 'webp')}
                    className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                  >
                    <option value="png">PNG (Lossless)</option>
                    <option value="jpeg">JPEG (Compact)</option>
                    <option value="webp">WebP (Modern)</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                    Resolution Scale
                  </span>
                  <select
                    value={imgScale}
                    onChange={(e) => setImgScale(Number(e.target.value))}
                    className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                  >
                    <option value={1}>1x (72 DPI)</option>
                    <option value={2}>2x (144 DPI · Crisp)</option>
                    <option value={3}>3x (216 DPI · Print)</option>
                  </select>
                </label>
              </div>

              {imgProgress && (
                <div className="text-xs text-[#1473E6] font-medium">{imgProgress}</div>
              )}

              {zipResult && (
                <div className="space-y-3 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">
                      Rendered {zipResult.previews.length} pages
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        downloadBytes(
                          zipResult.zipBlob,
                          `${(srcName || 'pages').replace(/\.pdf$/i, '')}_images.zip`
                        )
                      }
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#1473E6] text-white text-xs font-semibold cursor-pointer"
                    >
                      <FileArchive className="w-3.5 h-3.5" />
                      <span>Download ZIP</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto">
                    {zipResult.previews.map((p) => (
                      <div
                        key={p.pageNumber}
                        className="rounded border border-neutral-200 dark:border-neutral-700 p-1.5 bg-neutral-50 dark:bg-neutral-900 text-center space-y-1"
                      >
                        <img
                          src={p.url}
                          alt={`Page ${p.pageNumber}`}
                          className="h-24 mx-auto object-contain"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            downloadBytes(
                              p.blob,
                              `page_${p.pageNumber}.${imgFormat}`
                            )
                          }
                          className="text-[11px] text-[#1473E6] hover:underline cursor-pointer"
                        >
                          p.{p.pageNumber}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!srcBytes || isBusy}
                  onClick={handleConvertImages}
                  className="px-4 py-2 rounded-md bg-teal-700 hover:bg-teal-800 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                >
                  {isBusy ? 'Converting...' : 'Render Pages to Images'}
                </button>
              </div>
            </div>
          )}

          {tab === 'pdfToDoc' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'doc' as const, label: 'Word (.doc)' },
                  { id: 'txt' as const, label: 'Plain Text (.txt)' },
                  { id: 'html' as const, label: 'Web Page (.html)' },
                  { id: 'csv' as const, label: 'Table Lines (.csv)' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setDocFormat(f.id)}
                    className={`py-2 px-2.5 rounded-lg border text-xs font-medium cursor-pointer ${
                      docFormat === f.id
                        ? 'border-[#1473E6] bg-blue-50/50 dark:bg-blue-950/30 text-[#1473E6]'
                        : 'border-neutral-200 dark:border-neutral-700'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {docResult && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">{docResult.filename}</span>
                    <button
                      type="button"
                      onClick={() => downloadBytes(docResult.blob, docResult.filename)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#1473E6] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download {docResult.filename}</span>
                    </button>
                  </div>
                  <pre className="max-h-44 overflow-auto p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 text-[11px] font-mono whitespace-pre-wrap">
                    {docResult.previewText.slice(0, 3000)}
                  </pre>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!srcBytes || isBusy}
                  onClick={handleConvertDoc}
                  className="px-4 py-2 rounded-md bg-teal-700 hover:bg-teal-800 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                >
                  {isBusy ? 'Extracting...' : 'Extract & Convert'}
                </button>
              </div>
            </div>
          )}

          {tab === 'fileToPdf' && (
            <div className="space-y-4">
              <label className="block rounded-xl border-2 border-dashed border-neutral-300 dark:border-neutral-700 p-6 text-center cursor-pointer hover:border-[#1473E6]">
                <Upload className="w-6 h-6 mx-auto text-neutral-400 mb-2" />
                <div className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                  Convert Images (PNG/JPG/WebP), Word (.docx), Text (.txt), or Markdown (.md) to PDF
                </div>
                <p className="text-[11px] text-neutral-500 mt-1">
                  Select multiple images at once to bundle them into a multi-page PDF
                </p>
                <input
                  type="file"
                  multiple
                  accept=".docx,.txt,.md,.csv,image/png,image/jpeg,image/webp"
                  onChange={handleFilesToPdf}
                  className="hidden"
                />
              </label>

              <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
                <div className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                  Or Write / Paste Text Directly into a New PDF
                </div>
                <input
                  type="text"
                  value={textTitle}
                  onChange={(e) => setTextTitle(e.target.value)}
                  placeholder="Document Title"
                  className="w-full px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                />
                <textarea
                  rows={5}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Paste notes, contracts, or plain text here..."
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!textInput.trim() || isBusy}
                    onClick={handleCreateFromTypedText}
                    className="px-4 py-2 rounded-md bg-[#1473E6] hover:bg-[#0D62CC] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                  >
                    Create & Open PDF
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
