import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Combine,
  Crop,
  Eraser,
  EyeOff,
  FileCode2,
  FileImage,
  FileInput,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Highlighter,
  ImagePlus,
  Layers,
  LayoutGrid,
  Minimize2,
  PenLine,
  PenTool,
  Ruler,
  Scissors,
  Search,
  Stamp,
  Type,
  Upload,
} from 'lucide-react';
import type { EditorToolMode, PdfDocumentTab, StudioModalType } from '../types/pdf';
import { formatBytes } from '../utils/pdfEngine';

export interface AcrobatToolDef {
  id: string;
  title: string;
  description: string;
  category: 'edit' | 'organize' | 'convert' | 'sign' | 'inspect';
  accentBg: string;
  accentText: string;
  icon: React.ReactNode;
  editorMode?: EditorToolMode;
  modal?: StudioModalType;
}

export const ACROBAT_TOOLS: AcrobatToolDef[] = [
  {
    id: 'ai-image-text',
    title: 'AI Image Text Edit',
    description: 'Auto-detect text & fonts in images, click any text to edit with background reconstruction.',
    category: 'edit',
    accentBg: 'bg-red-50 dark:bg-red-950/40',
    accentText: 'text-[#E1251B]',
    icon: <Type className="w-5 h-5" />,
    editorMode: 'select',
  },
  {
    id: 'edit-text',
    title: 'Edit PDF',
    description: 'Add text boxes, adjust fonts, and insert images on any page.',
    category: 'edit',
    accentBg: 'bg-red-50 dark:bg-red-950/40',
    accentText: 'text-[#E1251B]',
    icon: <Type className="w-5 h-5" />,
    editorMode: 'text',
  },
  {
    id: 'annotate',
    title: 'Comment & Highlight',
    description: 'Highlight, underline, strikethrough, and drop sticky notes.',
    category: 'edit',
    accentBg: 'bg-red-50 dark:bg-red-950/40',
    accentText: 'text-[#E1251B]',
    icon: <Highlighter className="w-5 h-5" />,
    editorMode: 'highlight',
  },
  {
    id: 'draw',
    title: 'Draw & Markup',
    description: 'Freehand ink pen, rectangles, ellipses, and callout arrows.',
    category: 'edit',
    accentBg: 'bg-red-50 dark:bg-red-950/40',
    accentText: 'text-[#E1251B]',
    icon: <PenLine className="w-5 h-5" />,
    editorMode: 'draw',
  },
  {
    id: 'stamp',
    title: 'Add Stamps',
    description: 'Place Approved, Confidential, Draft, or Paid stamps.',
    category: 'edit',
    accentBg: 'bg-red-50 dark:bg-red-950/40',
    accentText: 'text-[#E1251B]',
    icon: <Stamp className="w-5 h-5" />,
    editorMode: 'stamp',
  },
  {
    id: 'watermark',
    title: 'Watermark',
    description: 'Apply custom diagonal or header text watermarks to pages.',
    category: 'edit',
    accentBg: 'bg-red-50 dark:bg-red-950/40',
    accentText: 'text-[#E1251B]',
    icon: <Layers className="w-5 h-5" />,
    modal: 'watermark',
  },
  {
    id: 'header-footer',
    title: 'Header & Page Numbers',
    description: 'Add running headers, footers, and Bates or page numbering.',
    category: 'edit',
    accentBg: 'bg-red-50 dark:bg-red-950/40',
    accentText: 'text-[#E1251B]',
    icon: <FileText className="w-5 h-5" />,
    modal: 'headerFooter',
  },
  {
    id: 'crop',
    title: 'Crop Pages',
    description: 'Trim visible page margins across single or all PDF pages.',
    category: 'edit',
    accentBg: 'bg-red-50 dark:bg-red-950/40',
    accentText: 'text-[#E1251B]',
    icon: <Crop className="w-5 h-5" />,
    modal: 'crop',
  },
  {
    id: 'whiteout',
    title: 'Whiteout / Erase',
    description: 'Cover unwanted marks or text blocks with clean white masks.',
    category: 'edit',
    accentBg: 'bg-red-50 dark:bg-red-950/40',
    accentText: 'text-[#E1251B]',
    icon: <Eraser className="w-5 h-5" />,
    editorMode: 'whiteout',
  },
  {
    id: 'combine',
    title: 'Combine Files',
    description: 'Merge multiple PDFs and images into a single ordered PDF.',
    category: 'organize',
    accentBg: 'bg-blue-50 dark:bg-blue-950/40',
    accentText: 'text-[#1473E6]',
    icon: <Combine className="w-5 h-5" />,
    modal: 'merge',
  },
  {
    id: 'organize',
    title: 'Organize Pages',
    description: 'Reorder, rotate, duplicate, delete, insert blank, or extract pages.',
    category: 'organize',
    accentBg: 'bg-blue-50 dark:bg-blue-950/40',
    accentText: 'text-[#1473E6]',
    icon: <LayoutGrid className="w-5 h-5" />,
    modal: 'organize',
  },
  {
    id: 'split',
    title: 'Split PDF',
    description: 'Split by custom page ranges, every N pages, or individual files.',
    category: 'organize',
    accentBg: 'bg-blue-50 dark:bg-blue-950/40',
    accentText: 'text-[#1473E6]',
    icon: <Scissors className="w-5 h-5" />,
    modal: 'split',
  },
  {
    id: 'insert-image',
    title: 'Insert Image',
    description: 'Place PNG, JPG, or WebP graphics directly onto PDF pages.',
    category: 'organize',
    accentBg: 'bg-blue-50 dark:bg-blue-950/40',
    accentText: 'text-[#1473E6]',
    icon: <ImagePlus className="w-5 h-5" />,
    editorMode: 'image',
  },
  {
    id: 'export-images',
    title: 'PDF to JPG / PNG',
    description: 'Render every page as high-DPI PNG, JPEG, or WebP in a ZIP.',
    category: 'convert',
    accentBg: 'bg-teal-50 dark:bg-teal-950/40',
    accentText: 'text-teal-700 dark:text-teal-400',
    icon: <FileImage className="w-5 h-5" />,
    modal: 'convert',
  },
  {
    id: 'export-word',
    title: 'Export PDF to Word / Text',
    description: 'Extract structured text into Word (.doc), TXT, HTML, or CSV.',
    category: 'convert',
    accentBg: 'bg-teal-50 dark:bg-teal-950/40',
    accentText: 'text-teal-700 dark:text-teal-400',
    icon: <FileSpreadsheet className="w-5 h-5" />,
    modal: 'convert',
  },
  {
    id: 'create-pdf',
    title: 'Create PDF from Files',
    description: 'Convert Word (.docx), Text, Markdown, or Images into PDF.',
    category: 'convert',
    accentBg: 'bg-teal-50 dark:bg-teal-950/40',
    accentText: 'text-teal-700 dark:text-teal-400',
    icon: <FileInput className="w-5 h-5" />,
    modal: 'convert',
  },
  {
    id: 'fill-sign',
    title: 'Fill & Sign',
    description: 'Draw, type, or upload signatures and place them on documents.',
    category: 'sign',
    accentBg: 'bg-violet-50 dark:bg-violet-950/40',
    accentText: 'text-violet-700 dark:text-violet-400',
    icon: <PenTool className="w-5 h-5" />,
    editorMode: 'signature',
  },
  {
    id: 'redact',
    title: 'Redact',
    description: 'Permanently black out and flatten sensitive text from pages.',
    category: 'sign',
    accentBg: 'bg-violet-50 dark:bg-violet-950/40',
    accentText: 'text-violet-700 dark:text-violet-400',
    icon: <EyeOff className="w-5 h-5" />,
    editorMode: 'redact',
  },
  {
    id: 'compress',
    title: 'Compress PDF',
    description: 'Reduce PDF file size offline with adjustable DPI and quality.',
    category: 'sign',
    accentBg: 'bg-violet-50 dark:bg-violet-950/40',
    accentText: 'text-violet-700 dark:text-violet-400',
    icon: <Minimize2 className="w-5 h-5" />,
    modal: 'compress',
  },
  {
    id: 'compare',
    title: 'Compare Files',
    description: 'Side-by-side visual and text diff between two PDF documents.',
    category: 'inspect',
    accentBg: 'bg-amber-50 dark:bg-amber-950/40',
    accentText: 'text-amber-700 dark:text-amber-400',
    icon: <ArrowLeftRight className="w-5 h-5" />,
    modal: 'compare',
  },
  {
    id: 'measure',
    title: 'Measure Tool',
    description: 'Measure exact distances in points, millimeters, or inches.',
    category: 'inspect',
    accentBg: 'bg-amber-50 dark:bg-amber-950/40',
    accentText: 'text-amber-700 dark:text-amber-400',
    icon: <Ruler className="w-5 h-5" />,
    editorMode: 'measure',
  },
  {
    id: 'properties',
    title: 'Metadata & Extract',
    description: 'Inspect or edit PDF title, author, subject, and keywords.',
    category: 'inspect',
    accentBg: 'bg-amber-50 dark:bg-amber-950/40',
    accentText: 'text-amber-700 dark:text-amber-400',
    icon: <FileCode2 className="w-5 h-5" />,
    editorMode: 'select',
  },
];

interface HomeAndToolsViewProps {
  mode: 'home' | 'all-tools';
  documents: PdfDocumentTab[];
  onOpenFiles: () => void;
  onFilesDropped: (files: FileList) => void;
  onCreateSample: (variant: 'contract' | 'report' | 'invoice') => void;
  onCreateSamplePoster?: () => void;
  onCreateBlankPdf: () => void;
  onSelectDoc: (id: string) => void;
  onLaunchTool: (tool: AcrobatToolDef) => void;
}

const CATEGORIES: Array<{ id: 'all' | AcrobatToolDef['category']; label: string }> = [
  { id: 'all', label: 'All Tools' },
  { id: 'edit', label: 'Edit & Annotate' },
  { id: 'organize', label: 'Organize & Combine' },
  { id: 'convert', label: 'Convert & Export' },
  { id: 'sign', label: 'Sign & Protect' },
  { id: 'inspect', label: 'Inspect & Compare' },
];

export const HomeAndToolsView: React.FC<HomeAndToolsViewProps> = ({
  mode,
  documents,
  onOpenFiles,
  onFilesDropped,
  onCreateSample,
  onCreateSamplePoster,
  onCreateBlankPdf,
  onSelectDoc,
  onLaunchTool,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | AcrobatToolDef['category']>('all');
  const [isDragging, setIsDragging] = useState(false);

  const filteredTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ACROBAT_TOOLS.filter((t) => {
      if (category !== 'all' && t.category !== category) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)
      );
    });
  }, [search, category]);

  return (
    <main
      className="flex-1 overflow-y-auto bg-[#F4F5F7] dark:bg-[#1B1C1F] px-6 py-7"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files?.length) {
          onFilesDropped(e.dataTransfer.files);
        }
      }}
    >
      <div className="max-w-[1200px] mx-auto space-y-8">
        {/* Hero Dropzone & Quick Start (shown prominently on Home) */}
        {mode === 'home' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div
              className={`lg:col-span-8 rounded-xl border-2 border-dashed transition-colors bg-white dark:bg-[#232428] p-7 flex flex-col justify-between ${
                isDragging
                  ? 'border-[#1473E6] bg-blue-50/40 dark:bg-blue-950/20'
                  : 'border-neutral-300 dark:border-neutral-700'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-2 max-w-xl">
                  <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-900 dark:text-white text-balance">
                    Complete PDF Workspace in Your Browser
                  </h1>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    Edit, annotate, sign, merge, split, compress, redact, and convert documents locally. Files never leave your device.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onOpenFiles}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E1251B] hover:bg-[#C81E15] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Select PDF or File</span>
                  </button>
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mr-1">
                    Try a sample document:
                  </span>
                  <button
                    type="button"
                    onClick={() => onCreateSample('contract')}
                    className="px-3 py-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer"
                  >
                    Services Agreement
                  </button>
                  <button
                    type="button"
                    onClick={() => onCreateSample('report')}
                    className="px-3 py-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer"
                  >
                    Q4 Financial Report
                  </button>
                  <button
                    type="button"
                    onClick={() => onCreateSample('invoice')}
                    className="px-3 py-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer"
                  >
                    Client Invoice
                  </button>
                  {onCreateSamplePoster && (
                    <button
                      type="button"
                      onClick={onCreateSamplePoster}
                      className="px-3 py-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer"
                    >
                      Promo Poster (Image)
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onCreateBlankPdf}
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#1473E6] hover:underline cursor-pointer"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  <span>New Blank PDF</span>
                </button>
              </div>
            </div>

            {/* Open / Recent Files Panel */}
            <div className="lg:col-span-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#232428] p-5 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-sm font-semibold text-neutral-900 dark:text-white">
                  Open Documents
                </h2>
                <span className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                  {documents.length} active
                </span>
              </div>
              {documents.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-6 text-neutral-500 dark:text-neutral-400">
                  <FileText className="w-8 h-8 mb-2 opacity-40" />
                  <p className="text-xs max-w-[210px]">
                    No documents open yet. Drop a PDF here or load one of the sample files.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5 overflow-y-auto max-h-[168px]">
                  {documents.map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => onSelectDoc(doc.id)}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="w-4 h-4 text-[#E1251B] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-neutral-900 dark:text-neutral-100 truncate">
                            {doc.name}
                          </div>
                          <div className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                            {doc.pageCount} {doc.pageCount === 1 ? 'page' : 'pages'} ·{' '}
                            {formatBytes(doc.bytes.byteLength)}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] font-medium text-[#1473E6] shrink-0">
                        Open
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* All Tools Catalog */}
        <section className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-neutral-900 dark:text-white">
                {mode === 'all-tools' ? 'All Acrobat Tools' : 'Recommended Tools'}
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                Every tool runs directly in your browser with zero server uploads.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              {/* Interactive Category Filter */}
              <div className="flex items-center gap-1 p-1 rounded-lg bg-neutral-200/70 dark:bg-neutral-800 overflow-x-auto">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      category === cat.id
                        ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-xs'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Search Tools */}
              <div className="relative min-w-[210px]">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search tools..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#232428] text-xs text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-[#1473E6]"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {filteredTools.map((tool) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => onLaunchTool(tool)}
                className="group text-left rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#232428] hover:border-[#1473E6]/60 dark:hover:border-[#1473E6]/60 p-4 transition-all cursor-pointer flex items-start gap-3.5"
              >
                <div
                  className={`w-10 h-10 rounded-lg ${tool.accentBg} ${tool.accentText} flex items-center justify-center shrink-0 transition-transform group-hover:scale-105`}
                >
                  {tool.icon}
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-[#1473E6] transition-colors">
                    {tool.title}
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 leading-relaxed line-clamp-2">
                    {tool.description}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
};
