import { useRef, useState } from 'react';
import {
  Activity,
  Captions,
  Film,
  Frame,
  Gauge,
  GripVertical,
  Mic,
  Minus,
  Music,
  Palette,
  PenTool,
  Plus,
  SlidersHorizontal,
  Trash2,
  Type,
  Wand2,
} from 'lucide-react';
import {
  TRANSITION_SPECS,
  formatTimecode,
  getClipDuration,
  type EDLAudioTrack,
  type EDLClip,
  type EDLDocument,
  type EDLOverlay,
  type MediaAsset,
} from '../edl-schema';

export type StudioTool =
  | 'edit'
  | 'speed'
  | 'filters'
  | 'adjust'
  | 'captions'
  | 'draw'
  | 'backdrop';

interface TimelinePanelProps {
  edl: EDLDocument;
  assetsById: Record<string, MediaAsset>;
  currentTime: number;
  totalDuration: number;
  activeTool: StudioTool;
  selectedClipId: string | null;
  selectedOverlayId: string | null;
  selectedAudioId: string | null;
  hasAudioBeats: boolean;
  onSelectTool: (tool: StudioTool) => void;
  onOpenVoiceover: () => void;
  onSyncToBeats: () => void;
  onSeek: (time: number) => void;
  onSelectClip: (id: string) => void;
  onSelectTransition: (clipId: string) => void;
  onSelectOverlay: (id: string) => void;
  onSelectAudio: (id: string) => void;
  onClearSelection: () => void;
  onReorderClips: (fromIndex: number, toIndex: number) => void;
  onTrimClipEnd: (clipId: string, newEndTrim: number) => void;
  onMoveOverlayTiming: (overlayId: string, newStart: number, newEnd: number) => void;
  onDeleteSelected: () => void;
}

const TOOL_DOCK_ITEMS: Array<{ id: StudioTool; label: string; Icon: typeof SlidersHorizontal }> = [
  { id: 'edit', label: 'Edit', Icon: Film },
  { id: 'speed', label: 'Speed', Icon: Gauge },
  { id: 'filters', label: 'Filters', Icon: Wand2 },
  { id: 'adjust', label: 'Adjust', Icon: SlidersHorizontal },
  { id: 'captions', label: 'Captions', Icon: Captions },
  { id: 'draw', label: 'Markup', Icon: PenTool },
  { id: 'backdrop', label: 'Frame', Icon: Frame },
];

export function TimelinePanel({
  edl,
  assetsById,
  currentTime,
  totalDuration,
  activeTool,
  selectedClipId,
  selectedOverlayId,
  selectedAudioId,
  hasAudioBeats,
  onSelectTool,
  onOpenVoiceover,
  onSyncToBeats,
  onSeek,
  onSelectClip,
  onSelectTransition,
  onSelectOverlay,
  onSelectAudio,
  onClearSelection,
  onReorderClips,
  onTrimClipEnd,
  onMoveOverlayTiming,
  onDeleteSelected,
}: TimelinePanelProps) {
  const [pxPerSec, setPxPerSec] = useState(84);
  const [dragFromIdx, setDragFromIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [snapToBeats, setSnapToBeats] = useState(true);
  const rulerRef = useRef<HTMLDivElement | null>(null);

  const displayDuration = Math.max(12, Math.ceil(totalDuration + 3));
  const trackWidth = displayDuration * pxPerSec;

  const beatMarkers = edl.audio_tracks.flatMap((t) =>
    t.beat_markers.map((b) => t.start_time + (b - t.trim_start)).filter((tSec) => tSec >= 0)
  );

  const applySnap = (timeSec: number): number => {
    if (!snapToBeats || beatMarkers.length === 0) return timeSec;
    for (const marker of beatMarkers) {
      if (Math.abs(timeSec - marker) < 0.12) return marker;
    }
    return timeSec;
  };

  const clientXToTime = (clientX: number): number => {
    const el = rulerRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(trackWidth, clientX - rect.left));
    return Number(Math.max(0, Math.min(displayDuration, applySnap(x / pxPerSec))).toFixed(3));
  };

  const handleRulerPointerDown = (e: React.PointerEvent) => {
    onSeek(clientXToTime(e.clientX));
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleRulerPointerMove = (e: React.PointerEvent) => {
    if (e.buttons !== 1) return;
    onSeek(clientXToTime(e.clientX));
  };

  const startClipTrim = (e: React.PointerEvent, clip: EDLClip) => {
    e.stopPropagation();
    const startX = e.clientX;
    const origEnd = clip.end_trim;
    const asset = assetsById[clip.asset_id];
    const maxEnd = asset?.type === 'image' ? 15 : asset?.duration_sec ?? 30;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dSource = (dx / pxPerSec) * clip.speed;
      const nextEnd = Math.max(clip.start_trim + 0.4, Math.min(maxEnd, origEnd + dSource));
      onTrimClipEnd(clip.id, Number(nextEnd.toFixed(3)));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startOverlayDrag = (e: React.PointerEvent, ov: EDLOverlay, mode: 'move' | 'trim-end') => {
    e.stopPropagation();
    onSelectOverlay(ov.id);
    const startX = e.clientX;
    const origStart = ov.start_time;
    const origEnd = ov.end_time;
    const dur = origEnd - origStart;

    const onMove = (ev: PointerEvent) => {
      const dt = (ev.clientX - startX) / pxPerSec;
      if (mode === 'move') {
        const nextStart = Math.max(0, Number((origStart + dt).toFixed(2)));
        onMoveOverlayTiming(ov.id, nextStart, Number((nextStart + dur).toFixed(2)));
      } else {
        const nextEnd = Math.max(origStart + 0.35, Number((origEnd + dt).toFixed(2)));
        onMoveOverlayTiming(ov.id, origStart, nextEnd);
      }
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const majorStep = pxPerSec < 50 ? 2 : 1;
  const ticks: number[] = [];
  for (let s = 0; s <= displayDuration; s += majorStep) ticks.push(s);
  const hasSelection = Boolean(selectedClipId || selectedOverlayId || selectedAudioId);

  return (
    <section className="flex h-[248px] shrink-0 flex-col border-t border-[#1D2028] bg-[#0B0C0F]">
      {/* Instagram Edits Style Tool Action Dock */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[#181B22] bg-[#0E1015] px-3">
        <div className="studio-scroll flex items-center gap-1 overflow-x-auto py-1">
          {TOOL_DOCK_ITEMS.map(({ id, label, Icon }) => {
            const active = activeTool === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTool(id)}
                className={`flex h-7 items-center gap-1.5 rounded-full px-3 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-black'
                    : 'text-[#A8B0C0] hover:bg-[#1C2029] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}

          <div className="mx-1.5 h-4 w-px shrink-0 bg-[#232732]" />

          <button
            type="button"
            onClick={onOpenVoiceover}
            className="flex h-7 items-center gap-1.5 rounded-full bg-[#191C24] px-3 text-[11px] font-medium text-[#E6E9F0] hover:bg-[#252A36] whitespace-nowrap shrink-0"
          >
            <Mic className="h-3.5 w-3.5 text-[#FF5C38]" />
            Voiceover
          </button>

          {hasAudioBeats && (
            <button
              type="button"
              onClick={onSyncToBeats}
              className="flex h-7 items-center gap-1.5 rounded-full bg-[#191C24] px-3 text-[11px] font-medium text-[#FFD0C4] hover:bg-[#FF5C38]/25 whitespace-nowrap shrink-0"
              title="Auto-align clip durations to audio beats"
            >
              <Activity className="h-3.5 w-3.5 text-[#FF5C38]" />
              Beat Sync
            </button>
          )}

          {hasSelection && (
            <button
              type="button"
              onClick={onDeleteSelected}
              className="flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium text-[#FCA5A5] hover:bg-[#EF4444]/15 whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3 w-3" />
              Delete
            </button>
          )}
        </div>

        <div className="hidden items-center gap-2 shrink-0 md:flex">
          <button
            type="button"
            onClick={() => setSnapToBeats((s) => !s)}
            className={`rounded-full px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
              snapToBeats ? 'bg-[#FF5C38]/15 text-[#FF8A70]' : 'text-[#7C8597] hover:text-white'
            }`}
          >
            Snap
          </button>
          <button
            type="button"
            onClick={() => setPxPerSec((z) => Math.max(38, z - 16))}
            className="flex h-7 w-7 items-center justify-center rounded-full text-[#8C95A6] hover:bg-[#1E222B] hover:text-white"
            aria-label="Zoom out timeline"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <input
            type="range"
            min={38}
            max={160}
            step={2}
            value={pxPerSec}
            onChange={(e) => setPxPerSec(Number(e.target.value))}
            className="studio-slider w-16"
            aria-label="Timeline zoom"
          />
          <button
            type="button"
            onClick={() => setPxPerSec((z) => Math.min(160, z + 16))}
            className="flex h-7 w-7 items-center justify-center rounded-full text-[#8C95A6] hover:bg-[#1E222B] hover:text-white"
            aria-label="Zoom in timeline"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Tracks Layout */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="w-[68px] shrink-0 border-r border-[#181B22] bg-[#0D0F14] sm:w-[86px]">
          <div className="h-7 border-b border-[#181B22]" />
          <div className="flex h-11 items-center gap-1.5 border-b border-[#151820] px-2.5 text-[11px] text-[#8C95A6]">
            <Type className="h-3.5 w-3.5 shrink-0 text-[#F5C451]" />
            <span className="truncate">Text</span>
          </div>
          <div className="flex h-16 items-center gap-1.5 border-b border-[#151820] px-2.5 text-[11px] text-[#8C95A6]">
            <Film className="h-3.5 w-3.5 shrink-0 text-white" />
            <span className="truncate">Clips</span>
          </div>
          <div className="flex h-12 items-center gap-1.5 px-2.5 text-[11px] text-[#8C95A6]">
            <Music className="h-3.5 w-3.5 shrink-0 text-[#FF5C38]" />
            <span className="truncate">Audio</span>
          </div>
        </div>

        <div
          className="studio-scroll relative flex-1 overflow-x-auto overflow-y-hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClearSelection();
          }}
        >
          <div className="relative h-full" style={{ width: `${trackWidth}px` }}>
            {/* Ruler */}
            <div
              ref={rulerRef}
              onPointerDown={handleRulerPointerDown}
              onPointerMove={handleRulerPointerMove}
              className="relative h-7 cursor-ew-resize select-none border-b border-[#181B22] bg-[#090A0D]"
            >
              {ticks.map((sec) => (
                <div
                  key={sec}
                  className="absolute top-0 flex h-full flex-col justify-between"
                  style={{ left: `${sec * pxPerSec}px` }}
                >
                  <span className="pl-1 pt-0.5 font-mono text-[10px] tabular-nums text-[#6E7789]">
                    {formatTimecode(sec).slice(0, 5)}
                  </span>
                  <span className="h-1.5 w-px bg-[#272C38]" />
                </div>
              ))}
              {beatMarkers.map((b, i) => (
                <span
                  key={`${b}-${i}`}
                  className="pointer-events-none absolute bottom-0 h-1.5 w-[2px] -translate-x-1/2 rounded-full bg-[#FF5C38]/80"
                  style={{ left: `${b * pxPerSec}px` }}
                />
              ))}
            </div>

            {/* Overlays / Captions Track */}
            <div className="relative h-11 border-b border-[#151820] bg-[#0D0F14]/40">
              {edl.overlays.map((ov) => {
                const left = ov.start_time * pxPerSec;
                const width = Math.max(38, (ov.end_time - ov.start_time) * pxPerSec);
                const selected = ov.id === selectedOverlayId;
                return (
                  <div
                    key={ov.id}
                    onPointerDown={(e) => startOverlayDrag(e, ov, 'move')}
                    className={`absolute top-1.5 flex h-8 cursor-grab items-center justify-between overflow-hidden rounded-lg px-2 text-[11px] font-medium active:cursor-grabbing ${
                      selected
                        ? 'bg-[#F5C451] text-[#0B0C0F]'
                        : ov.style.karaoke
                          ? 'border border-[#FF5C38]/60 bg-[#2C1A16] text-[#FFD0C4]'
                          : 'border border-[#5F4B26] bg-[#241E14] text-[#F5C451] hover:border-[#A8823A]'
                    }`}
                    style={{ left: `${left}px`, width: `${width}px` }}
                  >
                    <span className="truncate pr-2">{ov.content}</span>
                    <button
                      type="button"
                      onPointerDown={(e) => startOverlayDrag(e, ov, 'trim-end')}
                      className="h-full w-2 shrink-0 cursor-ew-resize rounded-r bg-current/25 hover:bg-current/50"
                      aria-label="Trim overlay duration"
                    />
                  </div>
                );
              })}
            </div>

            {/* Video Clips Track with Edits-style inline Transition Nodes */}
            <div className="relative h-16 border-b border-[#151820] bg-[#0A0B0E]">
              {edl.clips.map((clip, idx) => {
                const asset = assetsById[clip.asset_id];
                const dur = getClipDuration(clip);
                const left = clip.position_in_timeline * pxPerSec;
                const width = Math.max(48, dur * pxPerSec);
                const selected = clip.id === selectedClipId;
                const isDropTarget = dragOverIdx === idx && dragFromIdx !== idx;
                const hasTrans = idx > 0 && clip.transition_in.type !== 'none';

                return (
                  <div key={clip.id}>
                    <div
                      draggable
                      onDragStart={() => setDragFromIdx(idx)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverIdx(idx);
                      }}
                      onDragLeave={() => setDragOverIdx(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragFromIdx !== null && dragFromIdx !== idx) {
                          onReorderClips(dragFromIdx, idx);
                        }
                        setDragFromIdx(null);
                        setDragOverIdx(null);
                      }}
                      onDragEnd={() => {
                        setDragFromIdx(null);
                        setDragOverIdx(null);
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectClip(clip.id);
                      }}
                      className={`group absolute top-1.5 flex h-13 cursor-pointer overflow-hidden rounded-xl transition-shadow ${
                        selected
                          ? 'z-10 ring-2 ring-white shadow-lg'
                          : isDropTarget
                            ? 'z-10 ring-2 ring-[#38BDF8]'
                            : 'ring-1 ring-[#2B303D] hover:ring-[#4A5368]'
                      }`}
                      style={{ left: `${left}px`, width: `${width}px` }}
                    >
                      <div
                        className="h-full w-full bg-[#1B1E25] bg-cover bg-center"
                        style={{
                          backgroundImage: asset?.thumbnail_url ? `url(${asset.thumbnail_url})` : undefined,
                        }}
                      >
                        <div className="flex h-full w-full flex-col justify-between bg-gradient-to-r from-black/75 via-black/25 to-black/70 px-2.5 py-1">
                          <span className="flex min-w-0 items-center gap-1 text-[11px] font-medium text-white drop-shadow">
                            <GripVertical className="h-3 w-3 shrink-0 opacity-65" />
                            <span className="truncate">{asset?.name ?? 'Clip'}</span>
                          </span>
                          <div className="flex items-center gap-1.5 font-mono text-[10px] tabular-nums text-white/90">
                            <span>{dur.toFixed(1)}s</span>
                            {Math.abs(clip.speed - 1) > 0.02 && (
                              <span className="text-[#FF8A70]">{clip.speed.toFixed(2)}×</span>
                            )}
                            {clip.filter_preset !== 'none' && (
                              <Palette className="h-2.5 w-2.5 text-[#F5C451]" />
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Tactile right-edge trim handle */}
                      <div
                        onPointerDown={(e) => startClipTrim(e, clip)}
                        className={`absolute bottom-0 right-0 top-0 flex w-3 cursor-ew-resize items-center justify-center transition-colors ${
                          selected ? 'bg-white text-black' : 'bg-black/55 text-white hover:bg-white hover:text-black'
                        }`}
                        title="Drag to trim clip end"
                      >
                        <span className="h-5 w-[2px] rounded-full bg-current" />
                      </div>
                    </div>

                    {/* Inline Inter-Clip Transition Node (Instagram Edits signature) */}
                    {idx > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectTransition(clip.id);
                        }}
                        className={`absolute top-1/2 z-20 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-md border text-[9px] font-bold shadow-md transition-transform hover:scale-110 ${
                          hasTrans
                            ? 'border-[#FF5C38] bg-[#181B22] text-[#FF5C38]'
                            : 'border-[#3A4152] bg-[#13151A] text-[#C4CAD6] hover:border-white hover:text-white'
                        }`}
                        style={{ left: `${left}px` }}
                        title={
                          hasTrans
                            ? `Transition: ${TRANSITION_SPECS[clip.transition_in.type].label}`
                            : 'Add transition'
                        }
                        aria-label={`Edit transition before clip ${idx + 1}`}
                      >
                        {hasTrans ? '◆' : '+'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Audio Track */}
            <div className="relative h-12 bg-[#0D0F14]/40">
              {edl.audio_tracks.map((tr: EDLAudioTrack) => {
                const asset = assetsById[tr.asset_id];
                const dur = Math.max(0.5, tr.trim_end - tr.trim_start);
                const left = tr.start_time * pxPerSec;
                const width = dur * pxPerSec;
                const selected = tr.id === selectedAudioId;
                const peaks =
                  asset?.peaks ??
                  Array.from({ length: 48 }, (_, i) => 0.35 + 0.4 * Math.abs(Math.sin(i * 0.55)));

                return (
                  <div
                    key={tr.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectAudio(tr.id);
                    }}
                    className={`absolute top-1.5 flex h-9 cursor-pointer flex-col justify-between overflow-hidden rounded-lg px-2 py-1 ${
                      selected
                        ? 'ring-2 ring-white bg-[#351B18]'
                        : 'border border-[#4B2926] bg-[#1C1213] hover:border-[#8C453E]'
                    }`}
                    style={{ left: `${left}px`, width: `${width}px` }}
                  >
                    <span className="relative z-10 truncate text-[10px] font-medium text-[#FFD0C4]">
                      {asset?.name ?? 'Audio Track'}
                    </span>
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-5 items-end gap-[2px] px-1 opacity-75">
                      {peaks.map((p, i) => (
                        <span
                          key={i}
                          className="flex-1 rounded-t-[1px] bg-[#FF5C38]"
                          style={{ height: `${Math.max(15, Math.round(p * 100))}%` }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* White Crisp Playhead (Edits aesthetic) */}
            <div
              className="pointer-events-none absolute bottom-0 top-0 z-30 w-[2px] bg-white shadow-[0_0_8px_rgba(255,255,255,0.5)]"
              style={{ left: `${currentTime * pxPerSec}px` }}
            >
              <div className="h-2.5 w-2.5 -translate-x-[4px] rounded-b-sm bg-white" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
