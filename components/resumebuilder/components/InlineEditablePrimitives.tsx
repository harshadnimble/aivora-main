import React, { useLayoutEffect, useRef } from 'react';
import { Camera } from 'lucide-react';

interface InlineTextProps {
  editable?: boolean;
  value: string;
  onChange?: (val: string) => void;
  placeholder?: string;
  className?: string;
  style?: React.CSSProperties;
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'div';
  multiline?: boolean;
  ariaLabel?: string;
}

export function InlineText({
  editable = false,
  value,
  onChange,
  placeholder = 'Click to edit...',
  className = '',
  style,
  as = 'span',
  multiline = true,
  ariaLabel,
}: InlineTextProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  const syncHeight = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = '0px';
    const nextH = el.scrollHeight;
    if (nextH > 0) {
      el.style.height = `${nextH}px`;
    }
  };

  useLayoutEffect(() => {
    syncHeight();
  }, [value, style?.fontSize, style?.lineHeight, style?.fontFamily, editable]);

  useLayoutEffect(() => {
    if (!editable || !ref.current) return;
    const obs = new ResizeObserver(syncHeight);
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, [editable]);

  if (!editable) {
    const Tag = as;
    return (
      <Tag className={`break-words whitespace-pre-wrap ${className}`} style={style}>
        {value || ''}
      </Tag>
    );
  }

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      aria-label={ariaLabel || placeholder}
      placeholder={placeholder}
      autoComplete="off"
      spellCheck={true}
      onChange={(e) => {
        const next = multiline ? e.target.value : e.target.value.replace(/\r?\n/g, ' ');
        onChange?.(next);
      }}
      onKeyDown={(e) => {
        if (!multiline && e.key === 'Enter') {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      className={`m-0 block w-full min-w-0 resize-none overflow-hidden rounded-[2px] border border-transparent bg-transparent p-0 align-top outline-none transition-colors hover:bg-black/[0.035] focus:border-[#D4A843]/70 focus:bg-black/[0.045] ${className}`}
      style={{
        ...style,
        wordBreak: 'break-word',
        overflowWrap: 'anywhere',
      }}
    />
  );
}

interface PortraitUploadProps {
  editable?: boolean;
  photoDataUrl: string;
  fullName: string;
  initials: string;
  accent: string;
  imgClassName?: string;
  imgStyle?: React.CSSProperties;
  fallbackClassName?: string;
  fallbackStyle?: React.CSSProperties;
  onPhotoChange?: (dataUrl: string) => void;
}

export function PortraitImage({
  editable = false,
  photoDataUrl,
  fullName,
  initials,
  accent,
  imgClassName = 'h-full w-full object-cover object-top',
  imgStyle,
  fallbackClassName = 'flex h-full w-full items-center justify-center font-bold text-white',
  fallbackStyle,
  onPhotoChange,
}: PortraitUploadProps) {
  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/') || file.size > 3 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onPhotoChange?.(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const inner = photoDataUrl ? (
    <img
      src={photoDataUrl}
      alt={fullName || 'Profile'}
      referrerPolicy="no-referrer"
      className={imgClassName}
      style={imgStyle}
    />
  ) : (
    <div
      className={fallbackClassName}
      style={{
        backgroundColor: accent,
        fontFamily: `'Outfit', sans-serif`,
        ...fallbackStyle,
      }}
    >
      {initials}
    </div>
  );

  if (!editable) return inner;

  return (
    <label className="group relative block h-full w-full cursor-pointer">
      {inner}
      <span className="no-print pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/55 text-[11px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
        <Camera className="h-4 w-4 text-[#D4A843]" />
        <span>Change Photo</span>
      </span>
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleFile}
        className="hidden"
      />
    </label>
  );
}
