export type FileStatus = 'uploading' | 'uploaded' | 'processing' | 'ready' | 'failed';

export type JobType =
  | 'merge'
  | 'split'
  | 'extract'
  | 'rotate'
  | 'reorder'
  | 'compress'
  | 'watermark'
  | 'redact'
  | 'protect'
  | 'unlock'
  | 'convert_to_images'
  | 'images_to_pdf'
  | 'ocr';

export type JobStatus = 'queued' | 'processing' | 'done' | 'failed';

export type CompressionPreset = 'screen' | 'ebook' | 'printer' | 'prepress';

export interface PdfFileRecord {
  id: string;
  userId: string;
  originalName: string;
  storageKey: string;
  sizeBytes: number;
  pageCount: number;
  mimeType: string;
  status: FileStatus;
  encrypted: boolean;
  createdAt: string;
  expiresAt: string;
  sha256: string;
  sourceJobId?: string;
}

export interface JobRecord {
  id: string;
  fileId: string;
  inputFileIds?: string[];
  type: JobType;
  status: JobStatus;
  progressPct: number;
  stage: string;
  attempts: number;
  maxAttempts: number;
  inputParams: Record<string, unknown>;
  outputFileId?: string;
  outputFileIds?: string[];
  originalSizeBytes?: number;
  outputSizeBytes?: number;
  engine?: string;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export type AnnotationKind =
  | 'highlight'
  | 'underline'
  | 'strikethrough'
  | 'note'
  | 'draw'
  | 'text'
  | 'signature'
  | 'checkmark'
  | 'date'
  | 'redact';

export interface NormalizedPoint {
  x: number; // 0..1 relative to page width
  y: number; // 0..1 relative to page height
}

export interface AnnotationRecord {
  id: string;
  fileId?: string;
  pageNumber: number; // 1-indexed
  type: AnnotationKind;
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
  width: number; // 0..1 normalized
  height: number; // 0..1 normalized
  color: string;
  strokeWidth?: number;
  opacity?: number;
  text?: string;
  fontSize?: number;
  imageDataUrl?: string;
  points?: NormalizedPoint[];
  authorName: string;
  createdAt: string;
}

export interface SignatureRecord {
  id: string;
  fileId: string;
  signerEmail: string;
  signerName: string;
  fieldPosition: {
    pageNumber: number;
    x: number;
    y: number;
    width: number;
    height: number;
  };
  status: 'requested' | 'signed';
  signedAt?: string;
  auditHash: string;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  userId: string;
  fileId?: string;
  action: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface UploadUrlResponse {
  fileId: string;
  uploadUrl: string;
  expiresAt: string;
  method: 'PUT';
  requiredHeaders: Record<string, string>;
}

export interface DownloadUrlResponse {
  fileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  downloadUrl: string;
  expiresAt: string;
}

export interface CreateJobRequest {
  fileId: string;
  inputFileIds?: string[];
  type: JobType;
  params: Record<string, unknown>;
}

export type ActiveTool =
  | 'view'
  | 'search'
  | 'organize'
  | 'annotate'
  | 'sign'
  | 'merge'
  | 'split'
  | 'compress'
  | 'watermark'
  | 'redact'
  | 'convert'
  | 'protect'
  | 'ocr';

export interface SystemCapabilities {
  ghostscriptAvailable: boolean;
  ghostscriptVersion: string | null;
  qpdfAvailable: boolean;
  libreOfficeAvailable: boolean;
  tesseractAvailable: boolean;
  maxUploadBytes: number;
  fileTtlHours: number;
  engines: {
    viewer: string;
    clientEdit: string;
    serverCompress: string;
    serverEncrypt: string;
    serverConvert: string;
    serverOcr: string;
  };
}
