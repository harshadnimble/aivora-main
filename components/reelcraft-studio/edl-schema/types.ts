import {
  EDL_SCHEMA_VERSION,
  PRESET_VERSION,
  type AspectRatioPreset,
  type FilterPresetId,
  type KenBurnsPreset,
  type OverlayFontFamily,
  type TextAnimationPreset,
  type TransitionType,
} from './presets';

export interface TransitionConfig {
  type: TransitionType;
  duration_sec: number;
}

export interface ColorAdjust {
  brightness: number;
  contrast: number;
  saturation: number;
}

export interface EDLClip {
  id: string;
  asset_id: string;
  start_trim: number;
  end_trim: number;
  speed: number;
  position_in_timeline: number;
  volume: number;
  muted: boolean;
  transition_in: TransitionConfig;
  transition_out: TransitionConfig;
  filter_preset: FilterPresetId;
  color_adjust: ColorAdjust;
  ken_burns: KenBurnsPreset;
  speed_curve?: string;
  backdrop_id?: string;
  mirror_x?: boolean;
  vignette?: number;
}

export interface EDLOverlay {
  id: string;
  type: 'text' | 'sticker';
  content: string;
  start_time: number;
  end_time: number;
  position: {
    x: number;
    y: number;
    scale: number;
    rotation: number;
  };
  style: {
    font_family: OverlayFontFamily;
    font_size: number;
    color: string;
    background_color: string;
    align: 'left' | 'center' | 'right';
    highlight_color?: string;
    karaoke?: boolean;
  };
  animation_preset: TextAnimationPreset;
}

export interface EDLAudioTrack {
  id: string;
  asset_id: string;
  start_time: number;
  trim_start: number;
  trim_end: number;
  volume: number;
  duck_under_original: boolean;
  beat_markers: number[];
}

export interface EDLCanvas {
  aspect_ratio: AspectRatioPreset;
  width: number;
  height: number;
  fps: 24 | 30 | 60;
  background_color: string;
}

export interface DrawingStroke {
  id: string;
  color: string;
  width: number;
  glow?: boolean;
  points: Array<{ x: number; y: number }>;
}

export interface EDLDocument {
  schema_version: typeof EDL_SCHEMA_VERSION;
  preset_version: typeof PRESET_VERSION;
  canvas: EDLCanvas;
  clips: EDLClip[];
  overlays: EDLOverlay[];
  audio_tracks: EDLAudioTrack[];
  drawing_strokes?: DrawingStroke[];
}

export type AssetType = 'video' | 'image' | 'audio';

export interface MediaAsset {
  id: string;
  project_id: string;
  name: string;
  type: AssetType;
  mime_type: string;
  storage_key: string;
  url: string;
  thumbnail_url: string | null;
  duration_sec: number;
  width: number;
  height: number;
  size_bytes: number;
  status: 'pending' | 'ready' | 'failed';
  peaks?: number[];
  beat_markers?: number[];
  created_at: string;
}

export interface ProjectRecord {
  id: string;
  user_id: string;
  title: string;
  aspect_ratio: '9:16' | '1:1' | '16:9';
  duration_sec: number;
  status: 'draft' | 'rendering' | 'exported';
  created_at: string;
  updated_at: string;
}

export interface TemplateRecord {
  id: string;
  name: string;
  category: string;
  description: string;
  clip_slots: number;
  duration_sec: number;
  bpm: number;
  preview_thumbnail_url: string;
  accent_color: string;
  beat_markers_json: number[];
  edl_skeleton_json: {
    aspect_ratio: '9:16' | '1:1' | '16:9';
    clips: Array<{
      duration_sec: number;
      speed: number;
      filter_preset: EDLClip['filter_preset'];
      transition_in: EDLClip['transition_in'];
      ken_burns: EDLClip['ken_burns'];
    }>;
    overlays: Array<{
      content: string;
      start_time: number;
      end_time: number;
      y: number;
      font_family: EDLOverlay['style']['font_family'];
      font_size: number;
      animation_preset: EDLOverlay['animation_preset'];
    }>;
  };
}

export type RenderResolution = '720p' | '1080p';
export type RenderStatus = 'queued' | 'processing' | 'completed' | 'failed';

export interface RenderJobRecord {
  id: string;
  project_id: string;
  project_title: string;
  status: RenderStatus;
  progress_pct: number;
  resolution: RenderResolution;
  aspect_ratio: '9:16' | '1:1' | '16:9';
  duration_sec: number;
  output_key: string | null;
  download_url: string | null;
  file_size_bytes: number | null;
  stage_label: string;
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface EDLDiffEntry {
  label: string;
  before: EDLDocument;
  after: EDLDocument;
  timestamp: number;
}
