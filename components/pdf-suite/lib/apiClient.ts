import { degrees, PDFDocument, rgb, StandardFonts } from "pdf-lib";
import type {
  AnnotationRecord,
  AuditLogRecord,
  CreateJobRequest,
  JobRecord,
  PdfFileRecord,
  SignatureRecord,
  SystemCapabilities,
} from "../types";

const fileBytesStore = new Map<string, Uint8Array>();
const fileRecords: PdfFileRecord[] = [];
const jobRecords: JobRecord[] = [];
const auditRecords: AuditLogRecord[] = [];
const annotationStore = new Map<string, AnnotationRecord[]>();

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${rand}`;
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const digest = await crypto.subtle.digest("SHA-256", copy);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return "local-browser-file";
}

function logAudit(action: string, fileId?: string, metadata: Record<string, unknown> = {}) {
  auditRecords.unshift({
    id: makeId("aud"),
    userId: "local-browser-user",
    fileId,
    action,
    metadata,
    createdAt: new Date().toISOString(),
  });
}

function parsePageRange(input: string, maxPage: number): number[] {
  const pages = new Set<number>();
  const parts = input.split(",").map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    if (part.includes("-")) {
      const [aStr, bStr] = part.split("-").map((s) => s.trim());
      const a = Math.max(1, parseInt(aStr, 10) || 1);
      const b = Math.min(maxPage, parseInt(bStr, 10) || maxPage);
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) pages.add(i);
    } else {
      const n = parseInt(part, 10);
      if (n >= 1 && n <= maxPage) pages.add(n);
    }
  }
  return Array.from(pages).sort((a, b) => a - b);
}

async function registerLocalFile(
  fileName: string,
  bytes: Uint8Array,
  mimeType = "application/pdf",
  sourceJobId?: string,
): Promise<PdfFileRecord> {
  const id = makeId("pdf");
  const copy = bytes.slice(0);
  fileBytesStore.set(id, copy);

  let pageCount = 1;
  let encrypted = false;
  if (mimeType === "application/pdf") {
    try {
      const doc = await PDFDocument.load(copy, { ignoreEncryption: true });
      pageCount = doc.getPageCount();
      encrypted = doc.isEncrypted;
    } catch {
      pageCount = 1;
    }
  }

  const now = Date.now();
  const record: PdfFileRecord = {
    id,
    userId: "local-browser-user",
    originalName: fileName,
    storageKey: `local://${id}/${fileName}`,
    sizeBytes: copy.byteLength,
    pageCount,
    mimeType,
    status: "ready",
    encrypted,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
    sha256: await sha256Hex(copy),
    sourceJobId,
  };
  fileRecords.unshift(record);
  logAudit("file.uploaded", id, { fileName, sizeBytes: copy.byteLength });
  return record;
}

export async function fetchCapabilities(): Promise<SystemCapabilities> {
  return {
    ghostscriptAvailable: false,
    ghostscriptVersion: null,
    qpdfAvailable: false,
    libreOfficeAvailable: false,
    tesseractAvailable: false,
    maxUploadBytes: 100 * 1024 * 1024,
    fileTtlHours: 24,
    engines: {
      viewer: "PDF.js (browser local)",
      clientEdit: "pdf-lib (browser local)",
      serverCompress: "pdf-lib object-stream optimization (local)",
      serverEncrypt: "Client-side workspace only",
      serverConvert: "PDF.js Canvas + pdf-lib (local)",
      serverOcr: "Browser text extraction (local)",
    },
  };
}

export async function fetchFiles(): Promise<PdfFileRecord[]> {
  return [...fileRecords];
}

export async function fetchJobs(): Promise<JobRecord[]> {
  return [...jobRecords];
}

export async function fetchAuditLogs(): Promise<AuditLogRecord[]> {
  return [...auditRecords];
}

export async function uploadPdfViaPresignedFlow(
  fileName: string,
  bytes: Uint8Array,
  mimeType: "application/pdf" | "image/png" | "image/jpeg" = "application/pdf",
): Promise<PdfFileRecord> {
  return await registerLocalFile(fileName, bytes, mimeType);
}

export async function fetchFileBytes(fileId: string): Promise<{
  bytes: Uint8Array;
  fileName: string;
  mimeType: string;
}> {
  const bytes = fileBytesStore.get(fileId);
  const record = fileRecords.find((f) => f.id === fileId);
  if (!bytes || !record) {
    throw new Error("File not found in browser workspace.");
  }
  return {
    bytes: bytes.slice(0),
    fileName: record.originalName,
    mimeType: record.mimeType,
  };
}

export async function getSignedDownloadUrl(fileId: string): Promise<{
  fileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  downloadUrl: string;
  expiresAt: string;
}> {
  const { bytes, fileName, mimeType } = await fetchFileBytes(fileId);
  const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
    type: mimeType,
  });
  return {
    fileId,
    fileName,
    mimeType,
    sizeBytes: bytes.byteLength,
    downloadUrl: URL.createObjectURL(blob),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  };
}

export async function deleteRemoteFile(fileId: string): Promise<void> {
  fileBytesStore.delete(fileId);
  const idx = fileRecords.findIndex((f) => f.id === fileId);
  if (idx >= 0) fileRecords.splice(idx, 1);
  logAudit("file.deleted", fileId);
}

export async function createJob(req: CreateJobRequest): Promise<JobRecord> {
  const now = new Date().toISOString();
  const job: JobRecord = {
    id: makeId("job"),
    fileId: req.fileId,
    inputFileIds: req.inputFileIds,
    type: req.type,
    status: "processing",
    progressPct: 15,
    stage: "Processing in browser…",
    attempts: 1,
    maxAttempts: 1,
    inputParams: req.params,
    engine: "pdf-lib (local)",
    createdAt: now,
    updatedAt: now,
  };
  jobRecords.unshift(job);

  try {
    const srcRecord = fileRecords.find((f) => f.id === req.fileId);
    const srcBytes = fileBytesStore.get(req.fileId);

    if (req.type === "merge") {
      const ids = req.inputFileIds?.length ? req.inputFileIds : [req.fileId];
      const outDoc = await PDFDocument.create();
      let totalIn = 0;
      for (const id of ids) {
        const b = fileBytesStore.get(id);
        if (!b) continue;
        totalIn += b.byteLength;
        const doc = await PDFDocument.load(b, { ignoreEncryption: true });
        const copied = await outDoc.copyPages(doc, doc.getPageIndices());
        copied.forEach((p) => outDoc.addPage(p));
      }
      const outBytes = await outDoc.save({ useObjectStreams: true });
      const outFile = await registerLocalFile("merged.pdf", outBytes, "application/pdf", job.id);
      job.outputFileId = outFile.id;
      job.originalSizeBytes = totalIn;
      job.outputSizeBytes = outBytes.byteLength;
      job.status = "done";
      job.progressPct = 100;
      job.stage = "Completed";
      job.completedAt = new Date().toISOString();
      job.updatedAt = job.completedAt;
      return { ...job };
    }

    if (!srcBytes || !srcRecord) {
      throw new Error("Source PDF not found in workspace.");
    }

    job.originalSizeBytes = srcBytes.byteLength;
    const srcDoc = await PDFDocument.load(srcBytes, { ignoreEncryption: true });
    const baseName = srcRecord.originalName.replace(/\.pdf$/i, "");

    if (req.type === "split" || req.type === "extract") {
      const rangeStr = String(req.params.ranges || req.params.pages || "1");
      const chosen = parsePageRange(rangeStr, srcDoc.getPageCount());
      const indices = (chosen.length ? chosen : [1]).map((p) => p - 1);
      const outDoc = await PDFDocument.create();
      const copied = await outDoc.copyPages(srcDoc, indices);
      copied.forEach((p) => outDoc.addPage(p));
      const outBytes = await outDoc.save({ useObjectStreams: true });
      const outFile = await registerLocalFile(
        `${baseName}-${req.type}.pdf`,
        outBytes,
        "application/pdf",
        job.id,
      );
      job.outputFileId = outFile.id;
      job.outputSizeBytes = outBytes.byteLength;
    } else if (req.type === "rotate") {
      const angle = Number(req.params.angle || 90);
      srcDoc.getPages().forEach((page) => {
        page.setRotation(degrees((page.getRotation().angle + angle) % 360));
      });
      const outBytes = await srcDoc.save({ useObjectStreams: true });
      const outFile = await registerLocalFile(
        `${baseName}-rotated.pdf`,
        outBytes,
        "application/pdf",
        job.id,
      );
      job.outputFileId = outFile.id;
      job.outputSizeBytes = outBytes.byteLength;
    } else if (req.type === "watermark") {
      const text = String(req.params.text || "CONFIDENTIAL");
      const opacity = Number(req.params.opacity ?? 0.22);
      const font = await srcDoc.embedFont(StandardFonts.HelveticaBold);
      for (const page of srcDoc.getPages()) {
        const { width, height } = page.getSize();
        page.drawText(text, {
          x: width * 0.2,
          y: height * 0.5,
          size: 36,
          font,
          color: rgb(0.4, 0.4, 0.45),
          opacity,
          rotate: degrees(35),
        });
      }
      const outBytes = await srcDoc.save({ useObjectStreams: true });
      const outFile = await registerLocalFile(
        `${baseName}-watermarked.pdf`,
        outBytes,
        "application/pdf",
        job.id,
      );
      job.outputFileId = outFile.id;
      job.outputSizeBytes = outBytes.byteLength;
    } else if (req.type === "compress") {
      const outBytes = await srcDoc.save({ useObjectStreams: true });
      const outFile = await registerLocalFile(
        `${baseName}-optimized.pdf`,
        outBytes,
        "application/pdf",
        job.id,
      );
      job.outputFileId = outFile.id;
      job.outputSizeBytes = outBytes.byteLength;
    } else {
      throw new Error(
        `"${req.type}" requires a server-side binary (Ghostscript/qpdf/Tesseract). Use the client-side editor tools directly in the Workbench.`,
      );
    }

    job.status = "done";
    job.progressPct = 100;
    job.stage = "Completed";
    job.completedAt = new Date().toISOString();
    job.updatedAt = job.completedAt;
    logAudit(`job.${req.type}.done`, job.fileId, { jobId: job.id });
    return { ...job };
  } catch (err) {
    job.status = "failed";
    job.progressPct = 0;
    job.stage = "Failed";
    job.errorMessage = err instanceof Error ? err.message : "Processing failed";
    job.updatedAt = new Date().toISOString();
    return { ...job };
  }
}

export function subscribeToJob(
  jobId: string,
  onUpdate: (job: JobRecord) => void,
): () => void {
  const timer = window.setTimeout(() => {
    const job = jobRecords.find((j) => j.id === jobId);
    if (!job) return;
    onUpdate({ ...job });
  }, 50);
  return () => window.clearTimeout(timer);
}

export async function persistAnnotation(
  fileId: string,
  annotation: Omit<AnnotationRecord, "id" | "createdAt">,
): Promise<AnnotationRecord> {
  const record: AnnotationRecord = {
    ...annotation,
    id: makeId("ann"),
    fileId,
    createdAt: new Date().toISOString(),
  };
  const existing = annotationStore.get(fileId) ?? [];
  existing.push(record);
  annotationStore.set(fileId, existing);
  return record;
}

export async function createSignRequest(
  fileId: string,
  payload: {
    signerName: string;
    signerEmail: string;
    fieldPosition: SignatureRecord["fieldPosition"];
  },
): Promise<SignatureRecord> {
  return {
    id: makeId("sig"),
    fileId,
    signerName: payload.signerName,
    signerEmail: payload.signerEmail,
    fieldPosition: payload.fieldPosition,
    status: "requested",
    auditHash: makeId("hash"),
    createdAt: new Date().toISOString(),
  };
}
