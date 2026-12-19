import { useEffect, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import type { EDLDocument } from '../edl-schema';
import { fetchEdlSchema } from '../lib/api';

interface SchemaViewProps {
  edl: EDLDocument;
}

export function SchemaView({ edl }: SchemaViewProps) {
  const [schemaDoc, setSchemaDoc] = useState<Record<string, unknown> | null>(null);
  const [activeTab, setActiveTab] = useState<'live' | 'contract' | 'architecture'>('live');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetchEdlSchema()
      .then(setSchemaDoc)
      .catch(() => {});
  }, []);

  const displayedJson =
    activeTab === 'live'
      ? JSON.stringify(edl, null, 2)
      : JSON.stringify(schemaDoc ?? {}, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(displayedJson);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownload = () => {
    const blob = new Blob([displayedJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeTab === 'live' ? 'timeline.edl.json' : 'edl.schema.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="studio-scroll h-full overflow-y-auto bg-[#0B0C0F]">
      <div className="mx-auto max-w-5xl px-5 py-8 lg:px-8">
        <div className="flex flex-col justify-between gap-4 border-b border-[#1E222B] pb-6 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#F2F4F8]">
              EDL Contract & Architecture
            </h1>
            <p className="mt-1.5 text-sm text-[#9BA3B4]">
              Single source of truth shared between the real-time browser compositor and the server FFmpeg worker.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-[#13151A] p-1">
            {(
              [
                { id: 'live', label: 'Live EDL' },
                { id: 'contract', label: 'JSON Schema' },
                { id: 'architecture', label: 'Decisions' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-[#262B36] text-white'
                    : 'text-[#8C95A6] hover:text-[#D6DBE5]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {activeTab === 'architecture' ? (
          <div className="mt-6 space-y-6">
            <section className="rounded-xl border border-[#232732] bg-[#13151A] p-6">
              <h2 className="font-display text-base font-semibold text-[#F2F4F8]">
                Rendering Strategy: Hybrid Canvas Preview + Server FFmpeg Export
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#C4CAD6]">
                Instead of running headless Chromium (Remotion) for every mobile export, editing stays instant inside the browser canvas while final H.264/AAC MP4 encoding runs on the server via native FFmpeg. Shared versioned presets inside <code className="font-mono text-xs text-[#FF8A70]">packages/edl-schema/src/presets.ts</code> define aspect framing, color-grade math, transitions, and overlay easing curves once for both environments.
              </p>
            </section>

            <section className="overflow-x-auto rounded-xl border border-[#232732] bg-[#13151A]">
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#232732] text-[#8C95A6]">
                    <th className="px-5 py-3 font-medium">Spec Area</th>
                    <th className="px-5 py-3 font-medium">Reference Spec</th>
                    <th className="px-5 py-3 font-medium">MVP Implementation & Justification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E222B] text-[#C4CAD6]">
                  <tr>
                    <td className="px-5 py-3.5 font-medium text-[#F2F4F8]">Repository layout</td>
                    <td className="px-5 py-3.5">Separate monorepo apps</td>
                    <td className="px-5 py-3.5">
                      Modular directories (<code className="font-mono text-[11px]">packages/edl-schema/</code>, <code className="font-mono text-[11px]">server/api/</code>, <code className="font-mono text-[11px]">server/render-worker/</code>, <code className="font-mono text-[11px]">src/</code>) served by one Express + Vite runtime on port 3000 so the studio runs live with zero orchestration overhead.
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3.5 font-medium text-[#F2F4F8]">Metadata DB & Storage</td>
                    <td className="px-5 py-3.5">Postgres + S3/GCS</td>
                    <td className="px-5 py-3.5">
                      Atomic JSON repository (<code className="font-mono text-[11px]">data/store.json</code>) and confined local storage (<code className="font-mono text-[11px]">data/uploads</code>, <code className="font-mono text-[11px]">data/exports</code>) behind clean interfaces matching the relational tables, ready to swap to Postgres + presigned S3 uploads.
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3.5 font-medium text-[#F2F4F8]">Render Queue & Progress</td>
                    <td className="px-5 py-3.5">BullMQ/SQS + GPU NVENC</td>
                    <td className="px-5 py-3.5">
                      In-process asynchronous FFmpeg worker using CPU <code className="font-mono text-[11px]">libx264</code> + real <code className="font-mono text-[11px]">-progress pipe:1</code> pushed over SSE (<code className="font-mono text-[11px]">/api/v1/render-jobs/:id/events</code>). Swap spawn dispatch to BullMQ for horizontal GPU scaling.
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3.5 font-medium text-[#F2F4F8]">Text Overlay Parity</td>
                    <td className="px-5 py-3.5">Remotion / drawtext</td>
                    <td className="px-5 py-3.5">
                      UTF-8 <code className="font-mono text-[11px]">textfile=</code> inputs eliminate FFmpeg filter injection; alpha fade curves mirror preview easing. Emoji stickers render live in the canvas preview; bitmap raster overlay compositing is slotted for Phase 2.
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3.5 font-medium text-[#F2F4F8]">Upload Transport</td>
                    <td className="px-5 py-3.5">tus resumable 2GB</td>
                    <td className="px-5 py-3.5">
                      Streaming multipart upload (<code className="font-mono text-[11px]">multer</code>, MIME/extension allowlist, 200 MB cap) with real <code className="font-mono text-[11px]">ffprobe</code> metadata & thumbnail extraction.
                    </td>
                  </tr>
                </tbody>
              </table>
            </section>
          </div>
        ) : (
          <div className="mt-6 overflow-hidden rounded-xl border border-[#232732] bg-[#0F1116]">
            <div className="flex items-center justify-between border-b border-[#232732] bg-[#13151A] px-4 py-2.5">
              <span className="font-mono text-xs text-[#9BA3B4]">
                {activeTab === 'live' ? 'timeline.edl.json (updates on every edit)' : 'packages/edl-schema/edl.schema.json'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex h-7 items-center gap-1.5 rounded-md border border-[#2C313F] px-2.5 text-[11px] font-medium text-[#D6DBE5] hover:bg-[#1E222B] whitespace-nowrap shrink-0"
                >
                  {copied ? <Check className="h-3 w-3 text-[#22C55E]" /> : <Copy className="h-3 w-3" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex h-7 items-center gap-1.5 rounded-md bg-[#222631] px-2.5 text-[11px] font-medium text-white hover:bg-[#2E3444] whitespace-nowrap shrink-0"
                >
                  <Download className="h-3 w-3" />
                  Download
                </button>
              </div>
            </div>
            <pre className="studio-scroll max-h-[64vh] overflow-auto p-5 font-mono text-xs leading-relaxed text-[#D6DBE5]">
              {displayedJson}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
