import { Download, ExternalLink, RefreshCw } from 'lucide-react';
import type { JobRecord } from '../types';
import { formatBytes, formatRelativeTime } from '../lib/format';

interface JobsViewProps {
  jobs: JobRecord[];
  onRefresh: () => void;
  onOpenFileById: (fileId: string) => void;
  onDownloadFileById: (fileId: string) => void;
}

export function JobsView({ jobs, onRefresh, onOpenFileById, onDownloadFileById }: JobsViewProps) {
  return (
    <div className="flex-1 overflow-y-auto workbench-scroll bg-[#F3F4F6]">
      <div className="max-w-[1160px] mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="font-display text-[24px] font-bold text-[#0F172A]">Processing Jobs</h1>
            <p className="mt-1 text-[13.5px] text-[#64748B]">
              Asynchronous server worker runs with automatic retries (max 3 attempts) and live SSE progress.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[13px] font-medium text-[#0F172A] cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
          {jobs.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-[14px] font-medium text-[#0F172A]">No jobs submitted yet</p>
              <p className="mt-1 text-[13px] text-[#64748B]">
                Run Merge, Split, Compress, Watermark, or Protect from the Editor to see worker progress here.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[12px] font-medium text-[#64748B]">
                  <th className="py-3 px-5">Operation</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Progress</th>
                  <th className="py-3 px-4 text-right">Size Delta</th>
                  <th className="py-3 px-4">Engine</th>
                  <th className="py-3 px-4">Created</th>
                  <th className="py-3 px-5 text-right">Output</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-[13px]">
                {jobs.map((job) => {
                  const statusTone =
                    job.status === 'done'
                      ? 'text-[#15803D]'
                      : job.status === 'failed'
                        ? 'text-[#C81E1E]'
                        : 'text-[#B45309]';
                  const deltaText =
                    job.originalSizeBytes && job.outputSizeBytes
                      ? `${formatBytes(job.originalSizeBytes)} → ${formatBytes(job.outputSizeBytes)}`
                      : '—';

                  return (
                    <tr key={job.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-3 px-5">
                        <span className="font-medium text-[#0F172A] capitalize">{job.type.replace(/_/g, ' ')}</span>
                        <span className="block text-[11px] font-mono text-[#64748B] truncate max-w-[160px]">
                          {job.id.slice(0, 8)} · attempt {job.attempts}/{job.maxAttempts}
                        </span>
                      </td>
                      <td className={`py-3 px-4 font-medium capitalize ${statusTone}`}>
                        {job.status}
                        {job.errorMessage && job.status === 'failed' && (
                          <span className="block text-[11.5px] font-normal text-[#C81E1E] max-w-[200px] truncate" title={job.errorMessage}>
                            {job.errorMessage}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 w-[160px]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden">
                            <div
                              className={`h-full ${job.status === 'done' ? 'bg-[#15803D]' : job.status === 'failed' ? 'bg-[#C81E1E]' : 'bg-[#0F172A]'}`}
                              style={{ width: `${job.progressPct}%` }}
                            />
                          </div>
                          <span className="text-[11.5px] font-mono text-[#64748B] tabular-nums w-8 text-right">
                            {job.progressPct}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[12px] text-[#334155] tabular-nums whitespace-nowrap">
                        {deltaText}
                      </td>
                      <td className="py-3 px-4 text-[12px] text-[#64748B] max-w-[180px] truncate">
                        {job.engine ?? '—'}
                      </td>
                      <td className="py-3 px-4 text-[#64748B] whitespace-nowrap">
                        {formatRelativeTime(job.createdAt)}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        {job.outputFileId ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onOpenFileById(job.outputFileId!)}
                              className="p-1.5 rounded text-[#334155] hover:text-[#0F172A] hover:bg-[#E2E8F0]/70 cursor-pointer"
                              title="Open result"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDownloadFileById(job.outputFileId!)}
                              className="p-1.5 rounded text-[#334155] hover:text-[#0F172A] hover:bg-[#E2E8F0]/70 cursor-pointer"
                              title="Download result"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[#94A3B8]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
