"use client";

import { useEffect, useRef, useState } from "react";
import {
  Archive, ArrowDownToLine, Check, File, FileAudio, FileImage, FileText,
  LoaderCircle, RefreshCw, ShieldCheck, Trash2, Upload, X,
} from "lucide-react";
import {
  bundleFilesToArchive,
  convertFile,
} from "@/lib/converter/engine";
import {
  detectCategory,
  FORMAT_MATRIX,
  formatBytes,
  getCompatibleTargets,
  getExtension,
  type ConversionOptions,
  type FileCategory,
  type QueuedFile,
} from "@/lib/converter/types";

const DEFAULT_OPTIONS: ConversionOptions = {
  quality: 90,
  maxWidth: 0,
  csvDelimiter: ",",
  prettyPrint: true,
};

const CATEGORY_META: Record<FileCategory, { title: string; icon: typeof File; color: string }> = {
  image: { title: "Images", icon: FileImage, color: "text-rose-700 bg-rose-50" },
  document: { title: "Documents", icon: FileText, color: "text-sky-700 bg-sky-50" },
  data: { title: "Structured data", icon: FileText, color: "text-amber-700 bg-amber-50" },
  subtitle: { title: "Subtitles", icon: FileText, color: "text-violet-700 bg-violet-50" },
  audio: { title: "Audio", icon: FileAudio, color: "text-emerald-700 bg-emerald-50" },
  archive: { title: "Archives", icon: Archive, color: "text-slate-700 bg-slate-100" },
  palette: { title: "Color palettes", icon: FileImage, color: "text-fuchsia-700 bg-fuchsia-50" },
};

function makeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function ConverterToolRunner() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<QueuedFile[]>([]);
  const filesRef = useRef(files);
  filesRef.current = files;
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => () => {
    filesRef.current.forEach((file) => {
      if (file.previewUrl) URL.revokeObjectURL(file.previewUrl);
      if (file.resultUrl) URL.revokeObjectURL(file.resultUrl);
    });
  }, []);

  function addFiles(incoming: FileList | File[]) {
    const additions = Array.from(incoming).map((file): QueuedFile => {
      const category = detectCategory(file);
      const targets = getCompatibleTargets(file);
      return {
        id: makeId(), file, name: file.name, ext: getExtension(file.name),
        size: file.size, category, compatibleTargets: targets,
        selectedTarget: targets[0]?.ext ?? "zip", status: "idle", progress: 0,
        previewUrl: category === "image" && file.size < 15 * 1024 * 1024
          ? URL.createObjectURL(file) : undefined,
      };
    });
    setFiles((current) => [...additions, ...current]);
  }

  function changeTarget(id: string, target: string) {
    setFiles((current) => current.map((item) => item.id === id
      ? { ...item, selectedTarget: target, status: "idle", progress: 0, error: undefined }
      : item));
  }

  async function convertOne(item: QueuedFile, target = item.selectedTarget) {
    setFiles((current) => current.map((file) => file.id === item.id
      ? { ...file, selectedTarget: target, status: "converting", progress: 8, error: undefined }
      : file));
    const start = performance.now();
    try {
      const result = await convertFile(item.file, target, options, (progress) => {
        setFiles((current) => current.map((file) => file.id === item.id
          ? { ...file, progress } : file));
      });
      const resultUrl = URL.createObjectURL(result.blob);
      setFiles((current) => current.map((file) => {
        if (file.id !== item.id) return file;
        if (file.resultUrl) URL.revokeObjectURL(file.resultUrl);
        return {
          ...file, selectedTarget: target, status: "done", progress: 100,
          resultBlob: result.blob, resultUrl, resultName: result.filename,
          resultSize: result.blob.size, durationMs: Math.max(1, Math.round(performance.now() - start)),
        };
      }));
    } catch (error) {
      setFiles((current) => current.map((file) => file.id === item.id
        ? { ...file, status: "error", progress: 0, error: error instanceof Error ? error.message : "Conversion failed." }
        : file));
    }
  }

  async function convertAll() {
    setBusy(true);
    const pending = files.filter((file) => file.status === "idle" || file.status === "error");
    await Promise.all(pending.map((file) => convertOne(file)));
    setBusy(false);
  }

  function removeFile(id: string) {
    setFiles((current) => {
      const file = current.find((entry) => entry.id === id);
      if (file?.previewUrl) URL.revokeObjectURL(file.previewUrl);
      if (file?.resultUrl) URL.revokeObjectURL(file.resultUrl);
      return current.filter((entry) => entry.id !== id);
    });
  }

  function clearFiles() {
    files.forEach((file) => {
      if (file.previewUrl) URL.revokeObjectURL(file.previewUrl);
      if (file.resultUrl) URL.revokeObjectURL(file.resultUrl);
    });
    setFiles([]);
  }

  async function downloadBundle() {
    const ready = files.filter((file) => file.status === "done" && file.resultBlob && file.resultName);
    if (ready.length < 2) return;
    const blob = await bundleFilesToArchive(
      ready.map((file) => ({ name: file.resultName!, blob: file.resultBlob! })), "zip",
    );
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `aivora-converted-${ready.length}-files.zip`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const completedCount = files.filter((file) => file.status === "done").length;

  return (
    <div className="space-y-10">
      <section aria-labelledby="converter-workspace-title" className="overflow-hidden rounded-2xl border border-[var(--border)] bg-white shadow-[0_12px_36px_-26px_rgba(28,26,22,.28)]">
        <div className="flex flex-col gap-4 border-b border-[var(--border)] px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div>
            <p className="eyebrow mb-1">Private by design</p>
            <h2 id="converter-workspace-title" className="font-display text-xl font-semibold tracking-tight">Your conversion workspace</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">Add files, choose an output format, and save the converted copies.</p>
          </div>
          <span className="inline-flex items-center gap-2 self-start rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 sm:self-auto">
            <ShieldCheck className="h-4 w-4" /> Files stay in your browser
          </span>
        </div>

        <div className="p-4 sm:p-7">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => { event.preventDefault(); setDragging(false); addFiles(event.dataTransfer.files); }}
            className={`flex min-h-44 w-full flex-col items-center justify-center rounded-xl border border-dashed px-5 py-7 text-center transition-colors ${dragging ? "border-[var(--accent)] bg-[var(--accent)]/5" : "border-[#cbd3cc] bg-[#fbfcfa] hover:border-[var(--accent)] hover:bg-[#f7faf7]"}`}
          >
            <span className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-[#eaf2ec] text-[var(--accent-ink)]"><Upload className="h-5 w-5" /></span>
            <span className="text-sm font-semibold text-[var(--ink)]">Drop files here or choose files</span>
            <span className="mt-1.5 text-xs text-[var(--muted)]">Images, documents, audio, data, subtitles and palettes</span>
            <span className="mt-3 rounded-lg bg-[var(--ink)] px-3 py-1.5 text-xs font-semibold text-white">Browse files</span>
          </button>
          <input ref={inputRef} type="file" multiple className="sr-only" onChange={(event) => {
            if (event.target.files) addFiles(event.target.files);
            event.target.value = "";
          }} />
        </div>

        {files.length > 0 && (
          <div className="border-t border-[var(--border)]">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-7">
              <div className="text-sm font-medium">{files.length} {files.length === 1 ? "file" : "files"}<span className="ml-2 text-xs font-normal text-[var(--muted)]">{completedCount} converted</span></div>
              <div className="flex flex-wrap gap-2">
                {completedCount > 1 && <button type="button" onClick={downloadBundle} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold hover:bg-[#f8f8f5]"><Archive className="h-3.5 w-3.5" /> Download ZIP</button>}
                <button type="button" onClick={clearFiles} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[var(--muted)] hover:bg-[#f8f8f5]"><Trash2 className="h-3.5 w-3.5" /> Clear all</button>
                <button type="button" disabled={busy || !files.some((file) => file.status === "idle" || file.status === "error")} onClick={convertAll} className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-ink)] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"><RefreshCw className="h-3.5 w-3.5" /> Convert all</button>
              </div>
            </div>
            <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
              {files.map((item) => {
                const meta = CATEGORY_META[item.category];
                const Icon = meta.icon;
                return (
                  <li key={item.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_150px_auto] sm:items-center sm:px-7">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${meta.color}`}>{item.previewUrl ? <img src={item.previewUrl} alt="" className="h-10 w-10 rounded-xl object-cover" /> : <Icon className="h-4 w-4" />}</span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium" title={item.name}>{item.name}</p>
                        <p className="mt-0.5 text-xs text-[var(--muted)]">{formatBytes(item.size)} · {meta.title}{item.durationMs ? ` · ${item.durationMs} ms` : ""}</p>
                        {item.status === "converting" && <div className="mt-2 h-1 w-full max-w-56 overflow-hidden rounded bg-[#e9ece8]"><div className="h-full rounded bg-[var(--accent)] transition-[width]" style={{ width: `${item.progress}%` }} /></div>}
                        {item.error && <p className="mt-1 text-xs text-rose-700">{item.error}</p>}
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-[var(--muted)]"><span className="shrink-0">Convert to</span><select aria-label={`Convert ${item.name} to`} value={item.selectedTarget} disabled={item.status === "converting"} onChange={(event) => changeTarget(item.id, event.target.value)} className="field min-w-0 flex-1 px-2.5 py-2 text-sm">{item.compatibleTargets.map((target) => <option key={target.ext} value={target.ext}>{target.label}</option>)}</select></label>
                    <div className="flex items-center justify-end gap-2">
                      {item.status === "done" && item.resultUrl ? <a href={item.resultUrl} download={item.resultName} className="inline-flex items-center gap-1.5 rounded-lg bg-[#eaf2ec] px-3 py-2 text-xs font-semibold text-[#174f47] hover:bg-[#dfece2]"><ArrowDownToLine className="h-3.5 w-3.5" /> Save</a> : <button type="button" onClick={() => void convertOne(item)} disabled={item.status === "converting" || item.compatibleTargets.length === 0} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold hover:bg-[#f8f8f5] disabled:opacity-50">{item.status === "converting" ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : item.status === "done" ? <Check className="h-3.5 w-3.5" /> : <RefreshCw className="h-3.5 w-3.5" />}{item.status === "converting" ? "Working" : item.status === "done" ? "Convert again" : "Convert"}</button>}
                      <button type="button" onClick={() => removeFile(item.id)} aria-label={`Remove ${item.name}`} className="grid h-9 w-9 place-items-center rounded-lg text-[var(--muted)] hover:bg-rose-50 hover:text-rose-700"><X className="h-4 w-4" /></button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="grid gap-4 border-t border-[var(--border)] bg-[#fbfcfa] px-5 py-4 sm:grid-cols-2 sm:px-7">
              <label className="flex items-center gap-3 text-xs text-[var(--muted)]"><span className="w-28 shrink-0">Image quality <strong className="text-[var(--ink)]">{options.quality}%</strong></span><input type="range" min="10" max="100" step="5" value={options.quality} onChange={(event) => setOptions((value) => ({ ...value, quality: Number(event.target.value) }))} className="w-full accent-[var(--accent)]" /></label>
              <label className="flex items-center gap-3 text-xs text-[var(--muted)]"><span className="w-28 shrink-0">Max image width</span><select value={options.maxWidth} onChange={(event) => setOptions((value) => ({ ...value, maxWidth: Number(event.target.value) }))} className="field w-full px-2.5 py-2 text-sm"><option value={0}>Original size</option><option value={1920}>1920 px</option><option value={1280}>1280 px</option><option value={800}>800 px</option></select></label>
            </div>
          </div>
        )}
      </section>

      <section id="converter-formats" aria-labelledby="converter-formats-title">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div><p className="eyebrow mb-1">One workspace, many formats</p><h2 id="converter-formats-title" className="font-display text-2xl font-semibold tracking-tight">Supported file conversions</h2><p className="mt-1.5 max-w-2xl text-sm text-[var(--muted)]">Choose a file to see the formats available for it. Conversion options depend on the source file and browser support.</p></div>
          <span className="hidden rounded-full border border-[var(--border)] bg-white px-3 py-1.5 text-xs text-[var(--muted)] sm:inline-flex">{FORMAT_MATRIX.length} format groups</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {FORMAT_MATRIX.map((group) => {
            const meta = CATEGORY_META[group.category];
            const Icon = meta.icon;
            return <article key={group.category} className="rounded-xl border border-[var(--border)] bg-white p-4"><div className="mb-3 flex items-center gap-2.5"><span className={`grid h-8 w-8 place-items-center rounded-lg ${meta.color}`}><Icon className="h-4 w-4" /></span><h3 className="text-sm font-semibold">{group.title}</h3></div><p className="text-xs leading-relaxed text-[var(--muted)]">{group.note}</p><div className="mt-3 flex flex-wrap gap-1.5">{group.outputs.map((format) => <span key={format} className="rounded-md bg-[#f3f4f0] px-2 py-1 font-mono text-[10px] text-[#555c56]">{format}</span>)}</div></article>;
          })}
        </div>
      </section>
      <p className="flex items-start gap-2 text-xs leading-relaxed text-[var(--muted)]"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />Files are processed in this browser and aren’t uploaded to an Aivora server. Some formats depend on the browser’s built-in decoders.</p>
    </div>
  );
}
