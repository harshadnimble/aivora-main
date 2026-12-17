import React, { useEffect, useState } from 'react';
import JSZip from 'jszip';
import { Upload, Download, FolderArchive, File, Trash2 } from 'lucide-react';
import { bundleFilesToArchive } from '../../lib/converter/engine';
import { formatBytes } from '../../lib/converter/types';

export type ArchiveMode = 'extract' | 'create';

interface ArchiveInspectorProps {
  initialMode?: ArchiveMode;
}

interface ZipEntryRow {
  name: string;
  size: number;
  getBlob: () => Promise<Blob>;
}

export const ArchiveInspector: React.FC<ArchiveInspectorProps> = ({ initialMode = 'extract' }) => {
  const [mode, setMode] = useState<ArchiveMode>(initialMode);
  const [zipName, setZipName] = useState('');
  const [entries, setEntries] = useState<ZipEntryRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [packFiles, setPackFiles] = useState<File[]>([]);
  const [packFormat, setPackFormat] = useState<'zip' | 'tar'>('zip');
  const [packing, setPacking] = useState(false);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const inspectZip = async (file: File) => {
    setError(null);
    try {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const list: ZipEntryRow[] = [];
      zip.forEach((relativePath, entry) => {
        if (entry.dir) return;
        list.push({
          name: relativePath,
          size: (entry as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0,
          getBlob: () => entry.async('blob'),
        });
      });
      setZipName(file.name);
      setEntries(list);
    } catch {
      setError(`Could not read "${file.name}" as a valid ZIP archive.`);
    }
  };

  const downloadEntry = async (entry: ZipEntryRow) => {
    const blob = await entry.getBlob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = entry.name.split('/').pop() || entry.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const createBundle = async () => {
    if (packFiles.length === 0) return;
    setPacking(true);
    try {
      const blob = await bundleFilesToArchive(
        packFiles.map((f) => ({ name: f.name, blob: f })),
        packFormat
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bundle-${packFiles.length}-files.${packFormat}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setPacking(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 w-fit">
        <button
          type="button"
          onClick={() => setMode('extract')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
            mode === 'extract' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Extract / Inspect ZIP
        </button>
        <button
          type="button"
          onClick={() => setMode('create')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
            mode === 'create' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Create ZIP / TAR
        </button>
      </div>

      {mode === 'extract' ? (
        <div className="space-y-4">
          <label className="flex flex-col items-center justify-center p-7 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 cursor-pointer hover:border-indigo-500">
            <FolderArchive className="w-6 h-6 text-slate-500 mb-2" />
            <span className="text-sm font-medium text-slate-900 dark:text-white">
              Select a .ZIP archive to inspect & extract files locally
            </span>
            <input
              type="file"
              accept=".zip,application/zip"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void inspectZip(f);
                e.target.value = '';
              }}
            />
          </label>

          {error && <p className="text-xs text-red-600">{error}</p>}

          {entries.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
              <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/50 text-xs font-medium flex justify-between">
                <span>{zipName}</span>
                <span className="font-mono text-slate-500 tabular-nums">{entries.length} files</span>
              </div>
              {entries.map((entry) => (
                <div key={entry.name} className="flex items-center justify-between px-4 py-2.5 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <File className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-mono truncate">{entry.name}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {entry.size > 0 && (
                      <span className="font-mono text-slate-500 tabular-nums">{formatBytes(entry.size)}</span>
                    )}
                    <button
                      type="button"
                      onClick={() => downloadEntry(entry)}
                      className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Extract</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <label className="flex flex-col items-center justify-center p-7 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 cursor-pointer hover:border-indigo-500">
            <Upload className="w-5 h-5 text-slate-500 mb-2" />
            <span className="text-sm font-medium text-slate-900 dark:text-white">
              Select files to bundle into a ZIP or TAR archive
            </span>
            <input
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                setPackFiles((prev) => [...prev, ...Array.from(e.target.files || [])]);
                e.target.value = '';
              }}
            />
          </label>

          {packFiles.length > 0 && (
            <>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
                {packFiles.map((f, idx) => (
                  <div key={`${f.name}-${idx}`} className="flex items-center justify-between px-4 py-2 text-xs">
                    <span className="truncate">{f.name}</span>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-slate-500 tabular-nums">{formatBytes(f.size)}</span>
                      <button
                        type="button"
                        onClick={() => setPackFiles((p) => p.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={packFormat}
                  onChange={(e) => setPackFormat(e.target.value as 'zip' | 'tar')}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                >
                  <option value="zip">ZIP Archive</option>
                  <option value="tar">POSIX TAR</option>
                </select>
                <button
                  type="button"
                  onClick={createBundle}
                  disabled={packing}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer"
                >
                  {packing ? 'Packing...' : `Create .${packFormat.toUpperCase()}`}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
