import { Copy, Eraser, FlipHorizontal, Plus, Trash2, Undo2 } from 'lucide-react';
import {
  ASPECT_RATIO_SPECS,
  BACKDROP_PRESETS,
  CAPTION_STYLE_PRESETS,
  FILTER_PRESETS,
  FONT_FAMILY_LABEL,
  SPEED_CURVE_PRESETS,
  TRANSITION_SPECS,
  formatTimecode,
  getClipDuration,
  type AspectRatioPreset,
  type CaptionStyleSpec,
  type EDLAudioTrack,
  type EDLClip,
  type EDLDocument,
  type EDLOverlay,
  type FilterPresetId,
  type KenBurnsPreset,
  type MediaAsset,
  type OverlayFontFamily,
  type TextAnimationPreset,
  type TransitionType,
} from '../edl-schema';
import type { StudioTool } from './TimelinePanel';

interface InspectorPanelProps {
  projectTitle: string;
  edl: EDLDocument;
  assetsById: Record<string, MediaAsset>;
  activeTool: StudioTool;
  selectedClip: EDLClip | null;
  selectedOverlay: EDLOverlay | null;
  selectedAudio: EDLAudioTrack | null;
  saveStatus: 'saved' | 'saving' | 'error';
  drawColor: string;
  drawWidth: number;
  drawGlow: boolean;
  onChangeDrawColor: (c: string) => void;
  onChangeDrawWidth: (w: number) => void;
  onToggleDrawGlow: () => void;
  onUndoStroke: () => void;
  onClearStrokes: () => void;
  onAddCaption: (style: CaptionStyleSpec) => void;
  onSelectOverlay: (id: string) => void;
  onUpdateProjectTitle: (title: string) => void;
  onChangeAspectRatio: (ratio: AspectRatioPreset) => void;
  onUpdateClip: (clipId: string, patch: Partial<EDLClip>) => void;
  onDuplicateClip: (clipId: string) => void;
  onDeleteClip: (clipId: string) => void;
  onUpdateOverlay: (overlayId: string, patch: Partial<EDLOverlay>) => void;
  onDeleteOverlay: (overlayId: string) => void;
  onUpdateAudio: (audioId: string, patch: Partial<EDLAudioTrack>) => void;
  onDeleteAudio: (audioId: string) => void;
}

const SPEED_OPTIONS = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 3.0];
const TEXT_COLORS = ['#FFFFFF', '#FF5C38', '#F5C451', '#38BDF8', '#4ADE80', '#0B0C0F'];
const DRAW_COLORS = ['#FFFFFF', '#FF5C38', '#F5C451', '#38BDF8', '#4ADE80', '#F472B6'];
const ANIM_OPTIONS: Array<{ id: TextAnimationPreset; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'pop', label: 'Pop' },
  { id: 'typewriter', label: 'Type' },
  { id: 'bounce', label: 'Bounce' },
  { id: 'fade', label: 'Fade' },
];
const KEN_BURNS_OPTIONS: Array<{ id: KenBurnsPreset; label: string }> = [
  { id: 'none', label: 'Static' },
  { id: 'zoom_in', label: 'Zoom In' },
  { id: 'zoom_out', label: 'Zoom Out' },
  { id: 'pan_up', label: 'Pan Up' },
  { id: 'pan_left', label: 'Pan Left' },
];

export function InspectorPanel({
  projectTitle,
  edl,
  assetsById,
  activeTool,
  selectedClip,
  selectedOverlay,
  selectedAudio,
  saveStatus,
  drawColor,
  drawWidth,
  drawGlow,
  onChangeDrawColor,
  onChangeDrawWidth,
  onToggleDrawGlow,
  onUndoStroke,
  onClearStrokes,
  onAddCaption,
  onSelectOverlay,
  onUpdateProjectTitle,
  onChangeAspectRatio,
  onUpdateClip,
  onDuplicateClip,
  onDeleteClip,
  onUpdateOverlay,
  onDeleteOverlay,
  onUpdateAudio,
  onDeleteAudio,
}: InspectorPanelProps) {
  const targetClip = selectedClip ?? edl.clips[0] ?? null;

  const panelTitle =
    activeTool === 'captions'
      ? 'Auto-Captions'
      : activeTool === 'draw'
        ? 'Markup Brush'
        : activeTool === 'speed'
          ? 'Speed & Curves'
          : activeTool === 'filters'
            ? 'Filters & Transitions'
            : activeTool === 'adjust'
              ? 'Color Adjust'
              : activeTool === 'backdrop'
                ? 'Frame & Cutout'
                : selectedOverlay
                  ? selectedOverlay.type === 'sticker'
                    ? 'Sticker'
                    : 'Text Overlay'
                  : selectedAudio
                    ? 'Audio Track'
                    : selectedClip
                      ? 'Clip Properties'
                      : 'Canvas';

  return (
    <aside className="flex h-full flex-col border-l border-[#1A1D24] bg-[#0F1116]">
      <div className="flex items-center justify-between border-b border-[#1A1D24] px-4 py-3">
        <h2 className="font-display text-xs font-semibold tracking-wide text-[#E6E9F0]">
          {panelTitle}
        </h2>
        <span className="text-[11px] text-[#6E7789]">
          {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'error' ? 'Error' : 'Saved'}
        </span>
      </div>

      <div className="studio-scroll flex-1 overflow-y-auto p-4">
        {activeTool === 'captions' ? (
          <CaptionsToolPanel
            overlays={edl.overlays.filter((o) => o.type === 'text')}
            onAddCaption={onAddCaption}
            onSelectOverlay={onSelectOverlay}
            onUpdateOverlay={onUpdateOverlay}
            onDeleteOverlay={onDeleteOverlay}
          />
        ) : activeTool === 'draw' ? (
          <DrawToolPanel
            strokeCount={edl.drawing_strokes?.length ?? 0}
            drawColor={drawColor}
            drawWidth={drawWidth}
            drawGlow={drawGlow}
            onChangeColor={onChangeDrawColor}
            onChangeWidth={onChangeDrawWidth}
            onToggleGlow={onToggleDrawGlow}
            onUndoStroke={onUndoStroke}
            onClearStrokes={onClearStrokes}
          />
        ) : activeTool === 'speed' && targetClip ? (
          <SpeedToolPanel
            clip={targetClip}
            onUpdate={(patch) => onUpdateClip(targetClip.id, patch)}
          />
        ) : activeTool === 'filters' && targetClip ? (
          <FiltersToolPanel
            clip={targetClip}
            onUpdate={(patch) => onUpdateClip(targetClip.id, patch)}
          />
        ) : activeTool === 'adjust' && targetClip ? (
          <AdjustToolPanel
            clip={targetClip}
            onUpdate={(patch) => onUpdateClip(targetClip.id, patch)}
          />
        ) : activeTool === 'backdrop' && targetClip ? (
          <BackdropToolPanel
            clip={targetClip}
            aspectRatio={edl.canvas.aspect_ratio}
            onChangeAspectRatio={onChangeAspectRatio}
            onUpdate={(patch) => onUpdateClip(targetClip.id, patch)}
          />
        ) : selectedOverlay ? (
          <OverlayInspector
            overlay={selectedOverlay}
            onUpdate={(patch) => onUpdateOverlay(selectedOverlay.id, patch)}
            onDelete={() => onDeleteOverlay(selectedOverlay.id)}
          />
        ) : selectedAudio ? (
          <AudioInspector
            track={selectedAudio}
            asset={assetsById[selectedAudio.asset_id]}
            onUpdate={(patch) => onUpdateAudio(selectedAudio.id, patch)}
            onDelete={() => onDeleteAudio(selectedAudio.id)}
          />
        ) : selectedClip ? (
          <ClipQuickInspector
            clip={selectedClip}
            asset={assetsById[selectedClip.asset_id]}
            onUpdate={(patch) => onUpdateClip(selectedClip.id, patch)}
            onDuplicate={() => onDuplicateClip(selectedClip.id)}
            onDelete={() => onDeleteClip(selectedClip.id)}
          />
        ) : (
          <div className="space-y-5">
            <div>
              <label className="mb-1.5 block text-xs text-[#9BA3B4]" htmlFor="project-title">
                Project title
              </label>
              <input
                id="project-title"
                type="text"
                value={projectTitle}
                onChange={(e) => onUpdateProjectTitle(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#262B36] bg-[#0B0C0F] px-3 text-sm text-white outline-none focus:border-[#FF5C38]"
              />
            </div>

            <div>
              <p className="mb-2 text-xs text-[#9BA3B4]">Canvas format</p>
              <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-[#0B0C0F] p-1">
                {(['9:16', '1:1', '16:9'] as AspectRatioPreset[]).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => onChangeAspectRatio(ratio)}
                    className={`rounded-md py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      edl.canvas.aspect_ratio === ratio
                        ? 'bg-white text-black'
                        : 'text-[#8C95A6] hover:text-white'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-[#6E7789]">
                {ASPECT_RATIO_SPECS[edl.canvas.aspect_ratio].description}
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

function SpeedToolPanel({ clip, onUpdate }: { clip: EDLClip; onUpdate: (p: Partial<EDLClip>) => void }) {
  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2.5 text-xs text-[#9BA3B4]">Speed Curves</p>
        <div className="grid grid-cols-2 gap-2">
          {SPEED_CURVE_PRESETS.map((curve) => {
            const active = (clip.speed_curve ?? 'normal') === curve.id;
            const pathD = curve.points
              .map((y, i) => `${i === 0 ? 'M' : 'L'} ${(i / (curve.points.length - 1)) * 100} ${(1 - y) * 32 + 4}`)
              .join(' ');
            return (
              <button
                key={curve.id}
                type="button"
                onClick={() => onUpdate({ speed: curve.avgSpeed, speed_curve: curve.id })}
                className={`rounded-xl border p-2.5 text-left transition-colors ${
                  active
                    ? 'border-white bg-[#1C2029]'
                    : 'border-[#232732] bg-[#14171D] hover:border-[#3A4152]'
                }`}
              >
                <svg viewBox="0 0 100 40" className="h-7 w-full">
                  <path
                    d={pathD}
                    fill="none"
                    stroke={active ? '#FF5C38' : '#7C8597'}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="text-[11px] font-medium text-white">{curve.label}</span>
                  <span className="font-mono text-[10px] tabular-nums text-[#8C95A6]">
                    {curve.avgSpeed}×
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2 border-t border-[#1D2028] pt-4">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#9BA3B4]">Constant Speed</span>
          <span className="font-mono tabular-nums text-[#FF5C38]">{clip.speed.toFixed(2)}×</span>
        </div>
        <input
          type="range"
          min={0.3}
          max={3.0}
          step={0.05}
          value={clip.speed}
          onChange={(e) => onUpdate({ speed: Number(e.target.value), speed_curve: 'normal' })}
          className="studio-slider w-full"
        />
        <div className="flex flex-wrap gap-1 pt-1">
          {SPEED_OPTIONS.map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => onUpdate({ speed: sp, speed_curve: 'normal' })}
              className={`rounded-md px-2 py-1 font-mono text-[10px] tabular-nums ${
                Math.abs(clip.speed - sp) < 0.02
                  ? 'bg-white text-black'
                  : 'bg-[#191C24] text-[#9BA3B4] hover:text-white'
              }`}
            >
              {sp}×
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function FiltersToolPanel({ clip, onUpdate }: { clip: EDLClip; onUpdate: (p: Partial<EDLClip>) => void }) {
  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2.5 text-xs text-[#9BA3B4]">Color Grade Presets</p>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(FILTER_PRESETS) as FilterPresetId[]).map((presetId) => {
            const preset = FILTER_PRESETS[presetId];
            const active = clip.filter_preset === presetId;
            return (
              <button
                key={presetId}
                type="button"
                onClick={() => onUpdate({ filter_preset: presetId })}
                className={`flex items-center gap-2.5 rounded-xl border p-2 text-left transition-colors ${
                  active
                    ? 'border-white bg-[#1C2029]'
                    : 'border-[#232732] bg-[#14171D] hover:border-[#3A4152]'
                }`}
              >
                <span
                  className="h-8 w-8 shrink-0 rounded-lg"
                  style={{ background: preset.swatch }}
                />
                <span className="truncate text-xs font-medium text-[#E6E9F0]">{preset.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2.5 border-t border-[#1D2028] pt-4">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#9BA3B4]">Transition In</span>
          <span className="font-mono tabular-nums text-[#D6DBE5]">
            {clip.transition_in.duration_sec.toFixed(2)}s
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {(Object.keys(TRANSITION_SPECS) as TransitionType[]).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() =>
                onUpdate({
                  transition_in: {
                    type,
                    duration_sec: TRANSITION_SPECS[type].defaultDuration,
                  },
                })
              }
              className={`rounded-lg py-2 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                clip.transition_in.type === type
                  ? 'bg-white text-black'
                  : 'bg-[#191C24] text-[#C4CAD6] hover:bg-[#232834]'
              }`}
            >
              {TRANSITION_SPECS[type].label}
            </button>
          ))}
        </div>
        {clip.transition_in.type !== 'none' && (
          <input
            type="range"
            min={0.15}
            max={1.2}
            step={0.05}
            value={clip.transition_in.duration_sec}
            onChange={(e) =>
              onUpdate({
                transition_in: { ...clip.transition_in, duration_sec: Number(e.target.value) },
              })
            }
            className="studio-slider mt-1 w-full"
          />
        )}
      </div>
    </div>
  );
}

function AdjustToolPanel({ clip, onUpdate }: { clip: EDLClip; onUpdate: (p: Partial<EDLClip>) => void }) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#9BA3B4]">Brightness</span>
          <span className="font-mono tabular-nums text-white">
            {clip.color_adjust.brightness >= 0 ? '+' : ''}
            {Math.round(clip.color_adjust.brightness * 100)}
          </span>
        </div>
        <input
          type="range"
          min={-0.4}
          max={0.4}
          step={0.02}
          value={clip.color_adjust.brightness}
          onChange={(e) =>
            onUpdate({ color_adjust: { ...clip.color_adjust, brightness: Number(e.target.value) } })
          }
          className="studio-slider w-full"
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#9BA3B4]">Contrast</span>
          <span className="font-mono tabular-nums text-white">
            {Math.round((clip.color_adjust.contrast - 1) * 100)}
          </span>
        </div>
        <input
          type="range"
          min={0.6}
          max={1.6}
          step={0.02}
          value={clip.color_adjust.contrast}
          onChange={(e) =>
            onUpdate({ color_adjust: { ...clip.color_adjust, contrast: Number(e.target.value) } })
          }
          className="studio-slider w-full"
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#9BA3B4]">Saturation</span>
          <span className="font-mono tabular-nums text-white">
            {Math.round((clip.color_adjust.saturation - 1) * 100)}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={2.0}
          step={0.02}
          value={clip.color_adjust.saturation}
          onChange={(e) =>
            onUpdate({ color_adjust: { ...clip.color_adjust, saturation: Number(e.target.value) } })
          }
          className="studio-slider w-full"
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#9BA3B4]">Vignette</span>
          <span className="font-mono tabular-nums text-white">
            {Math.round((clip.vignette ?? 0) * 100)}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={0.85}
          step={0.05}
          value={clip.vignette ?? 0}
          onChange={(e) => onUpdate({ vignette: Number(e.target.value) })}
          className="studio-slider w-full"
        />
      </div>

      <div className="flex items-center gap-2 border-t border-[#1D2028] pt-4">
        <button
          type="button"
          onClick={() => onUpdate({ mirror_x: !clip.mirror_x })}
          className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-medium ${
            clip.mirror_x ? 'bg-white text-black' : 'bg-[#191C24] text-[#D6DBE5] hover:bg-[#232834]'
          }`}
        >
          <FlipHorizontal className="h-3.5 w-3.5" />
          Mirror
        </button>
        <button
          type="button"
          onClick={() =>
            onUpdate({
              color_adjust: { brightness: 0, contrast: 1, saturation: 1 },
              vignette: 0,
              mirror_x: false,
            })
          }
          className="h-9 rounded-lg border border-[#2C313F] px-3.5 text-xs font-medium text-[#9BA3B4] hover:text-white"
        >
          Reset
        </button>
      </div>
    </div>
  );
}

function BackdropToolPanel({
  clip,
  aspectRatio,
  onChangeAspectRatio,
  onUpdate,
}: {
  clip: EDLClip;
  aspectRatio: AspectRatioPreset;
  onChangeAspectRatio: (r: AspectRatioPreset) => void;
  onUpdate: (p: Partial<EDLClip>) => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-xs text-[#9BA3B4]">Aspect Ratio</p>
        <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-[#0B0C0F] p-1">
          {(['9:16', '1:1', '16:9'] as AspectRatioPreset[]).map((ratio) => (
            <button
              key={ratio}
              type="button"
              onClick={() => onChangeAspectRatio(ratio)}
              className={`rounded-md py-2 text-xs font-medium whitespace-nowrap shrink-0 ${
                aspectRatio === ratio ? 'bg-white text-black' : 'text-[#8C95A6] hover:text-white'
              }`}
            >
              {ratio}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2 border-t border-[#1D2028] pt-4">
        <p className="text-xs text-[#9BA3B4]">Studio Backdrop Frame</p>
        <div className="grid grid-cols-2 gap-2">
          {BACKDROP_PRESETS.map((bg) => {
            const active = (clip.backdrop_id ?? 'none') === bg.id;
            return (
              <button
                key={bg.id}
                type="button"
                onClick={() => onUpdate({ backdrop_id: bg.id })}
                className={`flex flex-col items-start gap-1.5 rounded-xl border p-2 transition-colors ${
                  active
                    ? 'border-white bg-[#1C2029]'
                    : 'border-[#232732] bg-[#14171D] hover:border-[#3A4152]'
                }`}
              >
                <span
                  className="block h-10 w-full rounded-lg border border-white/10"
                  style={{ background: bg.cssBackground }}
                />
                <span className="text-[11px] font-medium text-[#E6E9F0]">{bg.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function CaptionsToolPanel({
  overlays,
  onAddCaption,
  onSelectOverlay,
  onUpdateOverlay,
  onDeleteOverlay,
}: {
  overlays: EDLOverlay[];
  onAddCaption: (style: CaptionStyleSpec) => void;
  onSelectOverlay: (id: string) => void;
  onUpdateOverlay: (id: string, patch: Partial<EDLOverlay>) => void;
  onDeleteOverlay: (id: string) => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2.5 text-xs text-[#9BA3B4]">Karaoke Caption Styles</p>
        <div className="grid grid-cols-2 gap-2">
          {CAPTION_STYLE_PRESETS.map((style) => (
            <button
              key={style.id}
              type="button"
              onClick={() => onAddCaption(style)}
              className="flex flex-col items-start gap-1.5 rounded-xl border border-[#232732] bg-[#14171D] p-2.5 text-left transition-colors hover:border-white"
            >
              <span
                className="rounded px-1.5 py-0.5 text-[11px] font-bold uppercase"
                style={{
                  color: style.color,
                  backgroundColor: style.background_color,
                }}
              >
                Aa <span style={{ color: style.highlight_color }}>Hi</span>
              </span>
              <span className="flex w-full items-center justify-between text-[11px] text-[#C4CAD6]">
                {style.label}
                <Plus className="h-3 w-3 text-[#7C8597]" />
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2 border-t border-[#1D2028] pt-4">
        <p className="text-xs text-[#9BA3B4]">Active Captions ({overlays.length})</p>
        {overlays.length === 0 ? (
          <p className="text-xs text-[#6E7789]">Pick a style above to add a timed caption at the playhead.</p>
        ) : (
          <div className="space-y-2">
            {overlays.map((ov) => (
              <div
                key={ov.id}
                onClick={() => onSelectOverlay(ov.id)}
                className="cursor-pointer rounded-xl border border-[#232732] bg-[#14171D] p-2.5 hover:border-[#4A5368]"
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-mono text-[10px] tabular-nums text-[#8C95A6]">
                    {formatTimecode(ov.start_time)} – {formatTimecode(ov.end_time)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateOverlay(ov.id, {
                          style: { ...ov.style, karaoke: !ov.style.karaoke },
                        });
                      }}
                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                        ov.style.karaoke ? 'bg-[#FF5C38] text-white' : 'bg-[#222631] text-[#9BA3B4]'
                      }`}
                    >
                      Karaoke
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteOverlay(ov.id);
                      }}
                      className="text-[#7C8597] hover:text-[#EF4444]"
                      aria-label="Delete caption"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={ov.content}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => onUpdateOverlay(ov.id, { content: e.target.value })}
                  className="w-full rounded-md bg-[#0B0C0F] px-2 py-1 text-xs text-white outline-none focus:ring-1 focus:ring-[#FF5C38]"
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function DrawToolPanel({
  strokeCount,
  drawColor,
  drawWidth,
  drawGlow,
  onChangeColor,
  onChangeWidth,
  onToggleGlow,
  onUndoStroke,
  onClearStrokes,
}: {
  strokeCount: number;
  drawColor: string;
  drawWidth: number;
  drawGlow: boolean;
  onChangeColor: (c: string) => void;
  onChangeWidth: (w: number) => void;
  onToggleGlow: () => void;
  onUndoStroke: () => void;
  onClearStrokes: () => void;
}) {
  return (
    <div className="space-y-5">
      <p className="text-xs leading-relaxed text-[#9BA3B4]">
        Draw directly on the preview frame to circle highlights, sketch arrows, or annotate callouts.
      </p>

      <div>
        <p className="mb-2 text-xs text-[#9BA3B4]">Brush Color</p>
        <div className="flex items-center gap-2.5">
          {DRAW_COLORS.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => onChangeColor(hex)}
              className={`h-7 w-7 rounded-full border transition-transform ${
                drawColor === hex ? 'scale-110 border-white ring-2 ring-white/40' : 'border-[#3A4152]'
              }`}
              style={{ backgroundColor: hex }}
              aria-label={`Brush color ${hex}`}
            />
          ))}
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="text-[#9BA3B4]">Stroke Width</span>
          <span className="font-mono tabular-nums text-white">{drawWidth}px</span>
        </div>
        <input
          type="range"
          min={2}
          max={16}
          step={1}
          value={drawWidth}
          onChange={(e) => onChangeWidth(Number(e.target.value))}
          className="studio-slider w-full"
        />
      </div>

      <button
        type="button"
        onClick={onToggleGlow}
        className={`flex h-9 w-full items-center justify-center rounded-lg text-xs font-medium ${
          drawGlow ? 'bg-[#FF5C38] text-white' : 'bg-[#191C24] text-[#D6DBE5] hover:bg-[#232834]'
        }`}
      >
        {drawGlow ? 'Neon Glow On' : 'Standard Pen'}
      </button>

      <div className="flex items-center gap-2 border-t border-[#1D2028] pt-4">
        <button
          type="button"
          disabled={strokeCount === 0}
          onClick={onUndoStroke}
          className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#191C24] text-xs font-medium text-[#D6DBE5] hover:bg-[#232834] disabled:opacity-40"
        >
          <Undo2 className="h-3.5 w-3.5" />
          Undo Stroke
        </button>
        <button
          type="button"
          disabled={strokeCount === 0}
          onClick={onClearStrokes}
          className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#2C313F] px-3 text-xs font-medium text-[#FCA5A5] hover:bg-[#EF4444]/10 disabled:opacity-40"
        >
          <Eraser className="h-3.5 w-3.5" />
          Clear
        </button>
      </div>
    </div>
  );
}

function ClipQuickInspector({
  clip,
  asset,
  onUpdate,
  onDuplicate,
  onDelete,
}: {
  clip: EDLClip;
  asset?: MediaAsset;
  onUpdate: (patch: Partial<EDLClip>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const maxSource = Math.max(1.0, asset?.duration_sec ?? 6.0);
  const clipDur = getClipDuration(clip);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between border-b border-[#1D2028] pb-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-white">{asset?.name ?? clip.asset_id}</p>
          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#8C95A6]">
            {formatTimecode(clipDur)} on timeline
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onDuplicate}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#9BA3B4] hover:bg-[#222631] hover:text-white"
            aria-label="Duplicate clip"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#9BA3B4] hover:bg-[#EF4444]/15 hover:text-[#EF4444]"
            aria-label="Delete clip"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#9BA3B4]">Trim In</span>
          <span className="font-mono tabular-nums text-white">{formatTimecode(clip.start_trim)}</span>
        </div>
        <input
          type="range"
          min={0}
          max={Math.max(0.1, clip.end_trim - 0.3)}
          step={0.05}
          value={clip.start_trim}
          onChange={(e) => onUpdate({ start_trim: Number(e.target.value) })}
          className="studio-slider w-full"
        />

        <div className="flex items-center justify-between pt-1 text-xs">
          <span className="text-[#9BA3B4]">Trim Out</span>
          <span className="font-mono tabular-nums text-white">{formatTimecode(clip.end_trim)}</span>
        </div>
        <input
          type="range"
          min={Math.min(maxSource, clip.start_trim + 0.3)}
          max={asset?.type === 'image' ? 12 : maxSource}
          step={0.05}
          value={clip.end_trim}
          onChange={(e) => onUpdate({ end_trim: Number(e.target.value) })}
          className="studio-slider w-full"
        />
      </div>

      {asset?.type === 'image' && (
        <div className="space-y-2 border-t border-[#1D2028] pt-4">
          <p className="text-xs text-[#9BA3B4]">Photo Motion</p>
          <div className="grid grid-cols-3 gap-1.5">
            {KEN_BURNS_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdate({ ken_burns: opt.id })}
                className={`rounded-md py-1.5 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                  clip.ken_burns === opt.id ? 'bg-white text-black' : 'bg-[#191C24] text-[#C4CAD6]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2 border-t border-[#1D2028] pt-4">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#9BA3B4]">Transition In</span>
          <span className="font-mono tabular-nums text-[#C4CAD6]">
            {clip.transition_in.duration_sec.toFixed(2)}s
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {(Object.keys(TRANSITION_SPECS) as TransitionType[]).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() =>
                onUpdate({
                  transition_in: {
                    type,
                    duration_sec: TRANSITION_SPECS[type].defaultDuration,
                  },
                })
              }
              className={`rounded-lg py-1.5 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                clip.transition_in.type === type
                  ? 'bg-white text-black'
                  : 'bg-[#191C24] text-[#C4CAD6] hover:bg-[#232834]'
              }`}
            >
              {TRANSITION_SPECS[type].label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function OverlayInspector({
  overlay,
  onUpdate,
  onDelete,
}: {
  overlay: EDLOverlay;
  onUpdate: (patch: Partial<EDLOverlay>) => void;
  onDelete: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-[#1D2028] pb-3">
        <span className="font-mono text-[11px] tabular-nums text-[#8C95A6]">
          {formatTimecode(overlay.start_time)} – {formatTimecode(overlay.end_time)}
        </span>
        <button
          type="button"
          onClick={onDelete}
          className="flex h-7 w-7 items-center justify-center rounded-md text-[#9BA3B4] hover:bg-[#EF4444]/15 hover:text-[#EF4444]"
          aria-label="Delete overlay"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {overlay.type === 'text' && (
        <>
          <textarea
            rows={2}
            value={overlay.content}
            onChange={(e) => onUpdate({ content: e.target.value })}
            className="w-full rounded-lg border border-[#262B36] bg-[#0B0C0F] p-2.5 text-sm text-white outline-none focus:border-[#FF5C38]"
          />

          <label className="flex cursor-pointer items-center justify-between rounded-lg bg-[#161920] px-3 py-2 text-xs text-[#E6E9F0]">
            <span>Karaoke Word Highlight</span>
            <input
              type="checkbox"
              checked={Boolean(overlay.style.karaoke)}
              onChange={(e) =>
                onUpdate({
                  style: {
                    ...overlay.style,
                    karaoke: e.target.checked,
                    highlight_color: overlay.style.highlight_color ?? '#FF5C38',
                  },
                })
              }
              className="h-4 w-4 accent-[#FF5C38]"
            />
          </label>

          <div className="grid grid-cols-3 gap-1.5">
            {(['sans', 'serif', 'mono'] as OverlayFontFamily[]).map((fam) => (
              <button
                key={fam}
                type="button"
                onClick={() => onUpdate({ style: { ...overlay.style, font_family: fam } })}
                className={`rounded-md py-1.5 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                  overlay.style.font_family === fam
                    ? 'bg-white text-black'
                    : 'bg-[#191C24] text-[#C4CAD6]'
                }`}
              >
                {FONT_FAMILY_LABEL[fam].split(' ')[0]}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {TEXT_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => onUpdate({ style: { ...overlay.style, color: hex } })}
                className={`h-6 w-6 rounded-full border ${
                  overlay.style.color === hex
                    ? 'scale-110 border-white ring-2 ring-white/40'
                    : 'border-[#3A4152]'
                }`}
                style={{ backgroundColor: hex }}
                aria-label={`Text color ${hex}`}
              />
            ))}
          </div>
        </>
      )}

      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="text-[#9BA3B4]">Size</span>
          <span className="font-mono tabular-nums text-white">{overlay.style.font_size}px</span>
        </div>
        <input
          type="range"
          min={20}
          max={88}
          step={2}
          value={overlay.style.font_size}
          onChange={(e) => onUpdate({ style: { ...overlay.style, font_size: Number(e.target.value) } })}
          className="studio-slider w-full"
        />
      </div>

      <div className="grid grid-cols-5 gap-1">
        {ANIM_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onUpdate({ animation_preset: opt.id })}
            className={`rounded-md py-1.5 text-[10px] font-medium ${
              overlay.animation_preset === opt.id ? 'bg-white text-black' : 'bg-[#191C24] text-[#C4CAD6]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function AudioInspector({
  track,
  asset,
  onUpdate,
  onDelete,
}: {
  track: EDLAudioTrack;
  asset?: MediaAsset;
  onUpdate: (patch: Partial<EDLAudioTrack>) => void;
  onDelete: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-[#1D2028] pb-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-white">{asset?.name ?? 'Audio Track'}</p>
          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#8C95A6]">
            {track.beat_markers.length} beat markers
          </p>
        </div>
        <button
          type="button"
          onClick={onDelete}
          className="flex h-7 w-7 items-center justify-center rounded-md text-[#9BA3B4] hover:bg-[#EF4444]/15 hover:text-[#EF4444]"
          aria-label="Delete audio track"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="text-[#9BA3B4]">Volume</span>
          <span className="font-mono tabular-nums text-white">{Math.round(track.volume * 100)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={1.2}
          step={0.02}
          value={track.volume}
          onChange={(e) => onUpdate({ volume: Number(e.target.value) })}
          className="studio-slider w-full"
        />
      </div>

      <label className="flex cursor-pointer items-center justify-between rounded-lg bg-[#161920] px-3 py-2.5 text-xs text-[#E6E9F0]">
        <span>Duck under original audio</span>
        <input
          type="checkbox"
          checked={track.duck_under_original}
          onChange={(e) => onUpdate({ duck_under_original: e.target.checked })}
          className="h-4 w-4 accent-[#FF5C38]"
        />
      </label>

      <div className="space-y-2 border-t border-[#1D2028] pt-3">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#9BA3B4]">Start on timeline</span>
          <span className="font-mono tabular-nums text-white">{formatTimecode(track.start_time)}</span>
        </div>
        <input
          type="range"
          min={0}
          max={30}
          step={0.1}
          value={track.start_time}
          onChange={(e) => onUpdate({ start_time: Number(e.target.value) })}
          className="studio-slider w-full"
        />

        <div className="flex items-center justify-between text-xs">
          <span className="text-[#9BA3B4]">Trim End</span>
          <span className="font-mono tabular-nums text-white">{formatTimecode(track.trim_end)}</span>
        </div>
        <input
          type="range"
          min={track.trim_start + 0.5}
          max={Math.max(4, asset?.duration_sec ?? 20)}
          step={0.1}
          value={track.trim_end}
          onChange={(e) => onUpdate({ trim_end: Number(e.target.value) })}
          className="studio-slider w-full"
        />
      </div>
    </div>
  );
}
