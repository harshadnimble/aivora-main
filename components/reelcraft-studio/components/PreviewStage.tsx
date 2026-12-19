import { useEffect, useRef, useState } from 'react';
import {
  Eye,
  Heart,
  MessageCircle,
  Pause,
  Play,
  Redo2,
  Scissors,
  Send,
  SkipBack,
  SkipForward,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ASPECT_RATIO_SPECS,
  BACKDROP_PRESETS,
  FILTER_PRESETS,
  FONT_FAMILY_CSS,
  buildCssFilterString,
  evaluateOverlayAnimation,
  formatTimecode,
  getClipDuration,
  type DrawingStroke,
  type EDLClip,
  type EDLDocument,
  type EDLOverlay,
  type MediaAsset,
} from '../edl-schema';

interface PreviewStageProps {
  edl: EDLDocument;
  assetsById: Record<string, MediaAsset>;
  currentTime: number;
  totalDuration: number;
  isPlaying: boolean;
  muted: boolean;
  selectedOverlayId: string | null;
  canUndo: boolean;
  canRedo: boolean;
  canSplit: boolean;
  drawMode: boolean;
  drawColor: string;
  drawWidth: number;
  drawGlow: boolean;
  showSafeZones: boolean;
  onToggleSafeZones: () => void;
  onAddStroke: (stroke: DrawingStroke) => void;
  onTimeChange: (time: number) => void;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onSplit: () => void;
  onSelectOverlay: (id: string) => void;
  onMoveOverlay: (id: string, x: number, y: number) => void;
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  destW: number,
  destH: number,
  offsetX = 0,
  offsetY = 0,
  zoom = 1,
  mirrorX = false
) {
  if (!srcW || !srcH) return;
  const srcRatio = srcW / srcH;
  const destRatio = destW / destH;
  let drawW = destW;
  let drawH = destH;
  if (srcRatio > destRatio) {
    drawH = destH;
    drawW = destH * srcRatio;
  } else {
    drawW = destW;
    drawH = destW / srcRatio;
  }
  drawW *= zoom;
  drawH *= zoom;
  const dx = (destW - drawW) / 2 + offsetX;
  const dy = (destH - drawH) / 2 + offsetY;
  if (mirrorX) {
    ctx.save();
    ctx.translate(destW, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(source, destW - dx - drawW, dy, drawW, drawH);
    ctx.restore();
  } else {
    ctx.drawImage(source, dx, dy, drawW, drawH);
  }
}

function computeKenBurns(clip: EDLClip, progress: number): { zoom: number; dx: number; dy: number } {
  const p = Math.max(0, Math.min(1, progress));
  switch (clip.ken_burns) {
    case 'zoom_in':
      return { zoom: 1 + p * 0.14, dx: 0, dy: 0 };
    case 'zoom_out':
      return { zoom: 1.14 - p * 0.14, dx: 0, dy: 0 };
    case 'pan_up':
      return { zoom: 1.12, dx: 0, dy: (0.5 - p) * 32 };
    case 'pan_left':
      return { zoom: 1.12, dx: (0.5 - p) * 32, dy: 0 };
    case 'none':
    default:
      return { zoom: 1, dx: 0, dy: 0 };
  }
}

export function PreviewStage({
  edl,
  assetsById,
  currentTime,
  totalDuration,
  isPlaying,
  muted,
  selectedOverlayId,
  canUndo,
  canRedo,
  canSplit,
  drawMode,
  drawColor,
  drawWidth,
  drawGlow,
  showSafeZones,
  onToggleSafeZones,
  onAddStroke,
  onTimeChange,
  onTogglePlay,
  onToggleMute,
  onUndo,
  onRedo,
  onSplit,
  onSelectOverlay,
  onMoveOverlay,
}: PreviewStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameWrapRef = useRef<HTMLDivElement | null>(null);
  const mediaElsRef = useRef<Map<string, HTMLVideoElement | HTMLImageElement>>(new Map());
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const dragOverlayRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);
  const activeStrokeRef = useRef<Array<{ x: number; y: number }> | null>(null);
  const [liveStroke, setLiveStroke] = useState<Array<{ x: number; y: number }>>([]);
  const [mediaVersion, setMediaVersion] = useState(0);

  const aspectSpec = ASPECT_RATIO_SPECS[edl.canvas.aspect_ratio];
  const internalW = aspectSpec.width720;
  const internalH = aspectSpec.height720;

  const activeClips = edl.clips.filter((clip) => {
    const end = clip.position_in_timeline + getClipDuration(clip);
    return currentTime >= clip.position_in_timeline - 0.001 && currentTime <= end + 0.001;
  });
  const primaryClip = activeClips[activeClips.length - 1] ?? null;
  const backdrop =
    BACKDROP_PRESETS.find((b) => b.id === (primaryClip?.backdrop_id ?? 'none')) ??
    BACKDROP_PRESETS[0];

  // Preload video/image elements
  useEffect(() => {
    const needed = new Set<string>();
    for (const clip of edl.clips) {
      const asset = assetsById[clip.asset_id];
      if (!asset) continue;
      needed.add(asset.id);
      if (!mediaElsRef.current.has(asset.id)) {
        if (asset.type === 'video') {
          const video = document.createElement('video');
          video.src = asset.url;
          video.preload = 'auto';
          video.muted = true;
          video.playsInline = true;
          video.crossOrigin = 'anonymous';
          video.addEventListener('loadeddata', () => setMediaVersion((v) => v + 1));
          mediaElsRef.current.set(asset.id, video);
        } else if (asset.type === 'image') {
          const img = new Image();
          img.src = asset.url;
          img.crossOrigin = 'anonymous';
          img.addEventListener('load', () => setMediaVersion((v) => v + 1));
          mediaElsRef.current.set(asset.id, img);
        }
      }
    }
    for (const [id, el] of mediaElsRef.current.entries()) {
      if (!needed.has(id)) {
        if (el instanceof HTMLVideoElement) {
          el.pause();
          el.removeAttribute('src');
        }
        mediaElsRef.current.delete(id);
      }
    }
  }, [edl.clips, assetsById]);

  // Preload audio tracks
  useEffect(() => {
    const needed = new Set<string>();
    for (const tr of edl.audio_tracks) {
      const asset = assetsById[tr.asset_id];
      if (!asset) continue;
      needed.add(tr.id);
      if (!audioElsRef.current.has(tr.id)) {
        const audio = document.createElement('audio');
        audio.src = asset.url;
        audio.preload = 'auto';
        audioElsRef.current.set(tr.id, audio);
      }
    }
    for (const [id, el] of audioElsRef.current.entries()) {
      if (!needed.has(id)) {
        el.pause();
        el.removeAttribute('src');
        audioElsRef.current.delete(id);
      }
    }
  }, [edl.audio_tracks, assetsById]);

  // Sync audio tracks with playhead
  useEffect(() => {
    for (const tr of edl.audio_tracks) {
      const el = audioElsRef.current.get(tr.id);
      if (!el) continue;
      const trackDur = Math.max(0.1, tr.trim_end - tr.trim_start);
      const inRange = currentTime >= tr.start_time && currentTime <= tr.start_time + trackDur;
      if (!isPlaying || !inRange || muted) {
        if (!el.paused) el.pause();
        continue;
      }
      const targetSrcTime = tr.trim_start + (currentTime - tr.start_time);
      const effectiveVol = tr.duck_under_original ? tr.volume * 0.78 : tr.volume;
      el.volume = Math.max(0, Math.min(1, effectiveVol));
      if (Math.abs(el.currentTime - targetSrcTime) > 0.2) {
        try {
          el.currentTime = targetSrcTime;
        } catch {
          // ignore unready seek
        }
      }
      if (el.paused) el.play().catch(() => {});
    }
  }, [currentTime, isPlaying, muted, edl.audio_tracks]);

  // Composite active clip(s), transitions, LUT grade, vignette, and drawings
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.clearRect(0, 0, internalW, internalH);
    ctx.fillStyle = edl.canvas.background_color || '#000000';
    ctx.fillRect(0, 0, internalW, internalH);

    const renderSingleClip = (
      clip: EDLClip,
      alpha: number,
      slideOffsetX: number,
      extraZoom: number,
      glitchShift: number
    ) => {
      const asset = assetsById[clip.asset_id];
      if (!asset) return;
      const el = mediaElsRef.current.get(asset.id);
      if (!el) return;

      const clipDur = getClipDuration(clip);
      const localElapsed = Math.max(0, Math.min(clipDur, currentTime - clip.position_in_timeline));
      const progress = clipDur > 0 ? localElapsed / clipDur : 0;

      if (el instanceof HTMLVideoElement) {
        const targetSrc = Math.max(
          0,
          Math.min(Math.max(0.05, asset.duration_sec - 0.05), clip.start_trim + localElapsed * clip.speed)
        );
        if (Math.abs(el.currentTime - targetSrc) > (isPlaying ? 0.22 : 0.04)) {
          try {
            el.currentTime = targetSrc;
          } catch {
            // ignore seek before metadata
          }
        }
        el.playbackRate = Math.max(0.3, Math.min(3.0, clip.speed));
        if (isPlaying) {
          if (el.paused) el.play().catch(() => {});
        } else {
          if (!el.paused) el.pause();
        }
        if (el.readyState < 2) return;
      }

      const srcW = el instanceof HTMLVideoElement ? el.videoWidth : el.naturalWidth;
      const srcH = el instanceof HTMLVideoElement ? el.videoHeight : el.naturalHeight;
      if (!srcW || !srcH) return;

      const kb = computeKenBurns(clip, progress);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.filter = buildCssFilterString(clip.filter_preset, clip.color_adjust);
      drawCover(
        ctx,
        el,
        srcW,
        srcH,
        internalW,
        internalH,
        slideOffsetX + kb.dx + glitchShift,
        kb.dy,
        kb.zoom * extraZoom,
        Boolean(clip.mirror_x)
      );
      ctx.filter = 'none';

      const preset = FILTER_PRESETS[clip.filter_preset];
      if (preset?.tintOverlay) {
        ctx.fillStyle = preset.tintOverlay;
        ctx.fillRect(slideOffsetX, 0, internalW, internalH);
      }

      if (clip.vignette && clip.vignette > 0.02) {
        const rad = ctx.createRadialGradient(
          internalW / 2,
          internalH / 2,
          Math.min(internalW, internalH) * 0.25,
          internalW / 2,
          internalH / 2,
          Math.max(internalW, internalH) * 0.72
        );
        rad.addColorStop(0, 'rgba(0,0,0,0)');
        rad.addColorStop(1, `rgba(0,0,0,${Math.min(0.85, clip.vignette).toFixed(2)})`);
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, internalW, internalH);
      }
      ctx.restore();
    };

    const activeAssetIds = new Set(activeClips.map((c) => c.asset_id));
    for (const [id, el] of mediaElsRef.current.entries()) {
      if (!activeAssetIds.has(id) && el instanceof HTMLVideoElement && !el.paused) {
        el.pause();
      }
    }

    if (activeClips.length === 1) {
      renderSingleClip(activeClips[0], 1, 0, 1, 0);
    } else if (activeClips.length >= 2) {
      const outgoing = activeClips[0];
      const incoming = activeClips[activeClips.length - 1];
      const transDur = Math.max(0.05, incoming.transition_in.duration_sec);
      const p = Math.max(0, Math.min(1, (currentTime - incoming.position_in_timeline) / transDur));

      switch (incoming.transition_in.type) {
        case 'fade':
          renderSingleClip(outgoing, 1 - p, 0, 1, 0);
          renderSingleClip(incoming, p, 0, 1, 0);
          break;
        case 'slideleft':
          renderSingleClip(outgoing, 1, -p * internalW, 1, 0);
          renderSingleClip(incoming, 1, (1 - p) * internalW, 1, 0);
          break;
        case 'zoomin':
          renderSingleClip(outgoing, 1 - p, 0, 1 + p * 0.35, 0);
          renderSingleClip(incoming, p, 0, 1.25 - p * 0.25, 0);
          break;
        case 'glitch': {
          const jitter = Math.sin(p * Math.PI * 10) * 18 * (1 - p);
          renderSingleClip(outgoing, 1 - p, 0, 1, -jitter);
          renderSingleClip(incoming, p, 0, 1, jitter);
          break;
        }
        case 'whippan': {
          const ease = p * p * (3 - 2 * p);
          renderSingleClip(outgoing, 1 - ease * 0.4, ease * internalW, 1.04, 0);
          renderSingleClip(incoming, 1, (ease - 1) * internalW, 1.04, 0);
          break;
        }
        case 'none':
        default:
          renderSingleClip(incoming, 1, 0, 1, 0);
          break;
      }
    }

    ctx.restore();
  }, [edl, assetsById, currentTime, isPlaying, internalW, internalH, mediaVersion]);

  const pointFromEvent = (e: React.PointerEvent) => {
    const wrap = frameWrapRef.current;
    if (!wrap) return null;
    const rect = wrap.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, Number(((e.clientX - rect.left) / rect.width).toFixed(4)))),
      y: Math.max(0, Math.min(1, Number(((e.clientY - rect.top) / rect.height).toFixed(4)))),
    };
  };

  const handleDrawDown = (e: React.PointerEvent) => {
    if (!drawMode) return;
    const pt = pointFromEvent(e);
    if (!pt) return;
    activeStrokeRef.current = [pt];
    setLiveStroke([pt]);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleDrawMove = (e: React.PointerEvent) => {
    if (!drawMode || !activeStrokeRef.current) return;
    const pt = pointFromEvent(e);
    if (!pt) return;
    activeStrokeRef.current.push(pt);
    setLiveStroke([...activeStrokeRef.current]);
  };

  const handleDrawUp = () => {
    if (!activeStrokeRef.current) return;
    const pts = activeStrokeRef.current;
    activeStrokeRef.current = null;
    setLiveStroke([]);
    if (pts.length >= 2) {
      onAddStroke({
        id: `str_${Date.now()}`,
        color: drawColor,
        width: drawWidth,
        glow: drawGlow,
        points: pts,
      });
    }
  };

  const handleOverlayPointerDown = (e: React.PointerEvent, ov: EDLOverlay) => {
    if (drawMode) return;
    e.stopPropagation();
    onSelectOverlay(ov.id);
    dragOverlayRef.current = {
      id: ov.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: ov.position.x,
      origY: ov.position.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleOverlayPointerMove = (e: React.PointerEvent) => {
    const drag = dragOverlayRef.current;
    const wrap = frameWrapRef.current;
    if (!drag || !wrap) return;
    const rect = wrap.getBoundingClientRect();
    const dx = (e.clientX - drag.startX) / rect.width;
    const dy = (e.clientY - drag.startY) / rect.height;
    const nx = Math.max(0.08, Math.min(0.92, drag.origX + dx));
    const ny = Math.max(0.08, Math.min(0.92, drag.origY + dy));
    onMoveOverlay(drag.id, Number(nx.toFixed(3)), Number(ny.toFixed(3)));
  };

  const visibleOverlays = edl.overlays.filter(
    (ov) => currentTime >= ov.start_time && currentTime <= ov.end_time
  );

  const cssAspect =
    edl.canvas.aspect_ratio === '9:16'
      ? '9 / 16'
      : edl.canvas.aspect_ratio === '1:1'
        ? '1 / 1'
        : '16 / 9';

  const strokesToRender: DrawingStroke[] = [
    ...(edl.drawing_strokes ?? []),
    ...(liveStroke.length >= 2
      ? [{ id: 'live', color: drawColor, width: drawWidth, glow: drawGlow, points: liveStroke }]
      : []),
  ];

  const toSvgPath = (pts: Array<{ x: number; y: number }>) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${(p.x * 100).toFixed(2)} ${(p.y * 100).toFixed(2)}`).join(' ');

  return (
    <section className="flex min-h-0 flex-1 flex-col bg-[#000000]">
      {/* Live Canvas Stage */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-3 sm:p-5">
        {/* Safe zone toggle floating cleanly at top-right of stage */}
        {edl.canvas.aspect_ratio === '9:16' && (
          <button
            type="button"
            onClick={onToggleSafeZones}
            className={`absolute right-4 top-3 z-20 flex h-8 items-center gap-1.5 rounded-full px-3 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              showSafeZones
                ? 'bg-white text-black'
                : 'bg-[#1A1D24]/90 text-[#C4CAD6] hover:bg-[#262B36] hover:text-white'
            }`}
            title="Toggle Instagram Reels safe-zone overlay"
          >
            <Eye className="h-3.5 w-3.5" />
            Safe Zones
          </button>
        )}

        {drawMode && (
          <div className="pointer-events-none absolute left-4 top-3 z-20 rounded-full bg-[#FF5C38] px-3 py-1 text-[11px] font-semibold text-white">
            Drawing Mode · Drag on frame
          </div>
        )}

        <div
          ref={frameWrapRef}
          onPointerDown={handleDrawDown}
          onPointerMove={handleDrawMove}
          onPointerUp={handleDrawUp}
          className={`relative h-full max-h-[50vh] overflow-hidden rounded-2xl shadow-[0_28px_90px_rgba(0,0,0,0.9)] lg:max-h-full ${
            drawMode ? 'cursor-crosshair touch-none ring-2 ring-[#FF5C38]' : 'ring-1 ring-white/10'
          }`}
          style={{
            aspectRatio: cssAspect,
            maxWidth: '100%',
            background: backdrop.cssBackground,
          }}
        >
          {/* Video canvas with optional studio backdrop card framing */}
          <div
            className="h-full w-full overflow-hidden transition-transform duration-200"
            style={{
              transform: `scale(${backdrop.scale})`,
              borderRadius: `${backdrop.radiusPx}px`,
            }}
          >
            <canvas
              ref={canvasRef}
              width={internalW}
              height={internalH}
              className="block h-full w-full object-contain"
            />
          </div>

          {/* Drawing Annotation SVG Layer */}
          {strokesToRender.length > 0 && (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              {strokesToRender.map((s) => (
                <path
                  key={s.id}
                  d={toSvgPath(s.points)}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={s.width * 0.28}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={
                    s.glow
                      ? { filter: `drop-shadow(0 0 2.5px ${s.color}) drop-shadow(0 0 5px ${s.color})` }
                      : undefined
                  }
                />
              ))}
            </svg>
          )}

          {edl.clips.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
              <p className="font-display text-sm font-semibold text-[#D6DBE5]">Timeline is empty</p>
              <p className="mt-1 text-xs text-[#7C8597]">
                Add a clip or pick a template to start editing.
              </p>
            </div>
          )}

          {/* Synchronized interactive text, sticker, & karaoke caption overlays */}
          {visibleOverlays.map((ov) => {
            const elapsed = Math.max(0, currentTime - ov.start_time);
            const dur = Math.max(0.15, ov.end_time - ov.start_time);
            const anim = evaluateOverlayAnimation(ov.animation_preset, elapsed, dur, ov.content.length);
            const isSelected = ov.id === selectedOverlayId;
            const scaledFontPx = Math.max(12, Math.round(ov.style.font_size * 0.42));

            const words = ov.content.split(/\s+/).filter(Boolean);
            const activeWordIdx = Math.min(
              words.length - 1,
              Math.floor((elapsed / dur) * words.length)
            );

            return (
              <div
                key={ov.id}
                role="button"
                tabIndex={0}
                onPointerDown={(e) => handleOverlayPointerDown(e, ov)}
                onPointerMove={handleOverlayPointerMove}
                onPointerUp={() => {
                  dragOverlayRef.current = null;
                }}
                className={`absolute select-none touch-none ${
                  drawMode ? 'pointer-events-none' : 'cursor-move'
                } ${isSelected ? 'ring-1 ring-[#FF5C38] ring-offset-2 ring-offset-transparent' : ''}`}
                style={{
                  left: `${ov.position.x * 100}%`,
                  top: `${ov.position.y * 100}%`,
                  transform: `translate(-50%, -50%) translateY(${anim.offsetY}px) scale(${ov.position.scale * anim.scale}) rotate(${ov.position.rotation}deg)`,
                  opacity: anim.opacity,
                  maxWidth: '88%',
                }}
              >
                {ov.type === 'sticker' ? (
                  <span style={{ fontSize: `${Math.round(scaledFontPx * 2.1)}px`, lineHeight: 1 }}>
                    {ov.content}
                  </span>
                ) : ov.style.karaoke ? (
                  <div
                    className="rounded-lg px-3 py-1.5 font-extrabold uppercase leading-tight tracking-tight"
                    style={{
                      fontFamily: FONT_FAMILY_CSS[ov.style.font_family],
                      fontSize: `${scaledFontPx}px`,
                      backgroundColor: ov.style.background_color,
                      textAlign: ov.style.align,
                      textShadow: '0 2px 10px rgba(0,0,0,0.65)',
                    }}
                  >
                    {words.map((word, i) => (
                      <span
                        key={`${word}-${i}`}
                        className="mr-[0.28em] inline-block transition-colors duration-75 last:mr-0"
                        style={{
                          color:
                            i === activeWordIdx
                              ? ov.style.highlight_color || '#FF5C38'
                              : ov.style.color,
                          transform: i === activeWordIdx ? 'scale(1.06)' : 'scale(1)',
                        }}
                      >
                        {word}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div
                    className="rounded-lg px-3 py-1.5 font-semibold leading-tight tracking-tight"
                    style={{
                      fontFamily: FONT_FAMILY_CSS[ov.style.font_family],
                      fontSize: `${scaledFontPx}px`,
                      color: ov.style.color,
                      backgroundColor: ov.style.background_color,
                      textAlign: ov.style.align,
                      textShadow: '0 2px 12px rgba(0,0,0,0.45)',
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    {ov.content.slice(0, anim.visibleChars)}
                  </div>
                )}
              </div>
            );
          })}

          {/* Instagram Reels Safe-Zone Overlay */}
          {showSafeZones && edl.canvas.aspect_ratio === '9:16' && (
            <div className="pointer-events-none absolute inset-0 border-[1px] border-dashed border-white/25">
              {/* Top clearance guide */}
              <div className="absolute inset-x-0 top-0 flex h-[11%] items-end justify-center border-b border-dashed border-white/25 bg-black/20 pb-1">
                <span className="text-[9px] font-medium tracking-wide text-white/70">Reels header safe margin</span>
              </div>
              {/* Right action rail guide */}
              <div className="absolute bottom-[16%] right-2 flex flex-col items-center gap-3 text-white/60">
                <Heart className="h-4 w-4" />
                <MessageCircle className="h-4 w-4" />
                <Send className="h-4 w-4" />
              </div>
              {/* Bottom caption/audio bar clearance */}
              <div className="absolute inset-x-0 bottom-0 flex h-[19%] flex-col justify-end border-t border-dashed border-white/25 bg-black/25 p-3">
                <div className="h-2 w-24 rounded-full bg-white/30" />
                <div className="mt-1.5 h-2 w-36 rounded-full bg-white/20" />
                <span className="mt-1.5 text-[9px] text-white/60">Keep captions above this line</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Clean Edits-style Transport Bar */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-t border-[#181B22] bg-[#0B0C0F] px-4">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#C4CAD6] hover:bg-[#1A1D24] hover:text-white disabled:opacity-30"
            title="Undo"
            aria-label="Undo"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#C4CAD6] hover:bg-[#1A1D24] hover:text-white disabled:opacity-30"
            title="Redo"
            aria-label="Redo"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onSplit}
            disabled={!canSplit}
            className="ml-1 flex h-8 items-center gap-1.5 rounded-full bg-[#171A21] px-3 text-xs font-medium text-[#E6E9F0] hover:bg-[#232732] disabled:opacity-35 whitespace-nowrap shrink-0"
            title="Split clip at playhead"
          >
            <Scissors className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Split</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onTimeChange(0)}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#9BA3B4] hover:bg-[#1A1D24] hover:text-white"
            aria-label="Jump to start"
          >
            <SkipBack className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-black transition-transform hover:scale-105 active:scale-95"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 translate-x-[1px] fill-current" />}
          </button>
          <button
            type="button"
            onClick={() => onTimeChange(totalDuration)}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#9BA3B4] hover:bg-[#1A1D24] hover:text-white"
            aria-label="Jump to end"
          >
            <SkipForward className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="font-mono text-xs tabular-nums">
            <span className="text-white">{formatTimecode(currentTime)}</span>
            <span className="mx-1 text-[#5A6275]">/</span>
            <span className="text-[#7C8597]">{formatTimecode(totalDuration)}</span>
          </div>
          <button
            type="button"
            onClick={onToggleMute}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#C4CAD6] hover:bg-[#1A1D24] hover:text-white"
            aria-label={muted ? 'Unmute preview' : 'Mute preview'}
          >
            {muted ? <VolumeX className="h-4 w-4 text-[#FF5C38]" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </section>
  );
}
