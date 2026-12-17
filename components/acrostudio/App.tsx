import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import type {
  AnnotationItem,
  EditorToolMode,
  MainView,
  OcrTextRegion,
  PdfDocumentTab,
  PdfMetadata,
  SavedSignature,
  StudioModalType,
  ToolStyleConfig,
} from './types/pdf';
import {
  bakeAnnotationsAndSave,
  convertTextOrDocxToPdf,
  createSamplePdf,
  downloadBytes,
  getPdfInfo,
  mergePdfFiles,
} from './utils/pdfEngine';
import {
  analyzeImageTextWithAI,
  createSamplePosterImage,
  exportCompositedImage,
  fileToDataUrl,
  loadImageElement,
  reconstructBackgroundForRegions,
} from './utils/imageInpainter';
import { TopBar } from './components/TopBar';
import { AcrobatToolDef, HomeAndToolsView } from './components/HomeAndToolsView';
import { PdfWorkspace } from './components/PdfWorkspace';
import { SignatureModal } from './components/modals/SignatureModal';
import { OrganizePagesModal } from './components/modals/OrganizePagesModal';
import { MergePdfModal } from './components/modals/MergePdfModal';
import { SplitPdfModal } from './components/modals/SplitPdfModal';
import { ConvertModal } from './components/modals/ConvertModal';
import { CompressModal } from './components/modals/CompressModal';
import { ComparePdfModal } from './components/modals/ComparePdfModal';
import { PageEnhancementsModal } from './components/modals/PageEnhancementsModal';

const SIGNATURES_STORAGE_KEY = 'acrostudio_signatures_v1';
const THEME_STORAGE_KEY = 'acrostudio_theme_v1';

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    // Keep the editor theme scoped to this embedded tool rather than the host app.
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage failure
    }
  }, [isDark]);

  const [mainView, setMainView] = useState<MainView>('home');
  const [documents, setDocuments] = useState<PdfDocumentTab[]>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [activeModal, setActiveModal] = useState<StudioModalType>(null);

  const [toolMode, setToolMode] = useState<EditorToolMode>('select');
  const [toolStyle, setToolStyle] = useState<ToolStyleConfig>({
    color: '#E1251B',
    strokeWidth: 2.5,
    opacity: 1,
    fontSize: 14,
    fontFamily: 'sans',
    bold: false,
    italic: false,
    stampLabel: 'APPROVED',
  });
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);
  const [selectedOcrRegionId, setSelectedOcrRegionId] = useState<string | null>(null);
  const [pendingImageDataUrl, setPendingImageDataUrl] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const inpaintTimerRef = useRef<number | null>(null);

  const [savedSignatures, setSavedSignatures] = useState<SavedSignature[]>(() => {
    try {
      const raw = localStorage.getItem(SIGNATURES_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [activeSignatureId, setActiveSignatureId] = useState<string | null>(null);

  const [toast, setToast] = useState<{
    message: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback(
    (message: string, actionLabel?: string, onAction?: () => void) => {
      setToast({ message, actionLabel, onAction });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const activeDoc = documents.find((d) => d.id === activeDocId) || null;

  const openPdfBytes = useCallback(async (name: string, bytes: Uint8Array) => {
    const info = await getPdfInfo(bytes);
    const id = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newDoc: PdfDocumentTab = {
      id,
      name,
      bytes,
      originalSize: bytes.byteLength,
      pageCount: info.pageCount,
      annotations: [],
      undoStack: [],
      redoStack: [],
      metadata: info.metadata,
      dirty: false,
      createdAt: Date.now(),
    };
    setDocuments((prev) => [...prev, newDoc]);
    setActiveDocId(id);
    setMainView('document');
    setSelectedAnnotationId(null);
  }, []);

  const runOcrScanForDoc = useCallback(
    async (
      docId: string,
      dataUrl: string,
      mimeType: string,
      width: number,
      height: number
    ) => {
      setDocuments((prev) =>
        prev.map((d) =>
          d.id === docId && d.imageOcr
            ? {
                ...d,
                imageOcr: { ...d.imageOcr, isScanning: true, scanError: null },
              }
            : d
        )
      );

      try {
        const result = await analyzeImageTextWithAI(dataUrl, mimeType, width, height);
        setDocuments((prev) =>
          prev.map((d) =>
            d.id === docId && d.imageOcr
              ? {
                  ...d,
                  imageOcr: {
                    ...d.imageOcr,
                    regions: result.regions,
                    modelUsed: result.modelUsed,
                    isScanning: false,
                    scanError: null,
                  },
                }
              : d
          )
        );
        showToast(
          `Detected ${result.regions.length} text ${
            result.regions.length === 1 ? 'element' : 'elements'
          } — click any text on the image to edit.`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Text recognition failed.';
        setDocuments((prev) =>
          prev.map((d) =>
            d.id === docId && d.imageOcr
              ? {
                  ...d,
                  imageOcr: {
                    ...d.imageOcr,
                    isScanning: false,
                    scanError: msg,
                  },
                }
              : d
          )
        );
      }
    },
    [showToast]
  );

  const openImageForOcrEdit = useCallback(
    async (
      name: string,
      dataUrl: string,
      mimeType: string,
      rawBytes?: Uint8Array
    ) => {
      const img = await loadImageElement(dataUrl);
      const naturalWidth = img.naturalWidth || 900;
      const naturalHeight = img.naturalHeight || 1200;

      let companionPdfBytes: Uint8Array;
      if (rawBytes) {
        companionPdfBytes = await mergePdfFiles([
          { name, bytes: rawBytes, type: 'image', mime: mimeType },
        ]);
      } else {
        const resp = await fetch(dataUrl);
        const buf = new Uint8Array(await resp.arrayBuffer());
        companionPdfBytes = await mergePdfFiles([
          { name, bytes: buf, type: 'image', mime: mimeType },
        ]);
      }

      const id = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const newDoc: PdfDocumentTab = {
        id,
        name,
        kind: 'image-ocr',
        bytes: companionPdfBytes,
        originalSize: companionPdfBytes.byteLength,
        pageCount: 1,
        annotations: [],
        undoStack: [],
        redoStack: [],
        metadata: {
          title: name.replace(/\.[^/.]+$/, ''),
          author: '',
          subject: 'AI Editable Image',
          keywords: '',
          creator: 'AcroStudio',
          producer: 'AcroStudio',
        },
        imageOcr: {
          originalDataUrl: dataUrl,
          reconstructedBgDataUrl: dataUrl,
          mimeType,
          naturalWidth,
          naturalHeight,
          regions: [],
          ocrUndoStack: [],
          ocrRedoStack: [],
          isScanning: true,
          isReconstructing: false,
          scanError: null,
        },
        dirty: false,
        createdAt: Date.now(),
      };

      setDocuments((prev) => [...prev, newDoc]);
      setActiveDocId(id);
      setMainView('document');
      setToolMode('select');
      setSelectedAnnotationId(null);
      setSelectedOcrRegionId(null);

      void runOcrScanForDoc(id, dataUrl, mimeType, naturalWidth, naturalHeight);
    },
    [runOcrScanForDoc]
  );

  const handleFilesSelected = useCallback(
    async (files: FileList | File[]) => {
      for (const file of Array.from(files)) {
        try {
          if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
            const bytes = new Uint8Array(await file.arrayBuffer());
            await openPdfBytes(file.name, bytes);
          } else if (file.type.startsWith('image/')) {
            const dataUrl = await fileToDataUrl(file);
            const rawBytes = new Uint8Array(await file.arrayBuffer());
            await openImageForOcrEdit(file.name, dataUrl, file.type, rawBytes);
          } else if (file.name.toLowerCase().endsWith('.docx')) {
            const pdfBytes = await convertTextOrDocxToPdf({
              title: file.name,
              docxBuffer: await file.arrayBuffer(),
            });
            await openPdfBytes(`${file.name.replace(/\.docx$/i, '')}.pdf`, pdfBytes);
          } else if (
            file.type.startsWith('text/') ||
            /\.(txt|md|csv)$/i.test(file.name)
          ) {
            const txt = await file.text();
            const pdfBytes = await convertTextOrDocxToPdf({
              title: file.name,
              text: txt,
            });
            await openPdfBytes(`${file.name.replace(/\.[^/.]+$/, '')}.pdf`, pdfBytes);
          } else {
            showToast(`Unsupported file type: ${file.name}`);
          }
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : `Failed to open ${file.name}`
          );
        }
      }
    },
    [openPdfBytes, openImageForOcrEdit, showToast]
  );

  const handleCreateSample = async (variant: 'contract' | 'report' | 'invoice') => {
    const sample = await createSamplePdf(variant);
    await openPdfBytes(sample.name, sample.bytes);
  };

  const handleCreateSamplePoster = async () => {
    const poster = createSamplePosterImage();
    await openImageForOcrEdit(poster.name, poster.dataUrl, poster.mimeType);
  };

  const handleCreateBlankPdf = async () => {
    const doc = await PDFDocument.create();
    doc.addPage([612, 792]);
    doc.setTitle('Untitled Document');
    const bytes = await doc.save();
    await openPdfBytes('Untitled_Document.pdf', bytes);
  };

  const handleCloseDoc = (id: string) => {
    setDocuments((prev) => {
      const next = prev.filter((d) => d.id !== id);
      if (activeDocId === id) {
        if (next.length > 0) {
          setActiveDocId(next[next.length - 1].id);
        } else {
          setActiveDocId(null);
          setMainView('home');
        }
      }
      return next;
    });
  };

  const updateActiveDoc = useCallback(
    (updater: (doc: PdfDocumentTab) => PdfDocumentTab) => {
      if (!activeDocId) return;
      setDocuments((prev) => prev.map((d) => (d.id === activeDocId ? updater(d) : d)));
    },
    [activeDocId]
  );

  const handleAddAnnotation = useCallback(
    (ann: AnnotationItem) => {
      updateActiveDoc((doc) => ({
        ...doc,
        undoStack: [...doc.undoStack.slice(-29), doc.annotations],
        redoStack: [],
        annotations: [...doc.annotations, ann],
        dirty: true,
      }));
    },
    [updateActiveDoc]
  );

  const handleUpdateAnnotation = useCallback(
    (id: string, patch: Partial<AnnotationItem>, commitHistory = false) => {
      updateActiveDoc((doc) => ({
        ...doc,
        undoStack: commitHistory
          ? [...doc.undoStack.slice(-29), doc.annotations]
          : doc.undoStack,
        redoStack: commitHistory ? [] : doc.redoStack,
        annotations: doc.annotations.map((a) => (a.id === id ? { ...a, ...patch } : a)),
        dirty: true,
      }));
    },
    [updateActiveDoc]
  );

  const handleDeleteAnnotation = useCallback(
    (id: string) => {
      updateActiveDoc((doc) => ({
        ...doc,
        undoStack: [...doc.undoStack.slice(-29), doc.annotations],
        redoStack: [],
        annotations: doc.annotations.filter((a) => a.id !== id),
        dirty: true,
      }));
      if (selectedAnnotationId === id) setSelectedAnnotationId(null);
    },
    [updateActiveDoc, selectedAnnotationId]
  );

  const scheduleBackgroundInpaint = useCallback(
    (docId: string, originalDataUrl: string, updatedRegions: OcrTextRegion[]) => {
      if (inpaintTimerRef.current) window.clearTimeout(inpaintTimerRef.current);
      inpaintTimerRef.current = window.setTimeout(async () => {
        try {
          const rebuilt = await reconstructBackgroundForRegions(
            originalDataUrl,
            updatedRegions
          );
          setDocuments((prev) =>
            prev.map((d) =>
              d.id === docId && d.imageOcr
                ? {
                    ...d,
                    imageOcr: {
                      ...d.imageOcr,
                      reconstructedBgDataUrl: rebuilt,
                      isReconstructing: false,
                    },
                  }
                : d
            )
          );
        } catch {
          // Ignore transient canvas errors
        }
      }, 110);
    },
    []
  );

  const handleUpdateOcrRegion = useCallback(
    (
      id: string,
      patch: Partial<OcrTextRegion>,
      options: { commitHistory?: boolean; triggerInpaint?: boolean } = {}
    ) => {
      if (!activeDocId) return;
      let targetOriginalUrl = '';
      let nextRegionsSnapshot: OcrTextRegion[] = [];

      setDocuments((prev) =>
        prev.map((d) => {
          if (d.id !== activeDocId || !d.imageOcr) return d;
          const nextRegions = d.imageOcr.regions.map((r) =>
            r.id === id ? { ...r, ...patch } : r
          );
          targetOriginalUrl = d.imageOcr.originalDataUrl;
          nextRegionsSnapshot = nextRegions;
          return {
            ...d,
            dirty: true,
            imageOcr: {
              ...d.imageOcr,
              regions: nextRegions,
              ocrUndoStack: options.commitHistory
                ? [...d.imageOcr.ocrUndoStack.slice(-24), d.imageOcr.regions]
                : d.imageOcr.ocrUndoStack,
              ocrRedoStack: options.commitHistory ? [] : d.imageOcr.ocrRedoStack,
            },
          };
        })
      );

      if (options.triggerInpaint && targetOriginalUrl) {
        scheduleBackgroundInpaint(activeDocId, targetOriginalUrl, nextRegionsSnapshot);
      }
    },
    [activeDocId, scheduleBackgroundInpaint]
  );

  const handleResetOcrRegion = useCallback(
    (id: string) => {
      if (!activeDocId) return;
      let targetOriginalUrl = '';
      let nextRegionsSnapshot: OcrTextRegion[] = [];

      setDocuments((prev) =>
        prev.map((d) => {
          if (d.id !== activeDocId || !d.imageOcr) return d;
          const nextRegions = d.imageOcr.regions.map((r) =>
            r.id === id
              ? {
                  ...r,
                  text: r.originalText,
                  x: r.origX,
                  y: r.origY,
                  width: r.origWidth,
                  height: r.origHeight,
                  rotationDeg: r.origRotationDeg,
                  isModified: false,
                  hidden: false,
                }
              : r
          );
          targetOriginalUrl = d.imageOcr.originalDataUrl;
          nextRegionsSnapshot = nextRegions;
          return {
            ...d,
            imageOcr: {
              ...d.imageOcr,
              ocrUndoStack: [...d.imageOcr.ocrUndoStack.slice(-24), d.imageOcr.regions],
              ocrRedoStack: [],
              regions: nextRegions,
            },
          };
        })
      );

      if (targetOriginalUrl) {
        scheduleBackgroundInpaint(activeDocId, targetOriginalUrl, nextRegionsSnapshot);
      }
    },
    [activeDocId, scheduleBackgroundInpaint]
  );

  const handleDeleteOcrRegion = useCallback(
    (id: string) => {
      if (!activeDocId) return;
      let targetOriginalUrl = '';
      let nextRegionsSnapshot: OcrTextRegion[] = [];

      setDocuments((prev) =>
        prev.map((d) => {
          if (d.id !== activeDocId || !d.imageOcr) return d;
          const nextRegions = d.imageOcr.regions.map((r) =>
            r.id === id ? { ...r, hidden: true, isModified: true } : r
          );
          targetOriginalUrl = d.imageOcr.originalDataUrl;
          nextRegionsSnapshot = nextRegions;
          return {
            ...d,
            dirty: true,
            imageOcr: {
              ...d.imageOcr,
              ocrUndoStack: [...d.imageOcr.ocrUndoStack.slice(-24), d.imageOcr.regions],
              ocrRedoStack: [],
              regions: nextRegions,
            },
          };
        })
      );

      if (selectedOcrRegionId === id) setSelectedOcrRegionId(null);
      if (targetOriginalUrl) {
        scheduleBackgroundInpaint(activeDocId, targetOriginalUrl, nextRegionsSnapshot);
      }
    },
    [activeDocId, selectedOcrRegionId, scheduleBackgroundInpaint]
  );

  const handleUndo = useCallback(() => {
    if (!activeDoc) return;
    if (activeDoc.kind === 'image-ocr' && activeDoc.imageOcr && activeDoc.imageOcr.ocrUndoStack.length > 0) {
      const prevRegions =
        activeDoc.imageOcr.ocrUndoStack[activeDoc.imageOcr.ocrUndoStack.length - 1];
      const origUrl = activeDoc.imageOcr.originalDataUrl;
      updateActiveDoc((doc) => ({
        ...doc,
        imageOcr: doc.imageOcr
          ? {
              ...doc.imageOcr,
              regions: prevRegions,
              ocrUndoStack: doc.imageOcr.ocrUndoStack.slice(0, -1),
              ocrRedoStack: [...doc.imageOcr.ocrRedoStack, doc.imageOcr.regions],
            }
          : undefined,
      }));
      scheduleBackgroundInpaint(activeDoc.id, origUrl, prevRegions);
      return;
    }

    updateActiveDoc((doc) => {
      if (doc.undoStack.length === 0) return doc;
      const previous = doc.undoStack[doc.undoStack.length - 1];
      return {
        ...doc,
        annotations: previous,
        undoStack: doc.undoStack.slice(0, -1),
        redoStack: [...doc.redoStack, doc.annotations],
        dirty: true,
      };
    });
  }, [activeDoc, updateActiveDoc, scheduleBackgroundInpaint]);

  const handleRedo = useCallback(() => {
    if (!activeDoc) return;
    if (activeDoc.kind === 'image-ocr' && activeDoc.imageOcr && activeDoc.imageOcr.ocrRedoStack.length > 0) {
      const nextRegions =
        activeDoc.imageOcr.ocrRedoStack[activeDoc.imageOcr.ocrRedoStack.length - 1];
      const origUrl = activeDoc.imageOcr.originalDataUrl;
      updateActiveDoc((doc) => ({
        ...doc,
        imageOcr: doc.imageOcr
          ? {
              ...doc.imageOcr,
              regions: nextRegions,
              ocrRedoStack: doc.imageOcr.ocrRedoStack.slice(0, -1),
              ocrUndoStack: [...doc.imageOcr.ocrUndoStack, doc.imageOcr.regions],
            }
          : undefined,
      }));
      scheduleBackgroundInpaint(activeDoc.id, origUrl, nextRegions);
      return;
    }

    updateActiveDoc((doc) => {
      if (doc.redoStack.length === 0) return doc;
      const next = doc.redoStack[doc.redoStack.length - 1];
      return {
        ...doc,
        annotations: next,
        redoStack: doc.redoStack.slice(0, -1),
        undoStack: [...doc.undoStack, doc.annotations],
        dirty: true,
      };
    });
  }, [activeDoc, updateActiveDoc, scheduleBackgroundInpaint]);

  // Global Undo/Redo shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo, handleRedo]);

  const handleExportImageFormat = async (format: 'png' | 'jpeg') => {
    if (!activeDoc?.imageOcr) return;
    setIsSaving(true);
    try {
      const rebuiltBg = await reconstructBackgroundForRegions(
        activeDoc.imageOcr.originalDataUrl,
        activeDoc.imageOcr.regions
      );
      const blob = await exportCompositedImage(
        rebuiltBg,
        activeDoc.imageOcr.regions,
        activeDoc.imageOcr.naturalWidth,
        activeDoc.imageOcr.naturalHeight,
        format,
        activeDoc.annotations
      );
      const ext = format === 'jpeg' ? 'jpg' : 'png';
      const outName = `${activeDoc.name.replace(/\.[^/.]+$/, '')}_edited.${ext}`;
      downloadBytes(blob, outName);
      updateActiveDoc((doc) => ({ ...doc, dirty: false }));
      showToast(`Exported ${outName}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveActiveDoc = async () => {
    if (!activeDoc) return;
    if (activeDoc.kind === 'image-ocr' && activeDoc.imageOcr) {
      const fmt = activeDoc.imageOcr.mimeType === 'image/jpeg' ? 'jpeg' : 'png';
      await handleExportImageFormat(fmt);
      return;
    }

    setIsSaving(true);
    try {
      const baked = await bakeAnnotationsAndSave(
        activeDoc.bytes,
        activeDoc.annotations,
        activeDoc.metadata,
        true
      );
      const info = await getPdfInfo(baked);
      updateActiveDoc((doc) => ({
        ...doc,
        bytes: baked,
        pageCount: info.pageCount,
        annotations: [],
        undoStack: [],
        redoStack: [],
        dirty: false,
      }));
      downloadBytes(baked, activeDoc.name);
      showToast(`Saved and downloaded ${activeDoc.name}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleApplyRedactionsNow = async () => {
    if (!activeDoc) return;
    setIsSaving(true);
    try {
      const baked = await bakeAnnotationsAndSave(
        activeDoc.bytes,
        activeDoc.annotations,
        activeDoc.metadata,
        true
      );
      const info = await getPdfInfo(baked);
      updateActiveDoc((doc) => ({
        ...doc,
        bytes: baked,
        pageCount: info.pageCount,
        annotations: [],
        undoStack: [],
        redoStack: [],
        dirty: true,
      }));
      setToolMode('select');
      showToast('Redactions permanently applied to document pages.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleReplaceActiveBytes = async (newBytes: Uint8Array, label?: string) => {
    const info = await getPdfInfo(newBytes);
    updateActiveDoc((doc) => ({
      ...doc,
      bytes: newBytes,
      pageCount: info.pageCount,
      metadata: info.metadata,
      dirty: true,
    }));
    if (label) showToast(label);
  };

  const handleUpdateMetadata = async (meta: PdfMetadata) => {
    if (!activeDoc) return;
    const updated = await bakeAnnotationsAndSave(activeDoc.bytes, [], meta, false);
    updateActiveDoc((doc) => ({
      ...doc,
      bytes: updated,
      metadata: meta,
      dirty: true,
    }));
    showToast('Document metadata updated.');
  };

  const handleSaveSignature = (sig: SavedSignature) => {
    setSavedSignatures((prev) => {
      const next = [sig, ...prev].slice(0, 8);
      try {
        localStorage.setItem(SIGNATURES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
    setActiveSignatureId(sig.id);
    setToolMode('signature');
    showToast('Signature ready — click anywhere on a PDF page to place it.');
  };

  const handleLaunchTool = (tool: AcrobatToolDef) => {
    if (tool.id === 'ai-image-text') {
      if (activeDoc?.kind === 'image-ocr') {
        setMainView('document');
        setToolMode('select');
        return;
      }
      showToast(
        'Upload an image (PNG, JPG, WebP) to detect & edit text, or try the sample poster.',
        'Load Sample Poster',
        () => {
          void handleCreateSamplePoster();
        }
      );
      fileInputRef.current?.click();
      return;
    }

    // Multi-file or standalone modal tools can launch even without an active doc
    if (
      tool.modal === 'merge' ||
      tool.modal === 'split' ||
      tool.modal === 'convert' ||
      tool.modal === 'compress' ||
      tool.modal === 'compare'
    ) {
      setActiveModal(tool.modal);
      return;
    }

    // Document-dependent tools: if a doc is open, jump straight into it
    if (activeDoc) {
      setMainView('document');
      if (tool.modal) {
        setActiveModal(tool.modal);
      } else if (tool.editorMode) {
        setToolMode(tool.editorMode);
      }
      return;
    }

    // No document open yet: prompt user with instant action to open a file or sample
    showToast(
      `Open a PDF first to use ${tool.title}, or load a sample document.`,
      'Load Sample',
      async () => {
        const sample = await createSamplePdf('contract');
        await openPdfBytes(sample.name, sample.bytes);
        if (tool.modal) setActiveModal(tool.modal);
        else if (tool.editorMode) setToolMode(tool.editorMode);
      }
    );
    fileInputRef.current?.click();
  };

  return (
    <div className={`acrostudio-host ${isDark ? 'dark' : ''} h-[min(900px,calc(100svh-230px))] min-h-[650px] w-full flex flex-col overflow-hidden rounded-2xl border border-neutral-200 shadow-sm bg-[#F4F5F7] dark:bg-[#1B1C1F] text-neutral-900 dark:text-neutral-100`}>
      <TopBar
        mainView={mainView}
        setMainView={setMainView}
        documents={documents}
        activeDocId={activeDocId}
        setActiveDocId={setActiveDocId}
        onCloseDoc={handleCloseDoc}
        onOpenFiles={() => fileInputRef.current?.click()}
        onSaveActiveDoc={handleSaveActiveDoc}
        onUndo={handleUndo}
        onRedo={handleRedo}
        isDark={isDark}
        onToggleDark={() => setIsDark((d) => !d)}
        isSaving={isSaving}
      />

      {mainView !== 'document' || !activeDoc ? (
        <HomeAndToolsView
          mode={mainView === 'all-tools' ? 'all-tools' : 'home'}
          documents={documents}
          onOpenFiles={() => fileInputRef.current?.click()}
          onFilesDropped={handleFilesSelected}
          onCreateSample={handleCreateSample}
          onCreateSamplePoster={handleCreateSamplePoster}
          onCreateBlankPdf={handleCreateBlankPdf}
          onSelectDoc={(id) => {
            setActiveDocId(id);
            setMainView('document');
          }}
          onLaunchTool={handleLaunchTool}
        />
      ) : (
        <PdfWorkspace
          doc={activeDoc}
          toolMode={toolMode}
          setToolMode={setToolMode}
          toolStyle={toolStyle}
          setToolStyle={setToolStyle}
          selectedAnnotationId={selectedAnnotationId}
          setSelectedAnnotationId={setSelectedAnnotationId}
          onAddAnnotation={handleAddAnnotation}
          onUpdateAnnotation={handleUpdateAnnotation}
          onDeleteAnnotation={handleDeleteAnnotation}
          onApplyRedactionsNow={handleApplyRedactionsNow}
          onUpdateMetadata={handleUpdateMetadata}
          onOpenModal={(m) => setActiveModal(m)}
          savedSignatures={savedSignatures}
          activeSignatureId={activeSignatureId}
          setActiveSignatureId={setActiveSignatureId}
          pendingImageDataUrl={pendingImageDataUrl}
          onRequestImageUpload={() => imageInputRef.current?.click()}
          selectedOcrRegionId={selectedOcrRegionId}
          onSelectOcrRegion={setSelectedOcrRegionId}
          onUpdateOcrRegion={handleUpdateOcrRegion}
          onResetOcrRegion={handleResetOcrRegion}
          onDeleteOcrRegion={handleDeleteOcrRegion}
          onRetryOcrScan={() => {
            if (activeDoc.imageOcr) {
              void runOcrScanForDoc(
                activeDoc.id,
                activeDoc.imageOcr.originalDataUrl,
                activeDoc.imageOcr.mimeType,
                activeDoc.imageOcr.naturalWidth,
                activeDoc.imageOcr.naturalHeight
              );
            }
          }}
          onExportImage={(fmt) => void handleExportImageFormat(fmt)}
        />
      )}

      {/* Hidden File Pickers */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,application/pdf,.docx,.txt,.md,.csv,image/png,image/jpeg,image/webp"
        onChange={(e) => {
          if (e.target.files?.length) handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              setPendingImageDataUrl(reader.result);
              setToolMode('image');
              showToast('Image ready — click anywhere on a page to place it.');
            }
          };
          reader.readAsDataURL(f);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Studio Modals */}
      {activeModal === 'signature' && (
        <SignatureModal
          onClose={() => setActiveModal(null)}
          onSaveSignature={handleSaveSignature}
        />
      )}

      {activeModal === 'organize' && activeDoc && (
        <OrganizePagesModal
          docName={activeDoc.name}
          docBytes={activeDoc.bytes}
          onClose={() => setActiveModal(null)}
          onApplyToDocument={(bytes) => handleReplaceActiveBytes(bytes, 'Page organization applied.')}
        />
      )}

      {activeModal === 'merge' && (
        <MergePdfModal
          openDocs={documents}
          onClose={() => setActiveModal(null)}
          onOpenMergedPdf={(name, bytes) => openPdfBytes(name, bytes)}
        />
      )}

      {activeModal === 'split' && (
        <SplitPdfModal
          activeDoc={activeDoc}
          onClose={() => setActiveModal(null)}
          onOpenPdf={(name, bytes) => openPdfBytes(name, bytes)}
        />
      )}

      {activeModal === 'convert' && (
        <ConvertModal
          activeDoc={activeDoc}
          onClose={() => setActiveModal(null)}
          onOpenPdf={(name, bytes) => openPdfBytes(name, bytes)}
        />
      )}

      {activeModal === 'compress' && (
        <CompressModal
          activeDoc={activeDoc}
          onClose={() => setActiveModal(null)}
          onApplyCompressedToDoc={(bytes) =>
            handleReplaceActiveBytes(bytes, 'Document compressed.')
          }
          onOpenNewPdf={(name, bytes) => openPdfBytes(name, bytes)}
        />
      )}

      {activeModal === 'compare' && (
        <ComparePdfModal
          activeDoc={activeDoc}
          onClose={() => setActiveModal(null)}
        />
      )}

      {(activeModal === 'watermark' ||
        activeModal === 'headerFooter' ||
        activeModal === 'crop') &&
        activeDoc && (
          <PageEnhancementsModal
            mode={activeModal}
            docName={activeDoc.name}
            docBytes={activeDoc.bytes}
            pageCount={activeDoc.pageCount}
            onClose={() => setActiveModal(null)}
            onApplyBytes={(bytes) =>
              handleReplaceActiveBytes(
                bytes,
                activeModal === 'watermark'
                  ? 'Watermark applied.'
                  : activeModal === 'headerFooter'
                  ? 'Headers, footers & page numbers applied.'
                  : 'Page crop margins applied.'
              )
            }
          />
        )}

      {/* Non-blocking Toast */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm rounded-lg bg-neutral-900 dark:bg-neutral-800 text-white px-4 py-2.5 shadow-xl border border-neutral-700 flex items-center gap-3 text-xs">
          <span>{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={() => {
                toast.onAction?.();
                setToast(null);
              }}
              className="px-2.5 py-1 rounded bg-[#E1251B] hover:bg-[#C81E15] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
