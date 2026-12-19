import { useEffect, useState } from 'react';
import { CheckCircle2, Download, Film, Loader2, X } from 'lucide-react';
import {
  ASPECT_RATIO_SPECS,
  estimateExportSizeBytes,
  formatFileSize,
  formatTimecode,
  type EDLDocument,
  type RenderJobRecord,
  type RenderResolution,
} from '../edl-schema';
import { startRenderJob, subscribeRenderJob } from '../lib/api';

interface ExportModalProps {
  open: boolean;
  projectId: string;
  projectTitle: string;
  edl: EDLDocument;
  durationSec: number;
  onClose: () => void;
  onJobUpdated: (job: RenderJobRecord) => void;
}

export function ExportModal({
  open,
  projectId,
  projectTitle,
  edl,
  durationSec,
  onClose,
  onJobUpdated,
}: ExportModalProps) {
  const [resolution, setResolution] = useState<RenderResolution>('720p');
  const [submitting, setSubmitting] = useState(false);
  const [activeJob, setActiveJob] = useState<RenderJobRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setError(null);
      setSubmitting(false);
    }
  }, [open]);

  if (!open) return null;

  const spec = ASPECT_RATIO_SPECS[edl.canvas.aspect_ratio];
  const targetDims =
    resolution === '1080p'
      ? `${spec.width1080} × ${spec.height1080}`
      : `${spec.width720} × ${spec.height720}`;
  const estBytes = estimateExportSizeBytes(durationSec, resolution, edl.audio_tracks.length > 0);

  const handleExport = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const { render_job, render_job_id } = await startRenderJob(projectId, resolution);
      setActiveJob(render_job);
      onJobUpdated(render_job);

      subscribeRenderJob(
        render_job_id,
        (ev) => {
          setActiveJob((prev) => {
            const next: RenderJobRecord = {
              ...(prev ?? render_job),
              id: ev.job_id,
              status: ev.status,
              progress_pct: ev.progress_pct,
              stage_label: ev.stage_label,
              download_url: ev.download_url ?? prev?.download_url ?? null,
              file_size_bytes: ev.file_size_bytes ?? prev?.file_size_bytes ?? null,
              error_message: ev.error_message ?? null,
            };
            onJobUpdated(next);
            return next;
          });
        },
        () => {
          setSubmitting(false);
        }
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to start render job');
      setSubmitting(false);
    }
  };

  const isWorking = activeJob && (activeJob.status === 'queued' || activeJob.status === 'processing');
  const isComplete = activeJob?.status === 'completed' && Boolean(activeJob.download_url);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-[#272B35] bg-[#13151A] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#272B35] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Film className="h-4 w-4 text-[#FF5C38]" />
            <h2 className="font-display text-base font-semibold text-[#F2F4F8]">Export Video</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#9BA3B4] hover:bg-[#1F232C] hover:text-white"
            aria-label="Close export modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          <div className="flex items-baseline justify-between border-b border-[#232732] pb-3">
            <div>
              <p className="text-sm font-medium text-[#F2F4F8]">{projectTitle}</p>
              <p className="mt-0.5 text-xs text-[#9BA3B4]">
                {spec.label} · {edl.clips.length} clips · {edl.overlays.length} overlays ·{' '}
                <span className="font-mono tabular-nums">{formatTimecode(durationSec)}</span>
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-[#C4CAD6]">H.264 MP4</span>
          </div>

          {!activeJob || activeJob.status === 'failed' ? (
            <>
              <div>
                <p className="mb-2 text-xs font-medium text-[#9BA3B4]">Resolution</p>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['720p', '1080p'] as RenderResolution[]).map((res) => {
                    const selected = resolution === res;
                    return (
                      <button
                        key={res}
                        type="button"
                        onClick={() => setResolution(res)}
                        className={`rounded-lg border px-4 py-3 text-left transition-colors ${
                          selected
                            ? 'border-[#FF5C38] bg-[#FF5C38]/10 text-white'
                            : 'border-[#2A2F3B] bg-[#181B22] text-[#C4CAD6] hover:border-[#3D4454]'
                        }`}
                      >
                        <div className="flex items-baseline justify-between">
                          <span className="font-display text-sm font-semibold">{res === '1080p' ? '1080p Full HD' : '720p HD'}</span>
                          <span className="font-mono text-[11px] tabular-nums text-[#9BA3B4]">
                            {res === '1080p' ? '6.5 Mbps' : '3.2 Mbps'}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-xs tabular-nums text-[#9BA3B4]">
                          {res === '1080p'
                            ? `${spec.width1080} × ${spec.height1080}`
                            : `${spec.width720} × ${spec.height720}`}{' '}
                          · Est. {formatFileSize(estimateExportSizeBytes(durationSec, res, edl.audio_tracks.length > 0))}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-[#9BA3B4]">
                <span>Output frame</span>
                <span className="font-mono tabular-nums text-[#D6DBE5]">
                  {targetDims} · 30 fps · Est. {formatFileSize(estBytes)}
                </span>
              </div>

              {error || activeJob?.error_message ? (
                <div className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
                  {error || activeJob?.error_message}
                </div>
              ) : null}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 rounded-lg border border-[#323744] px-4 text-sm font-medium text-[#D6DBE5] hover:bg-[#1F232C] whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting || edl.clips.length === 0}
                  onClick={handleExport}
                  className="flex h-10 items-center gap-2 rounded-lg bg-[#FF5C38] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#E54D2B] disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Film className="h-4 w-4" />}
                  Render MP4
                </button>
              </div>
            </>
          ) : isWorking ? (
            <div className="space-y-4 py-2">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-[#F2F4F8]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#FF5C38]" />
                  {activeJob.stage_label}
                </span>
                <span className="font-mono text-sm font-semibold tabular-nums text-[#FF5C38]">
                  {activeJob.progress_pct}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#242833]">
                <div
                  className="h-full rounded-full bg-[#FF5C38] transition-[width] duration-200 ease-out"
                  style={{ width: `${Math.max(4, activeJob.progress_pct)}%` }}
                />
              </div>
              <p className="text-xs text-[#9BA3B4]">
                Server FFmpeg worker is encoding your timeline ({resolution}, H.264 / AAC). You can keep editing or wait here to download.
              </p>
            </div>
          ) : isComplete && activeJob.download_url ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-medium text-[#22C55E]">
                <CheckCircle2 className="h-4 w-4" />
                Export complete
                <span className="text-xs font-normal text-[#9BA3B4]">
                  · {activeJob.resolution} · {activeJob.file_size_bytes ? formatFileSize(activeJob.file_size_bytes) : 'MP4'}
                </span>
              </div>

              <div className="overflow-hidden rounded-lg border border-[#272B35] bg-[#07080A]">
                <video
                  src={activeJob.download_url}
                  controls
                  playsInline
                  className="mx-auto max-h-64 w-auto object-contain"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveJob(null);
                    setSubmitting(false);
                  }}
                  className="h-10 rounded-lg border border-[#323744] px-4 text-sm font-medium text-[#D6DBE5] hover:bg-[#1F232C] whitespace-nowrap shrink-0"
                >
                  Render Another
                </button>
                <a
                  href={activeJob.download_url}
                  download
                  className="flex h-10 items-center gap-2 rounded-lg bg-[#FF5C38] px-5 text-sm font-semibold text-white hover:bg-[#E54D2B] whitespace-nowrap shrink-0"
                >
                  <Download className="h-4 w-4" />
                  Download MP4
                </a>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
