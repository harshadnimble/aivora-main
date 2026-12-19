import { useState } from 'react';
import {
  ArrowLeftRight,
  Combine,
  Download,
  Droplets,
  EyeOff,
  FileDown,
  FileText,
  Highlighter,
  Lock,
  PenTool,
  Scissors,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type { ActiveTool, PdfFileRecord } from '../types';
import { formatBytes, formatExpiry, formatRelativeTime } from '../lib/format';

interface HomeViewProps {
  files: PdfFileRecord[];
  isUploading: boolean;
  onFilesDropped: (fileList: FileList) => void;
  onTriggerUpload: () => void;
  onOpenSample: () => void;
  onOpenToolShortcut: (tool: ActiveTool) => void;
  onOpenRemoteFile: (file: PdfFileRecord) => void;
  onDownloadRemoteFile: (file: PdfFileRecord) => void;
  onDeleteRemoteFile: (file: PdfFileRecord) => void;
}

const TOOL_SHORTCUTS: { id: ActiveTool; title: string; detail: string; icon: typeof Combine }[] = [
  { id: 'merge', title: 'Merge PDFs', detail: 'Combine multiple files in order', icon: Combine },
  { id: 'split', title: 'Split & Extract', detail: 'Save page ranges or split chunks', icon: Scissors },
  { id: 'compress', title: 'Compress PDF', detail: 'Reduce size with Ghostscript presets', icon: FileDown },
  { id: 'annotate', title: 'Annotate', detail: 'Highlight, draw, notes & text', icon: Highlighter },
  { id: 'sign', title: 'Fill & Sign', detail: 'Draw, type or upload signatures', icon: PenTool },
  { id: 'watermark', title: 'Watermark', detail: 'Stamp diagonal or centered text', icon: Droplets },
  { id: 'redact', title: 'Redact', detail: 'Flatten & remove sensitive content', icon: EyeOff },
  { id: 'convert', title: 'Convert', detail: 'Images to PDF & PDF to PNG/JPG', icon: ArrowLeftRight },
  { id: 'protect', title: 'Protect', detail: 'Password lock & permissions', icon: Lock },
];

export function HomeView({
  files,
  isUploading,
  onFilesDropped,
  onTriggerUpload,
  onOpenSample,
  onOpenToolShortcut,
  onOpenRemoteFile,
  onDownloadRemoteFile,
  onDeleteRemoteFile,
}: HomeViewProps) {
  const [dragging, setDragging] = useState(false);

  return (
    <div className="flex-1 overflow-y-auto workbench-scroll bg-[#F3F4F6]">
      <div className="max-w-[1160px] mx-auto px-6 py-8 flex flex-col gap-8">
        {/* Hero Dropzone */}
        <section
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files.length > 0) {
              onFilesDropped(e.dataTransfer.files);
            }
          }}
          className={`bg-white border rounded-xl p-8 sm:p-10 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-8 ${
            dragging ? 'border-[#C81E1E] bg-[#FEF2F2]/40 border-dashed' : 'border-[#E2E8F0]'
          }`}
        >
          <div className="max-w-xl">
            <h1 className="font-display text-[28px] sm:text-[32px] font-bold tracking-tight text-[#0F172A] leading-tight [text-wrap:balance]">
              Edit, organize, and process PDFs in one workspace
            </h1>
            <p className="mt-2.5 text-[14.5px] leading-relaxed text-[#475569]">
              Drop one or more PDF files to open them in the browser viewer, or send heavy
              compression, merge, split, and protection tasks to the background worker queue.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={isUploading}
                onClick={onTriggerUpload}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#C81E1E] hover:bg-[#A51818] disabled:opacity-50 text-white text-[13.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <UploadCloud className="w-4 h-4" />
                <span>{isUploading ? 'Uploading…' : 'Choose PDF Files'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenSample}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-[13.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <FileText className="w-4 h-4 text-[#475569]" />
                <span>Open Sample Document</span>
              </button>
            </div>
            <p className="mt-4 text-[12px] text-[#64748B]">
              Max 200 MB per file · PDF, PNG, JPG accepted · Automatic 24-hour storage expiration
            </p>
          </div>

          <div
            onClick={onTriggerUpload}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onTriggerUpload();
            }}
            className="lg:w-[320px] shrink-0 h-[180px] rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#94A3B8] hover:bg-[#F1F5F9]/70 transition-colors flex flex-col items-center justify-center gap-2.5 text-center px-6 cursor-pointer"
          >
            <UploadCloud className={`w-7 h-7 ${dragging ? 'text-[#C81E1E]' : 'text-[#64748B]'}`} />
            <span className="text-[13.5px] font-medium text-[#0F172A]">
              {dragging ? 'Release to upload' : 'Drag & drop PDFs here'}
            </span>
            <span className="text-[12px] text-[#64748B]">Multi-file upload supported</span>
          </div>
        </section>

        {/* Core Tools Directory */}
        <section>
          <div className="flex items-baseline justify-between mb-3.5">
            <h2 className="font-display text-[17px] font-semibold text-[#0F172A]">Tools</h2>
            <span className="text-[12.5px] text-[#64748B]">Select a tool to launch the editor</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 bg-white border border-[#E2E8F0] rounded-xl overflow-hidden divide-y sm:divide-y-0">
            {TOOL_SHORTCUTS.map((tool, idx) => {
              const Icon = tool.icon;
              const colBorder = idx % 3 !== 2 ? 'lg:border-r lg:border-[#E2E8F0]' : '';
              const rowBorder = idx < 6 ? 'lg:border-b lg:border-[#E2E8F0]' : '';
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onOpenToolShortcut(tool.id)}
                  className={`flex items-start gap-3.5 p-5 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer ${colBorder} ${rowBorder}`}
                >
                  <span className="w-9 h-9 rounded-md bg-[#F1F5F9] text-[#0F172A] flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[14px] font-semibold text-[#0F172A]">{tool.title}</span>
                    <span className="block mt-0.5 text-[12.5px] text-[#64748B]">{tool.detail}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Recent Workspace Files */}
        <section>
          <div className="flex items-baseline justify-between mb-3.5">
            <h2 className="font-display text-[17px] font-semibold text-[#0F172A]">Workspace Files</h2>
            <span className="text-[12.5px] font-mono text-[#64748B] tabular-nums">
              {files.length} stored
            </span>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
            {files.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-[14px] font-medium text-[#0F172A]">No files in your workspace yet</p>
                <p className="mt-1 text-[13px] text-[#64748B]">
                  Upload a PDF or open the sample document to start editing and running jobs.
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[12px] font-medium text-[#64748B]">
                    <th className="py-3 px-5">File Name</th>
                    <th className="py-3 px-4 text-right">Pages</th>
                    <th className="py-3 px-4 text-right">Size</th>
                    <th className="py-3 px-4">Uploaded</th>
                    <th className="py-3 px-4">Retention</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] text-[13px]">
                  {files.map((file) => (
                    <tr key={file.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-3 px-5">
                        <button
                          type="button"
                          onClick={() => onOpenRemoteFile(file)}
                          className="font-medium text-[#0F172A] hover:text-[#C81E1E] transition-colors truncate max-w-[300px] block cursor-pointer"
                        >
                          {file.originalName}
                        </button>
                        {file.encrypted && (
                          <span className="text-[11px] text-[#B45309]">Password protected</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[#334155] tabular-nums">
                        {file.pageCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[#334155] tabular-nums">
                        {formatBytes(file.sizeBytes)}
                      </td>
                      <td className="py-3 px-4 text-[#64748B] whitespace-nowrap">
                        {formatRelativeTime(file.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-[#64748B] whitespace-nowrap tabular-nums">
                        {formatExpiry(file.expiresAt)}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenRemoteFile(file)}
                            className="px-2.5 py-1 text-[12px] font-medium text-[#0F172A] hover:bg-[#E2E8F0]/70 rounded cursor-pointer"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownloadRemoteFile(file)}
                            title="Download"
                            className="p-1.5 text-[#475569] hover:text-[#0F172A] hover:bg-[#E2E8F0]/70 rounded cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRemoteFile(file)}
                            title="Delete permanently"
                            className="p-1.5 text-[#475569] hover:text-[#C81E1E] hover:bg-[#FEF2F2] rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
