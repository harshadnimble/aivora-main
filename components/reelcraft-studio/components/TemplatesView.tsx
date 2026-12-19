import { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { formatTimecode, type TemplateRecord } from '../edl-schema';

interface TemplatesViewProps {
  templates: TemplateRecord[];
  hasClips: boolean;
  onApplyTemplate: (templateId: string) => Promise<void>;
}

export function TemplatesView({ templates, hasClips, onApplyTemplate }: TemplatesViewProps) {
  const [category, setCategory] = useState<string>('All');
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [appliedId, setAppliedId] = useState<string | null>(null);

  const categories = ['All', ...Array.from(new Set(templates.map((t) => t.category)))];
  const visible = category === 'All' ? templates : templates.filter((t) => t.category === category);

  const handleUse = async (id: string) => {
    setApplyingId(id);
    try {
      await onApplyTemplate(id);
      setAppliedId(id);
      window.setTimeout(() => setAppliedId(null), 1500);
    } finally {
      setApplyingId(null);
    }
  };

  return (
    <div className="studio-scroll h-full overflow-y-auto bg-[#0B0C0F]">
      <div className="mx-auto max-w-6xl px-5 py-8 lg:px-8">
        <div className="flex flex-col justify-between gap-4 border-b border-[#1E222B] pb-6 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#F2F4F8]">
              Auto-Edit Templates
            </h1>
            <p className="mt-1.5 text-sm text-[#9BA3B4]">
              Map your imported clips onto beat-timed EDL skeletons with pre-set transitions, color grades, and animated captions.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-[#13151A] p-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  category === cat
                    ? 'bg-[#262B36] text-white'
                    : 'text-[#8C95A6] hover:text-[#D6DBE5]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {visible.map((tpl) => {
            const isApplying = applyingId === tpl.id;
            const isApplied = appliedId === tpl.id;
            return (
              <article
                key={tpl.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-[#232732] bg-[#13151A] transition-colors hover:border-[#3A4152]"
              >
                <div className="relative aspect-[9/13] w-full overflow-hidden bg-[#08090C]">
                  <img
                    src={tpl.preview_thumbnail_url}
                    alt={tpl.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C0F]/95 via-[#0B0C0F]/20 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-4">
                    <p className="text-[11px] font-medium text-[#D6DBE5]">
                      {tpl.category} · {tpl.edl_skeleton_json.aspect_ratio} ·{' '}
                      <span className="font-mono tabular-nums">{tpl.bpm} BPM</span>
                    </p>
                    <h2 className="mt-1 font-display text-lg font-bold text-white">{tpl.name}</h2>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <p className="text-xs leading-relaxed text-[#9BA3B4]">{tpl.description}</p>
                    <p className="mt-3 font-mono text-[11px] tabular-nums text-[#7C8597]">
                      {tpl.clip_slots} slots · {formatTimecode(tpl.duration_sec)} ·{' '}
                      {tpl.edl_skeleton_json.overlays.length} captions
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isApplying || !hasClips}
                    onClick={() => handleUse(tpl.id)}
                    className="mt-4 flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#222631] text-xs font-semibold text-white transition-colors hover:bg-[#FF5C38] disabled:opacity-40 whitespace-nowrap shrink-0"
                  >
                    {isApplied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Applied to Studio
                      </>
                    ) : isApplying ? (
                      'Applying...'
                    ) : (
                      <>
                        Use Template
                        <ArrowRight className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
