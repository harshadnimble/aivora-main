import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  LayoutGrid,
  MousePointerClick,
  Palette,
  Pencil,
  Plus,
  Redo2,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { createId, RESUME_TEMPLATES } from '../data/templates';
import {
  CustomSection,
  DesignConfig,
  ResumeDocument,
  SectionKey,
  TemplateDefinition,
} from '../types/resume';
import { exportResumeToDocx } from '../utils/exportDocx';
import { exportResumeToPdf } from '../utils/exportPdf';
import AIInlineToolbar from './AIInlineToolbar';
import AIToolsPanel from './AIToolsPanel';
import DesignPanel from './DesignPanel';
import ResumePreview from './ResumePreview';
import TemplateGalleryPanel from './TemplateGalleryPanel';

interface EditorWorkspaceProps {
  resume: ResumeDocument;
  onChange: (updater: (prev: ResumeDocument) => ResumeDocument) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  lastSavedAt: string | null;
  onSaveDraft: () => void;
  onDuplicateResume: () => void;
  initialStage?: 'templates' | 'edit';
  stageSignal?: number;
}

type EditorStage = 'templates' | 'edit';
type RightTab = 'design' | 'templates' | 'ai-tools';
type MobileTab = 'canvas' | 'sections' | 'customize';

function getResponsiveDefaultZoom(): number {
  if (typeof window === 'undefined') return 0.8;
  const w = window.innerWidth;
  if (w >= 1480) return 0.88;
  if (w >= 1200) return 0.76;
  if (w >= 1024) return 0.66;
  if (w >= 640) return 0.68;
  return 0.44;
}

export default function EditorWorkspace({
  resume,
  onChange,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  lastSavedAt,
  onSaveDraft,
  onDuplicateResume,
  initialStage = 'templates',
  stageSignal = 0,
}: EditorWorkspaceProps) {
  const [editorStage, setEditorStage] = useState<EditorStage>(initialStage);
  const [rightTab, setRightTab] = useState<RightTab>('design');
  const [mobileTab, setMobileTab] = useState<MobileTab>('canvas');
  const [zoom, setZoom] = useState<number>(getResponsiveDefaultZoom);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [renamingSectionId, setRenamingSectionId] = useState<SectionKey | null>(null);
  const [selectedExpIdForAI, setSelectedExpIdForAI] = useState<string>(
    resume.experience[0]?.id || '',
  );

  useEffect(() => {
    setEditorStage(initialStage);
  }, [initialStage, stageSignal]);

  useEffect(() => {
    if (!resume.experience.some((e) => e.id === selectedExpIdForAI)) {
      setSelectedExpIdForAI(resume.experience[0]?.id || '');
    }
  }, [resume.experience, selectedExpIdForAI]);

  const updateDesign = (patch: Partial<DesignConfig>) => {
    onChange((prev) => ({
      ...prev,
      design: { ...prev.design, ...patch },
    }));
  };

  const handleSelectTemplate = (tpl: TemplateDefinition, enterEditor = false) => {
    onChange((prev) => ({
      ...prev,
      design: {
        ...prev.design,
        templateId: tpl.id,
        accentColor: tpl.defaultAccent,
        fontFamily: tpl.defaultFont,
        layoutOverride: 'template',
        showPhoto: true,
      },
    }));
    if (enterEditor) {
      setEditorStage('edit');
      setMobileTab('canvas');
    }
  };

  const handleDragStart = (index: number) => setDragIndex(index);

  const handleDropSection = (targetIndex: number) => {
    if (dragIndex === null || dragIndex === targetIndex) return;
    if (dragIndex === 0 || targetIndex === 0) {
      setDragIndex(null);
      return;
    }
    onChange((prev) => {
      const next = [...prev.sections];
      const [moved] = next.splice(dragIndex, 1);
      next.splice(targetIndex, 0, moved);
      return { ...prev, sections: next };
    });
    setDragIndex(null);
  };

  const handleAddCustomSection = () => {
    const newId = createId('cust');
    const customSec: CustomSection = {
      id: newId,
      title: 'Publications & Speaking',
      items: [
        {
          id: createId('citem'),
          heading: 'Keynote or Publication Title',
          subheading: 'Conference / Journal',
          date: '2025',
          description: 'Brief summary of your talk, article, or contribution.',
          bullets: [],
        },
      ],
    };
    const key: SectionKey = `custom:${newId}`;
    onChange((prev) => ({
      ...prev,
      customSections: [...prev.customSections, customSec],
      sections: [...prev.sections, { id: key, title: customSec.title, visible: true, isCustom: true }],
    }));
  };

  const handleDeleteCustomSection = (customId: string) => {
    const key: SectionKey = `custom:${customId}`;
    onChange((prev) => ({
      ...prev,
      customSections: prev.customSections.filter((c) => c.id !== customId),
      sections: prev.sections.filter((s) => s.id !== key),
    }));
  };

  const getSectionCountLabel = (id: SectionKey): string => {
    if (id === 'experience') return `${resume.experience.length}`;
    if (id === 'education') return `${resume.education.length}`;
    if (id === 'skills') {
      return `${resume.skills.technical.length + resume.skills.tools.length + resume.skills.soft.length}`;
    }
    if (id === 'projects') return `${resume.projects.length}`;
    if (id === 'certifications') return `${resume.certifications.length}`;
    if (id === 'languages') return `${resume.languages.length}`;
    if (id === 'achievements') return `${resume.achievements.length}`;
    if (id.startsWith('custom:')) {
      const cid = id.replace('custom:', '');
      const c = resume.customSections.find((s) => s.id === cid);
      return `${c?.items.length || 0}`;
    }
    return '';
  };

  const currentTemplate =
    RESUME_TEMPLATES.find((t) => t.id === resume.design.templateId) || RESUME_TEMPLATES[0];

  const activeExpForAI =
    resume.experience.find((e) => e.id === selectedExpIdForAI) || resume.experience[0];

  return (
    <div className="flex h-[calc(100vh-60px)] flex-col overflow-hidden">
      {/* Secondary Workspace Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#12161F] px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {/* Template-First / Direct Edit Stage Switcher */}
          <div className="flex items-center rounded-lg border border-white/[0.08] bg-[#0B0E14] p-0.5">
            <button
              type="button"
              onClick={() => setEditorStage('templates')}
              className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                editorStage === 'templates'
                  ? 'bg-[#D4A843] font-semibold text-[#0B0E14]'
                  : 'text-[#98A2B3] hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>1. Templates ({RESUME_TEMPLATES.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setEditorStage('edit')}
              className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                editorStage === 'edit'
                  ? 'bg-[#D4A843] font-semibold text-[#0B0E14]'
                  : 'text-[#98A2B3] hover:text-white'
              }`}
            >
              <MousePointerClick className="h-3.5 w-3.5" />
              <span>2. Edit Resume</span>
            </button>
          </div>

          <input
            type="text"
            value={resume.title}
            onChange={(e) => onChange((p) => ({ ...p, title: e.target.value }))}
            aria-label="Resume title"
            className="font-display hidden h-8 max-w-[240px] truncate rounded-md border border-transparent bg-transparent px-2 text-sm font-semibold text-white transition-colors hover:border-white/[0.12] focus:border-[#D4A843] focus:bg-[#0B0E14] focus:outline-none sm:block lg:max-w-[280px]"
          />

          {lastSavedAt && (
            <span className="hidden font-mono-tabular text-xs text-[#64748B] xl:inline">
              Autosaved {lastSavedAt}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo"
            className="inline-flex h-8 items-center gap-1 rounded-md border border-white/[0.08] bg-[#181D29] px-2.5 text-xs text-[#CBD5E1] transition-colors hover:text-white disabled:opacity-35"
          >
            <Undo2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Undo</span>
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo"
            className="inline-flex h-8 items-center gap-1 rounded-md border border-white/[0.08] bg-[#181D29] px-2.5 text-xs text-[#CBD5E1] transition-colors hover:text-white disabled:opacity-35"
          >
            <Redo2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Redo</span>
          </button>
          <button
            type="button"
            onClick={onSaveDraft}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#181D29] px-3 text-xs font-medium text-[#ECEFF4] whitespace-nowrap hover:border-white/20"
          >
            <Save className="h-3.5 w-3.5 text-[#D4A843]" />
            <span className="hidden sm:inline">Save Draft</span>
          </button>
          <button
            type="button"
            onClick={onDuplicateResume}
            className="hidden h-8 items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#181D29] px-3 text-xs font-medium text-[#CBD5E1] whitespace-nowrap hover:text-white md:inline-flex"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Duplicate</span>
          </button>
        </div>
      </div>

      {/* STAGE 1: TEMPLATE-FIRST SELECTION GALLERY */}
      {editorStage === 'templates' ? (
        <div className="no-print flex-1 overflow-y-auto bg-[#0B0E14]">
          <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
              <div>
                <h1 className="font-display text-2xl font-bold text-white">
                  Choose a Portrait Resume Template
                </h1>
                <p className="mt-1 text-sm text-[#98A2B3]">
                  Select any template below to open it as a directly editable resume. Every design includes a portrait photo and expands smoothly as you add content.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditorStage('edit')}
                className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-[#D4A843] px-4 text-xs font-semibold text-[#0B0E14] whitespace-nowrap transition-colors hover:bg-[#E3BB5C]"
              >
                <span>Edit Current ({currentTemplate.name})</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <TemplateGalleryPanel
              resume={resume}
              mode="gallery"
              onSelectTemplate={(tpl) => handleSelectTemplate(tpl, true)}
            />
          </div>
        </div>
      ) : (
        /* STAGE 2: DIRECT WYSIWYG INLINE-EDITABLE RESUME WORKSPACE */
        <>
          {/* Mobile View Switcher (< lg) */}
          <div className="no-print flex items-center gap-1 border-b border-white/[0.08] bg-[#0B0E14] px-4 py-2 lg:hidden">
            {(
              [
                ['canvas', 'Edit Resume'],
                ['sections', 'Sections'],
                ['customize', 'Design & AI'],
              ] as Array<[MobileTab, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMobileTab(id)}
                className={`flex-1 rounded-md py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                  mobileTab === id
                    ? 'bg-[#D4A843] text-[#0B0E14]'
                    : 'bg-[#12161F] text-[#98A2B3]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
            {/* LEFT SLIM SIDEBAR: Section Visibility & Ordering */}
            <aside
              className={`no-print flex flex-col border-r border-white/[0.08] bg-[#0F131B] lg:col-span-2 lg:flex ${
                mobileTab === 'sections' ? 'flex flex-1 overflow-y-auto' : 'hidden'
              }`}
            >
              <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
                <span className="text-xs font-semibold text-[#98A2B3]">Resume Sections</span>
                <span className="text-[11px] text-[#64748B]">Drag to reorder</span>
              </div>

              <div className="flex-1 space-y-1 overflow-y-auto p-2.5">
                {resume.sections.map((sec, index) => {
                  const count = getSectionCountLabel(sec.id);
                  const isRenaming = renamingSectionId === sec.id;
                  const isCustom = sec.id.startsWith('custom:');

                  return (
                    <div
                      key={sec.id}
                      draggable={index > 0}
                      onDragStart={() => handleDragStart(index)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDropSection(index)}
                      className={`group flex items-center gap-1.5 rounded-lg px-2 py-2 text-xs transition-colors ${
                        sec.visible
                          ? 'text-[#ECEFF4] hover:bg-white/[0.04]'
                          : 'text-[#64748B] hover:bg-white/[0.03]'
                      }`}
                    >
                      <span
                        className={`shrink-0 ${
                          index === 0
                            ? 'opacity-20'
                            : 'cursor-grab text-[#64748B] group-hover:text-[#98A2B3]'
                        }`}
                      >
                        <GripVertical className="h-3.5 w-3.5" />
                      </span>

                      {isRenaming ? (
                        <input
                          type="text"
                          autoFocus
                          value={sec.title}
                          onChange={(e) => {
                            const nextTitle = e.target.value;
                            onChange((p) => ({
                              ...p,
                              sections: p.sections.map((s) =>
                                s.id === sec.id ? { ...s, title: nextTitle } : s,
                              ),
                            }));
                          }}
                          onBlur={() => setRenamingSectionId(null)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === 'Escape') {
                              setRenamingSectionId(null);
                            }
                          }}
                          className="h-6 min-w-0 flex-1 rounded border border-[#D4A843] bg-[#0B0E14] px-1.5 text-xs text-white focus:outline-none"
                        />
                      ) : (
                        <div className="flex min-w-0 flex-1 items-center justify-between gap-1.5">
                          <span className="truncate font-medium">{sec.title}</span>
                          {count && (
                            <span className="font-mono-tabular text-[11px] text-[#64748B]">
                              {count}
                            </span>
                          )}
                        </div>
                      )}

                      {index > 0 && (
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            title="Rename section heading"
                            onClick={() =>
                              setRenamingSectionId(isRenaming ? null : sec.id)
                            }
                            className="text-[#64748B] opacity-70 hover:text-white group-hover:opacity-100"
                            aria-label={`Rename ${sec.title}`}
                          >
                            <Pencil className="h-3 w-3" />
                          </button>

                          <button
                            type="button"
                            title={sec.visible ? 'Hide section' : 'Show section'}
                            onClick={() =>
                              onChange((p) => ({
                                ...p,
                                sections: p.sections.map((s) =>
                                  s.id === sec.id ? { ...s, visible: !s.visible } : s,
                                ),
                              }))
                            }
                            className="text-[#64748B] hover:text-white"
                            aria-label={sec.visible ? `Hide ${sec.title}` : `Show ${sec.title}`}
                          >
                            {sec.visible ? (
                              <Eye className="h-3.5 w-3.5" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5 text-amber-400" />
                            )}
                          </button>

                          {isCustom && (
                            <button
                              type="button"
                              title="Delete custom section"
                              onClick={() =>
                                handleDeleteCustomSection(sec.id.replace('custom:', ''))
                              }
                              className="text-[#64748B] hover:text-red-400"
                              aria-label={`Delete ${sec.title}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-white/[0.06] p-2.5">
                <button
                  type="button"
                  onClick={handleAddCustomSection}
                  className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-white/[0.15] text-xs font-medium text-[#D4A843] transition-colors hover:border-[#D4A843]/60 hover:bg-[#D4A843]/8"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Custom Section</span>
                </button>
              </div>
            </aside>

            {/* CENTER STAGE: DIRECT INLINE-EDITABLE RESUME CANVAS */}
            <section
              className={`flex-1 flex-col overflow-hidden bg-[#0D1118] lg:col-span-7 lg:flex ${
                mobileTab === 'canvas' ? 'flex' : 'hidden'
              }`}
            >
              {/* Subtle Canvas Controls Bar */}
              <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#10141D] px-4 py-2 text-xs">
                <div className="flex items-center gap-2 text-[#98A2B3]">
                  <MousePointerClick className="h-3.5 w-3.5 shrink-0 text-[#D4A843]" />
                  <span>
                    Click any text, bullet, or photo on the resume to edit directly
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setZoom((z) => Math.max(0.38, Number((z - 0.08).toFixed(2))))
                      }
                      className="flex h-7 w-7 items-center justify-center rounded border border-white/[0.08] text-[#98A2B3] hover:text-white"
                      aria-label="Zoom out"
                    >
                      <ZoomOut className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-10 text-center font-mono-tabular text-[11px] text-[#CBD5E1]">
                      {Math.round(zoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setZoom((z) => Math.min(1.1, Number((z + 0.08).toFixed(2))))
                      }
                      className="flex h-7 w-7 items-center justify-center rounded border border-white/[0.08] text-[#98A2B3] hover:text-white"
                      aria-label="Zoom in"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => exportResumeToPdf(resume)}
                    className="inline-flex h-7 items-center gap-1 rounded border border-white/[0.1] bg-[#181D29] px-2.5 text-xs font-medium text-white whitespace-nowrap hover:border-[#D4A843]/50"
                  >
                    <Download className="h-3 w-3 text-[#D4A843]" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => exportResumeToDocx(resume)}
                    className="inline-flex h-7 items-center gap-1 rounded border border-white/[0.1] bg-[#181D29] px-2.5 text-xs font-medium text-white whitespace-nowrap hover:border-[#D4A843]/50"
                  >
                    <FileText className="h-3 w-3 text-[#D4A843]" />
                    <span>DOCX</span>
                  </button>
                </div>
              </div>

              {/* Scrollable WYSIWYG Resume Sheet */}
              <div className="flex-1 overflow-auto p-4 sm:p-6">
                <div className="mx-auto flex min-h-full w-fit flex-col items-center">
                  <ResumePreview
                    resume={resume}
                    editable={true}
                    onChange={onChange}
                    scale={zoom}
                    showPageGuides={true}
                  />
                </div>
              </div>
            </section>

            {/* RIGHT SLIM INSPECTOR: Colors & Design, Quick Templates, AI Assistant */}
            <aside
              className={`no-print flex flex-col overflow-hidden border-l border-white/[0.08] bg-[#12161F] lg:col-span-3 lg:flex ${
                mobileTab === 'customize' ? 'flex flex-1' : 'hidden'
              }`}
            >
              <div className="flex items-center gap-1 border-b border-white/[0.08] px-3 py-2">
                {(
                  [
                    { id: 'design', label: 'Design & Colors', icon: Palette },
                    { id: 'templates', label: 'Templates', icon: LayoutGrid },
                    { id: 'ai-tools', label: 'AI Assistant', icon: Sparkles },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = rightTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setRightTab(tab.id)}
                      className={`inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-[#D4A843] font-semibold text-[#0B0E14]'
                          : 'text-[#98A2B3] hover:bg-white/[0.05] hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex-1 overflow-y-auto bg-[#0D1118]">
                {rightTab === 'design' && (
                  <DesignPanel design={resume.design} onChange={updateDesign} />
                )}

                {rightTab === 'templates' && (
                  <TemplateGalleryPanel
                    resume={resume}
                    mode="compact"
                    onSelectTemplate={(tpl) => handleSelectTemplate(tpl, false)}
                  />
                )}

                {rightTab === 'ai-tools' && (
                  <div className="space-y-4">
                    <div className="space-y-3 border-b border-white/[0.08] p-4">
                      <div className="text-xs font-semibold text-white">
                        Rewrite Professional Summary
                      </div>
                      <AIInlineToolbar
                        compact
                        section="Professional Summary"
                        currentText={resume.summary}
                        resumeContext={resume}
                        onApply={(next) => onChange((p) => ({ ...p, summary: next }))}
                      />

                      {resume.experience.length > 0 && activeExpForAI && (
                        <div className="space-y-2 pt-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-white">
                              Enhance Role Bullets
                            </span>
                            {resume.experience.length > 1 && (
                              <select
                                value={activeExpForAI.id}
                                onChange={(e) => setSelectedExpIdForAI(e.target.value)}
                                className="h-7 max-w-[160px] rounded border border-white/[0.1] bg-[#0B0E14] px-2 text-[11px] text-white focus:border-[#D4A843] focus:outline-none"
                              >
                                {resume.experience.map((exp, idx) => (
                                  <option key={exp.id} value={exp.id}>
                                    {exp.role || exp.company || `Role ${idx + 1}`}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                          <AIInlineToolbar
                            compact
                            section="experience"
                            currentText={activeExpForAI.bullets.filter(Boolean).join('\n')}
                            resumeContext={resume}
                            onApply={(newText) => {
                              const nextBullets = newText
                                .split('\n')
                                .map((line) => line.replace(/^[-*•▪–›\s]+/, '').trim())
                                .filter(Boolean);
                              if (nextBullets.length === 0) return;
                              onChange((p) => ({
                                ...p,
                                experience: p.experience.map((it) =>
                                  it.id === activeExpForAI.id
                                    ? { ...it, bullets: nextBullets }
                                    : it,
                                ),
                              }));
                            }}
                          />
                        </div>
                      )}
                    </div>

                    <AIToolsPanel
                      resume={resume}
                      onJumpToSection={() => {
                        setMobileTab('canvas');
                      }}
                      onApplyHeadline={(headline) =>
                        onChange((p) => ({
                          ...p,
                          personal: { ...p.personal, jobTitle: headline },
                        }))
                      }
                      onApplySummary={(summary) => onChange((p) => ({ ...p, summary }))}
                      onAddSuggestedSkills={(suggested) =>
                        onChange((p) => {
                          const mergeUnique = (a: string[], b: string[]) => {
                            const seen = new Set(a.map((x) => x.toLowerCase()));
                            const out = [...a];
                            for (const item of b) {
                              if (!seen.has(item.toLowerCase())) {
                                out.push(item);
                                seen.add(item.toLowerCase());
                              }
                            }
                            return out;
                          };
                          return {
                            ...p,
                            skills: {
                              technical: mergeUnique(p.skills.technical, suggested.technical),
                              tools: mergeUnique(p.skills.tools, suggested.tools),
                              soft: mergeUnique(p.skills.soft, suggested.soft),
                            },
                          };
                        })
                      }
                      onApplyTranslatedResume={(translated) =>
                        onChange((p) => ({
                          ...p,
                          summary: translated.summary ?? p.summary,
                          personal: {
                            ...p.personal,
                            ...(translated.personal || {}),
                            photoDataUrl: p.personal.photoDataUrl,
                          },
                          experience: Array.isArray(translated.experience)
                            ? translated.experience.map((e, i) => ({
                                ...e,
                                id: p.experience[i]?.id || createId('exp'),
                              }))
                            : p.experience,
                          education: Array.isArray(translated.education)
                            ? translated.education.map((e, i) => ({
                                ...e,
                                id: p.education[i]?.id || createId('edu'),
                              }))
                            : p.education,
                          projects: Array.isArray(translated.projects)
                            ? translated.projects.map((pr, i) => ({
                                ...pr,
                                id: p.projects[i]?.id || createId('proj'),
                              }))
                            : p.projects,
                          skills: translated.skills || p.skills,
                        }))
                      }
                    />
                  </div>
                )}
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
