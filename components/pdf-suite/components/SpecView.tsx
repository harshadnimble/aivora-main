import { useEffect, useState } from 'react';
import type { AuditLogRecord, SystemCapabilities } from '../types';
import { fetchAuditLogs } from '../lib/apiClient';
import { formatBytes, formatRelativeTime } from '../lib/format';

interface SpecViewProps {
  capabilities: SystemCapabilities | null;
}

const ENDPOINTS = [
  ['POST', '/api/v1/files/upload-url', 'Issue short-lived signed upload URL + file ID'],
  ['PUT', '/api/v1/storage/upload/:token', 'Direct binary upload (simulates presigned S3 PUT)'],
  ['POST', '/api/v1/files/:id/confirm', 'Verify magic bytes, SHA-256 digest & compute page count'],
  ['GET', '/api/v1/files/:id', 'Fetch file metadata, annotations & signatures'],
  ['GET', '/api/v1/files/:id/download', 'Issue short-lived signed download URL (10 min TTL)'],
  ['DELETE', '/api/v1/files/:id', 'Delete metadata record and purge blob from disk'],
  ['POST', '/api/v1/jobs', 'Enqueue merge, split, compress, watermark, protect, or unlock job'],
  ['GET', '/api/v1/jobs/:id', 'Poll current job status and output file references'],
  ['GET', '/api/v1/jobs/:id/events', 'Stream live job progress updates via Server-Sent Events (SSE)'],
  ['POST', '/api/v1/files/:id/annotations', 'Persist page-level annotation metadata'],
  ['POST', '/api/v1/files/:id/sign-requests', 'Record e-sign request with SHA-256 audit hash chain'],
  ['GET', '/api/v1/system/capabilities', 'Inspect live backend PDF binaries and upload caps'],
] as const;

const DEVIATIONS = [
  ['Monorepo Microservices', 'Co-located Vite + Express server (server.ts)', 'Runs directly on port 3000; split apps/api & apps/workers with pnpm workspaces in production.'],
  ['S3 / GCS + SSE-KMS', 'Confined .pdf-suite-storage/ + HMAC signed URLs + 24h TTL sweeper', 'Enforces identical presigned upload/download contract without cloud credentials in preview.'],
  ['Redis + BullMQ / SQS', 'In-process FIFO queue + EventEmitter → SSE (max 3 retries)', 'Replace queue adapter with BullMQ/SQS for horizontally autoscaled stateless workers.'],
  ['PostgreSQL Metadata DB', 'Persisted JSON metadata store synced atomically', 'Zero-setup persistence across restarts; swap repository layer to Drizzle ORM + Postgres.'],
  ['LibreOffice / Tesseract', 'Image ↔ PDF works natively; Office/OCR cleanly gated', 'Attach isolated network-disabled LibreOffice & Tesseract worker containers in Phase 2.'],
  ['qpdf AES-256', 'Ghostscript (-dSAFER) 128-bit RC4 permissions', 'Ghostscript is installed in this host and handles real compression & password encryption.'],
] as const;

export function SpecView({ capabilities }: SpecViewProps) {
  const [audit, setAudit] = useState<AuditLogRecord[]>([]);

  useEffect(() => {
    fetchAuditLogs().then(setAudit).catch(() => {});
  }, []);

  return (
    <div className="flex-1 overflow-y-auto workbench-scroll bg-[#F3F4F6]">
      <div className="max-w-[1160px] mx-auto px-6 py-8 flex flex-col gap-8">
        <div>
          <h1 className="font-display text-[24px] font-bold text-[#0F172A]">
            Architecture, API Contract & Deviations
          </h1>
          <p className="mt-1 text-[13.5px] text-[#64748B]">
            Unified TypeScript stack (React 19 + PDF.js + pdf-lib + Express + Ghostscript). Full specs saved in docs/openapi.yaml and docs/architecture.md.
          </p>
        </div>

        {/* Live Engine Capabilities */}
        <section>
          <h2 className="font-display text-[16px] font-semibold text-[#0F172A] mb-3">
            Active Backend Engines
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 bg-white border border-[#E2E8F0] rounded-xl divide-y md:divide-y-0 md:divide-x divide-[#E2E8F0]">
            <div className="p-5">
              <span className="block text-[12px] text-[#64748B]">Compression & Protect</span>
              <span className="block mt-1 text-[14px] font-semibold text-[#0F172A]">
                {capabilities?.engines.serverCompress ?? 'Probing…'}
              </span>
              <span className="block mt-1 text-[12px] text-[#64748B]">
                {capabilities?.ghostscriptAvailable ? 'Available on host' : 'Fallback optimizer active'}
              </span>
            </div>
            <div className="p-5">
              <span className="block text-[12px] text-[#64748B]">Client Viewer & Edit</span>
              <span className="block mt-1 text-[14px] font-semibold text-[#0F172A]">
                {capabilities?.engines.viewer ?? 'Mozilla PDF.js'}
              </span>
              <span className="block mt-1 text-[12px] text-[#64748B]">
                Local bundled worker · zero external CDN
              </span>
            </div>
            <div className="p-5">
              <span className="block text-[12px] text-[#64748B]">Upload Limits & Retention</span>
              <span className="block mt-1 text-[14px] font-semibold text-[#0F172A] font-mono tabular-nums">
                {capabilities ? `${formatBytes(capabilities.maxUploadBytes)} · ${capabilities.fileTtlHours}h TTL` : '200 MB · 24h TTL'}
              </span>
              <span className="block mt-1 text-[12px] text-[#64748B]">
                Magic-byte check · SHA-256 · rate limited
              </span>
            </div>
          </div>
        </section>

        {/* API Endpoints Table */}
        <section>
          <h2 className="font-display text-[16px] font-semibold text-[#0F172A] mb-3">
            OpenAPI 3.1 Endpoints (/api/v1)
          </h2>
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[12px] font-medium text-[#64748B]">
                  <th className="py-2.5 px-5 w-20">Method</th>
                  <th className="py-2.5 px-4">Path</th>
                  <th className="py-2.5 px-5">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-[13px]">
                {ENDPOINTS.map(([method, path, desc]) => (
                  <tr key={`${method}-${path}`}>
                    <td className="py-2.5 px-5 font-mono text-[12px] font-semibold text-[#C81E1E]">
                      {method}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[12.5px] text-[#0F172A]">{path}</td>
                    <td className="py-2.5 px-5 text-[#475569]">{desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Spec Deviations */}
        <section>
          <h2 className="font-display text-[16px] font-semibold text-[#0F172A] mb-3">
            Explicit Deviations from Full Cloud Spec
          </h2>
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[12px] font-medium text-[#64748B]">
                  <th className="py-2.5 px-5">Target Spec</th>
                  <th className="py-2.5 px-4">MVP Implementation</th>
                  <th className="py-2.5 px-5">Rationale & Production Path</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-[13px]">
                {DEVIATIONS.map(([spec, impl, why]) => (
                  <tr key={spec}>
                    <td className="py-3 px-5 font-medium text-[#0F172A] whitespace-nowrap">{spec}</td>
                    <td className="py-3 px-4 text-[#334155]">{impl}</td>
                    <td className="py-3 px-5 text-[#64748B]">{why}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Audit Trail */}
        <section>
          <h2 className="font-display text-[16px] font-semibold text-[#0F172A] mb-3">
            Recent Audit Trail
          </h2>
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
            {audit.length === 0 ? (
              <p className="p-6 text-[13px] text-[#64748B]">No audit events recorded yet.</p>
            ) : (
              <table className="w-full text-left border-collapse min-w-[600px]">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[12px] font-medium text-[#64748B]">
                    <th className="py-2.5 px-5">Action</th>
                    <th className="py-2.5 px-4">File ID</th>
                    <th className="py-2.5 px-5 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] text-[12.5px]">
                  {audit.slice(0, 15).map((ev) => (
                    <tr key={ev.id}>
                      <td className="py-2.5 px-5 font-mono text-[#0F172A]">{ev.action}</td>
                      <td className="py-2.5 px-4 font-mono text-[#64748B]">
                        {ev.fileId ? ev.fileId.slice(0, 12) : '—'}
                      </td>
                      <td className="py-2.5 px-5 text-right text-[#64748B] whitespace-nowrap">
                        {formatRelativeTime(ev.createdAt)}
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
