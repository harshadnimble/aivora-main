import React from 'react';
import {
  Download,
  FileText,
  FolderOpen,
  Grid,
  Home,
  Moon,
  Redo2,
  Sun,
  Undo2,
  X,
} from 'lucide-react';
import type { MainView, PdfDocumentTab } from '../types/pdf';

interface TopBarProps {
  mainView: MainView;
  setMainView: (view: MainView) => void;
  documents: PdfDocumentTab[];
  activeDocId: string | null;
  setActiveDocId: (id: string) => void;
  onCloseDoc: (id: string) => void;
  onOpenFiles: () => void;
  onSaveActiveDoc: () => void;
  onUndo: () => void;
  onRedo: () => void;
  isDark: boolean;
  onToggleDark: () => void;
  isSaving: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  mainView,
  setMainView,
  documents,
  activeDocId,
  setActiveDocId,
  onCloseDoc,
  onOpenFiles,
  onSaveActiveDoc,
  onUndo,
  onRedo,
  isDark,
  onToggleDark,
  isSaving,
}) => {
  const activeDoc = documents.find((d) => d.id === activeDocId) || null;

  return (
    <header className="h-12 bg-white dark:bg-[#232428] border-b border-neutral-200 dark:border-neutral-800 px-3 flex items-center justify-between gap-4 select-none shrink-0 z-30">
      {/* Zone 1: Brand + Primary Mode Tabs + Open Document Tabs */}
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <button
          type="button"
          onClick={() => setMainView('home')}
          className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="AcroStudio Home"
        >
          <span className="w-7 h-7 rounded-md bg-[#E1251B] flex items-center justify-center shadow-xs shrink-0">
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4 text-white"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 3C10.5 7 8 12.5 5 16.5c-1 1.3.2 2.8 1.7 2.2 3.4-1.3 8.5-3.2 11.8-3.6 1.4-.2 1.7-2-.2-2.6-3.2-1-6.5-3.2-7.8-7.5-.3-1-.9-2.2-1.5-2z" />
            </svg>
          </span>
          <span className="font-display font-bold text-[15px] tracking-tight text-neutral-900 dark:text-neutral-100">
            AcroStudio
          </span>
        </button>

        <div className="h-5 w-px bg-neutral-200 dark:bg-neutral-700 mx-1 shrink-0" />

        <nav className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setMainView('home')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mainView === 'home'
                ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800/60'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span>Home</span>
          </button>
          <button
            type="button"
            onClick={() => setMainView('all-tools')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mainView === 'all-tools'
                ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800/60'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            <span>All Tools</span>
          </button>
        </nav>

        {/* Open Document Tabs (Acrobat Multi-Tab Chrome) */}
        {documents.length > 0 && (
          <>
            <div className="h-5 w-px bg-neutral-200 dark:bg-neutral-700 mx-1 shrink-0" />
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0">
              {documents.map((doc) => {
                const isActive = mainView === 'document' && doc.id === activeDocId;
                return (
                  <div
                    key={doc.id}
                    className={`group flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-md text-xs font-medium border transition-colors max-w-[200px] shrink-0 ${
                      isActive
                        ? 'bg-[#F3F4F6] dark:bg-[#2E3036] border-neutral-300 dark:border-neutral-600 text-neutral-900 dark:text-white'
                        : 'bg-transparent border-transparent text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveDocId(doc.id);
                        setMainView('document');
                      }}
                      className="flex items-center gap-1.5 min-w-0 cursor-pointer"
                      title={doc.name}
                    >
                      <FileText className="w-3.5 h-3.5 text-[#E1251B] shrink-0" />
                      <span className="truncate">{doc.name}</span>
                      {doc.dirty && (
                        <span className="text-[#1473E6] font-bold shrink-0" title="Unsaved edits">
                          *
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCloseDoc(doc.id);
                      }}
                      className="p-0.5 rounded hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer shrink-0"
                      aria-label={`Close ${doc.name}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Zone 2 & 3: Contextual Actions */}
      <div className="flex items-center gap-2 shrink-0">
        {mainView === 'document' && activeDoc && (
          <div className="hidden sm:flex items-center gap-1 mr-1">
            <button
              type="button"
              onClick={onUndo}
              disabled={
                activeDoc.kind === 'image-ocr'
                  ? (activeDoc.imageOcr?.ocrUndoStack.length || 0) === 0 &&
                    activeDoc.undoStack.length === 0
                  : activeDoc.undoStack.length === 0
              }
              className="p-1.5 rounded-md text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={
                activeDoc.kind === 'image-ocr'
                  ? (activeDoc.imageOcr?.ocrRedoStack.length || 0) === 0 &&
                    activeDoc.redoStack.length === 0
                  : activeDoc.redoStack.length === 0
              }
              className="p-1.5 rounded-md text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
              title="Redo (Ctrl+Y)"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onOpenFiles}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-750 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span>Open File</span>
        </button>

        {activeDoc && mainView === 'document' && (
          <button
            type="button"
            onClick={onSaveActiveDoc}
            disabled={isSaving}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#E1251B] hover:bg-[#C81E15] disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {isSaving
                ? 'Saving...'
                : activeDoc.kind === 'image-ocr'
                ? 'Export Image'
                : 'Save PDF'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleDark}
          className="p-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
          title={isDark ? 'Switch to Light Workspace' : 'Switch to Dark Workspace'}
          aria-label="Toggle theme"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
};
