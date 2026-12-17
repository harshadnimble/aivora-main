import { useMemo, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { createSampleResume, RESUME_TEMPLATES } from '../data/templates';
import { ResumeDocument, TemplateDefinition, TemplateId } from '../types/resume';
import ResumePreview from './ResumePreview';

interface TemplateGalleryPanelProps {
  resume: ResumeDocument;
  onSelectTemplate: (template: TemplateDefinition) => void;
  mode?: 'compact' | 'gallery';
}

const CATEGORIES = [
  'All',
  'Editorial',
  'Executive',
  'Creative',
  'Modern',
  'Minimal',
  'Technical',
] as const;

export default function TemplateGalleryPanel({
  resume,
  onSelectTemplate,
  mode = 'compact',
}: TemplateGalleryPanelProps) {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');

  const sampleFallback = useMemo(() => createSampleResume(), []);
  const hasRealContent =
    Boolean(resume.personal.fullName.trim()) ||
    Boolean(resume.summary.trim()) ||
    resume.experience.length > 0;

  const thumbnailResume = hasRealContent
    ? resume
    : {
        ...sampleFallback,
        personal: {
          ...sampleFallback.personal,
          photoDataUrl: resume.personal.photoDataUrl || sampleFallback.personal.photoDataUrl,
        },
        design: resume.design,
      };

  const filtered =
    category === 'All'
      ? RESUME_TEMPLATES
      : RESUME_TEMPLATES.filter((t) => t.category === category);

  const selectedId: TemplateId = resume.design.templateId;
  const isGallery = mode === 'gallery';
  const thumbScale = isGallery ? 0.24 : 0.2;

  return (
    <div className={isGallery ? 'space-y-6' : 'space-y-4 p-4'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                category === cat
                  ? 'bg-[#D4A843] font-semibold text-[#0B0E14]'
                  : 'bg-[#181D29] text-[#98A2B3] hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        {isGallery && (
          <span className="text-xs text-[#98A2B3]">
            {filtered.length} portrait templates with custom colors &amp; aligned timelines
          </span>
        )}
      </div>

      <div
        className={
          isGallery
            ? 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
            : 'grid grid-cols-1 gap-4 sm:grid-cols-2'
        }
      >
        {filtered.map((tpl) => {
          const isActive = tpl.id === selectedId;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onSelectTemplate(tpl)}
              className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-all ${
                isActive
                  ? 'border-[#D4A843] bg-[#161B26] ring-1 ring-[#D4A843]/40'
                  : 'border-white/[0.08] bg-[#10141D] hover:border-white/[0.24] hover:bg-[#141925]'
              }`}
            >
              {/* Full-Page Scaled Thumbnail Preview */}
              <div
                className={`relative flex w-full items-start justify-center overflow-hidden border-b border-white/[0.06] bg-[#1C2230] ${
                  isGallery ? 'h-[296px] p-3' : 'h-[246px] p-2.5'
                }`}
              >
                <div
                  className="pointer-events-none overflow-hidden rounded-[3px] shadow-xl transition-transform duration-200 group-hover:scale-[1.02]"
                  style={{ width: `${794 * thumbScale}px` }}
                >
                  <ResumePreview
                    resume={thumbnailResume}
                    templateOverride={tpl.id}
                    scale={thumbScale}
                    showPageGuides={false}
                    editable={false}
                  />
                </div>
                {isActive && (
                  <div className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#D4A843] text-[#0B0E14] shadow">
                    <Check className="h-3.5 w-3.5" />
                  </div>
                )}
              </div>

              {/* Clean Unboxed Metadata */}
              <div className="flex flex-1 flex-col justify-between p-3.5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-white">{tpl.name}</span>
                    <span
                      className="h-3 w-3 shrink-0 rounded-full border border-white/25"
                      style={{ backgroundColor: tpl.defaultAccent }}
                      title={`Default accent ${tpl.defaultAccent}`}
                    />
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#98A2B3]">
                    <span>{tpl.category}</span>
                    <span aria-hidden="true"> · </span>
                    <span>Two-Column Portrait</span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#7E8A9E]">
                    {tpl.description}
                  </p>
                </div>

                {isGallery && (
                  <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2.5 text-xs font-semibold text-[#D4A843]">
                    <span>{isActive ? 'Selected · Click to Edit' : 'Use & Edit Resume'}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
