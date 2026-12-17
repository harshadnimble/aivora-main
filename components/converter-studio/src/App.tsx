import { useCallback, useEffect, useMemo, useState } from 'react';
import { Moon, Sun, Code2 } from 'lucide-react';
import {
  ConversionOptions,
  QueuedFile,
  detectCategory,
  getCompatibleTargets,
  getExtension,
} from './lib/converter/types';
import { bundleFilesToArchive, convertFile } from './lib/converter/engine';
import { ALL_TOOLS, TOOL_CATEGORIES, ToolCategoryId, ToolDefinition, WorkbenchId } from './lib/tools/catalog';
import { TopToolSearchBar } from './components/TopToolSearchBar';
import { DropStage } from './components/DropStage';
import { ConversionQueue } from './components/ConversionQueue';
import { FormatMatrix } from './components/FormatMatrix';
import { ToolsDirectory } from './components/ToolsDirectory';
import { EmbedWidgetModal } from './components/EmbedWidgetModal';
import { PdfMode, PdfStudio } from './components/workbenches/PdfStudio';
import { PhotoMode, PhotoStudio } from './components/workbenches/PhotoStudio';
import { AudioVideoMode, AudioVideoStudio } from './components/workbenches/AudioVideoStudio';
import { ArchiveInspector, ArchiveMode } from './components/workbenches/ArchiveInspector';
import { DevToolMode, DevToolsStudio } from './components/workbenches/DevToolsStudio';
import { CssSeoMode, CssSeoStudio } from './components/workbenches/CssSeoStudio';
import { CalcMode, CalculatorsStudio } from './components/workbenches/CalculatorsStudio';

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const urlParams = useMemo(() => {
    if (typeof window === 'undefined') return new URLSearchParams();
    return new URLSearchParams(window.location.search);
  }, []);

  const isEmbed = urlParams.get('embed') === '1';
  const isCompact = urlParams.get('compact') === '1';
  const initialTheme = urlParams.get('theme') === 'dark';

  const [darkMode, setDarkMode] = useState<boolean>(initialTheme);
  const [activeCategory, setActiveCategory] = useState<'all' | ToolCategoryId>('all');
  const [activeToolId, setActiveToolId] = useState<string>('donut-converter');
  const [activeWorkbench, setActiveWorkbench] = useState<WorkbenchId>('donut-converter');
  const [activeSubMode, setActiveSubMode] = useState<string | undefined>(undefined);
  const [preferredTargetExt, setPreferredTargetExt] = useState<string | undefined>(undefined);

  const [files, setFiles] = useState<QueuedFile[]>([]);
  const [activeDonutId, setActiveDonutId] = useState<string | null>(null);
  const [embedModalOpen, setEmbedModalOpen] = useState(false);
  const [isBundling, setIsBundling] = useState(false);
  const [options, setOptions] = useState<ConversionOptions>({
    quality: 90,
    maxWidth: 0,
    csvDelimiter: ',',
    prettyPrint: true,
  });

  useEffect(() => {
    const root = document.getElementById('filee-studio');
    if (!root) return;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  const handleSelectTool = useCallback((tool: ToolDefinition) => {
    setActiveToolId(tool.id);
    setActiveWorkbench(tool.workbench);
    setActiveSubMode(tool.subMode);
    setActiveCategory(tool.category);
    if (tool.presetTargetExt) setPreferredTargetExt(tool.presetTargetExt);
    if (tool.presetQuality) {
      setOptions((prev) => ({ ...prev, quality: tool.presetQuality! }));
    }
  }, []);

  const handleSelectCategory = useCallback((cat: 'all' | ToolCategoryId) => {
    setActiveCategory(cat);
    const meta = TOOL_CATEGORIES.find((c) => c.id === cat);
    if (meta?.workbench) {
      setActiveWorkbench(meta.workbench);
      const firstTool = ALL_TOOLS.find((t) => t.category === cat);
      if (firstTool) {
        setActiveToolId(firstTool.id);
        setActiveSubMode(firstTool.subMode);
      }
    } else if (cat === 'all') {
      setActiveWorkbench('donut-converter');
      setActiveToolId('donut-converter');
    }
  }, []);

  const runConversion = useCallback(
    async (fileItem: QueuedFile, targetExt: string, currentOptions: ConversionOptions) => {
      const start = performance.now();
      setFiles((prev) =>
        prev.map((f) =>
          f.id === fileItem.id
            ? { ...f, selectedTarget: targetExt, status: 'converting', progress: 15, error: undefined }
            : f
        )
      );

      try {
        const result = await convertFile(fileItem.file, targetExt, currentOptions, (pct) => {
          setFiles((prev) =>
            prev.map((f) => (f.id === fileItem.id ? { ...f, progress: pct } : f))
          );
        });

        const nextUrl = URL.createObjectURL(result.blob);
        const elapsed = Math.max(1, Math.round(performance.now() - start));

        setFiles((prev) =>
          prev.map((f) => {
            if (f.id !== fileItem.id) return f;
            if (f.resultUrl) URL.revokeObjectURL(f.resultUrl);
            return {
              ...f,
              selectedTarget: targetExt,
              status: 'done',
              progress: 100,
              resultBlob: result.blob,
              resultUrl: nextUrl,
              resultName: result.filename,
              resultSize: result.blob.size,
              durationMs: elapsed,
            };
          })
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Conversion failed';
        setFiles((prev) =>
          prev.map((f) =>
            f.id === fileItem.id
              ? { ...f, status: 'error', progress: 0, error: msg }
              : f
          )
        );
      }
    },
    []
  );

  const handleFilesAdded = useCallback(
    (incoming: File[], autoConvertTarget?: string) => {
      const newItems: QueuedFile[] = incoming.map((file) => {
        const ext = getExtension(file.name);
        const category = detectCategory(file);
        const compatibleTargets = getCompatibleTargets(file);
        const desiredTarget = autoConvertTarget || preferredTargetExt;
        const defaultTarget =
          desiredTarget && compatibleTargets.some((t) => t.ext === desiredTarget)
            ? desiredTarget
            : compatibleTargets[0]?.ext || 'zip';
        const previewUrl =
          category === 'image' && file.size < 15 * 1024 * 1024
            ? URL.createObjectURL(file)
            : undefined;

        return {
          id: makeId(),
          file,
          name: file.name,
          ext,
          size: file.size,
          category,
          compatibleTargets,
          selectedTarget: defaultTarget,
          status: 'idle',
          progress: 0,
          previewUrl,
        };
      });

      setFiles((prev) => [...newItems, ...prev]);

      if (autoConvertTarget) {
        newItems.forEach((item) => {
          void runConversion(item, autoConvertTarget, options);
        });
        setActiveDonutId(newItems[0]?.id ?? null);
      } else if (newItems.length > 0) {
        setActiveDonutId(newItems[0].id);
      }
    },
    [options, preferredTargetExt, runConversion]
  );

  const handleConvertWithTarget = useCallback(
    (fileId: string, targetExt: string) => {
      const target = files.find((f) => f.id === fileId);
      if (!target) return;
      void runConversion(target, targetExt, options);
    },
    [files, options, runConversion]
  );

  const handleConvertOne = useCallback(
    (fileId: string) => {
      const target = files.find((f) => f.id === fileId);
      if (!target) return;
      void runConversion(target, target.selectedTarget, options);
    },
    [files, options, runConversion]
  );

  const handleConvertAll = useCallback(() => {
    const pending = files.filter((f) => f.status === 'idle' || f.status === 'error');
    pending.forEach((item) => {
      void runConversion(item, item.selectedTarget, options);
    });
  }, [files, options, runConversion]);

  const handleTargetChange = useCallback((id: string, targetExt: string) => {
    setFiles((prev) =>
      prev.map((f) =>
        f.id === id ? { ...f, selectedTarget: targetExt, status: 'idle', progress: 0, error: undefined } : f
      )
    );
  }, []);

  const handleRemoveFile = useCallback((id: string) => {
    setFiles((prev) => {
      const found = prev.find((f) => f.id === id);
      if (found?.previewUrl) URL.revokeObjectURL(found.previewUrl);
      if (found?.resultUrl) URL.revokeObjectURL(found.resultUrl);
      return prev.filter((f) => f.id !== id);
    });
    setActiveDonutId((curr) => (curr === id ? null : curr));
  }, []);

  const handleClearAll = useCallback(() => {
    setFiles((prev) => {
      prev.forEach((f) => {
        if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
        if (f.resultUrl) URL.revokeObjectURL(f.resultUrl);
      });
      return [];
    });
    setActiveDonutId(null);
  }, []);

  const handleDownloadZipBundle = useCallback(async () => {
    const ready = files.filter((f) => f.status === 'done' && f.resultBlob && f.resultName);
    if (ready.length === 0) return;
    setIsBundling(true);
    try {
      const blob = await bundleFilesToArchive(
        ready.map((f) => ({ name: f.resultName!, blob: f.resultBlob! })),
        'zip'
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `filee-converted-${ready.length}-files.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setIsBundling(false);
    }
  }, [files]);

  const activeDonutFile = useMemo(
    () => files.find((f) => f.id === activeDonutId) ?? null,
    [files, activeDonutId]
  );

  const renderWorkbench = () => {
    switch (activeWorkbench) {
      case 'pdf-studio':
        return <PdfStudio initialMode={(activeSubMode as PdfMode) || 'merge'} />;
      case 'photo-studio':
        return <PhotoStudio initialMode={(activeSubMode as PhotoMode) || 'crop'} />;
      case 'audio-video-studio':
        return <AudioVideoStudio initialMode={(activeSubMode as AudioVideoMode) || 'audio-trim'} />;
      case 'archive-inspector':
        return <ArchiveInspector initialMode={(activeSubMode as ArchiveMode) || 'extract'} />;
      case 'dev-tools':
        return <DevToolsStudio initialMode={(activeSubMode as DevToolMode) || 'formatter'} />;
      case 'css-seo-studio':
        return <CssSeoStudio initialMode={(activeSubMode as CssSeoMode) || 'qr'} />;
      case 'calculators':
        return <CalculatorsStudio initialMode={(activeSubMode as CalcMode) || 'units'} />;
      default:
        return (
          <div className="space-y-6">
            <DropStage
              activeDonutFile={activeDonutFile}
              onCloseDonut={() => setActiveDonutId(null)}
              onFilesAdded={handleFilesAdded}
              onConvertWithTarget={handleConvertWithTarget}
              compact={isCompact}
            />
            <ConversionQueue
              files={files}
              options={options}
              onOptionsChange={setOptions}
              onTargetChange={handleTargetChange}
              onConvertOne={handleConvertOne}
              onConvertAll={handleConvertAll}
              onOpenDonutForFile={(id) => setActiveDonutId(id)}
              onRemoveFile={handleRemoveFile}
              onClearAll={handleClearAll}
              onDownloadZipBundle={handleDownloadZipBundle}
              isBundling={isBundling}
            />
          </div>
        );
    }
  };

  if (isEmbed) {
    return (
      <main className="min-h-screen p-4 sm:p-6 bg-[#F8FAFC] dark:bg-[#0B0F17]">
        <div className="max-w-5xl mx-auto space-y-5">
          <div className="flex items-center justify-between gap-4">
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
              Aivora File Studio
            </span>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
          <TopToolSearchBar
            activeToolId={activeToolId}
            activeCategory={activeCategory}
            onSelectCategory={handleSelectCategory}
            onSelectTool={handleSelectTool}
          />
          {renderWorkbench()}
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100">
      {/* Top Bar Contract: Zone 1 (Wordmark) — Zone 2 (4 single-line links) — Zone 3 (1 primary CTA) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC]/90 dark:bg-[#0B0F17]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            Aivora File Studio
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-400">
            <a
              href="#converter"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Workspace
            </a>
            <a
              href="#all-tools"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              All Tools
            </a>
            <a
              href="#formats"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Formats
            </a>
            <a
              href="https://github.com/KnifeLemon/Filee"
              target="_blank"
              rel="noreferrer"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              GitHub Repo
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setEmbedModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Embed on Site
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 sm:py-12 space-y-14">
        {/* Top Search & Direct Tool Selector + Active Workbench */}
        <section id="converter" className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white text-balance">
                Drag. Drop. Converted.
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                Search a tool below or drop a file into the workspace to convert, compress, merge, crop, trim and generate locally in your browser.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{darkMode ? 'Light Theme' : 'Dark Theme'}</span>
              </button>
            </div>
          </div>

          <TopToolSearchBar
            activeToolId={activeToolId}
            activeCategory={activeCategory}
            onSelectCategory={handleSelectCategory}
            onSelectTool={handleSelectTool}
          />

          {renderWorkbench()}
        </section>

        {/* All Tools Directory */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
          <ToolsDirectory
            activeToolId={activeToolId}
            activeCategory={activeCategory}
            onSelectTool={handleSelectTool}
          />
        </div>

        {/* Format Matrix */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
          <FormatMatrix />
        </div>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div>
            Radial workflow inspired by{' '}
            <a
              href="https://github.com/KnifeLemon/Filee"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-slate-800 dark:text-slate-200 hover:underline"
            >
              KnifeLemon/Filee
            </a>{' '}
            · Runs 100% locally in your browser
          </div>
          <button
            type="button"
            onClick={() => setEmbedModalOpen(true)}
            className="inline-flex items-center gap-1.5 font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Get Embed Code for Your Website</span>
          </button>
        </div>
      </footer>

      <EmbedWidgetModal open={embedModalOpen} onClose={() => setEmbedModalOpen(false)} />
    </div>
  );
}
