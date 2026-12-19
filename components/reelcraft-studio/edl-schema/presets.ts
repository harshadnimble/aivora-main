/**
 * Shared, versioned presets and easing curves imported by BOTH the client-side
 * preview compositor and the server-side FFmpeg render worker to guarantee
 * preview/export parity.
 */

export const EDL_SCHEMA_VERSION = '1.0.0' as const;
export const PRESET_VERSION = '2026.1' as const;

export type AspectRatioPreset = '9:16' | '1:1' | '16:9';
export type FilterPresetId =
  | 'none'
  | 'portra'
  | 'teal_orange'
  | 'noir'
  | 'moody_night'
  | 'vivid'
  | 'vintage_fade';
export type TransitionType = 'none' | 'fade' | 'slideleft' | 'zoomin' | 'glitch' | 'whippan';
export type TextAnimationPreset = 'none' | 'pop' | 'typewriter' | 'bounce' | 'fade';
export type OverlayFontFamily = 'sans' | 'serif' | 'mono';
export type KenBurnsPreset = 'none' | 'zoom_in' | 'zoom_out' | 'pan_up' | 'pan_left';

export interface AspectRatioSpec {
  id: AspectRatioPreset;
  label: string;
  description: string;
  baseWidth: number;
  baseHeight: number;
  width720: number;
  height720: number;
  width1080: number;
  height1080: number;
}

export const ASPECT_RATIO_SPECS: Record<AspectRatioPreset, AspectRatioSpec> = {
  '9:16': {
    id: '9:16',
    label: '9:16 Reels',
    description: 'Reels / Shorts / TikTok',
    baseWidth: 1080,
    baseHeight: 1920,
    width720: 720,
    height720: 1280,
    width1080: 1080,
    height1080: 1920,
  },
  '1:1': {
    id: '1:1',
    label: '1:1 Feed',
    description: 'Square Feed Post',
    baseWidth: 1080,
    baseHeight: 1080,
    width720: 720,
    height720: 720,
    width1080: 1080,
    height1080: 1080,
  },
  '16:9': {
    id: '16:9',
    label: '16:9 Wide',
    description: 'Landscape / YouTube',
    baseWidth: 1920,
    baseHeight: 1080,
    width720: 1280,
    height720: 720,
    width1080: 1920,
    height1080: 1080,
  },
};

export interface FilterPresetSpec {
  id: FilterPresetId;
  label: string;
  brightness: number; // FFmpeg eq brightness (-1..1), CSS approx 1 + brightness
  contrast: number; // FFmpeg eq contrast (0.5..2), CSS contrast()
  saturation: number; // FFmpeg eq saturation (0..2.5), CSS saturate()
  sepia: number; // CSS preview helper (0..1)
  hueRotateDeg: number; // CSS preview helper
  colorBalance?: {
    rm: number;
    gm: number;
    bm: number;
  };
  tintOverlay?: string; // Subtle rgba tint for parity
  swatch: string;
}

export const FILTER_PRESETS: Record<FilterPresetId, FilterPresetSpec> = {
  none: {
    id: 'none',
    label: 'Original',
    brightness: 0,
    contrast: 1,
    saturation: 1,
    sepia: 0,
    hueRotateDeg: 0,
    swatch: 'linear-gradient(135deg, #272b35 0%, #525969 100%)',
  },
  portra: {
    id: 'portra',
    label: 'Portra Warm',
    brightness: 0.04,
    contrast: 1.06,
    saturation: 1.08,
    sepia: 0.14,
    hueRotateDeg: -4,
    colorBalance: { rm: 0.07, gm: 0.02, bm: -0.05 },
    tintOverlay: 'rgba(255, 198, 148, 0.09)',
    swatch: 'linear-gradient(135deg, #d89b6a 0%, #7d5846 100%)',
  },
  teal_orange: {
    id: 'teal_orange',
    label: 'Cinema T&O',
    brightness: -0.02,
    contrast: 1.18,
    saturation: 1.15,
    sepia: 0,
    hueRotateDeg: -8,
    colorBalance: { rm: 0.06, gm: -0.02, bm: 0.08 },
    tintOverlay: 'rgba(18, 92, 114, 0.11)',
    swatch: 'linear-gradient(135deg, #1b7288 0%, #e07b42 100%)',
  },
  noir: {
    id: 'noir',
    label: 'Mono Noir',
    brightness: -0.03,
    contrast: 1.32,
    saturation: 0,
    sepia: 0,
    hueRotateDeg: 0,
    swatch: 'linear-gradient(135deg, #111317 0%, #9ca3af 100%)',
  },
  moody_night: {
    id: 'moody_night',
    label: 'Night Fade',
    brightness: -0.06,
    contrast: 1.14,
    saturation: 0.88,
    sepia: 0.06,
    hueRotateDeg: 8,
    colorBalance: { rm: -0.04, gm: 0.01, bm: 0.09 },
    tintOverlay: 'rgba(24, 34, 62, 0.14)',
    swatch: 'linear-gradient(135deg, #1f2d4c 0%, #c86d3b 100%)',
  },
  vivid: {
    id: 'vivid',
    label: 'Vivid Punch',
    brightness: 0.03,
    contrast: 1.16,
    saturation: 1.42,
    sepia: 0,
    hueRotateDeg: 0,
    swatch: 'linear-gradient(135deg, #ff5c38 0%, #f59e0b 100%)',
  },
  vintage_fade: {
    id: 'vintage_fade',
    label: 'Film Fade',
    brightness: 0.05,
    contrast: 0.9,
    saturation: 0.78,
    sepia: 0.28,
    hueRotateDeg: -6,
    colorBalance: { rm: 0.08, gm: 0.04, bm: -0.04 },
    tintOverlay: 'rgba(218, 185, 140, 0.12)',
    swatch: 'linear-gradient(135deg, #b89f7d 0%, #4e453a 100%)',
  },
};

export interface TransitionSpec {
  id: TransitionType;
  label: string;
  ffmpegXfade: string | null;
  defaultDuration: number;
}

export const TRANSITION_SPECS: Record<TransitionType, TransitionSpec> = {
  none: { id: 'none', label: 'Cut', ffmpegXfade: null, defaultDuration: 0 },
  fade: { id: 'fade', label: 'Fade', ffmpegXfade: 'fade', defaultDuration: 0.45 },
  slideleft: { id: 'slideleft', label: 'Slide', ffmpegXfade: 'slideleft', defaultDuration: 0.4 },
  zoomin: { id: 'zoomin', label: 'Zoom', ffmpegXfade: 'circleopen', defaultDuration: 0.4 },
  glitch: { id: 'glitch', label: 'Glitch', ffmpegXfade: 'pixelize', defaultDuration: 0.35 },
  whippan: { id: 'whippan', label: 'Whip Pan', ffmpegXfade: 'smoothright', defaultDuration: 0.32 },
};

export const FONT_FAMILY_CSS: Record<OverlayFontFamily, string> = {
  sans: '"Plus Jakarta Sans", system-ui, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: '"JetBrains Mono", ui-monospace, monospace',
};

export const FONT_FAMILY_LABEL: Record<OverlayFontFamily, string> = {
  sans: 'Jakarta Sans',
  serif: 'Editorial Serif',
  mono: 'JetBrains Mono',
};

export const STICKER_PRESETS = [
  '🔥',
  '✨',
  '🎬',
  '📍',
  '⚡',
  '🎵',
  '💯',
  '☀️',
  '☕',
  '🌃',
  '🏃',
  '❤️',
];

/**
 * Shared animation math evaluated deterministically for overlay frame timing.
 * Used in client canvas preview and mirrored in FFmpeg drawtext expressions.
 */
export interface OverlayAnimState {
  opacity: number;
  scale: number;
  offsetY: number;
  visibleChars: number;
}

export function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

export function easeOutBack(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

export function evaluateOverlayAnimation(
  preset: TextAnimationPreset,
  elapsedSec: number,
  totalDurationSec: number,
  textLength: number
): OverlayAnimState {
  const enterDur = Math.min(0.45, Math.max(0.18, totalDurationSec * 0.25));
  const exitDur = Math.min(0.28, Math.max(0.12, totalDurationSec * 0.15));
  const remaining = totalDurationSec - elapsedSec;

  const exitFactor = remaining < exitDur ? easeOutCubic(remaining / exitDur) : 1;

  switch (preset) {
    case 'pop': {
      const p = Math.min(1, elapsedSec / enterDur);
      return {
        opacity: Math.min(1, p * 2.2) * exitFactor,
        scale: 0.65 + 0.35 * easeOutBack(p),
        offsetY: 0,
        visibleChars: textLength,
      };
    }
    case 'bounce': {
      const p = Math.min(1, elapsedSec / (enterDur * 1.15));
      const bounce = p < 1 ? Math.abs(Math.sin(p * Math.PI * 2.2)) * (1 - p) * 28 : 0;
      return {
        opacity: Math.min(1, p * 2.5) * exitFactor,
        scale: 0.92 + 0.08 * easeOutCubic(p),
        offsetY: -bounce,
        visibleChars: textLength,
      };
    }
    case 'typewriter': {
      const typeDur = Math.min(1.3, Math.max(0.4, totalDurationSec * 0.55));
      const chars = Math.max(1, Math.ceil(Math.min(1, elapsedSec / typeDur) * textLength));
      return {
        opacity: exitFactor,
        scale: 1,
        offsetY: 0,
        visibleChars: chars,
      };
    }
    case 'fade': {
      const p = Math.min(1, elapsedSec / enterDur);
      return {
        opacity: easeOutCubic(p) * exitFactor,
        scale: 1,
        offsetY: (1 - easeOutCubic(p)) * 12,
        visibleChars: textLength,
      };
    }
    case 'none':
    default:
      return { opacity: 1, scale: 1, offsetY: 0, visibleChars: textLength };
  }
}

export function buildCssFilterString(
  filterPreset: FilterPresetId,
  adjust: { brightness: number; contrast: number; saturation: number }
): string {
  const preset = FILTER_PRESETS[filterPreset] ?? FILTER_PRESETS.none;
  const b = Math.max(0.2, Math.min(2.0, 1 + preset.brightness + adjust.brightness));
  const c = Math.max(0.3, Math.min(2.5, preset.contrast * adjust.contrast));
  const s = Math.max(0, Math.min(3.0, preset.saturation * adjust.saturation));
  const parts = [`brightness(${b.toFixed(3)})`, `contrast(${c.toFixed(3)})`, `saturate(${s.toFixed(3)})`];
  if (preset.sepia > 0) parts.push(`sepia(${preset.sepia.toFixed(3)})`);
  if (preset.hueRotateDeg !== 0) parts.push(`hue-rotate(${preset.hueRotateDeg}deg)`);
  return parts.join(' ');
}

export type SpeedCurveId = 'normal' | 'montage' | 'hero' | 'bullet' | 'jump_cut' | 'flash_in';

export interface SpeedCurvePreset {
  id: SpeedCurveId;
  label: string;
  avgSpeed: number;
  points: number[]; // Normalized curve preview (0.2..1.0 height)
}

export const SPEED_CURVE_PRESETS: SpeedCurvePreset[] = [
  { id: 'normal', label: 'Normal', avgSpeed: 1.0, points: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5] },
  { id: 'montage', label: 'Montage', avgSpeed: 1.25, points: [0.9, 0.85, 0.3, 0.25, 0.85, 0.9] },
  { id: 'hero', label: 'Hero', avgSpeed: 0.75, points: [0.95, 0.3, 0.2, 0.2, 0.35, 0.9] },
  { id: 'bullet', label: 'Bullet', avgSpeed: 0.65, points: [0.85, 0.7, 0.18, 0.18, 0.65, 0.9] },
  { id: 'jump_cut', label: 'Jump', avgSpeed: 1.6, points: [0.3, 0.95, 0.35, 0.95, 0.35, 0.9] },
  { id: 'flash_in', label: 'Flash In', avgSpeed: 1.4, points: [0.95, 0.92, 0.75, 0.5, 0.35, 0.3] },
];

export type CaptionStyleId = 'karaoke' | 'bold_pop' | 'clean_box' | 'minimal' | 'neon_glow';

export interface CaptionStyleSpec {
  id: CaptionStyleId;
  label: string;
  font_family: OverlayFontFamily;
  color: string;
  highlight_color: string;
  background_color: string;
  animation_preset: TextAnimationPreset;
}

export const CAPTION_STYLE_PRESETS: CaptionStyleSpec[] = [
  {
    id: 'karaoke',
    label: 'Karaoke',
    font_family: 'sans',
    color: '#FFFFFF',
    highlight_color: '#FF5C38',
    background_color: 'rgba(0,0,0,0.68)',
    animation_preset: 'pop',
  },
  {
    id: 'bold_pop',
    label: 'Bold Pop',
    font_family: 'sans',
    color: '#FFFFFF',
    highlight_color: '#F5C451',
    background_color: 'transparent',
    animation_preset: 'bounce',
  },
  {
    id: 'clean_box',
    label: 'Clean Card',
    font_family: 'sans',
    color: '#0B0C0F',
    highlight_color: '#FF5C38',
    background_color: '#FFFFFF',
    animation_preset: 'fade',
  },
  {
    id: 'minimal',
    label: 'Editorial',
    font_family: 'serif',
    color: '#F8F9FA',
    highlight_color: '#F5C451',
    background_color: 'rgba(0,0,0,0.42)',
    animation_preset: 'fade',
  },
  {
    id: 'neon_glow',
    label: 'Typewriter',
    font_family: 'mono',
    color: '#FFFFFF',
    highlight_color: '#38BDF8',
    background_color: 'rgba(11,12,15,0.82)',
    animation_preset: 'typewriter',
  },
];

export interface BackdropPreset {
  id: string;
  label: string;
  cssBackground: string;
  scale: number; // Slight punch-in card look when backdrop active
  radiusPx: number;
}

export const BACKDROP_PRESETS: BackdropPreset[] = [
  { id: 'none', label: 'Full Frame', cssBackground: '#000000', scale: 1, radiusPx: 0 },
  { id: 'blur_matte', label: 'Soft Frame', cssBackground: 'radial-gradient(circle at 50% 30%, #2B303C 0%, #090A0D 85%)', scale: 0.9, radiusPx: 18 },
  { id: 'sunset_studio', label: 'Warm Dusk', cssBackground: 'linear-gradient(160deg, #3D1F1B 0%, #141016 55%, #090A0D 100%)', scale: 0.88, radiusPx: 18 },
  { id: 'slate_blue', label: 'Blue Hour', cssBackground: 'linear-gradient(160deg, #16283D 0%, #0F141D 60%, #08090C 100%)', scale: 0.88, radiusPx: 18 },
  { id: 'paper_white', label: 'Editorial', cssBackground: 'linear-gradient(180deg, #E6E8EC 0%, #CBD0D8 100%)', scale: 0.88, radiusPx: 18 },
];

