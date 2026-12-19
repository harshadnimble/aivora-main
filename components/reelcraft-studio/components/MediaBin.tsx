import { useRef, useState } from 'react';
import { Film, Music, Plus, Smile, Trash2, Type, Upload, Video } from 'lucide-react';
import { STICKER_PRESETS, formatTimecode, type MediaAsset } from '../edl-schema';

interface MediaBinProps {
  assets: MediaAsset[];
  uploading: boolean;
  onUploadFile: (file: File) => Promise<void>;
  onOpenCamera: () => void;
  onAddAssetToTimeline: (asset: MediaAsset) => void;
  onAddTextOverlay: () => void;
  onAddStickerOverlay: (emoji: string) => void;
  onDeleteAsset: (assetId: string) => Promise<void>;
}

export function MediaBin({
  assets,
  uploading,
  onUploadFile,
  onOpenCamera,
  onAddAssetToTimeline,
  onAddTextOverlay,
  onAddStickerOverlay,
  onDeleteAsset,
}: MediaBinProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [filter, setFilter] = useState<'all' | 'visual' | 'audio'>('all');
  const [showStickers, setShowStickers] = useState(false);

  const filtered = assets.filter((a) => {
    if (filter === 'visual') return a.type === 'video' || a.type === 'image';
    if (filter === 'audio') return a.type === 'audio';
    return true;
  });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    for (const file of files) {
      await onUploadFile(file);
    }
    e.target.value = '';
  };

  return (
    <aside className="flex h-full flex-col border-r border-[#1A1D24] bg-[#0F1116]">
      <div className="border-b border-[#1A1D24] p-3.5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xs font-semibold tracking-wide text-[#E6E9F0]">
            Media
          </h2>
          <span className="font-mono text-[11px] tabular-nums text-[#6E7789]">
            {assets.length} files
          </span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="video/*,image/*,audio/*"
          multiple
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="flex h-9 items-center justify-center gap-1.5 rounded-full bg-white px-2.5 text-xs font-semibold text-black transition-colors hover:bg-[#E6E9F0] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? 'Uploading...' : 'Import'}
          </button>
          <button
            type="button"
            onClick={onOpenCamera}
            className="flex h-9 items-center justify-center gap-1.5 rounded-full border border-[#2C313F] bg-[#161920] px-2.5 text-xs font-medium text-[#E6E9F0] transition-colors hover:bg-[#1F232E] whitespace-nowrap shrink-0"
          >
            <Video className="h-3.5 w-3.5 text-[#FF5C38]" />
            Record
          </button>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onAddTextOverlay}
            className="flex h-8 items-center justify-center gap-1.5 rounded-full bg-[#171A21] text-xs text-[#D6DBE5] transition-colors hover:bg-[#232732] hover:text-white whitespace-nowrap shrink-0"
          >
            <Type className="h-3.5 w-3.5" />
            Text
          </button>
          <button
            type="button"
            onClick={() => setShowStickers((v) => !v)}
            className={`flex h-8 items-center justify-center gap-1.5 rounded-full text-xs transition-colors whitespace-nowrap shrink-0 ${
              showStickers
                ? 'bg-[#FF5C38] text-white'
                : 'bg-[#171A21] text-[#D6DBE5] hover:bg-[#232732] hover:text-white'
            }`}
          >
            <Smile className="h-3.5 w-3.5" />
            Stickers
          </button>
        </div>

        {showStickers && (
          <div className="mt-2.5 grid grid-cols-6 gap-1 rounded-lg border border-[#272B35] bg-[#0F1116] p-1.5">
            {STICKER_PRESETS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  onAddStickerOverlay(emoji);
                  setShowStickers(false);
                }}
                className="flex h-8 items-center justify-center rounded text-base transition-transform hover:scale-110 hover:bg-[#20242E]"
                title={`Add ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1 border-b border-[#232732] px-3.5 py-2">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'visual', label: 'Clips' },
            { id: 'audio', label: 'Audio' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              filter === tab.id
                ? 'bg-[#262B36] text-white'
                : 'text-[#8C95A6] hover:text-[#D6DBE5]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Asset List */}
      <div className="studio-scroll flex-1 overflow-y-auto p-3.5">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#2C313F] px-4 py-10 text-center">
            <Film className="mb-2 h-6 w-6 text-[#5A6275]" />
            <p className="text-xs font-medium text-[#C4CAD6]">No media yet</p>
            <p className="mt-1 text-[11px] text-[#7C8597]">
              Upload video clips, photos, or an audio track.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {filtered.map((asset) => {
              const isAudio = asset.type === 'audio';
              return (
                <div
                  key={asset.id}
                  className="group overflow-hidden rounded-lg border border-[#242833] bg-[#181B22] transition-colors hover:border-[#3A4152]"
                >
                  <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#0D0F14]">
                    {isAudio ? (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-2">
                        <Music className="h-6 w-6 text-[#FF5C38]" />
                        <div className="flex h-6 w-full items-end justify-center gap-[2px] px-1">
                          {(asset.peaks ?? Array.from({ length: 16 }, () => 0.5))
                            .slice(0, 18)
                            .map((peak, i) => (
                              <span
                                key={i}
                                className="w-[2px] rounded-full bg-[#FF5C38]/70"
                                style={{ height: `${Math.max(18, Math.round(peak * 100))}%` }}
                              />
                            ))}
                        </div>
                      </div>
                    ) : asset.thumbnail_url ? (
                      <img
                        src={asset.thumbnail_url}
                        alt={asset.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <Film className="h-6 w-6 text-[#5A6275]" />
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => onAddAssetToTimeline(asset)}
                      className="absolute bottom-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-md bg-[#0B0C0F]/85 text-white backdrop-blur-sm transition-colors hover:bg-[#FF5C38]"
                      title="Add to timeline"
                      aria-label={`Add ${asset.name} to timeline`}
                    >
                      <Plus className="h-4 w-4" />
                    </button>

                    {!asset.id.startsWith('asset_') && (
                      <button
                        type="button"
                        onClick={() => onDeleteAsset(asset.id)}
                        className="absolute right-1.5 top-1.5 hidden h-6 w-6 items-center justify-center rounded-md bg-[#0B0C0F]/85 text-[#C4CAD6] hover:text-[#EF4444] group-hover:flex"
                        title="Remove asset"
                        aria-label={`Remove ${asset.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="px-2 py-1.5">
                    <p className="truncate text-[11px] font-medium text-[#E6E9F0]">{asset.name}</p>
                    <p className="mt-0.5 font-mono text-[10px] tabular-nums text-[#8C95A6]">
                      {formatTimecode(asset.duration_sec)} ·{' '}
                      {asset.type === 'video' ? 'Video' : asset.type === 'image' ? 'Photo' : 'Audio'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
