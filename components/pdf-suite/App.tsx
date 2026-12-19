import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import type {
  ActiveTool,
  AnnotationKind,
  AnnotationRecord,
  JobRecord,
  PdfFileRecord,
  SystemCapabilities,
} from './types';
import { HomeView } from './components/HomeView';
import { JobsView } from './components/JobsView';
import { PdfStage } from './components/PdfStage';
import { SpecView } from './components/SpecView';
import { ThumbnailStrip } from './components/ThumbnailStrip';
import { ToolInspector } from './components/ToolInspector';
import { ToolRail } from './components/ToolRail';
import { WorkbenchHeader, type WorkspaceTab } from './components/WorkbenchHeader';
import {
  createJob,
  createSignRequest,
  deleteRemoteFile,
  fetchCapabilities,
  fetchFileBytes,
  fetchFiles,
  fetchJobs,
  getSignedDownloadUrl,
  persistAnnotation,
  subscribeToJob,
  uploadPdfViaPresignedFlow,
} from './lib/apiClient';
import { triggerDownload } from './lib/format';
import {
  convertImagesToPdf,
  exportEditedPdf,
  exportPdfPagesToZip,
  extractAllPageTexts,
  loadPdfDocument,
  renderPageThumbnail,
  searchExtractedTexts,
  type PdfJsDocument,
  type WatermarkConfig,
} from './lib/pdfClient';
import { generateSamplePdf } from './lib/samplePdf';

interface EditSnapshot {
  pageOrder: number[];
  rotations: Record<number, number>;
  annotations: AnnotationRecord[];
}

interface ToastState {
  message: string;
  tone: 'neutral' | 'error' | 'success';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('home');
  const [activeTool, setActiveTool] = useState<ActiveTool>('view');
  const [railCollapsed, setRailCollapsed] = useState(false);

  const [capabilities, setCapabilities] = useState<SystemCapabilities | null>(null);
  const [files, setFiles] = useState<PdfFileRecord[]>([]);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [activeToolJobId, setActiveToolJobId] = useState<string | null>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Active open document state
  const [activeFileRecord, setActiveFileRecord] = useState<PdfFileRecord | null>(null);
  const [activeBytes, setActiveBytes] = useState<Uint8Array | null>(null);
  const [activeDocName, setActiveDocName] = useState('');
  const [pdfDoc, setPdfDoc] = useState<PdfJsDocument | null>(null);
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({});
  const [pageTexts, setPageTexts] = useState<string[]>([]);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set());
  const [zoom, setZoom] = useState(1.05);

  // Undo/Redo edit state
  const [pageOrder, setPageOrder] = useState<number[]>([]);
  const [rotations, setRotations] = useState<Record<number, number>>({});
  const [annotations, setAnnotations] = useState<AnnotationRecord[]>([]);
  const [historyPast, setHistoryPast] = useState<EditSnapshot[]>([]);
  const [historyFuture, setHistoryFuture] = useState<EditSnapshot[]>([]);

  // Tool options
  const [searchQuery, setSearchQuery] = useState('');
  const [annotateMode, setAnnotateMode] = useState<AnnotationKind>('highlight');
  const [annotateColor, setAnnotateColor] = useState('#FACC15');
  const [strokeWidth, setStrokeWidth] = useState(2.5);
  const [pendingText, setPendingText] = useState('');
  const [pendingSignature, setPendingSignature] = useState<{ dataUrl?: string; text?: string } | null>(null);
  const [watermark, setWatermark] = useState<WatermarkConfig>({
    enabled: false,
    text: 'CONFIDENTIAL',
    opacity: 0.22,
    rotation: 35,
    fontSize: 52,
    color: '#C81E1E',
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const subscriptionsRef = useRef<Map<string, () => void>>(new Map());

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'neutral') => {
    setToast({ message, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  const refreshWorkspace = useCallback(async () => {
    try {
      const [fileList, jobList] = await Promise.all([fetchFiles(), fetchJobs()]);
      setFiles(fileList);
      setJobs(jobList);
    } catch {
      // backend warming up
    }
  }, []);

  useEffect(() => {
    fetchCapabilities().then(setCapabilities).catch(() => {});
    refreshWorkspace();
    return () => {
      subscriptionsRef.current.forEach((unsub) => unsub());
      subscriptionsRef.current.clear();
    };
  }, [refreshWorkspace]);

  const loadIntoViewer = useCallback(
    async (bytes: Uint8Array, fileName: string, record: PdfFileRecord | null, targetTool?: ActiveTool) => {
      try {
        const doc = await loadPdfDocument(bytes);
        setActiveBytes(bytes);
        setActiveDocName(fileName);
        setActiveFileRecord(record);
        setPdfDoc(doc);
        const order = Array.from({ length: doc.numPages }, (_, i) => i + 1);
        setPageOrder(order);
        setRotations({});
        setAnnotations([]);
        setHistoryPast([]);
        setHistoryFuture([]);
        setSelectedPages(new Set());
        setCurrentPageIndex(0);
        setThumbnails({});
        setPageTexts([]);
        setActiveTab('workbench');
        if (targetTool) setActiveTool(targetTool);

        // Extract text asynchronously for instant search + OCR inspection
        extractAllPageTexts(doc).then(setPageTexts).catch(() => {});

        // Render thumbnails progressively
        (async () => {
          const nextThumbs: Record<number, string> = {};
          for (let i = 1; i <= doc.numPages; i++) {
            nextThumbs[i] = await renderPageThumbnail(doc, i, 0);
            setThumbnails({ ...nextThumbs });
          }
        })().catch(() => {});
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Unable to open PDF (file may be password locked)',
          'error'
        );
      }
    },
    [showToast]
  );

  const pushHistory = useCallback(() => {
    setHistoryPast((prev) => [
      ...prev.slice(-30),
      { pageOrder: [...pageOrder], rotations: { ...rotations }, annotations: [...annotations] },
    ]);
    setHistoryFuture([]);
  }, [pageOrder, rotations, annotations]);

  const handleUndo = useCallback(() => {
    setHistoryPast((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setHistoryFuture((f) => [
        { pageOrder: [...pageOrder], rotations: { ...rotations }, annotations: [...annotations] },
        ...f,
      ]);
      setPageOrder(last.pageOrder);
      setRotations(last.rotations);
      setAnnotations(last.annotations);
      setCurrentPageIndex((idx) => Math.min(idx, Math.max(0, last.pageOrder.length - 1)));
      return prev.slice(0, -1);
    });
  }, [pageOrder, rotations, annotations]);

  const handleRedo = useCallback(() => {
    setHistoryFuture((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[0];
      setHistoryPast((p) => [
        ...p,
        { pageOrder: [...pageOrder], rotations: { ...rotations }, annotations: [...annotations] },
      ]);
      setPageOrder(next.pageOrder);
      setRotations(next.rotations);
      setAnnotations(next.annotations);
      setCurrentPageIndex((idx) => Math.min(idx, Math.max(0, next.pageOrder.length - 1)));
      return prev.slice(1);
    });
  }, [pageOrder, rotations, annotations]);

  const handleFilesSelected = useCallback(
    async (fileList: FileList) => {
      const incoming = Array.from(fileList);
      if (incoming.length === 0) return;
      setIsUploading(true);
      try {
        // Support uploading PNG/JPG directly as a converted PDF
        const images = incoming.filter((f) => f.type === 'image/png' || f.type === 'image/jpeg');
        const pdfs = incoming.filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));

        let firstRecord: PdfFileRecord | null = null;
        let firstBytes: Uint8Array | null = null;

        for (const pdf of pdfs) {
          const bytes = new Uint8Array(await pdf.arrayBuffer());
          const uploaded = await uploadPdfViaPresignedFlow(pdf.name, bytes, 'application/pdf');
          if (!firstRecord) {
            firstRecord = uploaded;
            firstBytes = bytes;
          }
        }

        if (images.length > 0 && pdfs.length === 0) {
          const converted = await convertImagesToPdf(images);
          const name = images.length === 1 ? `${images[0].name.replace(/\.[^.]+$/, '')}.pdf` : `images-${images.length}.pdf`;
          const uploaded = await uploadPdfViaPresignedFlow(name, converted, 'application/pdf');
          firstRecord = uploaded;
          firstBytes = converted;
        }

        await refreshWorkspace();
        if (firstRecord && firstBytes) {
          await loadIntoViewer(firstBytes, firstRecord.originalName, firstRecord);
          showToast(`Uploaded ${firstRecord.originalName}`, 'success');
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Upload failed', 'error');
      } finally {
        setIsUploading(false);
      }
    },
    [loadIntoViewer, refreshWorkspace, showToast]
  );

  const handleOpenSample = useCallback(async () => {
    setIsUploading(true);
    try {
      const bytes = await generateSamplePdf();
      const name = 'PDF-Suite-Sample-Agreement.pdf';
      const uploaded = await uploadPdfViaPresignedFlow(name, bytes, 'application/pdf');
      await refreshWorkspace();
      await loadIntoViewer(bytes, name, uploaded, 'search');
      showToast('Opened 3-page sample document', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create sample PDF', 'error');
    } finally {
      setIsUploading(false);
    }
  }, [loadIntoViewer, refreshWorkspace, showToast]);

  const handleOpenRemoteFile = useCallback(
    async (file: PdfFileRecord) => {
      try {
        const res = await fetchFileBytes(file.id);
        await loadIntoViewer(res.bytes, res.fileName, file);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to open file', 'error');
      }
    },
    [loadIntoViewer, showToast]
  );

  const handleDownloadFileById = useCallback(
    async (fileId: string) => {
      try {
        const info = await getSignedDownloadUrl(fileId);
        const a = document.createElement('a');
        a.href = info.downloadUrl;
        a.download = info.fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Download failed', 'error');
      }
    },
    [showToast]
  );

  const handleDeleteRemoteFile = useCallback(
    async (file: PdfFileRecord) => {
      try {
        await deleteRemoteFile(file.id);
        setFiles((prev) => prev.filter((f) => f.id !== file.id));
        if (activeFileRecord?.id === file.id) {
          setActiveFileRecord(null);
        }
        showToast(`Deleted ${file.originalName}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Delete failed', 'error');
      }
    },
    [activeFileRecord, showToast]
  );

  const handleRunServerJob = useCallback(
    async (type: JobRecord['type'], params: Record<string, unknown>, inputFileIds?: string[]) => {
      const baseId = inputFileIds?.[0] ?? activeFileRecord?.id;
      if (!baseId) {
        showToast('Upload or select a PDF file first', 'error');
        return;
      }
      try {
        const job = await createJob({
          fileId: baseId,
          inputFileIds,
          type,
          params,
        });
        setActiveToolJobId(job.id);
        setJobs((prev) => [job, ...prev]);

        const unsub = subscribeToJob(job.id, (updated) => {
          setJobs((prev) => {
            const exists = prev.some((j) => j.id === updated.id);
            return exists ? prev.map((j) => (j.id === updated.id ? updated : j)) : [updated, ...prev];
          });
          if (updated.status === 'done') {
            refreshWorkspace();
            showToast(`${updated.type.replace(/_/g, ' ')} job completed`, 'success');
            subscriptionsRef.current.delete(updated.id);
          } else if (updated.status === 'failed') {
            showToast(updated.errorMessage ?? 'Job failed', 'error');
            subscriptionsRef.current.delete(updated.id);
          }
        });
        subscriptionsRef.current.set(job.id, unsub);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to start job', 'error');
      }
    },
    [activeFileRecord, refreshWorkspace, showToast]
  );

  const handleExportEdited = useCallback(async () => {
    if (!activeBytes) return;
    setIsExporting(true);
    try {
      const out = await exportEditedPdf(activeBytes, pageOrder, rotations, annotations, watermark);
      const stem = activeDocName.replace(/\.pdf$/i, '') || 'document';
      const hasRedact = annotations.some((a) => a.type === 'redact');
      triggerDownload(out, `${stem}${hasRedact ? '-redacted' : '-edited'}.pdf`, 'application/pdf');
      showToast(hasRedact ? 'Redacted PDF exported (pages flattened)' : 'Edited PDF exported', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed', 'error');
    } finally {
      setIsExporting(false);
    }
  }, [activeBytes, activeDocName, pageOrder, rotations, annotations, watermark, showToast]);

  const handleImagesToPdf = useCallback(
    async (imageFiles: File[]) => {
      try {
        const pdfBytes = await convertImagesToPdf(imageFiles);
        const name = `converted-${imageFiles.length}-images.pdf`;
        const uploaded = await uploadPdfViaPresignedFlow(name, pdfBytes, 'application/pdf');
        await refreshWorkspace();
        await loadIntoViewer(pdfBytes, name, uploaded);
        showToast(`Converted ${imageFiles.length} image(s) to PDF`, 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Image conversion failed', 'error');
      }
    },
    [loadIntoViewer, refreshWorkspace, showToast]
  );

  const handleExportPdfImages = useCallback(
    async (format: 'png' | 'jpeg') => {
      if (!activeBytes) return;
      try {
        const stem = activeDocName.replace(/\.pdf$/i, '') || 'document';
        const zip = await exportPdfPagesToZip(activeBytes, format, stem);
        triggerDownload(zip, `${stem}-${format}.zip`, 'application/zip');
        showToast(`Exported pages as ${format.toUpperCase()} archive`, 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Image export failed', 'error');
      }
    },
    [activeBytes, activeDocName, showToast]
  );

  const handleCreateSignRequest = useCallback(
    async (signerName: string, signerEmail: string) => {
      if (!activeFileRecord) throw new Error('No uploaded file');
      const sig = await createSignRequest(activeFileRecord.id, {
        signerName,
        signerEmail,
        fieldPosition: {
          pageNumber: pageOrder[currentPageIndex] ?? 1,
          x: 0.12,
          y: 0.72,
          width: 0.3,
          height: 0.08,
        },
      });
      showToast(`Signature request logged for ${signerEmail}`, 'success');
      return sig.auditHash;
    },
    [activeFileRecord, pageOrder, currentPageIndex, showToast]
  );

  const searchResults = useMemo(
    () => searchExtractedTexts(pageTexts, searchQuery),
    [pageTexts, searchQuery]
  );

  const activeJobCount = useMemo(
    () => jobs.filter((j) => j.status === 'queued' || j.status === 'processing').length,
    [jobs]
  );

  const activeToolJob = useMemo(
    () => jobs.find((j) => j.id === activeToolJobId) ?? null,
    [jobs, activeToolJobId]
  );

  const handleOpenToolShortcut = useCallback(
    (tool: ActiveTool) => {
      if (pdfDoc) {
        setActiveTool(tool);
        setActiveTab('workbench');
      } else {
        setActiveTool(tool);
        if (files.length > 0 && tool === 'merge') {
          handleOpenRemoteFile(files[0]);
        } else {
          handleOpenSample().then(() => setActiveTool(tool));
        }
      }
    },
    [pdfDoc, files, handleOpenRemoteFile, handleOpenSample]
  );

  return (
    <div className="flex h-[calc(100svh-4rem)] min-h-[600px] w-full flex-col overflow-hidden bg-[#F3F4F6] text-[#0F172A]">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="application/pdf,image/png,image/jpeg"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) {
            void handleFilesSelected(e.target.files);
            e.target.value = '';
          }
        }}
      />

      <WorkbenchHeader
        activeTab={activeTab}
        onSelectTab={(tab) => {
          if (tab === 'workbench' && !pdfDoc) {
            void handleOpenSample();
            return;
          }
          setActiveTab(tab);
        }}
        hasActiveDoc={Boolean(pdfDoc)}
        onTriggerUpload={() => fileInputRef.current?.click()}
        activeJobCount={activeJobCount}
      />

      <main className="flex-1 min-h-0 flex overflow-hidden">
        {activeTab === 'home' && (
          <HomeView
            files={files}
            isUploading={isUploading}
            onFilesDropped={(fl) => void handleFilesSelected(fl)}
            onTriggerUpload={() => fileInputRef.current?.click()}
            onOpenSample={() => void handleOpenSample()}
            onOpenToolShortcut={handleOpenToolShortcut}
            onOpenRemoteFile={(f) => void handleOpenRemoteFile(f)}
            onDownloadRemoteFile={(f) => void handleDownloadFileById(f.id)}
            onDeleteRemoteFile={(f) => void handleDeleteRemoteFile(f)}
          />
        )}

        {activeTab === 'workbench' && (
          <div className="flex-1 min-w-0 flex overflow-hidden relative">
            <div className="flex flex-col shrink-0 bg-white border-r border-[#E2E8F0]">
              <ToolRail
                activeTool={activeTool}
                onSelectTool={(t) => {
                  setActiveTool(t);
                  if (t === 'annotate' && (annotateMode === 'signature' || annotateMode === 'date' || annotateMode === 'checkmark' || annotateMode === 'redact')) {
                    setAnnotateMode('highlight');
                  }
                }}
                collapsed={railCollapsed}
              />
              <button
                type="button"
                onClick={() => setRailCollapsed((c) => !c)}
                title={railCollapsed ? 'Expand tool rail' : 'Collapse tool rail'}
                className="h-9 shrink-0 border-t border-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
              >
                {railCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
              </button>
            </div>

            <div className="hidden md:flex shrink-0">
              <ThumbnailStrip
                pageOrder={pageOrder}
                thumbnails={thumbnails}
                rotations={rotations}
                currentPageIndex={currentPageIndex}
                selectedPages={selectedPages}
                onSelectPageIndex={setCurrentPageIndex}
                onToggleSelectPage={(origPage) => {
                  setSelectedPages((prev) => {
                    const next = new Set(prev);
                    if (next.has(origPage)) next.delete(origPage);
                    else next.add(origPage);
                    return next;
                  });
                }}
                onReorder={(from, to) => {
                  pushHistory();
                  setPageOrder((prev) => {
                    const next = [...prev];
                    const [moved] = next.splice(from, 1);
                    next.splice(to, 0, moved);
                    return next;
                  });
                  setCurrentPageIndex(to);
                }}
                onRotatePage={(origPage) => {
                  pushHistory();
                  setRotations((prev) => ({
                    ...prev,
                    [origPage]: ((prev[origPage] ?? 0) + 90) % 360,
                  }));
                }}
                onDeletePage={(idx) => {
                  if (pageOrder.length <= 1) return;
                  pushHistory();
                  setPageOrder((prev) => prev.filter((_, i) => i !== idx));
                  setCurrentPageIndex((c) => Math.max(0, Math.min(c, pageOrder.length - 2)));
                }}
              />
            </div>

            <PdfStage
              doc={pdfDoc}
              fileName={activeDocName}
              pageOrder={pageOrder}
              rotations={rotations}
              currentPageIndex={currentPageIndex}
              zoom={zoom}
              activeTool={activeTool}
              annotateMode={annotateMode}
              annotateColor={annotateColor}
              strokeWidth={strokeWidth}
              annotations={annotations}
              pendingText={pendingText}
              pendingSignature={pendingSignature}
              watermark={watermark}
              canUndo={historyPast.length > 0}
              canRedo={historyFuture.length > 0}
              isExporting={isExporting}
              onChangePageIndex={setCurrentPageIndex}
              onChangeZoom={setZoom}
              onRotateCurrent={() => {
                const orig = pageOrder[currentPageIndex];
                if (!orig) return;
                pushHistory();
                setRotations((prev) => ({
                  ...prev,
                  [orig]: ((prev[orig] ?? 0) + 90) % 360,
                }));
              }}
              onAddAnnotation={(ann) => {
                pushHistory();
                const created: AnnotationRecord = {
                  ...ann,
                  id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                  fileId: activeFileRecord?.id,
                  createdAt: new Date().toISOString(),
                };
                setAnnotations((prev) => [...prev, created]);
                if (activeFileRecord && !created.imageDataUrl && !created.points) {
                  persistAnnotation(activeFileRecord.id, {
                    pageNumber: created.pageNumber,
                    type: created.type,
                    x: created.x,
                    y: created.y,
                    width: created.width,
                    height: created.height,
                    color: created.color,
                    strokeWidth: created.strokeWidth,
                    opacity: created.opacity,
                    text: created.text,
                    fontSize: created.fontSize,
                    authorName: created.authorName,
                  }).catch(() => {});
                }
              }}
              onRemoveAnnotation={(id) => {
                pushHistory();
                setAnnotations((prev) => prev.filter((a) => a.id !== id));
              }}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onExport={() => void handleExportEdited()}
            />

            <ToolInspector
              activeTool={activeTool}
              activeFileRecord={activeFileRecord}
              allFiles={files}
              pageOrder={pageOrder}
              totalOriginalPages={pdfDoc?.numPages ?? pageOrder.length}
              currentPageIndex={currentPageIndex}
              selectedPages={selectedPages}
              pageTexts={pageTexts}
              searchQuery={searchQuery}
              searchResults={searchResults}
              annotateMode={annotateMode}
              annotateColor={annotateColor}
              strokeWidth={strokeWidth}
              pendingText={pendingText}
              pendingSignature={pendingSignature}
              annotations={annotations}
              watermark={watermark}
              capabilities={capabilities}
              activeToolJob={activeToolJob}
              onChangeSearch={setSearchQuery}
              onJumpToOrigPage={(origPage) => {
                const idx = pageOrder.indexOf(origPage);
                if (idx >= 0) setCurrentPageIndex(idx);
              }}
              onSelectPageIndex={setCurrentPageIndex}
              onReorderPage={(from, to) => {
                if (from === to || from < 0 || to < 0 || from >= pageOrder.length || to >= pageOrder.length) return;
                pushHistory();
                setPageOrder((prev) => {
                  const next = [...prev];
                  const [moved] = next.splice(from, 1);
                  next.splice(to, 0, moved);
                  return next;
                });
                setCurrentPageIndex(to);
                showToast(`Moved page to position ${to + 1}`);
              }}
              onApplyCustomOrder={(newOrder) => {
                pushHistory();
                setPageOrder(newOrder);
                setCurrentPageIndex(0);
                showToast(`Updated page order (${newOrder.length} page${newOrder.length === 1 ? '' : 's'})`, 'success');
              }}
              onRotateAll={() => {
                pushHistory();
                setRotations((prev) => {
                  const next = { ...prev };
                  pageOrder.forEach((p) => {
                    next[p] = ((next[p] ?? 0) + 90) % 360;
                  });
                  return next;
                });
              }}
              onReversePages={() => {
                pushHistory();
                setPageOrder((prev) => [...prev].reverse());
                setCurrentPageIndex(0);
              }}
              onDeleteSelectedPages={() => {
                const remaining = pageOrder.filter((p) => !selectedPages.has(p));
                if (remaining.length === 0) return;
                pushHistory();
                setPageOrder(remaining);
                setSelectedPages(new Set());
                setCurrentPageIndex(0);
              }}
              onResetPageOrder={() => {
                if (!pdfDoc) return;
                pushHistory();
                setPageOrder(Array.from({ length: pdfDoc.numPages }, (_, i) => i + 1));
                setRotations({});
                setCurrentPageIndex(0);
              }}
              onChangeAnnotateMode={setAnnotateMode}
              onChangeAnnotateColor={setAnnotateColor}
              onChangeStrokeWidth={setStrokeWidth}
              onChangePendingText={setPendingText}
              onChangePendingSignature={setPendingSignature}
              onRemoveAnnotation={(id) => {
                pushHistory();
                setAnnotations((prev) => prev.filter((a) => a.id !== id));
              }}
              onChangeWatermark={setWatermark}
              onExportEdited={() => void handleExportEdited()}
              onRunServerJob={(type, params, ids) => void handleRunServerJob(type, params, ids)}
              onOpenFileById={(id) => {
                const f = files.find((x) => x.id === id);
                if (f) void handleOpenRemoteFile(f);
                else {
                  fetchFileBytes(id)
                    .then((res) => loadIntoViewer(res.bytes, res.fileName, null))
                    .catch(() => showToast('Could not load output file', 'error'));
                }
              }}
              onDownloadFileById={(id) => void handleDownloadFileById(id)}
              onImagesToPdf={(imgs) => void handleImagesToPdf(imgs)}
              onExportPdfImages={(fmt) => void handleExportPdfImages(fmt)}
              onCreateSignRequest={handleCreateSignRequest}
            />
          </div>
        )}

        {activeTab === 'jobs' && (
          <JobsView
            jobs={jobs}
            onRefresh={() => void refreshWorkspace()}
            onOpenFileById={(id) => {
              const f = files.find((x) => x.id === id);
              if (f) void handleOpenRemoteFile(f);
              else {
                fetchFileBytes(id)
                  .then((res) => loadIntoViewer(res.bytes, res.fileName, null))
                  .catch(() => showToast('Could not load output file', 'error'));
              }
            }}
            onDownloadFileById={(id) => void handleDownloadFileById(id)}
          />
        )}

        {activeTab === 'spec' && <SpecView capabilities={capabilities} />}
      </main>

      {/* Non-blocking Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-2.5 rounded-lg shadow-lg text-[13px] font-medium ${
            toast.tone === 'error'
              ? 'bg-[#C81E1E] text-white'
              : toast.tone === 'success'
                ? 'bg-[#0F172A] text-white'
                : 'bg-[#1E293B] text-white'
          }`}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-white/70 hover:text-white cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
