import {
  ASPECT_RATIO_SPECS,
  createEmptyEDL,
  getTimelineDuration,
  type EDLClip,
  type EDLDocument,
  type EDLOverlay,
  type MediaAsset,
  type ProjectRecord,
  type RenderJobRecord,
  type RenderResolution,
  type TemplateRecord,
} from '../edl-schema';

const STORAGE_KEY = 'aivora_reelcraft_projects_v1';

const SAMPLE_ASSETS: MediaAsset[] = [
  {
    id: 'asset_tokyo',
    project_id: 'proj_default',
    name: 'Tokyo Night.jpg',
    type: 'image',
    mime_type: 'image/jpeg',
    storage_key: 'local://tokyo',
    url: '/reelcraft/reel_tokyo_night_1797689769434.jpg',
    thumbnail_url: '/reelcraft/reel_tokyo_night_1797689769434.jpg',
    duration_sec: 4,
    width: 1080,
    height: 1920,
    size_bytes: 1001158,
    status: 'ready',
    created_at: new Date().toISOString(),
  },
  {
    id: 'asset_espresso',
    project_id: 'proj_default',
    name: 'Espresso Pour.jpg',
    type: 'image',
    mime_type: 'image/jpeg',
    storage_key: 'local://espresso',
    url: '/reelcraft/reel_espresso_pour_1797689770437.jpg',
    thumbnail_url: '/reelcraft/reel_espresso_pour_1797689770437.jpg',
    duration_sec: 4,
    width: 1080,
    height: 1920,
    size_bytes: 773623,
    status: 'ready',
    created_at: new Date().toISOString(),
  },
  {
    id: 'asset_runner',
    project_id: 'proj_default',
    name: 'Urban Runner.jpg',
    type: 'image',
    mime_type: 'image/jpeg',
    storage_key: 'local://runner',
    url: '/reelcraft/reel_runner_urban_1797689771353.jpg',
    thumbnail_url: '/reelcraft/reel_runner_urban_1797689771353.jpg',
    duration_sec: 4,
    width: 1080,
    height: 1920,
    size_bytes: 817943,
    status: 'ready',
    created_at: new Date().toISOString(),
  },
  {
    id: 'asset_coastal',
    project_id: 'proj_default',
    name: 'Coastal Golden.jpg',
    type: 'image',
    mime_type: 'image/jpeg',
    storage_key: 'local://coastal',
    url: '/reelcraft/reel_coastal_golden_1797689771446.jpg',
    thumbnail_url: '/reelcraft/reel_coastal_golden_1797689771446.jpg',
    duration_sec: 4,
    width: 1080,
    height: 1920,
    size_bytes: 899380,
    status: 'ready',
    created_at: new Date().toISOString(),
  },
];

const BUILT_IN_TEMPLATES: TemplateRecord[] = [
  {
    id: 'tpl_beat_cut',
    name: 'Night City Beat Cut',
    category: 'Travel',
    description: 'Fast 4-clip beat-synced reel with moody color grading and crisp fade transitions.',
    clip_slots: 4,
    duration_sec: 12,
    bpm: 120,
    preview_thumbnail_url: '/reelcraft/reel_tokyo_night_1797689769434.jpg',
    accent_color: '#D9F238',
    beat_markers_json: [0, 1.5, 3, 4.5, 6, 7.5, 9, 10.5],
    edl_skeleton_json: {
      aspect_ratio: '9:16',
      clips: [
        { duration_sec: 3, speed: 1, filter_preset: 'moody_night', transition_in: { type: 'fade', duration_sec: 0.35 }, ken_burns: 'zoom_in' },
        { duration_sec: 3, speed: 1, filter_preset: 'teal_orange', transition_in: { type: 'slideleft', duration_sec: 0.3 }, ken_burns: 'pan_left' },
        { duration_sec: 3, speed: 1, filter_preset: 'vivid', transition_in: { type: 'zoomin', duration_sec: 0.3 }, ken_burns: 'zoom_out' },
        { duration_sec: 3, speed: 1, filter_preset: 'portra', transition_in: { type: 'fade', duration_sec: 0.4 }, ken_burns: 'pan_up' },
      ],
      overlays: [
        { content: 'ONE CITY. ONE NIGHT.', start_time: 0.2, end_time: 2.8, y: 0.5, font_family: 'sans', font_size: 46, animation_preset: 'pop' },
        { content: 'SHOT ON AIVORA', start_time: 9.2, end_time: 11.8, y: 0.5, font_family: 'sans', font_size: 40, animation_preset: 'fade' },
      ],
    },
  },
  {
    id: 'tpl_coffee_story',
    name: 'Morning Ritual',
    category: 'Lifestyle',
    description: 'Warm Portra aesthetic sequence built for cafes, routines, and product teasers.',
    clip_slots: 2,
    duration_sec: 8,
    bpm: 92,
    preview_thumbnail_url: '/reelcraft/reel_espresso_pour_1797689770437.jpg',
    accent_color: '#FBBF24',
    beat_markers_json: [0, 2, 4, 6],
    edl_skeleton_json: {
      aspect_ratio: '9:16',
      clips: [
        { duration_sec: 4, speed: 1, filter_preset: 'portra', transition_in: { type: 'fade', duration_sec: 0.4 }, ken_burns: 'zoom_in' },
        { duration_sec: 4, speed: 1, filter_preset: 'vintage_fade', transition_in: { type: 'fade', duration_sec: 0.4 }, ken_burns: 'zoom_out' },
      ],
      overlays: [
        { content: 'Morning ritual', start_time: 0.4, end_time: 3.6, y: 0.46, font_family: 'serif', font_size: 48, animation_preset: 'fade' },
      ],
    },
  },
];

let projects: ProjectRecord[] = [
  {
    id: 'proj_default',
    user_id: 'local-browser-user',
    title: 'Untitled Reel',
    aspect_ratio: '9:16',
    duration_sec: 12,
    status: 'draft',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

const assetsStore: MediaAsset[] = [...SAMPLE_ASSETS];
const edlStore = new Map<string, EDLDocument>();
const renderJobsStore: RenderJobRecord[] = [];

function buildInitialEdl(): EDLDocument {
  try {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved) as EDLDocument;
    }
  } catch {
    // ignore storage errors
  }

  const base = createEmptyEDL('9:16');
  const clips: EDLClip[] = SAMPLE_ASSETS.slice(0, 3).map((asset, i) => ({
    id: `clip_init_${i}`,
    asset_id: asset.id,
    start_trim: 0,
    end_trim: 4,
    speed: 1,
    position_in_timeline: i * 4,
    volume: 1,
    muted: false,
    transition_in: { type: i === 0 ? 'none' : 'fade', duration_sec: i === 0 ? 0 : 0.35 },
    transition_out: { type: 'none', duration_sec: 0 },
    filter_preset: i === 0 ? 'moody_night' : i === 1 ? 'portra' : 'teal_orange',
    color_adjust: { brightness: 0, contrast: 1, saturation: 1 },
    ken_burns: i % 2 === 0 ? 'zoom_in' : 'pan_left',
  }));
  return {
    ...base,
    clips,
    overlays: [
      {
        id: 'ov_init_1',
        type: 'text',
        content: 'Create your reel',
        start_time: 0.4,
        end_time: 3.4,
        position: { x: 0.5, y: 0.46, scale: 1, rotation: 0 },
        style: {
          font_family: 'sans',
          font_size: 46,
          color: '#FFFFFF',
          background_color: 'transparent',
          align: 'center',
        },
        animation_preset: 'pop',
      },
    ],
  };
}

function getOrInitEdl(projectId: string): EDLDocument {
  let doc = edlStore.get(projectId);
  if (!doc) {
    doc = buildInitialEdl();
    edlStore.set(projectId, doc);
  }
  return doc;
}

export async function fetchProjects(): Promise<ProjectRecord[]> {
  return [...projects];
}

export async function createProject(
  title: string,
  aspect_ratio: '9:16' | '1:1' | '16:9',
) {
  const now = new Date().toISOString();
  const project: ProjectRecord = {
    id: `proj_${Date.now()}`,
    user_id: 'local-browser-user',
    title,
    aspect_ratio,
    duration_sec: 0,
    status: 'draft',
    created_at: now,
    updated_at: now,
  };
  const edl = createEmptyEDL(aspect_ratio);
  projects = [project, ...projects];
  edlStore.set(project.id, edl);
  return { project, edl };
}

export async function fetchProjectDetail(projectId: string) {
  const project = projects.find((p) => p.id === projectId) ?? projects[0];
  const edl = getOrInitEdl(project.id);
  return { project, edl, assets: [...assetsStore] };
}

export async function updateProjectTitle(projectId: string, title: string) {
  const project = projects.find((p) => p.id === projectId);
  if (project) {
    project.title = title;
    project.updated_at = new Date().toISOString();
  }
  return { project: project ?? projects[0] };
}

export async function saveProjectTimeline(projectId: string, edl: EDLDocument) {
  edlStore.set(projectId, edl);
  const updated_at = new Date().toISOString();
  const duration_sec = getTimelineDuration(edl);
  const project = projects.find((p) => p.id === projectId);
  if (project) {
    project.duration_sec = duration_sec;
    project.updated_at = updated_at;
  }
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(edl));
    }
  } catch {
    // ignore storage quota errors
  }
  return { edl, duration_sec, updated_at };
}

export async function uploadMediaAsset(
  projectId: string,
  file: File | Blob,
  filename?: string,
) {
  const name = file instanceof File ? file.name : filename ?? `recording_${Date.now()}.webm`;
  const mime = file.type || 'application/octet-stream';
  const assetType: MediaAsset['type'] = mime.startsWith('audio/')
    ? 'audio'
    : mime.startsWith('video/')
      ? 'video'
      : 'image';
  const url = URL.createObjectURL(file);

  const asset: MediaAsset = {
    id: `asset_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    project_id: projectId,
    name,
    type: assetType,
    mime_type: mime,
    storage_key: `blob://${name}`,
    url,
    thumbnail_url: assetType === 'image' ? url : null,
    duration_sec: assetType === 'image' ? 4 : 10,
    width: 1080,
    height: 1920,
    size_bytes: file.size,
    status: 'ready',
    created_at: new Date().toISOString(),
  };
  assetsStore.unshift(asset);
  return { asset };
}

export async function deleteMediaAsset(assetId: string) {
  const idx = assetsStore.findIndex((a) => a.id === assetId);
  if (idx >= 0) assetsStore.splice(idx, 1);
  return { deleted: assetId };
}

export async function fetchTemplates(): Promise<TemplateRecord[]> {
  return [...BUILT_IN_TEMPLATES];
}

export async function applyTemplate(
  projectId: string,
  templateId: string,
  assetIds?: string[],
) {
  const tpl = BUILT_IN_TEMPLATES.find((t) => t.id === templateId) ?? BUILT_IN_TEMPLATES[0];
  const spec = ASPECT_RATIO_SPECS[tpl.edl_skeleton_json.aspect_ratio];
  const pool =
    assetIds?.length
      ? assetsStore.filter((a) => assetIds.includes(a.id))
      : assetsStore.filter((a) => a.type !== 'audio');
  const usable = pool.length ? pool : SAMPLE_ASSETS;

  let cursor = 0;
  const clips: EDLClip[] = tpl.edl_skeleton_json.clips.map((slot, idx) => {
    const asset = usable[idx % usable.length];
    const clip: EDLClip = {
      id: `clip_tpl_${Date.now()}_${idx}`,
      asset_id: asset.id,
      start_trim: 0,
      end_trim: slot.duration_sec,
      speed: slot.speed,
      position_in_timeline: cursor,
      volume: 1,
      muted: false,
      transition_in: slot.transition_in,
      transition_out: { type: 'none', duration_sec: 0 },
      filter_preset: slot.filter_preset,
      color_adjust: { brightness: 0, contrast: 1, saturation: 1 },
      ken_burns: slot.ken_burns,
    };
    cursor += slot.duration_sec;
    return clip;
  });

  const overlays: EDLOverlay[] = tpl.edl_skeleton_json.overlays.map((ov, idx) => ({
    id: `ov_tpl_${Date.now()}_${idx}`,
    type: 'text',
    content: ov.content,
    start_time: ov.start_time,
    end_time: ov.end_time,
    position: { x: 0.5, y: ov.y, scale: 1, rotation: 0 },
    style: {
      font_family: ov.font_family,
      font_size: ov.font_size,
      color: '#FFFFFF',
      background_color: 'transparent',
      align: 'center',
    },
    animation_preset: ov.animation_preset,
  }));

  const edl: EDLDocument = {
    ...createEmptyEDL(tpl.edl_skeleton_json.aspect_ratio),
    canvas: {
      aspect_ratio: tpl.edl_skeleton_json.aspect_ratio,
      width: spec.baseWidth,
      height: spec.baseHeight,
      fps: 30,
      background_color: '#000000',
    },
    clips,
    overlays,
  };
  edlStore.set(projectId, edl);
  return { edl, duration_sec: getTimelineDuration(edl) };
}

export async function startRenderJob(
  projectId: string,
  resolution: RenderResolution,
) {
  const project = projects.find((p) => p.id === projectId) ?? projects[0];
  const edl = getOrInitEdl(project.id);
  const job: RenderJobRecord = {
    id: `render_${Date.now()}`,
    project_id: project.id,
    project_title: project.title,
    status: 'failed',
    progress_pct: 0,
    resolution,
    aspect_ratio: project.aspect_ratio,
    duration_sec: getTimelineDuration(edl),
    output_key: null,
    download_url: null,
    file_size_bytes: null,
    stage_label: 'Browser preview mode',
    error_message:
      'Server-side FFmpeg MP4 rendering is not configured on this host. Timeline editing, templates, and EDL export work in your browser.',
    created_at: new Date().toISOString(),
    completed_at: new Date().toISOString(),
  };
  renderJobsStore.unshift(job);
  return { render_job_id: job.id, render_job: job };
}

export async function fetchRenderJobs(): Promise<RenderJobRecord[]> {
  return [...renderJobsStore];
}

export async function fetchEdlSchema(): Promise<Record<string, unknown>> {
  return {
    schema_version: '1.0.0',
    description: 'ReelCraft EDL document schema (browser local workspace)',
    aspect_ratios: ['9:16', '1:1', '16:9'],
  };
}

export interface RenderProgressEvent {
  job_id: string;
  status: RenderJobRecord['status'];
  progress_pct: number;
  stage_label: string;
  download_url?: string | null;
  file_size_bytes?: number | null;
  error_message?: string | null;
}

export function subscribeRenderJob(
  jobId: string,
  onEvent: (event: RenderProgressEvent) => void,
  onDone?: () => void,
): () => void {
  const timer = window.setTimeout(() => {
    const job = renderJobsStore.find((j) => j.id === jobId);
    if (job) {
      onEvent({
        job_id: job.id,
        status: job.status,
        progress_pct: job.progress_pct,
        stage_label: job.stage_label,
        error_message: job.error_message,
      });
    }
    onDone?.();
  }, 60);
  return () => window.clearTimeout(timer);
}
