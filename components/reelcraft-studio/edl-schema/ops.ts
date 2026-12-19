import { ASPECT_RATIO_SPECS, EDL_SCHEMA_VERSION, PRESET_VERSION, type AspectRatioPreset } from './presets';
import type { EDLClip, EDLDocument, EDLOverlay, TemplateRecord } from './types';

export function getClipDuration(clip: EDLClip): number {
  const sourceDur = Math.max(0.1, clip.end_trim - clip.start_trim);
  return Number((sourceDur / Math.max(0.3, Math.min(3.0, clip.speed))).toFixed(3));
}

/**
 * Recomputes contiguous `position_in_timeline` accounting for clip order,
 * playback speed, and overlapping transition durations.
 */
export function normalizeTimelinePositions(edl: EDLDocument): EDLDocument {
  let cursor = 0;
  const clips = edl.clips.map((clip, idx) => {
    const dur = getClipDuration(clip);
    const transDur =
      idx > 0 && clip.transition_in.type !== 'none'
        ? Math.min(clip.transition_in.duration_sec, dur * 0.45, 1.2)
        : 0;
    const pos = Math.max(0, Number((cursor - transDur).toFixed(3)));
    cursor = Number((pos + dur).toFixed(3));
    return {
      ...clip,
      position_in_timeline: pos,
    };
  });
  return { ...edl, clips };
}

export function getTimelineDuration(edl: EDLDocument): number {
  if (edl.clips.length === 0) return 0;
  let maxEnd = 0;
  for (const clip of edl.clips) {
    const end = clip.position_in_timeline + getClipDuration(clip);
    if (end > maxEnd) maxEnd = end;
  }
  return Number(maxEnd.toFixed(3));
}

export function createEmptyEDL(aspectRatio: AspectRatioPreset = '9:16'): EDLDocument {
  const spec = ASPECT_RATIO_SPECS[aspectRatio];
  return {
    schema_version: EDL_SCHEMA_VERSION,
    preset_version: PRESET_VERSION,
    canvas: {
      aspect_ratio: aspectRatio,
      width: spec.baseWidth,
      height: spec.baseHeight,
      fps: 30,
      background_color: '#0b0c0f',
    },
    clips: [],
    overlays: [],
    audio_tracks: [],
  };
}

export function splitClipAtTime(edl: EDLDocument, clipId: string, timeSec: number): EDLDocument | null {
  const idx = edl.clips.findIndex((c) => c.id === clipId);
  if (idx === -1) return null;
  const clip = edl.clips[idx];
  const clipDur = getClipDuration(clip);
  const localOffset = timeSec - clip.position_in_timeline;
  if (localOffset <= 0.25 || localOffset >= clipDur - 0.25) return null;

  const sourceSplitPoint = Number((clip.start_trim + localOffset * clip.speed).toFixed(3));
  const first: EDLClip = {
    ...clip,
    end_trim: sourceSplitPoint,
    transition_out: { type: 'none', duration_sec: 0 },
  };
  const second: EDLClip = {
    ...clip,
    id: `${clip.id}_s_${Math.floor(Math.random() * 10000)}`,
    start_trim: sourceSplitPoint,
    transition_in: { type: 'none', duration_sec: 0 },
  };

  const clips = [...edl.clips];
  clips.splice(idx, 1, first, second);
  return normalizeTimelinePositions({ ...edl, clips });
}

export function reorderClips(edl: EDLDocument, fromIndex: number, toIndex: number): EDLDocument {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= edl.clips.length ||
    toIndex >= edl.clips.length
  ) {
    return edl;
  }
  const clips = [...edl.clips];
  const [moved] = clips.splice(fromIndex, 1);
  clips.splice(toIndex, 0, moved);
  return normalizeTimelinePositions({ ...edl, clips });
}

export function applyTemplateToEDL(
  currentEdl: EDLDocument,
  template: TemplateRecord,
  availableClips: Array<{ id: string; duration_sec: number; type: 'video' | 'image' }>
): EDLDocument {
  if (availableClips.length === 0) return currentEdl;
  const spec = ASPECT_RATIO_SPECS[template.edl_skeleton_json.aspect_ratio];

  const mappedClips: EDLClip[] = template.edl_skeleton_json.clips.map((slot, idx) => {
    const asset = availableClips[idx % availableClips.length];
    const desiredSourceDur = slot.duration_sec * slot.speed;
    const maxDur = Math.max(0.5, asset.duration_sec || 4.0);
    const endTrim = asset.type === 'image' ? desiredSourceDur : Math.min(maxDur, desiredSourceDur);
    return {
      id: `tpl_clip_${idx + 1}_${Math.floor(Math.random() * 9999)}`,
      asset_id: asset.id,
      start_trim: 0,
      end_trim: Number(Math.max(0.4, endTrim).toFixed(3)),
      speed: slot.speed,
      position_in_timeline: 0,
      volume: 0.7,
      muted: false,
      transition_in: slot.transition_in,
      transition_out: { type: 'none', duration_sec: 0 },
      filter_preset: slot.filter_preset,
      color_adjust: { brightness: 0, contrast: 1, saturation: 1 },
      ken_burns: slot.ken_burns,
    };
  });

  const mappedOverlays: EDLOverlay[] = template.edl_skeleton_json.overlays.map((ov, idx) => ({
    id: `tpl_ov_${idx + 1}_${Math.floor(Math.random() * 9999)}`,
    type: 'text',
    content: ov.content,
    start_time: ov.start_time,
    end_time: ov.end_time,
    position: { x: 0.5, y: ov.y, scale: 1, rotation: 0 },
    style: {
      font_family: ov.font_family,
      font_size: ov.font_size,
      color: '#FFFFFF',
      background_color: 'rgba(11,12,15,0.68)',
      align: 'center',
    },
    animation_preset: ov.animation_preset,
  }));

  return normalizeTimelinePositions({
    ...currentEdl,
    canvas: {
      ...currentEdl.canvas,
      aspect_ratio: template.edl_skeleton_json.aspect_ratio,
      width: spec.baseWidth,
      height: spec.baseHeight,
    },
    clips: mappedClips,
    overlays: mappedOverlays,
  });
}

export function formatTimecode(seconds: number): string {
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const hundredths = Math.floor((s - Math.floor(s)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export function estimateExportSizeBytes(
  durationSec: number,
  resolution: '720p' | '1080p',
  hasAudio: boolean
): number {
  const videoBitrateBps = resolution === '1080p' ? 6_500_000 : 3_200_000;
  const audioBitrateBps = hasAudio ? 160_000 : 0;
  return Math.max(250_000, Math.round(((videoBitrateBps + audioBitrateBps) / 8) * Math.max(1, durationSec)));
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
