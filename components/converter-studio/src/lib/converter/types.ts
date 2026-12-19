export type FileCategory =
  | 'image'
  | 'document'
  | 'data'
  | 'subtitle'
  | 'audio'
  | 'archive'
  | 'palette';

export interface TargetFormat {
  ext: string;
  label: string;
  mime: string;
  category: FileCategory;
  description: string;
  supportsQuality?: boolean;
  supportsResize?: boolean;
}

export interface ConversionOptions {
  quality: number; // 10 - 100
  maxWidth: number; // 0 = original
  csvDelimiter: ',' | ';' | '\t';
  prettyPrint: boolean;
}

export type ConversionStatus = 'idle' | 'converting' | 'done' | 'error';

export interface QueuedFile {
  id: string;
  file: File;
  name: string;
  ext: string;
  size: number;
  category: FileCategory;
  compatibleTargets: TargetFormat[];
  selectedTarget: string;
  status: ConversionStatus;
  progress: number;
  resultBlob?: Blob;
  resultUrl?: string;
  resultName?: string;
  resultSize?: number;
  durationMs?: number;
  error?: string;
  previewUrl?: string;
  detectedMime?: string;
  signatureStatus?: 'verified' | 'text' | 'mismatch';
  imageWidth?: number;
  imageHeight?: number;
}

export interface FormatMatrixGroup {
  category: FileCategory;
  title: string;
  inputs: string[];
  outputs: string[];
  note: string;
}

export const TARGET_FORMATS: Record<string, TargetFormat> = {
  png: { ext: 'png', label: 'PNG', mime: 'image/png', category: 'image', description: 'Lossless raster image with alpha', supportsResize: true },
  jpg: { ext: 'jpg', label: 'JPG', mime: 'image/jpeg', category: 'image', description: 'Compact photographic JPEG', supportsQuality: true, supportsResize: true },
  webp: { ext: 'webp', label: 'WEBP', mime: 'image/webp', category: 'image', description: 'Modern web image format', supportsQuality: true, supportsResize: true },
  bmp: { ext: 'bmp', label: 'BMP', mime: 'image/bmp', category: 'image', description: 'Uncompressed Windows bitmap', supportsResize: true },
  ico: { ext: 'ico', label: 'ICO', mime: 'image/x-icon', category: 'image', description: 'Favicon / Windows icon (up to 256px)' },
  svg: { ext: 'svg', label: 'SVG', mime: 'image/svg+xml', category: 'image', description: 'Scalable vector wrapper or swatch' },
  pdf: { ext: 'pdf', label: 'PDF', mime: 'application/pdf', category: 'document', description: 'Portable Document Format' },
  html: { ext: 'html', label: 'HTML', mime: 'text/html', category: 'document', description: 'Standalone styled web page' },
  md: { ext: 'md', label: 'MD', mime: 'text/markdown', category: 'document', description: 'Clean Markdown document' },
  txt: { ext: 'txt', label: 'TXT', mime: 'text/plain', category: 'document', description: 'Plain UTF-8 text' },
  rtf: { ext: 'rtf', label: 'RTF', mime: 'application/rtf', category: 'document', description: 'Rich Text Format for word processors' },
  json: { ext: 'json', label: 'JSON', mime: 'application/json', category: 'data', description: 'Structured JSON data' },
  csv: { ext: 'csv', label: 'CSV', mime: 'text/csv', category: 'data', description: 'Comma-separated spreadsheet table' },
  tsv: { ext: 'tsv', label: 'TSV', mime: 'text/tab-separated-values', category: 'data', description: 'Tab-separated spreadsheet table' },
  yaml: { ext: 'yaml', label: 'YAML', mime: 'text/yaml', category: 'data', description: 'Human-readable YAML config' },
  toml: { ext: 'toml', label: 'TOML', mime: 'application/toml', category: 'data', description: 'Minimal configuration format' },
  xml: { ext: 'xml', label: 'XML', mime: 'application/xml', category: 'data', description: 'Extensible Markup Language' },
  sql: { ext: 'sql', label: 'SQL', mime: 'application/sql', category: 'data', description: 'SQL INSERT table statements' },
  srt: { ext: 'srt', label: 'SRT', mime: 'application/x-subrip', category: 'subtitle', description: 'SubRip subtitle captions' },
  vtt: { ext: 'vtt', label: 'VTT', mime: 'text/vtt', category: 'subtitle', description: 'WebVTT browser captions' },
  lrc: { ext: 'lrc', label: 'LRC', mime: 'text/plain', category: 'subtitle', description: 'Synchronized lyric timestamps' },
  wav: { ext: 'wav', label: 'WAV', mime: 'audio/wav', category: 'audio', description: 'Uncompressed 16-bit PCM audio' },
  aiff: { ext: 'aiff', label: 'AIFF', mime: 'audio/aiff', category: 'audio', description: 'Audio Interchange File Format' },
  gpl: { ext: 'gpl', label: 'GPL', mime: 'text/plain', category: 'palette', description: 'GIMP / Inkscape color palette' },
  hex: { ext: 'hex', label: 'HEX', mime: 'text/plain', category: 'palette', description: 'Line-by-line hex color codes' },
  css: { ext: 'css', label: 'CSS', mime: 'text/css', category: 'palette', description: 'CSS custom properties (:root)' },
  zip: { ext: 'zip', label: 'ZIP', mime: 'application/zip', category: 'archive', description: 'Compressed ZIP archive' },
  tar: { ext: 'tar', label: 'TAR', mime: 'application/x-tar', category: 'archive', description: 'POSIX ustar tape archive' },
};

const EXT_CATEGORY_MAP: Record<string, FileCategory> = {
  png: 'image',
  jpg: 'image',
  jpeg: 'image',
  webp: 'image',
  gif: 'image',
  bmp: 'image',
  svg: 'image',
  ico: 'image',
  avif: 'image',
  md: 'document',
  markdown: 'document',
  txt: 'document',
  log: 'document',
  html: 'document',
  htm: 'document',
  rtf: 'document',
  pdf: 'document',
  json: 'data',
  jsonl: 'data',
  csv: 'data',
  tsv: 'data',
  yaml: 'data',
  yml: 'data',
  toml: 'data',
  xml: 'data',
  srt: 'subtitle',
  vtt: 'subtitle',
  lrc: 'subtitle',
  mp3: 'audio',
  wav: 'audio',
  ogg: 'audio',
  m4a: 'audio',
  aac: 'audio',
  flac: 'audio',
  webm: 'audio',
  aiff: 'audio',
  aif: 'audio',
  zip: 'archive',
  tar: 'archive',
  gpl: 'palette',
  hex: 'palette',
};

export function getExtension(filename: string): string {
  const parts = filename.split('.');
  if (parts.length < 2) return '';
  return parts[parts.length - 1].toLowerCase();
}

export function detectCategory(file: File): FileCategory {
  const ext = getExtension(file.name);
  if (ext && EXT_CATEGORY_MAP[ext]) {
    return EXT_CATEGORY_MAP[ext];
  }
  if (file.type.startsWith('image/')) return 'image';
  if (file.type.startsWith('audio/')) return 'audio';
  if (file.type === 'application/pdf') return 'document';
  if (file.type.includes('json') || file.type.includes('csv') || file.type.includes('xml')) return 'data';
  if (file.type.startsWith('text/')) return 'document';
  return 'archive';
}

export async function inspectFile(file: File): Promise<{ ext: string; mime: string; status: QueuedFile['signatureStatus']; width?: number; height?: number }> {
  const ext = getExtension(file.name);
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const starts = (...sig: number[]) => sig.every((b, i) => bytes[i] === b);
  let mime = file.type || 'application/octet-stream';
  let verified = false;
  if (starts(0x89, 0x50, 0x4e, 0x47)) { mime = 'image/png'; verified = true; }
  else if (starts(0xff, 0xd8, 0xff)) { mime = 'image/jpeg'; verified = true; }
  else if (String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') { mime = 'image/webp'; verified = true; }
  else if (String.fromCharCode(...bytes.slice(0, 4)) === '%PDF') { mime = 'application/pdf'; verified = true; }
  else if (String.fromCharCode(...bytes.slice(0, 4)) === 'PK\u0003\u0004') { mime = 'application/zip'; verified = true; }
  else if (String.fromCharCode(...bytes.slice(0, 3)) === 'GIF') { mime = 'image/gif'; verified = true; }
  else if (file.type.startsWith('text/') || /\.(json|csv|tsv|txt|md|html|xml|ya?ml|sql|css|js|ts)$/i.test(file.name)) mime = file.type || 'text/plain';
  const expected: Record<string, string[]> = { png:['image/png'], jpg:['image/jpeg'], jpeg:['image/jpeg'], webp:['image/webp'], pdf:['application/pdf'], zip:['application/zip'] };
  const status = verified ? (expected[ext]?.includes(mime) || (ext === 'gif' && mime === 'image/gif') ? 'verified' : 'mismatch') : 'text';
  let width: number | undefined, height: number | undefined;
  if (mime.startsWith('image/') && !['image/svg+xml'].includes(mime)) {
    const url = URL.createObjectURL(file);
    try { const img = new Image(); await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = reject; img.src = url; }); width = img.naturalWidth; height = img.naturalHeight; }
    catch { throw new Error('This image is damaged or its format is not supported by this browser.'); }
    finally { URL.revokeObjectURL(url); }
  }
  return { ext, mime, status, width, height };
}

export function getCompatibleTargets(file: File): TargetFormat[] {
  const ext = getExtension(file.name);
  const category = detectCategory(file);

  let targetExts: string[] = [];

  if (category === 'image') {
    targetExts = ['png', 'jpg', 'webp', 'pdf', 'ico', 'bmp'];
  } else if (category === 'document') {
    if (ext === 'pdf') {
      targetExts = ['json'];
    } else if (!['html', 'htm', 'txt', 'md', 'markdown', 'rtf'].includes(ext)) {
      targetExts = [];
    } else if (ext === 'html' || ext === 'htm') {
      targetExts = ['pdf', 'md', 'txt', 'rtf', 'zip'];
    } else {
      targetExts = ['pdf', 'html', 'md', 'txt', 'rtf', 'zip'];
    }
  } else if (category === 'data') {
    targetExts = ['json', 'csv', 'tsv', 'yaml', 'toml', 'xml', 'md', 'html', 'sql', 'pdf'];
  } else if (category === 'subtitle') {
    targetExts = ['srt', 'vtt', 'lrc', 'txt', 'json', 'csv'];
  } else if (category === 'audio') {
    targetExts = ['wav', 'aiff', 'png', 'json'];
  } else if (category === 'palette') {
    targetExts = ['css', 'gpl', 'hex', 'json', 'svg', 'png'];
  } else {
    targetExts = ['zip', 'tar'];
  }

  // Filter out identical target extension unless PDF (re-optimize) or archive
  const normalizedExt = ext === 'jpeg' ? 'jpg' : ext === 'yml' ? 'yaml' : ext === 'markdown' ? 'md' : ext;
  const filtered = targetExts.filter((t) => t !== normalizedExt || t === 'pdf' || t === 'zip');
  return filtered.map((t) => TARGET_FORMATS[t]).filter(Boolean);
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  const val = bytes / Math.pow(k, i);
  return `${val < 10 && i > 0 ? val.toFixed(1) : Math.round(val)} ${sizes[i]}`;
}

export const FORMAT_MATRIX: FormatMatrixGroup[] = [
  {
    category: 'image',
    title: 'Images & Vector',
    inputs: ['PNG', 'JPG', 'WEBP', 'GIF', 'BMP', 'SVG', 'ICO', 'AVIF'],
    outputs: ['PNG', 'JPG', 'WEBP', 'PDF', 'ICO', 'BMP', 'SVG'],
    note: 'Canvas-accelerated rasterization, ICO packaging, and PDF embedding.',
  },
  {
    category: 'data',
    title: 'Structured Data',
    inputs: ['JSON', 'CSV', 'TSV', 'YAML', 'TOML', 'XML'],
    outputs: ['JSON', 'CSV', 'TSV', 'YAML', 'TOML', 'XML', 'MD', 'HTML', 'SQL', 'PDF'],
    note: 'Bidirectional schema-safe conversion with delimiter and formatting options.',
  },
  {
    category: 'document',
    title: 'Documents & Markup',
    inputs: ['MD', 'TXT', 'HTML', 'RTF', 'PDF'],
    outputs: ['PDF', 'HTML', 'MD', 'TXT', 'RTF'],
    note: 'Clean Markdown compilation, RTF export, and standalone PDF generation.',
  },
  {
    category: 'subtitle',
    title: 'Subtitles & Lyrics',
    inputs: ['SRT', 'VTT', 'LRC', 'TXT'],
    outputs: ['SRT', 'VTT', 'LRC', 'TXT', 'JSON', 'CSV'],
    note: 'Accurate timestamp translation across WebVTT, SubRip, and lyric files.',
  },
  {
    category: 'audio',
    title: 'Audio & Waveforms',
    inputs: ['MP3', 'WAV', 'OGG', 'M4A', 'WEBM', 'FLAC', 'AAC', 'AIFF'],
    outputs: ['WAV', 'AIFF', 'PNG', 'JSON'],
    note: 'Web Audio decoding to 16-bit PCM WAV/AIFF and high-DPI waveform plots.',
  },
  {
    category: 'palette',
    title: 'Color Palettes',
    inputs: ['GPL', 'HEX'],
    outputs: ['CSS', 'GPL', 'HEX', 'JSON', 'SVG', 'PNG'],
    note: 'Design token export to CSS variables, GIMP palettes, and visual swatches.',
  },
  {
    category: 'archive',
    title: 'Archives & Bundles',
    inputs: ['Any file', 'ZIP'],
    outputs: ['ZIP', 'TAR'],
    note: 'Pack single or batched files into compressed ZIP or POSIX TAR archives.',
  },
];
