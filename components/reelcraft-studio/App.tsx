import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Film, Loader2, Sliders, FolderOpen, PlaySquare } from 'lucide-react';
import {
  ASPECT_RATIO_SPECS,
  createEmptyEDL,
  getClipDuration,
  getTimelineDuration,
  normalizeTimelinePositions,
  reorderClips,
  splitClipAtTime,
  type AspectRatioPreset,
  type CaptionStyleSpec,
  type DrawingStroke,
  type EDLAudioTrack,
  type EDLClip,
  type EDLDocument,
  type EDLOverlay,
  type MediaAsset,
  type ProjectRecord,
  type RenderJobRecord,
  type TemplateRecord,
} from './edl-schema';
import { CameraRecorderModal } from './components/CameraRecorderModal';
import { ExportModal } from './components/ExportModal';
import { ExportsView } from './components/ExportsView';
import { InspectorPanel } from './components/InspectorPanel';
import { MediaBin } from './components/MediaBin';
import { PreviewStage } from './components/PreviewStage';
import { SchemaView } from './components/SchemaView';
import { TemplatesView } from './components/TemplatesView';
import { TimelinePanel, type StudioTool } from './components/TimelinePanel';
import { VoiceoverModal } from './components/VoiceoverModal';
import {
  applyTemplate,
  deleteMediaAsset,
  fetchProjectDetail,
  fetchProjects,
  fetchRenderJobs,
  fetchTemplates,
  saveProjectTimeline,
  updateProjectTitle,
  uploadMediaAsset,
} from './lib/api';

type AppTab = 'studio' | 'templates' | 'exports' | 'schema';
type MobileDrawer = 'preview' | 'media' | 'inspector';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('studio');
  const [mobileDrawer, setMobileDrawer] = useState<MobileDrawer>('preview');
  const [activeTool, setActiveTool] = useState<StudioTool>('edit');

  const [loading, setLoading] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [edl, setEdl] = useState<EDLDocument>(() => createEmptyEDL('9:16'));
  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  const [renderJobs, setRenderJobs] = useState<RenderJobRecord[]>([]);

  const [past, setPast] = useState<EDLDocument[]>([]);
  const [future, setFuture] = useState<EDLDocument[]>([]);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');

  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showSafeZones, setShowSafeZones] = useState(false);

  const [drawColor, setDrawColor] = useState('#FF5C38');
  const [drawWidth, setDrawWidth] = useState(5);
  const [drawGlow, setDrawGlow] = useState(true);

  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);
  const [selectedAudioId, setSelectedAudioId] = useState<string | null>(null);

  const [showCameraModal, setShowCameraModal] = useState(false);
  const [showVoiceoverModal, setShowVoiceoverModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

  const saveTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);

  const showNotice = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2600);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const init = async (attempt = 0) => {
      try {
        const [projectsList, tpls, jobs] = await Promise.all([
          fetchProjects(),
          fetchTemplates(),
          fetchRenderJobs(),
        ]);
        if (cancelled) return;
        setTemplates(tpls);
        setRenderJobs(jobs);

        if (projectsList.length === 0) {
          if (attempt < 15) {
            window.setTimeout(() => init(attempt + 1), 1000);
            return;
          }
          setBootError('Demo project is still initializing. Please refresh in a few seconds.');
          setLoading(false);
          return;
        }

        const detail = await fetchProjectDetail(projectsList[0].id);
        if (cancelled) return;
        setProject(detail.project);
        setAssets(detail.assets);
        setEdl(detail.edl);
        if (detail.edl.clips.length > 0) setSelectedClipId(detail.edl.clips[0].id);
        setLoading(false);
      } catch (e) {
        if (cancelled) return;
        setBootError(e instanceof Error ? e.message : 'Unable to connect to studio server.');
        setLoading(false);
      }
    };
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  const assetsById = useMemo(() => {
    const map: Record<string, MediaAsset> = {};
    for (const a of assets) map[a.id] = a;
    return map;
  }, [assets]);

  const totalDuration = useMemo(() => getTimelineDuration(edl), [edl]);
  const hasAudioBeats = useMemo(
    () => edl.audio_tracks.some((t) => t.beat_markers.length >= 2),
    [edl.audio_tracks]
  );

  const scheduleSave = useCallback((projectId: string, nextEdl: EDLDocument) => {
    setSaveStatus('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await saveProjectTimeline(projectId, nextEdl);
        setSaveStatus('saved');
      } catch {
        setSaveStatus('error');
      }
    }, 450);
  }, []);

  const commitEdl = useCallback(
    (updater: (prev: EDLDocument) => EDLDocument, recordHistory = true) => {
      setEdl((prev) => {
        const next = normalizeTimelinePositions(updater(prev));
        if (recordHistory) {
          setPast((h) => [...h.slice(-29), prev]);
          setFuture([]);
        }
        if (project) scheduleSave(project.id, next);
        return next;
      });
    },
    [project, scheduleSave]
  );

  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    lastFrameRef.current = performance.now();
    const tick = (now: number) => {
      const dt = (now - lastFrameRef.current) / 1000;
      lastFrameRef.current = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= totalDuration && totalDuration > 0) {
          setIsPlaying(false);
          return 0;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, totalDuration]);

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      setFuture((f) => [edl, ...f.slice(0, 29)]);
      setEdl(previous);
      if (project) scheduleSave(project.id, previous);
      return prevPast.slice(0, -1);
    });
  }, [edl, project, scheduleSave]);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const [next, ...rest] = prevFuture;
      setPast((p) => [...p.slice(-29), edl]);
      setEdl(next);
      if (project) scheduleSave(project.id, next);
      return rest;
    });
  }, [edl, project, scheduleSave]);

  const selectedClip = useMemo(
    () => edl.clips.find((c) => c.id === selectedClipId) ?? null,
    [edl.clips, selectedClipId]
  );
  const selectedOverlay = useMemo(
    () => edl.overlays.find((o) => o.id === selectedOverlayId) ?? null,
    [edl.overlays, selectedOverlayId]
  );
  const selectedAudio = useMemo(
    () => edl.audio_tracks.find((a) => a.id === selectedAudioId) ?? null,
    [edl.audio_tracks, selectedAudioId]
  );

  const canSplit = useMemo(() => {
    return edl.clips.some((clip) => {
      const dur = getClipDuration(clip);
      const local = currentTime - clip.position_in_timeline;
      return local > 0.25 && local < dur - 0.25;
    });
  }, [edl.clips, currentTime]);

  const handleSplitAtPlayhead = useCallback(() => {
    const target = edl.clips.find((clip) => {
      const dur = getClipDuration(clip);
      const local = currentTime - clip.position_in_timeline;
      return local > 0.25 && local < dur - 0.25;
    });
    if (!target) return;
    commitEdl((prev) => splitClipAtTime(prev, target.id, currentTime) ?? prev);
    showNotice('Clip split at playhead');
  }, [edl.clips, currentTime, commitEdl, showNotice]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedClipId) {
      commitEdl((prev) => ({ ...prev, clips: prev.clips.filter((c) => c.id !== selectedClipId) }));
      setSelectedClipId(null);
    } else if (selectedOverlayId) {
      commitEdl((prev) => ({ ...prev, overlays: prev.overlays.filter((o) => o.id !== selectedOverlayId) }));
      setSelectedOverlayId(null);
    } else if (selectedAudioId) {
      commitEdl((prev) => ({ ...prev, audio_tracks: prev.audio_tracks.filter((a) => a.id !== selectedAudioId) }));
      setSelectedAudioId(null);
    }
  }, [selectedClipId, selectedOverlayId, selectedAudioId, commitEdl]);

  // Snap clip lengths onto detected audio beat markers (Instagram Edits auto-sync feel)
  const handleSyncToBeats = () => {
    const primaryAudio = edl.audio_tracks.find((t) => t.beat_markers.length >= 2);
    if (!primaryAudio || edl.clips.length === 0) return;
    const beats = primaryAudio.beat_markers;
    const avgGap = beats.length >= 2 ? beats[1] - beats[0] : 0.5;
    const targetDur = Math.max(1.2, Math.round((2.4 / avgGap)) * avgGap);

    commitEdl((prev) => ({
      ...prev,
      clips: prev.clips.map((clip) => {
        const asset = assetsById[clip.asset_id];
        const maxDur = asset?.type === 'image' ? 10 : Math.max(1.2, asset?.duration_sec ?? 4);
        const desiredEnd = Math.min(maxDur, clip.start_trim + targetDur * clip.speed);
        return { ...clip, end_trim: Number(desiredEnd.toFixed(3)) };
      }),
    }));
    showNotice(`Clip cuts synced to ${targetDur.toFixed(2)}s beat bars`);
  };

  useEffect(() => {
    if (activeTab !== 'studio' || showCameraModal || showVoiceoverModal || showExportModal) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSplitAtPlayhead();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedClipId || selectedOverlayId || selectedAudioId) {
          e.preventDefault();
          handleDeleteSelected();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    activeTab,
    showCameraModal,
    showVoiceoverModal,
    showExportModal,
    handleUndo,
    handleRedo,
    handleSplitAtPlayhead,
    handleDeleteSelected,
    selectedClipId,
    selectedOverlayId,
    selectedAudioId,
  ]);

  const handleUploadFile = async (file: File | Blob, filename?: string, insertAtSec?: number) => {
    if (!project) return;
    setUploading(true);
    try {
      const { asset } = await uploadMediaAsset(project.id, file, filename);
      setAssets((prev) => [...prev, asset]);
      handleAddAssetToTimeline(asset, insertAtSec);
      showNotice(`Added ${asset.name}`);
    } catch (e) {
      showNotice(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleAddAssetToTimeline = (asset: MediaAsset, insertAtSec?: number) => {
    if (asset.type === 'audio') {
      const track: EDLAudioTrack = {
        id: `aud_${Date.now()}`,
        asset_id: asset.id,
        start_time: insertAtSec ?? 0,
        trim_start: 0,
        trim_end: Math.min(asset.duration_sec, Math.max(2, totalDuration || asset.duration_sec)),
        volume: insertAtSec !== undefined ? 1.0 : 0.7,
        duck_under_original: insertAtSec === undefined,
        beat_markers: asset.beat_markers ?? [],
      };
      commitEdl((prev) => ({ ...prev, audio_tracks: [...prev.audio_tracks, track] }));
      setSelectedAudioId(track.id);
      setSelectedClipId(null);
      setSelectedOverlayId(null);
      setActiveTool('edit');
    } else {
      const clip: EDLClip = {
        id: `clip_${Date.now()}`,
        asset_id: asset.id,
        start_trim: 0,
        end_trim: Math.min(asset.duration_sec || 4, 4),
        speed: 1.0,
        position_in_timeline: totalDuration,
        volume: 0.8,
        muted: false,
        transition_in: {
          type: edl.clips.length > 0 ? 'fade' : 'none',
          duration_sec: edl.clips.length > 0 ? 0.4 : 0,
        },
        transition_out: { type: 'none', duration_sec: 0 },
        filter_preset: 'none',
        color_adjust: { brightness: 0, contrast: 1, saturation: 1 },
        ken_burns: asset.type === 'image' ? 'zoom_in' : 'none',
      };
      commitEdl((prev) => ({ ...prev, clips: [...prev.clips, clip] }));
      setSelectedClipId(clip.id);
      setSelectedOverlayId(null);
      setSelectedAudioId(null);
      setActiveTool('edit');
    }
  };

  const handleAddTextOverlay = () => {
    const start = Math.max(0, Number(currentTime.toFixed(2)));
    const ov: EDLOverlay = {
      id: `ov_${Date.now()}`,
      type: 'text',
      content: 'New Caption',
      start_time: start,
      end_time: Number((start + 2.5).toFixed(2)),
      position: { x: 0.5, y: 0.5, scale: 1, rotation: 0 },
      style: {
        font_family: 'sans',
        font_size: 44,
        color: '#FFFFFF',
        background_color: 'rgba(11,12,15,0.68)',
        align: 'center',
      },
      animation_preset: 'pop',
    };
    commitEdl((prev) => ({ ...prev, overlays: [...prev.overlays, ov] }));
    setSelectedOverlayId(ov.id);
    setSelectedClipId(null);
    setSelectedAudioId(null);
    setActiveTool('edit');
    setMobileDrawer('inspector');
  };

  const handleAddCaption = (style: CaptionStyleSpec) => {
    const start = Math.max(0, Number(currentTime.toFixed(2)));
    const ov: EDLOverlay = {
      id: `cap_${Date.now()}`,
      type: 'text',
      content: 'Watch how fast this cuts',
      start_time: start,
      end_time: Number((start + 2.8).toFixed(2)),
      position: { x: 0.5, y: 0.72, scale: 1, rotation: 0 },
      style: {
        font_family: style.font_family,
        font_size: 38,
        color: style.color,
        background_color: style.background_color,
        align: 'center',
        highlight_color: style.highlight_color,
        karaoke: true,
      },
      animation_preset: style.animation_preset,
    };
    commitEdl((prev) => ({ ...prev, overlays: [...prev.overlays, ov] }));
    setSelectedOverlayId(ov.id);
    setSelectedClipId(null);
    setSelectedAudioId(null);
    showNotice(`Added ${style.label} caption`);
  };

  const handleAddStickerOverlay = (emoji: string) => {
    const start = Math.max(0, Number(currentTime.toFixed(2)));
    const ov: EDLOverlay = {
      id: `stk_${Date.now()}`,
      type: 'sticker',
      content: emoji,
      start_time: start,
      end_time: Number((start + 2.2).toFixed(2)),
      position: { x: 0.5, y: 0.35, scale: 1, rotation: 0 },
      style: {
        font_family: 'sans',
        font_size: 48,
        color: '#FFFFFF',
        background_color: 'transparent',
        align: 'center',
      },
      animation_preset: 'bounce',
    };
    commitEdl((prev) => ({ ...prev, overlays: [...prev.overlays, ov] }));
    setSelectedOverlayId(ov.id);
    setSelectedClipId(null);
    setSelectedAudioId(null);
    setActiveTool('edit');
  };

  const handleApplyTemplate = async (templateId: string) => {
    if (!project) return;
    try {
      const result = await applyTemplate(project.id, templateId);
      setPast((h) => [...h.slice(-29), edl]);
      setFuture([]);
      setEdl(result.edl);
      setCurrentTime(0);
      setSelectedClipId(result.edl.clips[0]?.id ?? null);
      setSelectedOverlayId(null);
      setSelectedAudioId(null);
      setActiveTab('studio');
      setActiveTool('edit');
      showNotice('Template applied to timeline');
    } catch (e) {
      showNotice(e instanceof Error ? e.message : 'Unable to apply template');
    }
  };

  const handleUpdateProjectTitle = (title: string) => {
    if (!project) return;
    setProject({ ...project, title });
    updateProjectTitle(project.id, title || 'Untitled Reel').catch(() => {});
  };

  const handleChangeAspectRatio = (ratio: AspectRatioPreset) => {
    const spec = ASPECT_RATIO_SPECS[ratio];
    commitEdl((prev) => ({
      ...prev,
      canvas: {
        ...prev.canvas,
        aspect_ratio: ratio,
        width: spec.baseWidth,
        height: spec.baseHeight,
      },
    }));
  };

  const handleJobUpdated = useCallback((job: RenderJobRecord) => {
    setRenderJobs((prev) => {
      const idx = prev.findIndex((j) => j.id === job.id);
      if (idx === -1) return [job, ...prev];
      const next = [...prev];
      next[idx] = job;
      return next;
    });
  }, []);

  const handleDeleteAsset = async (assetId: string) => {
    try {
      await deleteMediaAsset(assetId);
      setAssets((prev) => prev.filter((a) => a.id !== assetId));
      commitEdl((prev) => ({
        ...prev,
        clips: prev.clips.filter((c) => c.asset_id !== assetId),
        audio_tracks: prev.audio_tracks.filter((a) => a.asset_id !== assetId),
      }));
    } catch {
      showNotice('Failed to delete asset');
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-[#000000] text-[#C4CAD6]">
        <Loader2 className="h-6 w-6 animate-spin text-white" />
        <p className="font-display text-sm font-medium">Loading Reels Editor...</p>
      </div>
    );
  }

  if (bootError || !project) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-[#000000] px-6 text-center">
        <p className="font-display text-base font-semibold text-white">Studio Unavailable</p>
        <p className="max-w-sm text-sm text-[#9BA3B4]">{bootError ?? 'Could not load project.'}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-2 rounded-full bg-white px-5 py-2 text-xs font-semibold text-black"
        >
          Reload
        </button>
      </div>
    );
  }

  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: 'studio', label: 'Studio' },
    { id: 'templates', label: 'Templates' },
    { id: 'exports', label: 'Exports' },
    { id: 'schema', label: 'Schema' },
  ];

  return (
    <div className="flex h-[calc(100svh-4rem)] min-h-[600px] w-full flex-col overflow-hidden bg-[#000000] text-[#F2F4F8]">
      <header className="flex h-[50px] shrink-0 items-center justify-between gap-4 border-b border-[#303336] bg-[#202326] px-4 lg:px-5">
        <nav className="flex items-center gap-5 text-[13px] font-medium sm:gap-6">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative py-3 transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'text-[#D9F238]' : 'text-[#A1A1AA] hover:text-[#F5F5F5]'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#D9F238]" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setShowExportModal(true)}
            className="flex h-8 items-center gap-1.5 rounded-lg bg-[#D9F238] px-3.5 text-xs font-semibold text-[#17191B] transition-colors hover:bg-[#CBE52D] whitespace-nowrap shrink-0"
          >
            <Film className="h-3.5 w-3.5" />
            Export
          </button>
        </div>
      </header>

      <main className="relative min-h-0 flex-1 overflow-hidden">
        {activeTab === 'studio' && (
          <div className="flex h-full flex-col">
            <div className="flex min-h-0 flex-1 overflow-hidden">
              <div
                className={`${
                  mobileDrawer === 'media' ? 'flex w-full' : 'hidden'
                } lg:flex lg:w-[264px] lg:shrink-0`}
              >
                <div className="h-full w-full">
                  <MediaBin
                    assets={assets}
                    uploading={uploading}
                    onUploadFile={(f) => handleUploadFile(f)}
                    onOpenCamera={() => setShowCameraModal(true)}
                    onAddAssetToTimeline={(a) => handleAddAssetToTimeline(a)}
                    onAddTextOverlay={handleAddTextOverlay}
                    onAddStickerOverlay={handleAddStickerOverlay}
                    onDeleteAsset={handleDeleteAsset}
                  />
                </div>
              </div>

              <div
                className={`${
                  mobileDrawer === 'preview' ? 'flex flex-1' : 'hidden'
                } lg:flex lg:min-w-0 lg:flex-1`}
              >
                <PreviewStage
                  edl={edl}
                  assetsById={assetsById}
                  currentTime={currentTime}
                  totalDuration={totalDuration}
                  isPlaying={isPlaying}
                  muted={muted}
                  selectedOverlayId={selectedOverlayId}
                  canUndo={past.length > 0}
                  canRedo={future.length > 0}
                  canSplit={canSplit}
                  drawMode={activeTool === 'draw'}
                  drawColor={drawColor}
                  drawWidth={drawWidth}
                  drawGlow={drawGlow}
                  showSafeZones={showSafeZones}
                  onToggleSafeZones={() => setShowSafeZones((s) => !s)}
                  onAddStroke={(stroke: DrawingStroke) => {
                    commitEdl((prev) => ({
                      ...prev,
                      drawing_strokes: [...(prev.drawing_strokes ?? []), stroke],
                    }));
                  }}
                  onTimeChange={(t) => {
                    setIsPlaying(false);
                    setCurrentTime(Math.max(0, Math.min(totalDuration || 12, t)));
                  }}
                  onTogglePlay={() => {
                    if (currentTime >= totalDuration && totalDuration > 0) setCurrentTime(0);
                    setIsPlaying((p) => !p);
                  }}
                  onToggleMute={() => setMuted((m) => !m)}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  onSplit={handleSplitAtPlayhead}
                  onSelectOverlay={(id) => {
                    setSelectedOverlayId(id);
                    setSelectedClipId(null);
                    setSelectedAudioId(null);
                    setActiveTool('edit');
                  }}
                  onMoveOverlay={(id, x, y) => {
                    commitEdl(
                      (prev) => ({
                        ...prev,
                        overlays: prev.overlays.map((ov) =>
                          ov.id === id ? { ...ov, position: { ...ov.position, x, y } } : ov
                        ),
                      }),
                      false
                    );
                  }}
                />
              </div>

              <div
                className={`${
                  mobileDrawer === 'inspector' ? 'flex w-full' : 'hidden'
                } lg:flex lg:w-[300px] lg:shrink-0`}
              >
                <div className="h-full w-full">
                  <InspectorPanel
                    projectTitle={project.title}
                    edl={edl}
                    assetsById={assetsById}
                    activeTool={activeTool}
                    selectedClip={selectedClip}
                    selectedOverlay={selectedOverlay}
                    selectedAudio={selectedAudio}
                    saveStatus={saveStatus}
                    drawColor={drawColor}
                    drawWidth={drawWidth}
                    drawGlow={drawGlow}
                    onChangeDrawColor={setDrawColor}
                    onChangeDrawWidth={setDrawWidth}
                    onToggleDrawGlow={() => setDrawGlow((g) => !g)}
                    onUndoStroke={() =>
                      commitEdl((prev) => ({
                        ...prev,
                        drawing_strokes: (prev.drawing_strokes ?? []).slice(0, -1),
                      }))
                    }
                    onClearStrokes={() =>
                      commitEdl((prev) => ({ ...prev, drawing_strokes: [] }))
                    }
                    onAddCaption={handleAddCaption}
                    onSelectOverlay={(id) => {
                      setSelectedOverlayId(id);
                      setSelectedClipId(null);
                      setSelectedAudioId(null);
                    }}
                    onUpdateProjectTitle={handleUpdateProjectTitle}
                    onChangeAspectRatio={handleChangeAspectRatio}
                    onUpdateClip={(clipId, patch) => {
                      commitEdl((prev) => ({
                        ...prev,
                        clips: prev.clips.map((c) => (c.id === clipId ? { ...c, ...patch } : c)),
                      }));
                    }}
                    onDuplicateClip={(clipId) => {
                      commitEdl((prev) => {
                        const idx = prev.clips.findIndex((c) => c.id === clipId);
                        if (idx === -1) return prev;
                        const copy: EDLClip = {
                          ...prev.clips[idx],
                          id: `clip_${Date.now()}`,
                        };
                        const next = [...prev.clips];
                        next.splice(idx + 1, 0, copy);
                        return { ...prev, clips: next };
                      });
                    }}
                    onDeleteClip={(clipId) => {
                      commitEdl((prev) => ({
                        ...prev,
                        clips: prev.clips.filter((c) => c.id !== clipId),
                      }));
                      setSelectedClipId(null);
                    }}
                    onUpdateOverlay={(overlayId, patch) => {
                      commitEdl((prev) => ({
                        ...prev,
                        overlays: prev.overlays.map((o) =>
                          o.id === overlayId ? { ...o, ...patch } : o
                        ),
                      }));
                    }}
                    onDeleteOverlay={(overlayId) => {
                      commitEdl((prev) => ({
                        ...prev,
                        overlays: prev.overlays.filter((o) => o.id !== overlayId),
                      }));
                      setSelectedOverlayId(null);
                    }}
                    onUpdateAudio={(audioId, patch) => {
                      commitEdl((prev) => ({
                        ...prev,
                        audio_tracks: prev.audio_tracks.map((a) =>
                          a.id === audioId ? { ...a, ...patch } : a
                        ),
                      }));
                    }}
                    onDeleteAudio={(audioId) => {
                      commitEdl((prev) => ({
                        ...prev,
                        audio_tracks: prev.audio_tracks.filter((a) => a.id !== audioId),
                      }));
                      setSelectedAudioId(null);
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Mobile Drawer Switcher */}
            <div className="grid grid-cols-3 border-t border-[#1A1D24] bg-[#0B0C0F] lg:hidden">
              {(
                [
                  { id: 'media', label: 'Media', Icon: FolderOpen },
                  { id: 'preview', label: 'Preview', Icon: PlaySquare },
                  { id: 'inspector', label: 'Tools', Icon: Sliders },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMobileDrawer(id)}
                  className={`flex h-10 items-center justify-center gap-1.5 text-xs font-medium ${
                    mobileDrawer === id ? 'text-white' : 'text-[#7C8597]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>

            {/* Bottom Edits Tool Dock + Multi-Track Timeline */}
            <TimelinePanel
              edl={edl}
              assetsById={assetsById}
              currentTime={currentTime}
              totalDuration={totalDuration}
              activeTool={activeTool}
              selectedClipId={selectedClipId}
              selectedOverlayId={selectedOverlayId}
              selectedAudioId={selectedAudioId}
              hasAudioBeats={hasAudioBeats}
              onSelectTool={(tool) => {
                setActiveTool(tool);
                setMobileDrawer(tool === 'draw' ? 'preview' : 'inspector');
              }}
              onOpenVoiceover={() => setShowVoiceoverModal(true)}
              onSyncToBeats={handleSyncToBeats}
              onSeek={(t) => {
                setIsPlaying(false);
                setCurrentTime(Math.max(0, Math.min(totalDuration || 12, t)));
              }}
              onSelectClip={(id) => {
                setSelectedClipId(id);
                setSelectedOverlayId(null);
                setSelectedAudioId(null);
                if (activeTool === 'captions' || activeTool === 'draw') setActiveTool('edit');
              }}
              onSelectTransition={(clipId) => {
                setSelectedClipId(clipId);
                setSelectedOverlayId(null);
                setSelectedAudioId(null);
                setActiveTool('filters');
                setMobileDrawer('inspector');
              }}
              onSelectOverlay={(id) => {
                setSelectedOverlayId(id);
                setSelectedClipId(null);
                setSelectedAudioId(null);
                setActiveTool('edit');
              }}
              onSelectAudio={(id) => {
                setSelectedAudioId(id);
                setSelectedClipId(null);
                setSelectedOverlayId(null);
                setActiveTool('edit');
              }}
              onClearSelection={() => {
                setSelectedClipId(null);
                setSelectedOverlayId(null);
                setSelectedAudioId(null);
              }}
              onReorderClips={(fromIdx, toIdx) => {
                commitEdl((prev) => reorderClips(prev, fromIdx, toIdx));
              }}
              onTrimClipEnd={(clipId, newEndTrim) => {
                commitEdl(
                  (prev) => ({
                    ...prev,
                    clips: prev.clips.map((c) =>
                      c.id === clipId ? { ...c, end_trim: newEndTrim } : c
                    ),
                  }),
                  false
                );
              }}
              onMoveOverlayTiming={(overlayId, newStart, newEnd) => {
                commitEdl(
                  (prev) => ({
                    ...prev,
                    overlays: prev.overlays.map((o) =>
                      o.id === overlayId ? { ...o, start_time: newStart, end_time: newEnd } : o
                    ),
                  }),
                  false
                );
              }}
              onDeleteSelected={handleDeleteSelected}
            />
          </div>
        )}

        {activeTab === 'templates' && (
          <TemplatesView
            templates={templates}
            hasClips={assets.some((a) => a.type === 'video' || a.type === 'image')}
            onApplyTemplate={handleApplyTemplate}
          />
        )}

        {activeTab === 'exports' && (
          <ExportsView
            jobs={renderJobs}
            onRefresh={() => {
              fetchRenderJobs().then(setRenderJobs).catch(() => {});
            }}
            onOpenExportModal={() => setShowExportModal(true)}
          />
        )}

        {activeTab === 'schema' && <SchemaView edl={edl} />}

        {toast && (
          <div className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-white/15 bg-[#181B22]/95 px-4 py-2 text-xs font-medium text-white shadow-2xl backdrop-blur-md">
            {toast}
          </div>
        )}
      </main>

      <CameraRecorderModal
        open={showCameraModal}
        onClose={() => setShowCameraModal(false)}
        onCaptured={(blob, filename) => handleUploadFile(blob, filename)}
      />

      <VoiceoverModal
        open={showVoiceoverModal}
        playheadTime={currentTime}
        onClose={() => setShowVoiceoverModal(false)}
        onSaveVoiceover={(blob, filename, startSec) => handleUploadFile(blob, filename, startSec)}
      />

      <ExportModal
        open={showExportModal}
        projectId={project.id}
        projectTitle={project.title}
        edl={edl}
        durationSec={totalDuration}
        onClose={() => setShowExportModal(false)}
        onJobUpdated={handleJobUpdated}
      />
    </div>
  );
}
