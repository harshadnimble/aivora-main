import React, { useEffect, useRef, useState } from 'react';
import { Globe, Linkedin, Mail, MapPin, Phone, Plus, Trash2 } from 'lucide-react';
import { createId, RESUME_TEMPLATES } from '../data/templates';
import { LanguageItem, ResumeDocument, SectionConfig, TemplateId } from '../types/resume';
import { formatDisplayUrl, sanitizeExternalUrl } from '../utils/storage';
import { InlineText, PortraitImage } from './InlineEditablePrimitives';

interface ResumePreviewProps {
  resume: ResumeDocument;
  templateOverride?: TemplateId;
  scale?: number;
  showPageGuides?: boolean;
  printId?: string;
  editable?: boolean;
  onChange?: (updater: (prev: ResumeDocument) => ResumeDocument) => void;
}

const SIDEBAR_SECTIONS = new Set([
  'skills',
  'education',
  'certifications',
  'languages',
  'achievements',
]);

const PROFICIENCY_PERCENT: Record<LanguageItem['proficiency'], number> = {
  Native: 96,
  Fluent: 86,
  Professional: 74,
  Conversational: 56,
  Basic: 36,
};

function getBulletMarker(style: ResumeDocument['design']['bulletStyle']): string {
  switch (style) {
    case 'square':
      return '▪';
    case 'dash':
      return '–';
    case 'arrow':
      return '›';
    default:
      return '•';
  }
}

export default function ResumePreview({
  resume,
  templateOverride,
  scale = 1,
  showPageGuides = true,
  printId,
  editable = false,
  onChange,
}: ResumePreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pageCount, setPageCount] = useState(1);
  const [contentHeightPx, setContentHeightPx] = useState<number>(
    resume.design.pageSize === 'A4' ? 1123 : 1056,
  );
  const [newSkillText, setNewSkillText] = useState('');

  const activeTemplateId = templateOverride || resume.design.templateId;
  const templateMeta =
    RESUME_TEMPLATES.find((t) => t.id === activeTemplateId) || RESUME_TEMPLATES[0];

  const isA4 = resume.design.pageSize === 'A4';
  const pageWidthPx = isA4 ? 794 : 816;
  const pageHeightPx = isA4 ? 1123 : 1056;

  const effectiveLayout =
    resume.design.layoutOverride === 'template'
      ? templateMeta.defaultLayout
      : resume.design.layoutOverride;

  const accent = templateOverride ? templateMeta.defaultAccent : resume.design.accentColor;
  const fontFamily = templateOverride ? templateMeta.defaultFont : resume.design.fontFamily;
  const baseFontSizePt = resume.design.baseFontSize;
  const baseFontPx = baseFontSizePt * 1.333;
  const headingPx = baseFontPx * resume.design.headingScale;
  const lineHeight = resume.design.lineHeight;
  const showIcons = resume.design.showIcons;
  const showPhoto = templateOverride ? true : resume.design.showPhoto;

  const paddingPx =
    resume.design.pageMargins === 'narrow'
      ? 30
      : resume.design.pageMargins === 'wide'
        ? 50
        : 40;

  const sectionGapPx =
    resume.design.sectionSpacing === 'compact'
      ? 14
      : resume.design.sectionSpacing === 'airy'
        ? 26
        : 20;

  const bulletGlyph = getBulletMarker(resume.design.bulletStyle);

  const mutate = (updater: (prev: ResumeDocument) => ResumeDocument) => {
    if (!editable || !onChange) return;
    onChange(updater);
  };

  useEffect(() => {
    if (!containerRef.current) return;
    const el = containerRef.current;
    const measure = () => {
      const h = Math.max(pageHeightPx, el.scrollHeight);
      setContentHeightPx(h);
      if (showPageGuides) {
        setPageCount(Math.max(1, Math.ceil(h / pageHeightPx)));
      }
    };
    measure();
    const obs = new ResizeObserver(measure);
    obs.observe(el);
    return () => obs.disconnect();
  }, [resume, activeTemplateId, pageHeightPx, showPageGuides]);

  const getInitials = () => {
    const parts = (resume.personal.fullName || 'Elena Vance').trim().split(/\s+/);
    return parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');
  };

  const renderHexBullet = (color = '#6B7280') => (
    <svg
      viewBox="0 0 12 12"
      className="mt-[4px] h-2.5 w-2.5 shrink-0"
      fill={color}
      aria-hidden="true"
    >
      <polygon points="6,0.6 11,3.3 11,8.7 6,11.4 1,8.7 1,3.3" />
    </svg>
  );

  const renderCropMarks = () => (
    <>
      <span className="pointer-events-none absolute left-0 top-5 h-[1px] w-4 bg-[#9CA3AF]" />
      <span className="pointer-events-none absolute left-5 top-0 h-4 w-[1px] bg-[#9CA3AF]" />
      <span className="pointer-events-none absolute right-0 top-5 h-[1px] w-4 bg-[#9CA3AF]" />
      <span className="pointer-events-none absolute right-5 top-0 h-4 w-[1px] bg-[#9CA3AF]" />
      <span className="pointer-events-none absolute bottom-5 left-0 h-[1px] w-4 bg-[#9CA3AF]" />
      <span className="pointer-events-none absolute bottom-0 left-5 h-4 w-[1px] bg-[#9CA3AF]" />
      <span className="pointer-events-none absolute bottom-5 right-0 h-[1px] w-4 bg-[#9CA3AF]" />
      <span className="pointer-events-none absolute bottom-0 right-5 h-4 w-[1px] bg-[#9CA3AF]" />
    </>
  );

  const renderPortrait = (
    imgClassName = 'h-full w-full object-cover object-top',
    imgStyle?: React.CSSProperties,
    fallbackStyle?: React.CSSProperties,
  ) => (
    <PortraitImage
      editable={editable}
      photoDataUrl={resume.personal.photoDataUrl}
      fullName={resume.personal.fullName}
      initials={getInitials()}
      accent={accent}
      imgClassName={imgClassName}
      imgStyle={imgStyle}
      fallbackStyle={fallbackStyle}
      onPhotoChange={(dataUrl) =>
        mutate((p) => ({
          ...p,
          personal: { ...p.personal, photoDataUrl: dataUrl },
          design: { ...p.design, showPhoto: true },
        }))
      }
    />
  );

  const orderedSections = resume.sections.filter((s) => s.visible && s.id !== 'personal');

  const dividerBorderStyle = (): React.CSSProperties => {
    if (resume.design.dividerStyle === 'none') return {};
    if (resume.design.dividerStyle === 'dotted') {
      return { borderBottom: `1px dotted ${accent}` };
    }
    if (resume.design.dividerStyle === 'bold') {
      return { borderBottom: `2px solid ${accent}` };
    }
    return { borderBottom: `1px solid ${accent}` };
  };

  const renderContactGrid = (
    inverted = false,
    columns: 1 | 2 = 2,
    labeled = false,
  ) => {
    const textColor = inverted ? '#E2E8F0' : '#374151';
    const labelColor = inverted ? '#FFFFFF' : '#111827';
    const iconColor = inverted ? '#FFFFFF' : accent;

    const fields: Array<{
      key: 'email' | 'phone' | 'location' | 'portfolio' | 'linkedin';
      label: string;
      icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
      value: string;
      placeholder: string;
      href?: string;
    }> = [
      {
        key: 'email',
        label: 'Email',
        icon: Mail,
        value: resume.personal.email,
        placeholder: 'email@example.com',
      },
      {
        key: 'phone',
        label: 'Phone',
        icon: Phone,
        value: resume.personal.phone,
        placeholder: '+1 (555) 000-0000',
      },
      {
        key: 'location',
        label: 'Address',
        icon: MapPin,
        value: resume.personal.location,
        placeholder: 'City, State',
      },
      {
        key: 'portfolio',
        label: 'Website',
        icon: Globe,
        value: resume.personal.portfolio,
        placeholder: 'portfolio.com',
        href: sanitizeExternalUrl(resume.personal.portfolio) || undefined,
      },
      {
        key: 'linkedin',
        label: 'LinkedIn',
        icon: Linkedin,
        value: resume.personal.linkedin,
        placeholder: 'linkedin.com/in/name',
        href: sanitizeExternalUrl(resume.personal.linkedin) || undefined,
      },
    ];

    const visibleFields = editable ? fields : fields.filter((f) => Boolean(f.value.trim()));
    if (visibleFields.length === 0) return null;

    return (
      <div
        className={
          columns === 1
            ? labeled
              ? 'flex flex-col gap-3'
              : 'flex flex-col gap-1.5'
            : 'grid grid-cols-2 gap-x-4 gap-y-1.5'
        }
        style={{ fontSize: `${baseFontPx * 0.87}px`, color: textColor }}
      >
        {visibleFields.map((f) => {
          const Icon = f.icon;
          const displayVal =
            !editable && (f.key === 'portfolio' || f.key === 'linkedin')
              ? formatDisplayUrl(f.value)
              : f.value;

          return (
            <div key={f.key} className="flex min-w-0 items-start gap-2.5">
              {showIcons && (
                <Icon
                  className="mt-[2px] h-3.5 w-3.5 shrink-0"
                  style={{ color: iconColor }}
                />
              )}
              <div className="min-w-0 flex-1">
                {labeled && (
                  <div
                    className="font-semibold leading-tight"
                    style={{ color: labelColor, fontSize: `${baseFontPx * 0.86}px` }}
                  >
                    {f.label}
                  </div>
                )}
                {editable ? (
                  <InlineText
                    editable={true}
                    multiline={false}
                    value={f.value}
                    placeholder={f.placeholder}
                    ariaLabel={f.key}
                    onChange={(val) =>
                      mutate((p) => ({
                        ...p,
                        personal: { ...p.personal, [f.key]: val },
                      }))
                    }
                    className={
                      inverted
                        ? 'text-white/90 placeholder:text-white/40 hover:bg-white/10 focus:bg-white/10'
                        : ''
                    }
                    style={{ fontSize: `${baseFontPx * 0.85}px`, color: textColor }}
                  />
                ) : f.href ? (
                  <a
                    href={f.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-words hover:underline"
                  >
                    {displayVal}
                  </a>
                ) : (
                  <span className="break-words">{displayVal}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  // Clean Section Heading matching reference designs
  const renderSectionTitle = (
    title: string,
    opts?: {
      inverted?: boolean;
      shortBar?: boolean;
      outfitHeadings?: boolean;
      accentBarColor?: string;
    },
  ) => {
    const inverted = opts?.inverted ?? false;
    const shortBar = opts?.shortBar ?? false;
    const outfitHeadings = opts?.outfitHeadings ?? false;
    const barColor = opts?.accentBarColor || (inverted ? '#FFFFFF' : accent);

    const isSerifHeading =
      activeTemplateId === 'burgundy-executive' ||
      activeTemplateId === 'sandstone-classic' ||
      activeTemplateId === 'sage-minimal';
    const isTechHeading = activeTemplateId === 'cyan-tech';

    if (shortBar) {
      return (
        <div className="mb-3">
          <h2
            className="font-extrabold tracking-wider uppercase break-words"
            style={{
              fontSize: `${Math.max(11, headingPx * 0.85)}px`,
              color: inverted ? '#FFFFFF' : '#13263E',
              fontFamily: isSerifHeading
                ? `'Playfair Display', 'Lora', Georgia, serif`
                : isTechHeading
                  ? `'IBM Plex Mono', monospace`
                  : `'Outfit', '${fontFamily}', sans-serif`,
              letterSpacing: '0.07em',
            }}
          >
            {title}
          </h2>
          <div
            className="mt-1.5 h-[2.5px] w-9"
            style={{ backgroundColor: barColor }}
          />
        </div>
      );
    }

    return (
      <div
        className="mb-2.5 pb-1"
        style={
          inverted
            ? { borderBottom: '1px solid rgba(255,255,255,0.28)' }
            : activeTemplateId === 'burgundy-executive'
              ? { borderBottom: `2px double ${accent}` }
              : outfitHeadings
                ? undefined
                : dividerBorderStyle()
        }
      >
        <h2
          className={`font-extrabold tracking-tight break-words ${
            outfitHeadings ? '' : 'tracking-wider uppercase'
          }`}
          style={{
            fontSize: `${Math.max(12, headingPx * (outfitHeadings ? 1.05 : 0.84))}px`,
            color: inverted ? '#FFFFFF' : outfitHeadings ? '#2C2D30' : accent,
            fontFamily: outfitHeadings
              ? `'Outfit', '${fontFamily}', sans-serif`
              : isSerifHeading
                ? `'Playfair Display', 'Lora', Georgia, serif`
                : isTechHeading
                  ? `'IBM Plex Mono', monospace`
                  : `'${fontFamily}', sans-serif`,
            letterSpacing: outfitHeadings ? '0.01em' : isTechHeading ? '0.09em' : '0.07em',
          }}
        >
          {title}
        </h2>
      </div>
    );
  };

  const getAllSkillsList = () => {
    const out: Array<{ group: 'technical' | 'tools' | 'soft'; index: number; label: string }> = [];
    (['technical', 'tools', 'soft'] as const).forEach((group) => {
      resume.skills[group].forEach((label, index) => {
        out.push({ group, index, label });
      });
    });
    return out;
  };

  const handleAddSkillUnified = () => {
    const raw = newSkillText.trim();
    if (!raw) return;
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    mutate((p) => {
      const seen = new Set(p.skills.technical.map((x) => x.toLowerCase()));
      const next = [...p.skills.technical];
      for (const part of parts) {
        if (!seen.has(part.toLowerCase())) {
          next.push(part);
          seen.add(part.toLowerCase());
        }
      }
      return { ...p, skills: { ...p.skills, technical: next } };
    });
    setNewSkillText('');
  };

  const renderSectionBody = (
    sec: SectionConfig,
    options?: {
      inverted?: boolean;
      hexBullets?: boolean;
      outfitHeadings?: boolean;
      timelineMode?: boolean;
      shortBar?: boolean;
      barColor?: string;
      skillsAsBars?: boolean;
      languagesAsBars?: boolean;
    },
  ) => {
    const inverted = options?.inverted ?? false;
    const hexBullets = options?.hexBullets ?? false;
    const outfitHeadings = options?.outfitHeadings ?? false;
    const timelineMode = options?.timelineMode ?? false;
    const shortBar = options?.shortBar ?? false;
    const barColor = options?.barColor || accent;
    const skillsAsBars = options?.skillsAsBars ?? false;
    const languagesAsBars = options?.languagesAsBars ?? false;

    const primaryText = inverted ? '#F8FAFC' : '#1E242C';
    const secondaryText = inverted ? '#CBD5E1' : '#4B5563';
    const mutedText = inverted ? '#CBD5E1' : '#6B7280';
    const roleAccent = inverted ? '#FDE68A' : accent;
    const inputDarkFix = inverted
      ? 'text-white placeholder:text-white/40 hover:bg-white/10 focus:bg-white/10'
      : '';

    const headingOpts = {
      inverted,
      shortBar,
      outfitHeadings,
      accentBarColor: barColor,
    };

    if (sec.id === 'summary') {
      if (!editable && !resume.summary.trim()) return null;
      return (
        <section key={sec.id} className="group/sec" style={{ marginBottom: `${sectionGapPx}px` }}>
          {renderSectionTitle(sec.title, headingOpts)}
          <InlineText
            editable={editable}
            value={resume.summary}
            placeholder="Write a 2–4 sentence professional summary..."
            onChange={(val) => mutate((p) => ({ ...p, summary: val }))}
            className={inputDarkFix}
            style={{ color: primaryText, fontSize: `${baseFontPx * 0.96}px`, lineHeight }}
          />
        </section>
      );
    }

    if (sec.id === 'experience') {
      if (!editable && resume.experience.length === 0) return null;
      return (
        <section key={sec.id} className="group/sec" style={{ marginBottom: `${sectionGapPx}px` }}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">{renderSectionTitle(sec.title, headingOpts)}</div>
            {editable && (
              <button
                type="button"
                onClick={() =>
                  mutate((p) => ({
                    ...p,
                    experience: [
                      ...p.experience,
                      {
                        id: createId('exp'),
                        company: 'Company Name',
                        role: 'Role Title',
                        location: '',
                        startDate: '2023',
                        endDate: 'Present',
                        current: true,
                        bullets: ['Describe measurable impact and achievements...'],
                      },
                    ],
                  }))
                }
                className={`no-print mt-0.5 inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold transition-opacity hover:bg-black/5 ${
                  resume.experience.length === 0
                    ? 'opacity-100'
                    : 'opacity-0 group-hover/sec:opacity-100 group-focus-within/sec:opacity-100'
                }`}
                style={{ color: roleAccent }}
              >
                <Plus className="h-3 w-3" />
                <span>Add Role</span>
              </button>
            )}
          </div>

          <div className={timelineMode ? 'space-y-4' : 'space-y-4'}>
            {resume.experience.map((exp, idx) => {
              if (timelineMode) {
                const isLast = idx === resume.experience.length - 1;
                return (
                  <div
                    key={exp.id}
                    className="group/item relative flex items-stretch gap-4 break-inside-avoid"
                  >
                    {editable && (
                      <button
                        type="button"
                        title="Remove experience"
                        onClick={() =>
                          mutate((p) => ({
                            ...p,
                            experience: p.experience.filter((it) => it.id !== exp.id),
                          }))
                        }
                        className="no-print absolute -right-4 top-0 hidden rounded p-0.5 text-red-500 hover:bg-red-50 group-hover/item:block"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {/* Left Timeline Column: Dot + Vertical Line + Role / Dates / Company */}
                    <div
                      className={`relative w-[36%] shrink-0 pl-4 ${
                        isLast ? '' : 'pb-2'
                      }`}
                    >
                      {/* Vertical timeline line */}
                      <span
                        className="absolute left-[3.5px] top-[7px] w-[1px] bg-slate-300"
                        style={{ bottom: isLast ? '4px' : '-16px' }}
                        aria-hidden="true"
                      />
                      {/* Timeline node dot */}
                      <span
                        className="absolute left-0 top-[5px] h-2 w-2 rounded-full"
                        style={{ backgroundColor: barColor }}
                        aria-hidden="true"
                      />

                      <InlineText
                        editable={editable}
                        multiline={false}
                        value={exp.role}
                        placeholder="Role Title"
                        onChange={(val) =>
                          mutate((p) => ({
                            ...p,
                            experience: p.experience.map((it) =>
                              it.id === exp.id ? { ...it, role: val } : it,
                            ),
                          }))
                        }
                        className={`font-bold ${inputDarkFix}`}
                        style={{ color: primaryText, fontSize: `${baseFontPx * 0.96}px`, lineHeight: 1.25 }}
                      />

                      <div
                        className="mt-0.5 flex items-center gap-1 font-mono-tabular"
                        style={{ color: mutedText, fontSize: `${baseFontPx * 0.84}px` }}
                      >
                        {editable ? (
                          <>
                            <InlineText
                              editable={true}
                              multiline={false}
                              value={exp.startDate}
                              placeholder="2021"
                              onChange={(val) =>
                                mutate((p) => ({
                                  ...p,
                                  experience: p.experience.map((it) =>
                                    it.id === exp.id ? { ...it, startDate: val } : it,
                                  ),
                                }))
                              }
                              className={`w-12 ${inputDarkFix}`}
                              style={{ color: mutedText, fontSize: `${baseFontPx * 0.84}px` }}
                            />
                            <span>–</span>
                            <InlineText
                              editable={true}
                              multiline={false}
                              value={exp.current ? 'Present' : exp.endDate}
                              placeholder="Present"
                              onChange={(val) =>
                                mutate((p) => ({
                                  ...p,
                                  experience: p.experience.map((it) =>
                                    it.id === exp.id
                                      ? {
                                          ...it,
                                          current: val.trim().toLowerCase() === 'present',
                                          endDate: val,
                                        }
                                      : it,
                                  ),
                                }))
                              }
                              className={`w-14 ${inputDarkFix}`}
                              style={{ color: mutedText, fontSize: `${baseFontPx * 0.84}px` }}
                            />
                          </>
                        ) : (
                          <span>
                            {[exp.startDate, exp.current ? 'Present' : exp.endDate]
                              .filter(Boolean)
                              .join(' – ')}
                          </span>
                        )}
                      </div>

                      <InlineText
                        editable={editable}
                        multiline={false}
                        value={exp.company}
                        placeholder="Company Name"
                        onChange={(val) =>
                          mutate((p) => ({
                            ...p,
                            experience: p.experience.map((it) =>
                              it.id === exp.id ? { ...it, company: val } : it,
                            ),
                          }))
                        }
                        className={`mt-0.5 font-medium ${inputDarkFix}`}
                        style={{ color: secondaryText, fontSize: `${baseFontPx * 0.88}px` }}
                      />
                    </div>

                    {/* Right Narrative / Bullets Column */}
                    <div className="min-w-0 flex-1">
                      <ul className="space-y-1">
                        {exp.bullets.map((bullet, bIdx) => {
                          if (!editable && !bullet.trim()) return null;
                          return (
                            <li
                              key={bIdx}
                              className="group/bullet flex items-start gap-1.5"
                              style={{
                                color: secondaryText,
                                fontSize: `${baseFontPx * 0.92}px`,
                                lineHeight,
                              }}
                            >
                              <span className="shrink-0 select-none" style={{ color: barColor }}>
                                {bulletGlyph}
                              </span>
                              <div className="min-w-0 flex-1">
                                <InlineText
                                  editable={editable}
                                  value={bullet}
                                  placeholder="Impact statement..."
                                  onChange={(val) =>
                                    mutate((p) => ({
                                      ...p,
                                      experience: p.experience.map((it) =>
                                        it.id === exp.id
                                          ? {
                                              ...it,
                                              bullets: it.bullets.map((b, i) =>
                                                i === bIdx ? val : b,
                                              ),
                                            }
                                          : it,
                                      ),
                                    }))
                                  }
                                  className={inputDarkFix}
                                  style={{
                                    color: secondaryText,
                                    fontSize: `${baseFontPx * 0.92}px`,
                                    lineHeight,
                                  }}
                                />
                              </div>
                              {editable && exp.bullets.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    mutate((p) => ({
                                      ...p,
                                      experience: p.experience.map((it) =>
                                        it.id === exp.id
                                          ? {
                                              ...it,
                                              bullets: it.bullets.filter((_, i) => i !== bIdx),
                                            }
                                          : it,
                                      ),
                                    }))
                                  }
                                  className="no-print hidden shrink-0 text-xs text-red-500 group-hover/bullet:inline"
                                  aria-label="Delete bullet"
                                >
                                  ×
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                      {editable && (
                        <button
                          type="button"
                          onClick={() =>
                            mutate((p) => ({
                              ...p,
                              experience: p.experience.map((it) =>
                                it.id === exp.id ? { ...it, bullets: [...it.bullets, ''] } : it,
                              ),
                            }))
                          }
                          className="no-print mt-1 inline-flex items-center gap-1 text-[10px] font-medium opacity-0 transition-opacity group-hover/item:opacity-100 group-focus-within/item:opacity-100"
                          style={{ color: barColor }}
                        >
                          <Plus className="h-3 w-3" />
                          <span>Add bullet</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              }

              // Standard Becky Lu Editorial Experience Row
              return (
                <div key={exp.id} className="group/item relative break-inside-avoid">
                  {editable && (
                    <button
                      type="button"
                      title="Remove experience"
                      onClick={() =>
                        mutate((p) => ({
                          ...p,
                          experience: p.experience.filter((it) => it.id !== exp.id),
                        }))
                      }
                      className="no-print absolute -right-4 top-0 hidden rounded p-0.5 text-red-500 hover:bg-red-50 group-hover/item:block"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}

                  <InlineText
                    editable={editable}
                    multiline={false}
                    value={exp.role}
                    placeholder="Job Role / Title"
                    onChange={(val) =>
                      mutate((p) => ({
                        ...p,
                        experience: p.experience.map((it) =>
                          it.id === exp.id ? { ...it, role: val } : it,
                        ),
                      }))
                    }
                    className={`font-bold ${inputDarkFix}`}
                    style={{
                      color: outfitHeadings ? roleAccent : primaryText,
                      fontSize: `${baseFontPx * 1.08}px`,
                    }}
                  />

                  <div className="mb-1.5 flex items-baseline gap-2">
                    <div className="min-w-0 flex-1">
                      <InlineText
                        editable={editable}
                        multiline={false}
                        value={exp.company}
                        placeholder="Company Name"
                        onChange={(val) =>
                          mutate((p) => ({
                            ...p,
                            experience: p.experience.map((it) =>
                              it.id === exp.id ? { ...it, company: val } : it,
                            ),
                          }))
                        }
                        className={`font-medium ${inputDarkFix}`}
                        style={{
                          color: outfitHeadings ? primaryText : roleAccent,
                          fontSize: `${baseFontPx * 0.96}px`,
                        }}
                      />
                    </div>
                    <div
                      className="flex shrink-0 items-baseline gap-1 font-mono-tabular"
                      style={{ color: mutedText, fontSize: `${baseFontPx * 0.86}px` }}
                    >
                      {editable ? (
                        <>
                          <InlineText
                            editable={true}
                            multiline={false}
                            value={exp.startDate}
                            placeholder="Start"
                            onChange={(val) =>
                              mutate((p) => ({
                                ...p,
                                experience: p.experience.map((it) =>
                                  it.id === exp.id ? { ...it, startDate: val } : it,
                                ),
                              }))
                            }
                            className={`w-14 text-right ${inputDarkFix}`}
                            style={{ color: mutedText, fontSize: `${baseFontPx * 0.86}px` }}
                          />
                          <span>–</span>
                          <InlineText
                            editable={true}
                            multiline={false}
                            value={exp.current ? 'Present' : exp.endDate}
                            placeholder="End"
                            onChange={(val) =>
                              mutate((p) => ({
                                ...p,
                                experience: p.experience.map((it) =>
                                  it.id === exp.id
                                    ? {
                                        ...it,
                                        current: val.trim().toLowerCase() === 'present',
                                        endDate: val,
                                      }
                                    : it,
                                ),
                              }))
                            }
                            className={`w-14 ${inputDarkFix}`}
                            style={{ color: mutedText, fontSize: `${baseFontPx * 0.86}px` }}
                          />
                        </>
                      ) : (
                        <span>
                          {[exp.startDate, exp.current ? 'Present' : exp.endDate]
                            .filter(Boolean)
                            .join(' – ')}
                        </span>
                      )}
                    </div>
                  </div>

                  <ul className="space-y-1">
                    {exp.bullets.map((bullet, bIdx) => {
                      if (!editable && !bullet.trim()) return null;
                      return (
                        <li
                          key={bIdx}
                          className="group/bullet flex items-start gap-2"
                          style={{
                            color: primaryText,
                            fontSize: `${baseFontPx * 0.96}px`,
                            lineHeight,
                          }}
                        >
                          {hexBullets ? (
                            renderHexBullet(inverted ? '#CBD5E1' : '#787A80')
                          ) : (
                            <span className="shrink-0 select-none" style={{ color: roleAccent }}>
                              {bulletGlyph}
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <InlineText
                              editable={editable}
                              value={bullet}
                              placeholder="Describe measurable impact..."
                              onChange={(val) =>
                                mutate((p) => ({
                                  ...p,
                                  experience: p.experience.map((it) =>
                                    it.id === exp.id
                                      ? {
                                          ...it,
                                          bullets: it.bullets.map((b, i) =>
                                            i === bIdx ? val : b,
                                          ),
                                        }
                                      : it,
                                  ),
                                }))
                              }
                              className={inputDarkFix}
                              style={{
                                color: primaryText,
                                fontSize: `${baseFontPx * 0.96}px`,
                                lineHeight,
                              }}
                            />
                          </div>
                          {editable && exp.bullets.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                mutate((p) => ({
                                  ...p,
                                  experience: p.experience.map((it) =>
                                    it.id === exp.id
                                      ? {
                                          ...it,
                                          bullets: it.bullets.filter((_, i) => i !== bIdx),
                                        }
                                      : it,
                                  ),
                                }))
                              }
                              className="no-print hidden shrink-0 text-xs text-red-500 group-hover/bullet:inline"
                              aria-label="Delete bullet"
                            >
                              ×
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  {editable && (
                    <button
                      type="button"
                      onClick={() =>
                        mutate((p) => ({
                          ...p,
                          experience: p.experience.map((it) =>
                            it.id === exp.id ? { ...it, bullets: [...it.bullets, ''] } : it,
                          ),
                        }))
                      }
                      className="no-print mt-1 inline-flex items-center gap-1 text-[10px] font-medium opacity-0 transition-opacity group-hover/item:opacity-100 group-focus-within/item:opacity-100"
                      style={{ color: roleAccent }}
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add bullet</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      );
    }

    if (sec.id === 'education') {
      if (!editable && resume.education.length === 0) return null;
      return (
        <section key={sec.id} className="group/sec" style={{ marginBottom: `${sectionGapPx}px` }}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">{renderSectionTitle(sec.title, headingOpts)}</div>
            {editable && (
              <button
                type="button"
                onClick={() =>
                  mutate((p) => ({
                    ...p,
                    education: [
                      ...p.education,
                      {
                        id: createId('edu'),
                        institution: 'University Name',
                        degree: 'Bachelor of Science',
                        field: 'Design / Engineering',
                        location: '',
                        startDate: '2018',
                        endDate: '2022',
                        gpa: '',
                        highlights: '',
                      },
                    ],
                  }))
                }
                className={`no-print mt-0.5 inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold transition-opacity hover:bg-black/5 ${
                  resume.education.length === 0
                    ? 'opacity-100'
                    : 'opacity-0 group-hover/sec:opacity-100 group-focus-within/sec:opacity-100'
                }`}
                style={{ color: roleAccent }}
              >
                <Plus className="h-3 w-3" />
                <span>Add</span>
              </button>
            )}
          </div>

          <div className="space-y-3">
            {resume.education.map((edu, idx) => {
              if (timelineMode) {
                const isLast = idx === resume.education.length - 1;
                return (
                  <div
                    key={edu.id}
                    className="group/edu relative flex items-stretch gap-4 break-inside-avoid"
                  >
                    {editable && (
                      <button
                        type="button"
                        onClick={() =>
                          mutate((p) => ({
                            ...p,
                            education: p.education.filter((it) => it.id !== edu.id),
                          }))
                        }
                        className="no-print absolute -right-4 top-0 hidden text-red-500 group-hover/edu:block"
                        aria-label="Remove education"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}

                    <div className={`relative w-[36%] shrink-0 pl-4 ${isLast ? '' : 'pb-1'}`}>
                      <span
                        className="absolute left-[3.5px] top-[7px] w-[1px] bg-slate-300"
                        style={{ bottom: isLast ? '4px' : '-12px' }}
                        aria-hidden="true"
                      />
                      <span
                        className="absolute left-0 top-[5px] h-2 w-2 rounded-full"
                        style={{ backgroundColor: barColor }}
                        aria-hidden="true"
                      />
                      <InlineText
                        editable={editable}
                        multiline={false}
                        value={edu.institution}
                        placeholder="University"
                        onChange={(val) =>
                          mutate((p) => ({
                            ...p,
                            education: p.education.map((it) =>
                              it.id === edu.id ? { ...it, institution: val } : it,
                            ),
                          }))
                        }
                        className={`font-bold ${inputDarkFix}`}
                        style={{ color: primaryText, fontSize: `${baseFontPx * 0.95}px` }}
                      />
                      <div
                        className="mt-0.5 flex items-center gap-1 font-mono-tabular"
                        style={{ color: mutedText, fontSize: `${baseFontPx * 0.84}px` }}
                      >
                        {editable ? (
                          <>
                            <InlineText
                              editable={true}
                              multiline={false}
                              value={edu.startDate}
                              placeholder="2015"
                              onChange={(val) =>
                                mutate((p) => ({
                                  ...p,
                                  education: p.education.map((it) =>
                                    it.id === edu.id ? { ...it, startDate: val } : it,
                                  ),
                                }))
                              }
                              className={`w-10 ${inputDarkFix}`}
                              style={{ color: mutedText, fontSize: `${baseFontPx * 0.84}px` }}
                            />
                            <span>–</span>
                            <InlineText
                              editable={true}
                              multiline={false}
                              value={edu.endDate}
                              placeholder="2019"
                              onChange={(val) =>
                                mutate((p) => ({
                                  ...p,
                                  education: p.education.map((it) =>
                                    it.id === edu.id ? { ...it, endDate: val } : it,
                                  ),
                                }))
                              }
                              className={`w-10 ${inputDarkFix}`}
                              style={{ color: mutedText, fontSize: `${baseFontPx * 0.84}px` }}
                            />
                          </>
                        ) : (
                          <span>{[edu.startDate, edu.endDate].filter(Boolean).join(' – ')}</span>
                        )}
                      </div>
                      <InlineText
                        editable={editable}
                        multiline={false}
                        value={edu.degree}
                        placeholder="Bachelor of Science"
                        onChange={(val) =>
                          mutate((p) => ({
                            ...p,
                            education: p.education.map((it) =>
                              it.id === edu.id ? { ...it, degree: val } : it,
                            ),
                          }))
                        }
                        className={inputDarkFix}
                        style={{ color: secondaryText, fontSize: `${baseFontPx * 0.88}px` }}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <InlineText
                        editable={editable}
                        multiline={false}
                        value={edu.field}
                        placeholder="Field of Study"
                        onChange={(val) =>
                          mutate((p) => ({
                            ...p,
                            education: p.education.map((it) =>
                              it.id === edu.id ? { ...it, field: val } : it,
                            ),
                          }))
                        }
                        className={`font-medium ${inputDarkFix}`}
                        style={{ color: primaryText, fontSize: `${baseFontPx * 0.92}px` }}
                      />
                      {(editable || edu.highlights.trim()) && (
                        <InlineText
                          editable={editable}
                          value={edu.highlights}
                          placeholder="Academic honors or coursework highlights..."
                          onChange={(val) =>
                            mutate((p) => ({
                              ...p,
                              education: p.education.map((it) =>
                                it.id === edu.id ? { ...it, highlights: val } : it,
                              ),
                            }))
                          }
                          className={`mt-0.5 ${inputDarkFix}`}
                          style={{
                            color: secondaryText,
                            fontSize: `${baseFontPx * 0.88}px`,
                            lineHeight,
                          }}
                        />
                      )}
                    </div>
                  </div>
                );
              }

              // Clean Compact Sidebar / Editorial Education Row (Becky Lu match)
              return (
                <div key={edu.id} className="group/edu relative break-inside-avoid">
                  {editable && (
                    <button
                      type="button"
                      onClick={() =>
                        mutate((p) => ({
                          ...p,
                          education: p.education.filter((it) => it.id !== edu.id),
                        }))
                      }
                      className="no-print absolute -right-4 top-0 hidden text-red-500 group-hover/edu:block"
                      aria-label="Remove education"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                  <div className="flex items-start gap-2">
                    {hexBullets && renderHexBullet(inverted ? '#CBD5E1' : '#787A80')}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <InlineText
                        editable={editable}
                        multiline={false}
                        value={edu.institution}
                        placeholder="University / Institution"
                        onChange={(val) =>
                          mutate((p) => ({
                            ...p,
                            education: p.education.map((it) =>
                              it.id === edu.id ? { ...it, institution: val } : it,
                            ),
                          }))
                        }
                        className={`font-bold ${inputDarkFix}`}
                        style={{ color: roleAccent, fontSize: `${baseFontPx * 0.98}px` }}
                      />
                      <InlineText
                        editable={editable}
                        multiline={false}
                        value={
                          edu.degree && edu.field
                            ? `${edu.degree} in ${edu.field}`
                            : edu.degree || edu.field
                        }
                        placeholder="Degree & Major"
                        onChange={(val) =>
                          mutate((p) => ({
                            ...p,
                            education: p.education.map((it) =>
                              it.id === edu.id ? { ...it, degree: val, field: '' } : it,
                            ),
                          }))
                        }
                        className={inputDarkFix}
                        style={{ color: primaryText, fontSize: `${baseFontPx * 0.92}px` }}
                      />
                      <div
                        className="flex items-center gap-1 font-mono-tabular"
                        style={{ color: mutedText, fontSize: `${baseFontPx * 0.84}px` }}
                      >
                        {editable ? (
                          <>
                            <InlineText
                              editable={true}
                              multiline={false}
                              value={edu.startDate}
                              placeholder="2015"
                              onChange={(val) =>
                                mutate((p) => ({
                                  ...p,
                                  education: p.education.map((it) =>
                                    it.id === edu.id ? { ...it, startDate: val } : it,
                                  ),
                                }))
                              }
                              className={`w-10 ${inputDarkFix}`}
                              style={{ color: mutedText, fontSize: `${baseFontPx * 0.84}px` }}
                            />
                            <span>–</span>
                            <InlineText
                              editable={true}
                              multiline={false}
                              value={edu.endDate}
                              placeholder="2019"
                              onChange={(val) =>
                                mutate((p) => ({
                                  ...p,
                                  education: p.education.map((it) =>
                                    it.id === edu.id ? { ...it, endDate: val } : it,
                                  ),
                                }))
                              }
                              className={`w-10 ${inputDarkFix}`}
                              style={{ color: mutedText, fontSize: `${baseFontPx * 0.84}px` }}
                            />
                          </>
                        ) : (
                          <span>{[edu.startDate, edu.endDate].filter(Boolean).join(' – ')}</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      );
    }

    if (sec.id === 'skills') {
      const skillsList = getAllSkillsList();
      if (!editable && skillsList.length === 0) return null;

      return (
        <section key={sec.id} className="group/sec" style={{ marginBottom: `${sectionGapPx}px` }}>
          {renderSectionTitle(sec.title, headingOpts)}

          {skillsAsBars ? (
            <div className="grid grid-cols-2 gap-x-8 gap-y-2.5">
              {skillsList.slice(0, 8).map((item, idx) => {
                const fillPct = Math.max(66, 94 - (idx % 4) * 8);
                return (
                  <div key={`${item.group}-${item.index}`} className="group/sk flex items-center gap-3">
                    <span
                      className="min-w-0 flex-1 truncate font-medium"
                      style={{ color: primaryText, fontSize: `${baseFontPx * 0.9}px` }}
                    >
                      {item.label}
                    </span>
                    <div className="h-2 w-24 shrink-0 overflow-hidden bg-slate-200">
                      <div
                        className="h-full"
                        style={{ width: `${fillPct}%`, backgroundColor: barColor }}
                      />
                    </div>
                    {editable && (
                      <button
                        type="button"
                        onClick={() =>
                          mutate((p) => ({
                            ...p,
                            skills: {
                              ...p.skills,
                              [item.group]: p.skills[item.group].filter((_, i) => i !== item.index),
                            },
                          }))
                        }
                        className="no-print text-xs text-red-500 opacity-0 transition-opacity group-hover/sk:opacity-100"
                        aria-label={`Remove ${item.label}`}
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <ul className="space-y-1.5">
              {skillsList.map((item) => (
                <li
                  key={`${item.group}-${item.index}`}
                  className="group/sk flex items-start gap-2"
                  style={{ color: primaryText, fontSize: `${baseFontPx * 0.93}px`, lineHeight: 1.38 }}
                >
                  {hexBullets ? (
                    renderHexBullet(inverted ? '#CBD5E1' : '#787A80')
                  ) : (
                    <span className="shrink-0" style={{ color: roleAccent }}>
                      {bulletGlyph}
                    </span>
                  )}
                  <span className="min-w-0 flex-1 break-words">{item.label}</span>
                  {editable && (
                    <button
                      type="button"
                      onClick={() =>
                        mutate((p) => ({
                          ...p,
                          skills: {
                            ...p.skills,
                            [item.group]: p.skills[item.group].filter((_, i) => i !== item.index),
                          },
                        }))
                      }
                      className="no-print shrink-0 text-xs text-red-500 opacity-0 transition-opacity group-hover/sk:opacity-100"
                      aria-label={`Remove ${item.label}`}
                    >
                      ×
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {editable && (
            <div
              className={`no-print mt-2 transition-opacity ${
                skillsList.length === 0
                  ? 'opacity-100'
                  : 'opacity-0 group-hover/sec:opacity-100 group-focus-within/sec:opacity-100'
              }`}
            >
              <input
                type="text"
                value={newSkillText}
                onChange={(e) => setNewSkillText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSkillUnified();
                  }
                }}
                placeholder="+ Type skill & press Enter..."
                className={`w-full rounded border border-dashed px-2 py-1 text-[11px] focus:outline-none ${
                  inverted
                    ? 'border-white/30 bg-white/10 text-white placeholder:text-white/50'
                    : 'border-slate-300 bg-white/70 text-slate-800 placeholder:text-slate-400'
                }`}
              />
            </div>
          )}
        </section>
      );
    }

    if (sec.id === 'projects') {
      if (!editable && resume.projects.length === 0) return null;
      return (
        <section key={sec.id} className="group/sec" style={{ marginBottom: `${sectionGapPx}px` }}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">{renderSectionTitle(sec.title, headingOpts)}</div>
            {editable && (
              <button
                type="button"
                onClick={() =>
                  mutate((p) => ({
                    ...p,
                    projects: [
                      ...p.projects,
                      {
                        id: createId('proj'),
                        name: 'Project Name',
                        role: 'Lead',
                        link: '',
                        startDate: '',
                        endDate: '',
                        technologies: [],
                        description: 'Summarize what you built and its outcome.',
                        highlights: [],
                      },
                    ],
                  }))
                }
                className={`no-print mt-0.5 inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold transition-opacity ${
                  resume.projects.length === 0
                    ? 'opacity-100'
                    : 'opacity-0 group-hover/sec:opacity-100 group-focus-within/sec:opacity-100'
                }`}
                style={{ color: roleAccent }}
              >
                <Plus className="h-3 w-3" />
                <span>Add</span>
              </button>
            )}
          </div>
          <div className="space-y-3">
            {resume.projects.map((proj) => (
              <div key={proj.id} className="group/proj relative break-inside-avoid">
                {editable && (
                  <button
                    type="button"
                    onClick={() =>
                      mutate((p) => ({
                        ...p,
                        projects: p.projects.filter((it) => it.id !== proj.id),
                      }))
                    }
                    className="no-print absolute -right-4 top-0 hidden text-red-500 group-hover/proj:block"
                    aria-label="Remove project"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <InlineText
                      editable={editable}
                      multiline={false}
                      value={proj.name}
                      placeholder="Project Name"
                      onChange={(val) =>
                        mutate((p) => ({
                          ...p,
                          projects: p.projects.map((it) =>
                            it.id === proj.id ? { ...it, name: val } : it,
                          ),
                        }))
                      }
                      className={`font-bold ${inputDarkFix}`}
                      style={{ color: primaryText, fontSize: `${baseFontPx * 1.01}px` }}
                    />
                  </div>
                  {(proj.technologies.length > 0 || proj.role) && (
                    <span className="shrink-0" style={{ color: roleAccent, fontSize: `${baseFontPx * 0.86}px` }}>
                      {[proj.role, proj.technologies.slice(0, 3).join(' · ')].filter(Boolean).join(' · ')}
                    </span>
                  )}
                </div>
                <InlineText
                  editable={editable}
                  value={proj.description}
                  placeholder="Project summary..."
                  onChange={(val) =>
                    mutate((p) => ({
                      ...p,
                      projects: p.projects.map((it) =>
                        it.id === proj.id ? { ...it, description: val } : it,
                      ),
                    }))
                  }
                  className={inputDarkFix}
                  style={{ color: secondaryText, fontSize: `${baseFontPx * 0.94}px`, lineHeight }}
                />
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (sec.id === 'certifications') {
      if (!editable && resume.certifications.length === 0) return null;
      return (
        <section key={sec.id} className="group/sec" style={{ marginBottom: `${sectionGapPx}px` }}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">{renderSectionTitle(sec.title, headingOpts)}</div>
            {editable && (
              <button
                type="button"
                onClick={() =>
                  mutate((p) => ({
                    ...p,
                    certifications: [
                      ...p.certifications,
                      {
                        id: createId('cert'),
                        name: 'Certification Name',
                        issuer: 'Issuer',
                        date: '2024',
                        credentialId: '',
                        url: '',
                      },
                    ],
                  }))
                }
                className={`no-print mt-0.5 inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold transition-opacity ${
                  resume.certifications.length === 0
                    ? 'opacity-100'
                    : 'opacity-0 group-hover/sec:opacity-100 group-focus-within/sec:opacity-100'
                }`}
                style={{ color: roleAccent }}
              >
                <Plus className="h-3 w-3" />
                <span>Add</span>
              </button>
            )}
          </div>
          <div className="space-y-1.5">
            {resume.certifications.map((cert) => (
              <div key={cert.id} className="group/cert relative flex items-baseline justify-between gap-2 break-inside-avoid">
                <div className="min-w-0 flex-1">
                  <InlineText
                    editable={editable}
                    multiline={false}
                    value={cert.name}
                    placeholder="Certification"
                    onChange={(val) =>
                      mutate((p) => ({
                        ...p,
                        certifications: p.certifications.map((c) =>
                          c.id === cert.id ? { ...c, name: val } : c,
                        ),
                      }))
                    }
                    className={`font-semibold ${inputDarkFix}`}
                    style={{ color: primaryText, fontSize: `${baseFontPx * 0.93}px` }}
                  />
                  {(editable || cert.issuer) && (
                    <InlineText
                      editable={editable}
                      multiline={false}
                      value={cert.issuer}
                      placeholder="Issuing Org"
                      onChange={(val) =>
                        mutate((p) => ({
                          ...p,
                          certifications: p.certifications.map((c) =>
                            c.id === cert.id ? { ...c, issuer: val } : c,
                          ),
                        }))
                      }
                      className={inputDarkFix}
                      style={{ color: secondaryText, fontSize: `${baseFontPx * 0.87}px` }}
                    />
                  )}
                </div>
                {cert.date && (
                  <span
                    className="shrink-0 font-mono-tabular"
                    style={{ color: mutedText, fontSize: `${baseFontPx * 0.83}px` }}
                  >
                    {cert.date}
                  </span>
                )}
                {editable && (
                  <button
                    type="button"
                    onClick={() =>
                      mutate((p) => ({
                        ...p,
                        certifications: p.certifications.filter((c) => c.id !== cert.id),
                      }))
                    }
                    className="no-print hidden text-red-500 group-hover/cert:inline"
                    aria-label="Remove certification"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (sec.id === 'languages') {
      if (!editable && resume.languages.length === 0) return null;
      return (
        <section key={sec.id} className="group/sec" style={{ marginBottom: `${sectionGapPx}px` }}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">{renderSectionTitle(sec.title, headingOpts)}</div>
            {editable && (
              <button
                type="button"
                onClick={() =>
                  mutate((p) => ({
                    ...p,
                    languages: [
                      ...p.languages,
                      { id: createId('lang'), name: 'Language', proficiency: 'Professional' },
                    ],
                  }))
                }
                className={`no-print mt-0.5 inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold transition-opacity ${
                  resume.languages.length === 0
                    ? 'opacity-100'
                    : 'opacity-0 group-hover/sec:opacity-100 group-focus-within/sec:opacity-100'
                }`}
                style={{ color: roleAccent }}
              >
                <Plus className="h-3 w-3" />
                <span>Add</span>
              </button>
            )}
          </div>

          {languagesAsBars ? (
            <div className="space-y-2.5">
              {resume.languages.map((lang) => {
                const pct = PROFICIENCY_PERCENT[lang.proficiency] || 75;
                return (
                  <div key={lang.id} className="group/lang flex items-center gap-3">
                    <div className="w-20 shrink-0">
                      {editable ? (
                        <InlineText
                          editable={true}
                          multiline={false}
                          value={lang.name}
                          placeholder="Language"
                          onChange={(val) =>
                            mutate((p) => ({
                              ...p,
                              languages: p.languages.map((l) =>
                                l.id === lang.id ? { ...l, name: val } : l,
                              ),
                            }))
                          }
                          className={`font-medium ${inputDarkFix}`}
                          style={{ color: primaryText, fontSize: `${baseFontPx * 0.9}px` }}
                        />
                      ) : (
                        <span
                          className="font-medium"
                          style={{ color: primaryText, fontSize: `${baseFontPx * 0.9}px` }}
                        >
                          {lang.name}
                        </span>
                      )}
                    </div>
                    <div
                      className={`h-2 flex-1 overflow-hidden ${
                        inverted ? 'bg-white/20' : 'bg-slate-200'
                      }`}
                    >
                      <div
                        className="h-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: inverted ? '#FFFFFF' : barColor,
                        }}
                      />
                    </div>
                    {editable && (
                      <button
                        type="button"
                        onClick={() =>
                          mutate((p) => ({
                            ...p,
                            languages: p.languages.filter((l) => l.id !== lang.id),
                          }))
                        }
                        className="no-print hidden text-xs text-red-400 group-hover/lang:inline"
                        aria-label="Remove language"
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div
              className="flex flex-wrap gap-x-4 gap-y-1.5"
              style={{ color: primaryText, fontSize: `${baseFontPx * 0.92}px` }}
            >
              {resume.languages.map((lang) => (
                <div key={lang.id} className="group/lang inline-flex items-center gap-1">
                  {editable ? (
                    <>
                      <InlineText
                        editable={true}
                        multiline={false}
                        value={lang.name}
                        placeholder="Language"
                        onChange={(val) =>
                          mutate((p) => ({
                            ...p,
                            languages: p.languages.map((l) =>
                              l.id === lang.id ? { ...l, name: val } : l,
                            ),
                          }))
                        }
                        className={`w-20 font-semibold ${inputDarkFix}`}
                        style={{ color: primaryText, fontSize: `${baseFontPx * 0.92}px` }}
                      />
                      <span style={{ color: secondaryText }}>({lang.proficiency})</span>
                      <button
                        type="button"
                        onClick={() =>
                          mutate((p) => ({
                            ...p,
                            languages: p.languages.filter((l) => l.id !== lang.id),
                          }))
                        }
                        className="no-print hidden text-xs text-red-500 group-hover/lang:inline"
                      >
                        ×
                      </button>
                    </>
                  ) : (
                    <span>
                      <strong className="font-semibold">{lang.name}</strong>
                      <span style={{ color: secondaryText }}> ({lang.proficiency})</span>
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      );
    }

    if (sec.id === 'achievements') {
      if (!editable && resume.achievements.length === 0) return null;
      return (
        <section key={sec.id} className="group/sec" style={{ marginBottom: `${sectionGapPx}px` }}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">{renderSectionTitle(sec.title, headingOpts)}</div>
            {editable && (
              <button
                type="button"
                onClick={() =>
                  mutate((p) => ({
                    ...p,
                    achievements: [
                      ...p.achievements,
                      {
                        id: createId('ach'),
                        title: 'Award or Milestone',
                        issuer: 'Organization',
                        date: '2024',
                        description: 'Brief significance...',
                      },
                    ],
                  }))
                }
                className={`no-print mt-0.5 inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold transition-opacity ${
                  resume.achievements.length === 0
                    ? 'opacity-100'
                    : 'opacity-0 group-hover/sec:opacity-100 group-focus-within/sec:opacity-100'
                }`}
                style={{ color: roleAccent }}
              >
                <Plus className="h-3 w-3" />
                <span>Add</span>
              </button>
            )}
          </div>
          <div className="space-y-2.5">
            {resume.achievements.map((ach) => (
              <div key={ach.id} className="group/ach relative break-inside-avoid">
                {editable && (
                  <button
                    type="button"
                    onClick={() =>
                      mutate((p) => ({
                        ...p,
                        achievements: p.achievements.filter((a) => a.id !== ach.id),
                      }))
                    }
                    className="no-print absolute -right-4 top-0 hidden text-red-500 group-hover/ach:block"
                    aria-label="Remove achievement"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <InlineText
                      editable={editable}
                      multiline={false}
                      value={ach.title}
                      placeholder="Achievement Title"
                      onChange={(val) =>
                        mutate((p) => ({
                          ...p,
                          achievements: p.achievements.map((a) =>
                            a.id === ach.id ? { ...a, title: val } : a,
                          ),
                        }))
                      }
                      className={`font-semibold ${inputDarkFix}`}
                      style={{ color: roleAccent, fontSize: `${baseFontPx * 0.96}px` }}
                    />
                  </div>
                  {ach.date && (
                    <span
                      className="shrink-0 font-mono-tabular"
                      style={{ color: mutedText, fontSize: `${baseFontPx * 0.84}px` }}
                    >
                      {ach.date}
                    </span>
                  )}
                </div>
                <InlineText
                  editable={editable}
                  value={ach.description}
                  placeholder="Details..."
                  onChange={(val) =>
                    mutate((p) => ({
                      ...p,
                      achievements: p.achievements.map((a) =>
                        a.id === ach.id ? { ...a, description: val } : a,
                      ),
                    }))
                  }
                  className={inputDarkFix}
                  style={{ color: secondaryText, fontSize: `${baseFontPx * 0.91}px`, lineHeight }}
                />
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (sec.id.startsWith('custom:')) {
      const cid = sec.id.replace('custom:', '');
      const custom = resume.customSections.find((c) => c.id === cid);
      if (!custom || (!editable && custom.items.length === 0)) return null;
      return (
        <section key={sec.id} className="group/sec" style={{ marginBottom: `${sectionGapPx}px` }}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              {renderSectionTitle(sec.title || custom.title, headingOpts)}
            </div>
            {editable && (
              <button
                type="button"
                onClick={() =>
                  mutate((p) => ({
                    ...p,
                    customSections: p.customSections.map((c) =>
                      c.id === cid
                        ? {
                            ...c,
                            items: [
                              ...c.items,
                              {
                                id: createId('citem'),
                                heading: 'Entry Title',
                                subheading: '',
                                date: '',
                                description: 'Details...',
                                bullets: [],
                              },
                            ],
                          }
                        : c,
                    ),
                  }))
                }
                className={`no-print mt-0.5 inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold transition-opacity ${
                  custom.items.length === 0
                    ? 'opacity-100'
                    : 'opacity-0 group-hover/sec:opacity-100 group-focus-within/sec:opacity-100'
                }`}
                style={{ color: roleAccent }}
              >
                <Plus className="h-3 w-3" />
                <span>Add</span>
              </button>
            )}
          </div>
          <div className="space-y-2.5">
            {custom.items.map((item) => (
              <div key={item.id} className="break-inside-avoid">
                <InlineText
                  editable={editable}
                  multiline={false}
                  value={item.heading}
                  placeholder="Heading"
                  onChange={(val) =>
                    mutate((p) => ({
                      ...p,
                      customSections: p.customSections.map((c) =>
                        c.id === cid
                          ? {
                              ...c,
                              items: c.items.map((it) =>
                                it.id === item.id ? { ...it, heading: val } : it,
                              ),
                            }
                          : c,
                      ),
                    }))
                  }
                  className={`font-semibold ${inputDarkFix}`}
                  style={{ color: primaryText, fontSize: `${baseFontPx * 0.98}px` }}
                />
                <InlineText
                  editable={editable}
                  value={item.description}
                  placeholder="Description..."
                  onChange={(val) =>
                    mutate((p) => ({
                      ...p,
                      customSections: p.customSections.map((c) =>
                        c.id === cid
                          ? {
                              ...c,
                              items: c.items.map((it) =>
                                it.id === item.id ? { ...it, description: val } : it,
                              ),
                            }
                          : c,
                      ),
                    }))
                  }
                  className={inputDarkFix}
                  style={{ color: secondaryText, fontSize: `${baseFontPx * 0.92}px`, lineHeight }}
                />
              </div>
            ))}
          </div>
        </section>
      );
    }

    return null;
  };

  const renderIdentityFields = (opts: {
    inverted?: boolean;
    scriptRole?: boolean;
    uppercaseName?: boolean;
    uppercaseRole?: boolean;
    roleFirst?: boolean;
    centered?: boolean;
    nameScale?: number;
    roleColor?: string;
  }) => {
    const inverted = opts.inverted ?? false;
    const roleColor = opts.roleColor || (inverted ? '#E2E8F0' : accent);
    const nameColor = inverted ? '#FFFFFF' : '#1E242C';
    const alignClass = opts.centered ? 'text-center' : 'text-left';
    const inputDarkFix = inverted
      ? 'text-white placeholder:text-white/40 hover:bg-white/10 focus:bg-white/10'
      : '';
    const roleFirst = opts.roleFirst ?? true;

    const roleEl = (editable || resume.personal.jobTitle) && (
      <InlineText
        editable={editable}
        multiline={false}
        value={resume.personal.jobTitle}
        placeholder={opts.uppercaseRole ? 'YOUR JOB TITLE' : 'Your Job Title'}
        onChange={(val) =>
          mutate((p) => ({ ...p, personal: { ...p.personal, jobTitle: val } }))
        }
        className={`${opts.uppercaseRole ? 'tracking-[0.14em] uppercase font-medium' : 'font-bold leading-tight'} ${alignClass} ${inputDarkFix}`}
        style={{
          fontFamily: opts.scriptRole
            ? `'Caveat', cursive`
            : `'${fontFamily}', sans-serif`,
          color: roleColor,
          fontSize: `${baseFontPx * (opts.scriptRole ? 2.15 : opts.uppercaseRole ? 0.96 : 1.15)}px`,
        }}
      />
    );

    const nameEl = (
      <InlineText
        editable={editable}
        multiline={true}
        value={resume.personal.fullName}
        placeholder="YOUR FULL NAME"
        onChange={(val) =>
          mutate((p) => ({ ...p, personal: { ...p.personal, fullName: val } }))
        }
        className={`font-extrabold tracking-tight ${
          opts.uppercaseName ? 'uppercase' : ''
        } ${alignClass} ${inputDarkFix}`}
        style={{
          fontFamily: `'Outfit', '${fontFamily}', sans-serif`,
          color: nameColor,
          fontSize: `${baseFontPx * (opts.nameScale ?? 2.35)}px`,
          lineHeight: 1.06,
        }}
      />
    );

    return (
      <div className={`min-w-0 space-y-1 ${alignClass}`}>
        {roleFirst ? (
          <>
            {roleEl}
            {nameEl}
          </>
        ) : (
          <>
            {nameEl}
            {roleEl}
          </>
        )}
      </div>
    );
  };

  const renderEditorialFooterBand = () => {
    const items = resume.achievements.slice(0, 2);
    if (items.length === 0) return null;
    const bandTitle = (
      resume.sections.find((s) => s.id === 'achievements')?.title || 'ACHIEVEMENTS'
    ).toUpperCase();

    return (
      <div
        className="border-t border-[#C8C5BD]"
        style={{ padding: `18px ${paddingPx}px ${Math.round(paddingPx * 0.72)}px ${paddingPx}px` }}
      >
        <div className="grid grid-cols-12 items-start gap-6">
          <div className="col-span-4 min-w-0">
            <h2
              className="font-extrabold tracking-wide text-[#2C2D30] break-words"
              style={{
                fontSize: `${baseFontPx * 1.3}px`,
                fontFamily: `'Outfit', '${fontFamily}', sans-serif`,
              }}
            >
              {bandTitle}
            </h2>
          </div>
          <div className="col-span-8 grid grid-cols-2 gap-5">
            {items.map((item) => (
              <div key={item.id} className="min-w-0 space-y-0.5 break-inside-avoid">
                <div
                  className="font-bold break-words"
                  style={{ color: accent, fontSize: `${baseFontPx * 1.02}px` }}
                >
                  {item.title}
                </div>
                <div
                  className="font-medium text-[#2C2D30] break-words"
                  style={{ fontSize: `${baseFontPx * 0.87}px` }}
                >
                  {[item.issuer, item.date].filter(Boolean).join(' · ')}
                </div>
                {item.description && (
                  <p
                    className="text-[#4B5563] break-words"
                    style={{ fontSize: `${baseFontPx * 0.85}px`, lineHeight: 1.38 }}
                  >
                    {item.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  // Shared Henry Madison Dark-Sidebar + Vertical Timeline Architecture
  const renderExecutiveSidebarTimeline = (sidebarBg: string, barColor: string, portraitShape: 'full' | 'rounded' | 'square') => {
    const sidebarItems = orderedSections.filter(
      (s) => s.id === 'languages' || s.id === 'certifications',
    );
    const mainRightItems = orderedSections.filter(
      (s) => s.id !== 'languages' && s.id !== 'certifications' && s.id !== 'skills',
    );
    const skillsSec = orderedSections.find((s) => s.id === 'skills');

    return (
      <div
        className="grid min-h-full grid-cols-12 items-stretch bg-white"
        style={{ minHeight: `${pageHeightPx}px` }}
      >
        {/* Left Dark Sidebar */}
        <aside
          className="col-span-4 min-w-0 flex flex-col text-white"
          style={{ backgroundColor: sidebarBg }}
        >
          {showPhoto && (
            <div className={portraitShape === 'full' ? 'w-full' : 'px-6 pt-7'}>
              <div
                className={
                  portraitShape === 'full'
                    ? 'h-[248px] w-full overflow-hidden bg-slate-200'
                    : portraitShape === 'rounded'
                      ? 'mx-auto h-44 w-44 overflow-hidden rounded-2xl border-2 border-white/25 shadow-lg'
                      : 'mx-auto h-44 w-44 overflow-hidden rounded-md border-2'
                }
                style={portraitShape === 'square' ? { borderColor: barColor } : undefined}
              >
                {renderPortrait('h-full w-full object-cover object-top', undefined, {
                  fontSize: '36px',
                })}
              </div>
            </div>
          )}

          <div
            className="flex-1"
            style={{ padding: `${Math.round(paddingPx * 0.7)}px ${Math.round(paddingPx * 0.65)}px` }}
          >
            <div className="mb-5">
              {renderIdentityFields({
                inverted: true,
                roleFirst: false,
                uppercaseRole: true,
                nameScale: 2.15,
                roleColor: '#E2E8F0',
              })}
              <div className="mt-3.5 h-[2px] w-11 bg-white/75" />
            </div>

            <div className="mb-6">
              {renderSectionTitle('CONTACT', { inverted: true, shortBar: true, accentBarColor: '#FFFFFF' })}
              {renderContactGrid(true, 1, true)}
            </div>

            {sidebarItems.map((sec) =>
              renderSectionBody(sec, {
                inverted: true,
                shortBar: true,
                barColor: '#FFFFFF',
                languagesAsBars: true,
              }),
            )}
          </div>
        </aside>

        {/* Right White Main Column with Vertical Timeline */}
        <main
          className="col-span-8 min-w-0 bg-white"
          style={{ padding: `${paddingPx}px ${Math.round(paddingPx * 0.9)}px` }}
        >
          {mainRightItems.map((sec) =>
            renderSectionBody(sec, {
              timelineMode: true,
              shortBar: true,
              barColor,
            }),
          )}

          {skillsSec &&
            renderSectionBody(skillsSec, {
              shortBar: true,
              barColor,
              skillsAsBars: true,
            })}
        </main>
      </div>
    );
  };

  const renderContentLayout = () => {
    const leftSections = orderedSections.filter((s) => SIDEBAR_SECTIONS.has(s.id));
    const rightSections = orderedSections.filter((s) => !SIDEBAR_SECTIONS.has(s.id));

    // 1. Studio Gold Editorial (Exact Becky Lu reference layout)
    if (activeTemplateId === 'editorial-portrait') {
      const rightMain = rightSections.filter((s) => s.id !== 'summary');
      const leftMain = leftSections.filter((s) => s.id !== 'achievements');

      return (
        <div
          className="relative flex min-h-full flex-col bg-[#F3F2EE]"
          style={{ minHeight: `${pageHeightPx}px` }}
        >
          {renderCropMarks()}

          <div
            className="grid grid-cols-12 items-stretch border-b border-[#D5D2CA] bg-[#FAFAF8]"
            style={{ padding: `${Math.round(paddingPx * 0.78)}px ${paddingPx}px 0 ${paddingPx}px` }}
          >
            <div className="col-span-7 min-w-0 pb-6 pr-5">
              {renderIdentityFields({
                scriptRole: true,
                uppercaseName: true,
                nameScale: 2.85,
              })}

              <div className="my-3 h-[5px] w-14" style={{ backgroundColor: accent }} />

              {(editable || resume.summary.trim()) && (
                <div className="mb-4">
                  <InlineText
                    editable={editable}
                    value={resume.summary}
                    placeholder="Summarize your creative or professional profile..."
                    onChange={(val) => mutate((p) => ({ ...p, summary: val }))}
                    style={{
                      color: '#2C2D30',
                      fontSize: `${baseFontPx * 0.94}px`,
                      lineHeight: Math.max(1.42, lineHeight),
                    }}
                  />
                </div>
              )}

              <div>
                <h2
                  className="mb-1.5 font-bold"
                  style={{ color: accent, fontSize: `${baseFontPx * 1.1}px` }}
                >
                  Contact
                </h2>
                {renderContactGrid(false, 2)}
              </div>
            </div>

            <div className="col-span-5 flex items-end justify-end pt-2">
              {showPhoto && (
                <div
                  className="relative flex min-h-[250px] w-full max-w-[270px] items-end justify-center overflow-hidden"
                  style={{
                    backgroundColor: accent,
                    borderTopLeftRadius: '140px',
                    borderTopRightRadius: '18px',
                  }}
                >
                  <div className="h-[264px] w-[93%] overflow-hidden rounded-tl-[130px]">
                    {renderPortrait(
                      'h-full w-full object-cover object-top',
                      undefined,
                      { fontSize: '34px' },
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div
            className="grid flex-1 grid-cols-12 items-stretch gap-7"
            style={{ padding: `${Math.round(paddingPx * 0.72)}px ${paddingPx}px` }}
          >
            <aside className="col-span-5 min-w-0 border-r border-dashed border-[#B5B2A8] pr-6">
              {leftMain.map((sec) =>
                renderSectionBody(sec, { hexBullets: true, outfitHeadings: true }),
              )}
            </aside>
            <main className="col-span-7 min-w-0">
              {rightMain.map((sec) =>
                renderSectionBody(sec, { hexBullets: true, outfitHeadings: true }),
              )}
            </main>
          </div>

          {renderEditorialFooterBand()}
        </div>
      );
    }

    // 2. Navy Executive Timeline (Exact Henry Madison reference layout)
    if (activeTemplateId === 'indigo-split') {
      return renderExecutiveSidebarTimeline(accent, accent, 'full');
    }

    // 3. Obsidian Noir Timeline (Henry Madison layout in sleek charcoal + gold)
    if (activeTemplateId === 'charcoal-grid') {
      const goldAccent = accent === '#181E29' || accent === '#1F2937' ? '#D4A843' : accent;
      return renderExecutiveSidebarTimeline('#181E29', goldAccent, 'full');
    }

    // 4. Ocean Teal Sidebar (Henry Madison layout in ocean teal with rounded portrait)
    if (activeTemplateId === 'teal-horizon') {
      return renderExecutiveSidebarTimeline(accent, accent, 'rounded');
    }

    // 5. Cyan Technical Sidebar (Henry Madison layout in dark slate + cyan)
    if (activeTemplateId === 'cyan-tech') {
      return renderExecutiveSidebarTimeline('#0F172A', accent, 'square');
    }

    // 6. Emerald Arch Editorial (Warm stone sidebar with arched portrait + crisp timeline)
    if (activeTemplateId === 'studio-arch') {
      return (
        <div
          className="relative grid min-h-full grid-cols-12 items-stretch bg-white"
          style={{ minHeight: `${pageHeightPx}px` }}
        >
          {renderCropMarks()}
          <aside
            className="col-span-4 min-w-0 border-r border-[#E4E0D8] bg-[#F4F2ED]"
            style={{ padding: `${paddingPx}px ${Math.round(paddingPx * 0.65)}px` }}
          >
            {showPhoto && (
              <div className="mb-5 flex justify-center">
                <div
                  className="h-[184px] w-[152px] overflow-hidden p-1.5"
                  style={{
                    borderTopLeftRadius: '9999px',
                    borderTopRightRadius: '9999px',
                    borderBottomLeftRadius: '14px',
                    borderBottomRightRadius: '14px',
                    border: `2px solid ${accent}`,
                    backgroundColor: `${accent}18`,
                  }}
                >
                  {renderPortrait(
                    'h-full w-full rounded-t-full rounded-b-[10px] object-cover object-top',
                    undefined,
                    { fontSize: '30px' },
                  )}
                </div>
              </div>
            )}

            <div className="mb-5 border-b border-dashed border-[#C7C2B8] pb-4">
              {renderIdentityFields({
                scriptRole: true,
                uppercaseName: true,
                centered: true,
                nameScale: 1.85,
              })}
              <div className="mt-3">{renderContactGrid(false, 1)}</div>
            </div>

            {leftSections.map((sec) =>
              renderSectionBody(sec, { hexBullets: true, outfitHeadings: true, languagesAsBars: true }),
            )}
          </aside>

          <main
            className="col-span-8 min-w-0 bg-white"
            style={{ padding: `${paddingPx}px ${Math.round(paddingPx * 0.85)}px` }}
          >
            {rightSections.map((sec) =>
              renderSectionBody(sec, { timelineMode: true, shortBar: true, barColor: accent }),
            )}
          </main>
        </div>
      );
    }

    // 7. Terracotta Broadsheet (Becky Lu editorial masthead + circular portrait)
    if (activeTemplateId === 'atelier-magazine') {
      const leftBody = leftSections.filter((s) => s.id !== 'achievements');
      const rightBody = rightSections.filter((s) => s.id !== 'summary');

      return (
        <div
          className="relative flex min-h-full flex-col bg-[#FAF8F5]"
          style={{ minHeight: `${pageHeightPx}px` }}
        >
          {renderCropMarks()}
          <header
            className="grid grid-cols-12 items-end gap-6 border-b-2"
            style={{
              borderColor: accent,
              padding: `${paddingPx}px ${paddingPx}px 18px ${paddingPx}px`,
            }}
          >
            <div className="col-span-7 min-w-0">
              {renderIdentityFields({
                scriptRole: true,
                uppercaseName: true,
                nameScale: 2.6,
              })}
            </div>
            <div className="col-span-5 min-w-0">{renderContactGrid(false, 1)}</div>
          </header>

          {(editable || resume.summary.trim()) && (
            <div
              className="flex items-center gap-6 border-b border-[#E5E2DC]"
              style={{ backgroundColor: `${accent}12`, padding: `18px ${paddingPx}px` }}
            >
              {showPhoto && (
                <div
                  className="h-24 w-24 shrink-0 overflow-hidden rounded-full border-2"
                  style={{ borderColor: accent }}
                >
                  {renderPortrait('h-full w-full object-cover object-top', undefined, { fontSize: '24px' })}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <InlineText
                  editable={editable}
                  value={resume.summary}
                  placeholder="Write your executive or creative bio..."
                  onChange={(val) => mutate((p) => ({ ...p, summary: val }))}
                  style={{ color: '#272A2E', fontSize: `${baseFontPx * 0.96}px`, lineHeight }}
                />
              </div>
            </div>
          )}

          <div
            className="grid flex-1 grid-cols-12 items-stretch gap-7"
            style={{ padding: `${Math.round(paddingPx * 0.75)}px ${paddingPx}px` }}
          >
            <aside className="col-span-5 min-w-0 border-r border-dashed border-[#C7C2B8] pr-5">
              {leftBody.map((sec) =>
                renderSectionBody(sec, { hexBullets: true, outfitHeadings: true }),
              )}
            </aside>
            <main className="col-span-7 min-w-0">
              {rightBody.map((sec) =>
                renderSectionBody(sec, { hexBullets: true, outfitHeadings: true }),
              )}
            </main>
          </div>

          {renderEditorialFooterBand()}
        </div>
      );
    }

    // 8. Slate Studio Grid (Two-tone hero with offset framed portrait + timeline right column)
    if (activeTemplateId === 'creative-folio') {
      const rightBody = rightSections.filter((s) => s.id !== 'summary');
      return (
        <div
          className="relative flex min-h-full flex-col bg-white"
          style={{ minHeight: `${pageHeightPx}px` }}
        >
          {renderCropMarks()}
          <div className="grid grid-cols-12 items-stretch border-b border-slate-200">
            <div
              className="col-span-7 min-w-0 flex flex-col justify-center"
              style={{
                padding: `${Math.round(paddingPx * 0.85)}px ${paddingPx * 0.65}px ${Math.round(paddingPx * 0.7)}px ${paddingPx}px`,
              }}
            >
              <div className="pl-4" style={{ borderLeft: `4px solid ${accent}` }}>
                {renderIdentityFields({
                  scriptRole: true,
                  uppercaseName: true,
                  nameScale: 2.5,
                })}
              </div>
              {(editable || resume.summary.trim()) && (
                <div className="mt-3.5">
                  <InlineText
                    editable={editable}
                    value={resume.summary}
                    placeholder="Introduce your background and focus..."
                    onChange={(val) => mutate((p) => ({ ...p, summary: val }))}
                    style={{ color: '#374151', fontSize: `${baseFontPx * 0.94}px`, lineHeight }}
                  />
                </div>
              )}
              <div className="mt-4">{renderContactGrid(false, 2)}</div>
            </div>

            <div className="col-span-5 flex items-center justify-center bg-[#181E29] p-6">
              {showPhoto && (
                <div className="relative">
                  <div
                    className="absolute -bottom-2.5 -right-2.5 h-full w-full rounded-xl"
                    style={{ backgroundColor: accent }}
                  />
                  <div className="relative z-10 h-48 w-44 overflow-hidden rounded-xl shadow-lg">
                    {renderPortrait('h-full w-full object-cover object-top', undefined, { fontSize: '34px' })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div
            className="grid flex-1 grid-cols-12 items-stretch gap-7 bg-[#FAFBFD]"
            style={{ padding: `${Math.round(paddingPx * 0.75)}px ${paddingPx}px` }}
          >
            <aside className="col-span-4 min-w-0 border-r border-dashed border-slate-300 pr-5">
              {leftSections.map((sec) =>
                renderSectionBody(sec, { hexBullets: true, shortBar: true, barColor: accent }),
              )}
            </aside>
            <main className="col-span-8 min-w-0">
              {rightBody.map((sec) =>
                renderSectionBody(sec, { timelineMode: true, shortBar: true, barColor: accent }),
              )}
            </main>
          </div>
        </div>
      );
    }

    // 9. Crimson Editorial (Bold left edge stripe + pill portrait + dotted 2-col body)
    if (activeTemplateId === 'coral-spotlight') {
      return (
        <div
          className="relative flex min-h-full flex-col bg-white"
          style={{ minHeight: `${pageHeightPx}px`, borderLeft: `10px solid ${accent}` }}
        >
          <header
            className="flex items-center justify-between gap-6 border-b border-slate-200"
            style={{ padding: `${Math.round(paddingPx * 0.82)}px ${paddingPx}px 20px ${paddingPx}px` }}
          >
            <div className="min-w-0 flex-1">
              {renderIdentityFields({ scriptRole: true, uppercaseName: true, nameScale: 2.55 })}
              <div className="mt-3">{renderContactGrid(false, 2)}</div>
            </div>
            {showPhoto && (
              <div
                className="h-32 w-24 shrink-0 overflow-hidden rounded-full border-2 shadow-sm"
                style={{ borderColor: accent }}
              >
                {renderPortrait('h-full w-full object-cover object-top', undefined, { fontSize: '26px' })}
              </div>
            )}
          </header>

          <div
            className="grid flex-1 grid-cols-12 items-stretch gap-7"
            style={{ padding: `${Math.round(paddingPx * 0.8)}px ${paddingPx}px` }}
          >
            <aside className="col-span-4 min-w-0 border-r border-dashed border-slate-300 pr-5">
              {leftSections.map((s) =>
                renderSectionBody(s, { hexBullets: true, shortBar: true, barColor: accent }),
              )}
            </aside>
            <main className="col-span-8 min-w-0">
              {rightSections.map((s) =>
                renderSectionBody(s, { timelineMode: true, shortBar: true, barColor: accent }),
              )}
            </main>
          </div>
        </div>
      );
    }

    // 10. Royal Cobalt Banner (Header band + vertical timeline body)
    if (activeTemplateId === 'cobalt-ribbon') {
      return (
        <div className="flex min-h-full flex-col bg-white" style={{ minHeight: `${pageHeightPx}px` }}>
          <header
            className="flex items-center gap-6"
            style={{
              backgroundColor: accent,
              padding: `${Math.round(paddingPx * 0.8)}px ${paddingPx}px`,
            }}
          >
            {showPhoto && (
              <div className="h-28 w-28 shrink-0 overflow-hidden rounded-full border-4 border-white shadow-lg">
                {renderPortrait('h-full w-full object-cover object-top', undefined, { fontSize: '30px' })}
              </div>
            )}
            <div className="min-w-0 flex-1">
              {renderIdentityFields({
                inverted: true,
                roleFirst: false,
                uppercaseRole: true,
                nameScale: 2.35,
              })}
              <div className="mt-3">{renderContactGrid(true, 2)}</div>
            </div>
          </header>

          <div
            className="grid flex-1 grid-cols-12 items-stretch gap-7"
            style={{ padding: `${Math.round(paddingPx * 0.85)}px ${paddingPx}px` }}
          >
            <aside className="col-span-4 min-w-0 border-r border-slate-200 pr-5">
              {leftSections.map((s) =>
                renderSectionBody(s, { shortBar: true, barColor: accent, languagesAsBars: true }),
              )}
            </aside>
            <main className="col-span-8 min-w-0">
              {rightSections.map((s) =>
                renderSectionBody(s, { timelineMode: true, shortBar: true, barColor: accent }),
              )}
            </main>
          </div>
        </div>
      );
    }

    // 11. Burgundy Executive (Serif double-rule header + framed portrait + timeline body)
    if (activeTemplateId === 'burgundy-executive') {
      return (
        <div
          className="flex min-h-full flex-col bg-[#FFFDFB]"
          style={{ minHeight: `${pageHeightPx}px`, padding: `${paddingPx}px` }}
        >
          <header
            className="mb-6 flex items-center justify-between gap-6 pb-5"
            style={{ borderBottom: `3px double ${accent}` }}
          >
            <div className="min-w-0 flex-1">
              {renderIdentityFields({ roleFirst: false, nameScale: 2.3 })}
              <div className="mt-3">{renderContactGrid(false, 2)}</div>
            </div>
            {showPhoto && (
              <div
                className="h-28 w-24 shrink-0 overflow-hidden rounded-md border-2 p-1"
                style={{ borderColor: accent }}
              >
                {renderPortrait('h-full w-full rounded-sm object-cover object-top', undefined, { fontSize: '26px' })}
              </div>
            )}
          </header>

          <div className="grid flex-1 grid-cols-12 items-stretch gap-7">
            <aside className="col-span-4 min-w-0 border-r border-stone-200 pr-5">
              {leftSections.map((s) =>
                renderSectionBody(s, { shortBar: true, barColor: accent }),
              )}
            </aside>
            <main className="col-span-8 min-w-0">
              {rightSections.map((s) =>
                renderSectionBody(s, { timelineMode: true, shortBar: true, barColor: accent }),
              )}
            </main>
          </div>
        </div>
      );
    }

    // 12. Plum Studio Card (Tinted plum header card + oval portrait + timeline & skill bars)
    if (activeTemplateId === 'plum-gallery') {
      return (
        <div
          className="flex min-h-full flex-col bg-white"
          style={{ minHeight: `${pageHeightPx}px`, padding: `${paddingPx}px` }}
        >
          <header
            className="mb-6 flex items-center gap-6 rounded-2xl p-6"
            style={{ backgroundColor: `${accent}12`, border: `1px solid ${accent}30` }}
          >
            {showPhoto && (
              <div
                className="h-28 w-24 shrink-0 overflow-hidden rounded-full border-2"
                style={{ borderColor: accent }}
              >
                {renderPortrait('h-full w-full object-cover object-top', undefined, { fontSize: '26px' })}
              </div>
            )}
            <div className="min-w-0 flex-1">
              {renderIdentityFields({ roleFirst: false, nameScale: 2.25 })}
              <div className="mt-3">{renderContactGrid(false, 2)}</div>
            </div>
          </header>

          <div className="grid flex-1 grid-cols-12 items-stretch gap-7">
            <aside className="col-span-4 min-w-0 border-r border-slate-200 pr-5">
              {leftSections.map((s) =>
                renderSectionBody(s, { shortBar: true, barColor: accent, languagesAsBars: true }),
              )}
            </aside>
            <main className="col-span-8 min-w-0">
              {rightSections.map((s) =>
                renderSectionBody(s, { timelineMode: true, shortBar: true, barColor: accent }),
              )}
            </main>
          </div>
        </div>
      );
    }

    // 13. Sage Arched Minimal (Airy Scandinavian layout + top-left arched portrait + timeline rail)
    if (activeTemplateId === 'sage-minimal') {
      return (
        <div
          className="flex min-h-full flex-col bg-[#FCFCFA]"
          style={{ minHeight: `${pageHeightPx}px`, padding: `${paddingPx}px` }}
        >
          <header className="mb-6 flex items-center gap-6 border-b border-slate-200 pb-6">
            {showPhoto && (
              <div
                className="h-28 w-24 shrink-0 overflow-hidden rounded-t-full rounded-b-lg border"
                style={{ borderColor: accent }}
              >
                {renderPortrait('h-full w-full object-cover object-top', undefined, { fontSize: '26px' })}
              </div>
            )}
            <div className="min-w-0 flex-1">
              {renderIdentityFields({ roleFirst: false, nameScale: 2.2 })}
              <div className="mt-3">{renderContactGrid(false, 2)}</div>
            </div>
          </header>

          <div className="grid flex-1 grid-cols-12 items-stretch gap-7">
            <aside className="col-span-4 min-w-0 border-r border-slate-200 pr-5">
              {leftSections.map((s) =>
                renderSectionBody(s, { shortBar: true, barColor: accent }),
              )}
            </aside>
            <main className="col-span-8 min-w-0">
              {rightSections.map((s) =>
                renderSectionBody(s, { timelineMode: true, shortBar: true, barColor: accent }),
              )}
            </main>
          </div>
        </div>
      );
    }

    // 14. Sandstone Classic (Warm centered serif header + circular portrait + clean 2-col timeline)
    return (
      <div className="flex min-h-full flex-col bg-[#FFFDF9]" style={{ minHeight: `${pageHeightPx}px` }}>
        <header
          className="flex flex-col items-center text-center"
          style={{
            backgroundColor: `${accent}16`,
            borderBottom: `2px solid ${accent}`,
            padding: `${Math.round(paddingPx * 0.8)}px ${paddingPx}px`,
          }}
        >
          {showPhoto && (
            <div
              className="mb-3 h-24 w-24 overflow-hidden rounded-full border-2 shadow"
              style={{ borderColor: accent }}
            >
              {renderPortrait('h-full w-full object-cover object-top', undefined, { fontSize: '26px' })}
            </div>
          )}
          {renderIdentityFields({ centered: true, roleFirst: false, nameScale: 2.25 })}
          <div className="mt-3 w-full max-w-[540px]">{renderContactGrid(false, 2)}</div>
        </header>

        <div
          className="grid flex-1 grid-cols-12 items-stretch gap-7"
          style={{ padding: `${Math.round(paddingPx * 0.85)}px ${paddingPx}px` }}
        >
          <aside className="col-span-4 min-w-0 border-r border-stone-200 pr-5">
            {leftSections.map((s) =>
              renderSectionBody(s, { shortBar: true, barColor: accent }),
            )}
          </aside>
          <main className="col-span-8 min-w-0">
            {rightSections.map((s) =>
              renderSectionBody(s, { timelineMode: true, shortBar: true, barColor: accent }),
            )}
          </main>
        </div>
      </div>
    );
  };

  // Single-column user override still remains cleanly aligned if selected in DesignPanel
  const renderSingleColumnOverride = () => (
    <div
      className="flex min-h-full flex-col bg-white"
      style={{ minHeight: `${pageHeightPx}px`, padding: `${paddingPx}px` }}
    >
      <header
        className="mb-6 flex items-center justify-between gap-6 pb-5"
        style={{ borderBottom: `2px solid ${accent}` }}
      >
        <div className="min-w-0 flex-1">
          {renderIdentityFields({ roleFirst: false, nameScale: 2.3 })}
          <div className="mt-3">{renderContactGrid(false, 2)}</div>
        </div>
        {showPhoto && (
          <div
            className="h-28 w-24 shrink-0 overflow-hidden rounded-lg border-2"
            style={{ borderColor: accent }}
          >
            {renderPortrait('h-full w-full object-cover object-top', undefined, { fontSize: '26px' })}
          </div>
        )}
      </header>
      <div className="flex-1">
        {orderedSections.map((sec) =>
          renderSectionBody(sec, { timelineMode: true, shortBar: true, barColor: accent }),
        )}
      </div>
    </div>
  );

  return (
    <div
      className="relative origin-top-left"
      style={{
        width: `${pageWidthPx * scale}px`,
        height: `${contentHeightPx * scale}px`,
        minHeight: `${pageHeightPx * scale}px`,
      }}
    >
      <div
        id={printId}
        ref={containerRef}
        className="relative bg-white text-[#111827] shadow-2xl"
        style={{
          width: `${pageWidthPx}px`,
          minHeight: `${pageHeightPx}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          fontFamily: `'${fontFamily}', system-ui, sans-serif`,
          fontWeight: Number(resume.design.fontWeight),
        }}
      >
        {effectiveLayout === 'single' ? renderSingleColumnOverride() : renderContentLayout()}

        {showPageGuides &&
          Array.from({ length: pageCount }).map((_, idx) => {
            const pageNum = idx + 1;
            const bottomY = pageNum * pageHeightPx;
            return (
              <React.Fragment key={pageNum}>
                {pageNum < pageCount && (
                  <div
                    className="no-print pointer-events-none absolute inset-x-0 z-20 flex items-center justify-between border-t border-dashed border-[#D4A843]/80 bg-[#D4A843]/10 px-3 py-0.5 text-[10px] font-medium text-[#9A6F1C]"
                    style={{ top: `${bottomY - 1}px` }}
                  >
                    <span>Page {pageNum} End</span>
                    <span>Page {pageNum + 1} Start</span>
                  </div>
                )}
                <div
                  className="no-print pointer-events-none absolute right-4 z-10 font-mono-tabular text-[10px] text-slate-400"
                  style={{ top: `${bottomY - 22}px` }}
                >
                  Page {pageNum} of {pageCount}
                </div>
              </React.Fragment>
            );
          })}
      </div>
    </div>
  );
}
