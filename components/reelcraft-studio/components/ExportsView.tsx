import { useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Film, Loader2, Play, RefreshCw } from 'lucide-react';
import { formatFileSize, formatTimecode, type RenderJobRecord } from '../edl-schema';

interface ExportsViewProps {
  jobs: RenderJobRecord[];
  onRefresh: () => void;
  onOpenExportModal: () => void;
}

export function ExportsView({ jobs, onRefresh, onOpenExportModal }: ExportsViewProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  return (
    <div className="studio-scroll h-full overflow-y-auto bg-[#0B0C0F]">
      <div className="mx-auto max-w-5xl px-5 py-8 lg:px-8">
        <div className="flex flex-col justify-between gap-4 border-b border-[#1E222B] pb-6 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#F2F4F8]">
              Rendered Exports
            </h1>
            <p className="mt-1.5 text-sm text-[#9BA3B4]">
              Final H.264 MP4 files rendered by the server FFmpeg pipeline with signed temporary download links.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-[#2C313F] px-3 text-xs font-medium text-[#C4CAD6] hover:bg-[#1B1E25] whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={onOpenExportModal}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-[#FF5C38] px-4 text-xs font-semibold text-white hover:bg-[#E54D2B] whitespace-nowrap shrink-0"
            >
              <Film className="h-3.5 w-3.5" />
              New Export
            </button>
          </div>
        </div>

        {previewUrl && (
          <div className="mt-6 overflow-hidden rounded-xl border border-[#272B35] bg-[#13151A]">
            <div className="flex items-center justify-between border-b border-[#232732] px-4 py-2.5">
              <span className="text-xs font-medium text-[#D6DBE5]">Export Preview</span>
              <button
                type="button"
                onClick={() => setPreviewUrl(null)}
                className="text-xs text-[#9BA3B4] hover:text-white"
              >
                Close
              </button>
            </div>
            <div className="flex justify-center bg-[#07080A] p-4">
              <video src={previewUrl} controls autoPlay playsInline className="max-h-[420px] rounded-md" />
            </div>
          </div>
        )}

        {jobs.length === 0 ? (
          <div className="mt-10 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#2C313F] bg-[#13151A]/40 px-6 py-16 text-center">
            <Film className="mb-3 h-8 w-8 text-[#5A6275]" />
            <h2 className="font-display text-base font-semibold text-[#E6E9F0]">No exports yet</h2>
            <p className="mt-1 max-w-sm text-xs text-[#8C95A6]">
              Render your active timeline to generate a downloadable 720p or 1080p MP4 video.
            </p>
            <button
              type="button"
              onClick={onOpenExportModal}
              className="mt-5 flex h-9 items-center gap-2 rounded-lg bg-[#FF5C38] px-4 text-xs font-semibold text-white hover:bg-[#E54D2B]"
            >
              Export Current Reel
            </button>
          </div>
        ) : (
          <div className="mt-6 overflow-x-auto rounded-xl border border-[#232732] bg-[#13151A]">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#232732] text-[#8C95A6]">
                  <th className="px-4 py-3 font-medium">Project</th>
                  <th className="px-4 py-3 font-medium">Format</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Duration</th>
                  <th className="px-4 py-3 text-right font-medium">Size</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E222B]">
                {jobs.map((job) => (
                  <tr key={job.id} className="hover:bg-[#181B22]">
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-[#F2F4F8]">{job.project_title}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-[#7C8597]">{job.id}</p>
                    </td>
                    <td className="px-4 py-3.5 font-mono tabular-nums text-[#C4CAD6]">
                      {job.resolution} · {job.aspect_ratio}
                    </td>
                    <td className="px-4 py-3.5">
                      {job.status === 'completed' ? (
                        <span className="inline-flex items-center gap-1.5 text-[#22C55E]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Completed
                        </span>
                      ) : job.status === 'failed' ? (
                        <span className="inline-flex items-center gap-1.5 text-[#EF4444]" title={job.error_message ?? undefined}>
                          <AlertCircle className="h-3.5 w-3.5" />
                          Failed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[#F59E0B]">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          {job.stage_label} ({job.progress_pct}%)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#C4CAD6]">
                      {formatTimecode(job.duration_sec)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#C4CAD6]">
                      {job.file_size_bytes ? formatFileSize(job.file_size_bytes) : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {job.status === 'completed' && job.download_url ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewUrl(job.download_url)}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-[#323744] px-2.5 text-[11px] font-medium text-[#E6E9F0] hover:bg-[#222631] whitespace-nowrap shrink-0"
                          >
                            <Play className="h-3 w-3" />
                            Watch
                          </button>
                          <a
                            href={job.download_url}
                            download
                            className="inline-flex h-7 items-center gap-1 rounded-md bg-[#FF5C38] px-2.5 text-[11px] font-semibold text-white hover:bg-[#E54D2B] whitespace-nowrap shrink-0"
                          >
                            <Download className="h-3 w-3" />
                            MP4
                          </a>
                        </div>
                      ) : (
                        <span className="text-[#5A6275]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
