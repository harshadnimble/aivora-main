import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ClipboardPaste,
  Copy,
  Download,
  Eye,
  Trash2,
  Upload,
  WrapText,
} from 'lucide-react';
import {
  LANGUAGES,
  type MinifyResult,
  type SupportedLanguage,
} from '../lib/minifiers';

interface CodeEditorPaneProps {
  language: SupportedLanguage;
  input: string;
  onChangeInput: (val: string) => void;
  onFileLoaded: (content: string, filename: string) => void;
  result: MinifyResult;
  copied: boolean;
  onCopyOutput: () => void;
  onDownloadOutput: () => void;
}

export function CodeEditorPane({
  language,
  input,
  onChangeInput,
  onFileLoaded,
  result,
  copied,
  onCopyOutput,
  onDownloadOutput,
}: CodeEditorPaneProps) {
  const [wrapOutput, setWrapOutput] = useState(true);
  const [previewSvg, setPreviewSvg] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputGutterRef = useRef<HTMLDivElement>(null);
  const outputGutterRef = useRef<HTMLDivElement>(null);

  const langMeta = useMemo(
    () => LANGUAGES.find((l) => l.id === language) ?? LANGUAGES[0],
    [language]
  );

  const inputLines = useMemo(() => {
    const count = input ? input.split(/\r\n|\r|\n/).length : 1;
    return Array.from({ length: Math.min(count, 2500) }, (_, idx) => idx + 1);
  }, [input]);

  const outputLines = useMemo(() => {
    const count = result.output ? result.output.split(/\r\n|\r|\n/).length : 1;
    return Array.from({ length: Math.min(count, 2500) }, (_, idx) => idx + 1);
  }, [result.output]);

  const handleInputScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    if (inputGutterRef.current) {
      inputGutterRef.current.scrollTop = e.currentTarget.scrollTop;
    }
  };

  const handleOutputScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    if (outputGutterRef.current) {
      outputGutterRef.current.scrollTop = e.currentTarget.scrollTop;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = input.slice(0, start) + '  ' + input.slice(end);
      onChangeInput(next);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        onChangeInput(text);
        setPasteNotice(null);
      }
    } catch {
      setPasteNotice('Clipboard access blocked by browser. Use Ctrl/Cmd+V inside the editor.');
      setTimeout(() => setPasteNotice(null), 3500);
    }
  };

  const readDroppedFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onFileLoaded(reader.result, file.name);
      }
    };
    reader.readAsText(file);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      readDroppedFile(file);
      e.target.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      readDroppedFile(file);
    }
  };

  const showSvgPreview = language === 'svg' && previewSvg && !result.error && result.output.includes('<svg');

  return (
    <section
      aria-label="Code Minifier Editor"
      className="grid grid-cols-1 overflow-hidden rounded-xl border border-slate-200 bg-white lg:grid-cols-2 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Source Input Pane */}
      <div
        className="relative flex flex-col border-b border-slate-200 lg:border-r lg:border-b-0 dark:border-slate-800"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-2 text-xs">
            <h2 className="font-display font-semibold text-slate-900 dark:text-slate-100">
              Source Input
            </h2>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-slate-500 tabular-nums dark:text-slate-400">
              {result.originalLines} lines
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".js,.mjs,.cjs,.ts,.css,.scss,.html,.htm,.json,.jsonc,.svg,.xml,.sql,.txt"
              onChange={handleFileInput}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors duration-150 hover:bg-slate-200/70 hover:text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Upload</span>
            </button>
            <button
              type="button"
              onClick={handlePaste}
              className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors duration-150 hover:bg-slate-200/70 hover:text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Paste</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeInput('')}
              disabled={!input}
              className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors duration-150 hover:bg-slate-200/70 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        {pasteNotice && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
            {pasteNotice}
          </div>
        )}

        <div className="relative flex h-[430px] bg-white dark:bg-slate-950">
          <div
            ref={inputGutterRef}
            aria-hidden="true"
            className="w-11 shrink-0 overflow-hidden border-r border-slate-100 bg-slate-50/50 py-3.5 pr-2.5 text-right font-mono text-[12px] leading-[1.6] text-slate-400 select-none tabular-nums dark:border-slate-800/70 dark:bg-slate-900/40 dark:text-slate-600"
          >
            {inputLines.map((n) => (
              <div key={n}>{n}</div>
            ))}
          </div>

          <textarea
            aria-label="Source code input"
            value={input}
            onChange={(e) => onChangeInput(e.target.value)}
            onScroll={handleInputScroll}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            placeholder={`Paste your ${langMeta.label} code here, or drag and drop a file...`}
            className="h-full w-full resize-none bg-transparent p-3.5 font-mono text-[13px] leading-[1.6] text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-600"
          />

          {isDragging && (
            <div className="pointer-events-none absolute inset-2 flex items-center justify-center rounded-lg border-2 border-dashed border-blue-500 bg-blue-50/90 text-sm font-semibold text-blue-700 dark:bg-slate-900/90 dark:text-blue-300">
              Drop file to load and auto-detect language
            </div>
          )}
        </div>
      </div>

      {/* Minified Output Pane */}
      <div className="flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-2 text-xs">
            <h2 className="font-display font-semibold text-slate-900 dark:text-slate-100">
              Minified Output
            </h2>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-slate-500 tabular-nums dark:text-slate-400">
              {result.error ? 'Syntax Error' : `${result.minifiedLines} lines`}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {language === 'svg' && (
              <button
                type="button"
                onClick={() => setPreviewSvg((p) => !p)}
                aria-pressed={previewSvg}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  previewSvg
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300'
                    : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{previewSvg ? 'Code' : 'Preview'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setWrapOutput((w) => !w)}
              aria-pressed={wrapOutput}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                wrapOutput
                  ? 'bg-slate-200/80 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              <WrapText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Wrap</span>
            </button>

            <button
              type="button"
              onClick={onCopyOutput}
              disabled={!result.output || Boolean(result.error)}
              className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors duration-150 hover:bg-slate-200/70 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <button
              type="button"
              onClick={onDownloadOutput}
              disabled={!result.output || Boolean(result.error)}
              className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors duration-150 hover:bg-slate-200/70 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download</span>
            </button>
          </div>
        </div>

        <div className="relative flex h-[430px] bg-slate-50/40 dark:bg-slate-950/70">
          {result.error ? (
            <div className="flex w-full items-start gap-3 p-5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-red-700 dark:text-red-300">
                  Unable to minify {langMeta.label}
                </p>
                <p className="font-mono text-xs text-red-600 dark:text-red-400">
                  {result.error}
                </p>
              </div>
            </div>
          ) : showSvgPreview ? (
            <div className="flex w-full flex-col items-center justify-center gap-3 p-6">
              <div className="flex max-h-[300px] max-w-full items-center justify-center rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                <img
                  src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(result.output)}`}
                  alt="Minified SVG preview"
                  className="max-h-[240px] max-w-full object-contain"
                />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Live preview rendered directly from the minified SVG string
              </p>
            </div>
          ) : (
            <>
              <div
                ref={outputGutterRef}
                aria-hidden="true"
                className="w-11 shrink-0 overflow-hidden border-r border-slate-100 bg-slate-50/70 py-3.5 pr-2.5 text-right font-mono text-[12px] leading-[1.6] text-slate-400 select-none tabular-nums dark:border-slate-800/70 dark:bg-slate-900/50 dark:text-slate-600"
              >
                {outputLines.map((n) => (
                  <div key={n}>{n}</div>
                ))}
              </div>
              <textarea
                aria-label="Minified code output"
                readOnly
                value={result.output}
                onScroll={handleOutputScroll}
                placeholder="Minified code will appear here automatically..."
                className={`h-full w-full resize-none bg-transparent p-3.5 font-mono text-[13px] leading-[1.6] text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-600 ${
                  wrapOutput ? 'whitespace-pre-wrap break-all' : 'whitespace-pre overflow-x-auto'
                }`}
              />
            </>
          )}
        </div>
      </div>
    </section>
  );
}
