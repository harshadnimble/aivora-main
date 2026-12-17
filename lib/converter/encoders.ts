import { load as yamlLoad } from 'js-yaml';

// ---------------------------------------------------------------------------
// BMP (24-bit uncompressed Windows Bitmap)
// ---------------------------------------------------------------------------
export function encodeBMP(imageData: ImageData): Uint8Array {
  const { width, height, data } = imageData;
  const rowStride = Math.floor((width * 3 + 3) / 4) * 4;
  const pixelArraySize = rowStride * height;
  const fileSize = 54 + pixelArraySize;
  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);

  // BITMAPFILEHEADER (14 bytes)
  view.setUint8(0, 0x42); // 'B'
  view.setUint8(1, 0x4d); // 'M'
  view.setUint32(2, fileSize, true);
  view.setUint16(6, 0, true);
  view.setUint16(8, 0, true);
  view.setUint32(10, 54, true);

  // BITMAPINFOHEADER (40 bytes)
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(30, 0, true);
  view.setUint32(34, pixelArraySize, true);
  view.setInt32(38, 2835, true);
  view.setInt32(42, 2835, true);
  view.setUint32(46, 0, true);
  view.setUint32(50, 0, true);

  const bytes = new Uint8Array(buffer);
  for (let y = 0; y < height; y++) {
    const srcRow = (height - 1 - y) * width * 4;
    const dstRow = 54 + y * rowStride;
    for (let x = 0; x < width; x++) {
      const si = srcRow + x * 4;
      const di = dstRow + x * 3;
      // Alpha-composite over white background for 24-bit BMP
      const a = data[si + 3] / 255;
      const r = Math.round(data[si] * a + 255 * (1 - a));
      const g = Math.round(data[si + 1] * a + 255 * (1 - a));
      const b = Math.round(data[si + 2] * a + 255 * (1 - a));
      bytes[di] = b;
      bytes[di + 1] = g;
      bytes[di + 2] = r;
    }
  }
  return bytes;
}

// ---------------------------------------------------------------------------
// ICO (PNG-in-ICO container supporting up to 256x256)
// ---------------------------------------------------------------------------
export function encodeICO(pngBytes: Uint8Array, width: number, height: number): Uint8Array {
  const headerSize = 6 + 16;
  const totalSize = headerSize + pngBytes.length;
  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);

  // ICONDIR
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type 1 = ICO
  view.setUint16(4, 1, true); // 1 image

  // ICONDIRENTRY
  view.setUint8(6, width >= 256 ? 0 : width);
  view.setUint8(7, height >= 256 ? 0 : height);
  view.setUint8(8, 0); // color palette
  view.setUint8(9, 0); // reserved
  view.setUint16(10, 1, true); // color planes
  view.setUint16(12, 32, true); // bits per pixel
  view.setUint32(14, pngBytes.length, true);
  view.setUint32(18, headerSize, true);

  const out = new Uint8Array(buffer);
  out.set(pngBytes, headerSize);
  return out;
}

// ---------------------------------------------------------------------------
// POSIX ustar TAR archive builder
// ---------------------------------------------------------------------------
export function encodeTAR(entries: { name: string; data: Uint8Array }[]): Uint8Array {
  const blocks: Uint8Array[] = [];
  const encoder = new TextEncoder();

  for (const entry of entries) {
    const header = new Uint8Array(512);
    const nameBytes = encoder.encode(entry.name.slice(0, 99));
    header.set(nameBytes, 0);

    const writeOctal = (val: number, offset: number, length: number) => {
      const str = val.toString(8).padStart(length - 1, '0') + '\0';
      header.set(encoder.encode(str), offset);
    };

    writeOctal(0o644, 100, 8); // mode
    writeOctal(0, 108, 8); // uid
    writeOctal(0, 116, 8); // gid
    writeOctal(entry.data.length, 124, 12); // size
    writeOctal(Math.floor(Date.now() / 1000), 136, 12); // mtime

    // Checksum placeholder (spaces)
    for (let i = 148; i < 156; i++) header[i] = 0x20;
    header[156] = 0x30; // '0' regular file
    header.set(encoder.encode('ustar\0'), 257);
    header.set(encoder.encode('00'), 263);

    let checksum = 0;
    for (let i = 0; i < 512; i++) checksum += header[i];
    const chkStr = checksum.toString(8).padStart(6, '0') + '\0 ';
    header.set(encoder.encode(chkStr), 148);

    blocks.push(header);
    blocks.push(entry.data);
    const remainder = entry.data.length % 512;
    if (remainder !== 0) {
      blocks.push(new Uint8Array(512 - remainder));
    }
  }

  // Two 512-byte zero blocks at EOF
  blocks.push(new Uint8Array(1024));

  const totalLen = blocks.reduce((acc, b) => acc + b.length, 0);
  const out = new Uint8Array(totalLen);
  let offset = 0;
  for (const b of blocks) {
    out.set(b, offset);
    offset += b.length;
  }
  return out;
}

// ---------------------------------------------------------------------------
// 16-bit PCM WAV & AIFF audio encoders
// ---------------------------------------------------------------------------
export function encodeWAV(audioBuffer: AudioBuffer): Uint8Array {
  const numChannels = audioBuffer.numberOfChannels;
  const sampleRate = audioBuffer.sampleRate;
  const numSamples = audioBuffer.length;
  const dataSize = numSamples * numChannels * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM
  view.setUint16(20, 1, true); // Linear PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(audioBuffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Uint8Array(buffer);
}

export function encodeAIFF(audioBuffer: AudioBuffer): Uint8Array {
  const numChannels = audioBuffer.numberOfChannels;
  const sampleRate = audioBuffer.sampleRate;
  const numSamples = audioBuffer.length;
  const soundDataSize = numSamples * numChannels * 2;
  const totalSize = 54 + soundDataSize;
  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'FORM');
  view.setUint32(4, totalSize - 8, false);
  writeStr(8, 'AIFF');
  writeStr(12, 'COMM');
  view.setUint32(16, 18, false);
  view.setUint16(20, numChannels, false);
  view.setUint32(22, numSamples, false);
  view.setUint16(26, 16, false);

  // 80-bit IEEE 754 extended float for sample rate
  const exp = 16383 + Math.floor(Math.log2(sampleRate));
  const mantissa = Math.round((sampleRate / Math.pow(2, Math.floor(Math.log2(sampleRate)))) * 0x80000000);
  view.setUint16(28, exp, false);
  view.setUint32(30, mantissa >>> 0, false);
  view.setUint32(34, 0, false);

  writeStr(38, 'SSND');
  view.setUint32(42, soundDataSize + 8, false);
  view.setUint32(46, 0, false);
  view.setUint32(50, 0, false);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(audioBuffer.getChannelData(c));
  }

  let offset = 54;
  for (let i = 0; i < numSamples; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, false);
      offset += 2;
    }
  }
  return new Uint8Array(buffer);
}

// ---------------------------------------------------------------------------
// RTF Document Encoder
// ---------------------------------------------------------------------------
export function encodeRTF(plainText: string): string {
  const escaped = plainText
    .replace(/\\/g, '\\\\')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/\r?\n/g, '\\par\n')
    .replace(/[^\x00-\x7F]/g, (ch) => `\\u${ch.charCodeAt(0)}?`);
  return `{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Helvetica;}}\\f0\\fs22 ${escaped}}`;
}

// ---------------------------------------------------------------------------
// Structured Data Parsers & Serializers (JSON, CSV, TSV, YAML, TOML, XML)
// ---------------------------------------------------------------------------
export function parseDelimited(text: string, delimiter: string): Record<string, unknown>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(cell);
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  const nonEmpty = rows.filter((r) => r.some((c) => c.trim() !== ''));
  if (nonEmpty.length === 0) return [];
  const headers = nonEmpty[0].map((h, idx) => h.trim() || `column_${idx + 1}`);
  return nonEmpty.slice(1).map((r) => {
    const obj: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      const raw = r[idx] ?? '';
      const trimmed = raw.trim();
      if (trimmed === 'true') obj[h] = true;
      else if (trimmed === 'false') obj[h] = false;
      else if (trimmed !== '' && !Number.isNaN(Number(trimmed)) && !/^0\d+/.test(trimmed)) {
        obj[h] = Number(trimmed);
      } else {
        obj[h] = raw;
      }
    });
    return obj;
  });
}

function normalizeRows(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) {
    return data.map((item) =>
      item && typeof item === 'object' && !Array.isArray(item)
        ? (item as Record<string, unknown>)
        : { value: item }
    );
  }
  if (data && typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    const arrayKey = Object.keys(obj).find((k) => Array.isArray(obj[k]));
    if (arrayKey && Object.keys(obj).length === 1) {
      return normalizeRows(obj[arrayKey]);
    }
    return [obj];
  }
  return [{ value: data }];
}

export function serializeDelimited(data: unknown, delimiter: string): string {
  const rows = normalizeRows(data);
  if (rows.length === 0) return '';
  const headers = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const escapeCell = (val: unknown) => {
    const str = val === null || val === undefined ? '' : typeof val === 'object' ? JSON.stringify(val) : String(val);
    if (str.includes(delimiter) || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const lines = [
    headers.map(escapeCell).join(delimiter),
    ...rows.map((r) => headers.map((h) => escapeCell(r[h])).join(delimiter)),
  ];
  return lines.join('\n');
}

export function parseTOML(input: string): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  let currentTarget: Record<string, unknown> = result;
  const lines = input.split(/\r?\n/);

  const parseValue = (raw: string): unknown => {
    const v = raw.trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      return v.slice(1, -1);
    }
    if (v === 'true') return true;
    if (v === 'false') return false;
    if (!Number.isNaN(Number(v)) && v !== '') return Number(v);
    if (v.startsWith('[') && v.endsWith(']')) {
      const inner = v.slice(1, -1).trim();
      if (!inner) return [];
      return inner.split(',').map((item) => parseValue(item));
    }
    return v;
  };

  for (const rawLine of lines) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const sectionMatch = line.match(/^\[([^\]]+)\]$/);
    if (sectionMatch) {
      const path = sectionMatch[1].split('.').map((p) => p.trim());
      let ptr = result;
      for (const part of path) {
        if (!ptr[part] || typeof ptr[part] !== 'object') ptr[part] = {};
        ptr = ptr[part] as Record<string, unknown>;
      }
      currentTarget = ptr;
      continue;
    }
    const eqIdx = line.indexOf('=');
    if (eqIdx > 0) {
      const key = line.slice(0, eqIdx).trim().replace(/^["']|["']$/g, '');
      const val = line.slice(eqIdx + 1).trim();
      currentTarget[key] = parseValue(val);
    }
  }
  return result;
}

export function serializeTOML(data: unknown): string {
  const obj = Array.isArray(data) ? { items: data } : ((data as Record<string, unknown>) || {});
  const scalars: string[] = [];
  const tables: string[] = [];

  const formatScalar = (v: unknown): string => {
    if (typeof v === 'string') return JSON.stringify(v);
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    if (v === null || v === undefined) return '""';
    if (Array.isArray(v)) {
      return `[${v.map((x) => formatScalar(x)).join(', ')}]`;
    }
    return JSON.stringify(v);
  };

  const walk = (node: Record<string, unknown>, prefix: string) => {
    const localScalars: string[] = [];
    const subTables: [string, Record<string, unknown>][] = [];
    for (const [k, v] of Object.entries(node)) {
      const safeKey = /^[a-zA-Z0-9_-]+$/.test(k) ? k : JSON.stringify(k);
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        subTables.push([prefix ? `${prefix}.${safeKey}` : safeKey, v as Record<string, unknown>]);
      } else if (Array.isArray(v) && v.every((x) => x && typeof x === 'object' && !Array.isArray(x))) {
        v.forEach((item) => {
          tables.push(`\n[[${prefix ? `${prefix}.${safeKey}` : safeKey}]]`);
          for (const [ik, iv] of Object.entries(item as Record<string, unknown>)) {
            const isk = /^[a-zA-Z0-9_-]+$/.test(ik) ? ik : JSON.stringify(ik);
            tables.push(`${isk} = ${formatScalar(iv)}`);
          }
        });
      } else {
        localScalars.push(`${safeKey} = ${formatScalar(v)}`);
      }
    }
    if (prefix && localScalars.length > 0) {
      tables.push(`\n[${prefix}]`, ...localScalars);
    } else if (!prefix) {
      scalars.push(...localScalars);
    }
    for (const [subName, subObj] of subTables) {
      walk(subObj, subName);
    }
  };

  walk(obj, '');
  return [...scalars, ...tables].join('\n').trim();
}

export function parseXML(xmlText: string): unknown {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const parserError = doc.querySelector('parsererror');
  if (parserError) {
    throw new Error('Invalid XML syntax');
  }
  const nodeToObj = (node: Element): unknown => {
    const children = Array.from(node.children);
    const attrs = Array.from(node.attributes);
    if (children.length === 0 && attrs.length === 0) {
      const text = (node.textContent ?? '').trim();
      if (text === 'true') return true;
      if (text === 'false') return false;
      if (text !== '' && !Number.isNaN(Number(text))) return Number(text);
      return text;
    }
    const obj: Record<string, unknown> = {};
    for (const attr of attrs) {
      obj[`@${attr.name}`] = attr.value;
    }
    for (const child of children) {
      const val = nodeToObj(child);
      if (child.tagName in obj) {
        const existing = obj[child.tagName];
        if (Array.isArray(existing)) existing.push(val);
        else obj[child.tagName] = [existing, val];
      } else {
        obj[child.tagName] = val;
      }
    }
    return obj;
  };
  return { [doc.documentElement.tagName]: nodeToObj(doc.documentElement) };
}

export function serializeXML(data: unknown, rootName = 'root'): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const toTag = (name: string) => name.replace(/[^a-zA-Z0-9_-]/g, '_') || 'item';

  const render = (val: unknown, tag: string, indent: string): string => {
    const safeTag = toTag(tag);
    if (val === null || val === undefined) return `${indent}<${safeTag} />`;
    if (Array.isArray(val)) {
      return val.map((item) => render(item, safeTag === rootName ? 'item' : safeTag, indent)).join('\n');
    }
    if (typeof val === 'object') {
      const entries = Object.entries(val as Record<string, unknown>);
      if (entries.length === 0) return `${indent}<${safeTag} />`;
      const inner = entries.map(([k, v]) => render(v, k, indent + '  ')).join('\n');
      return `${indent}<${safeTag}>\n${inner}\n${indent}</${safeTag}>`;
    }
    return `${indent}<${safeTag}>${esc(String(val))}</${safeTag}>`;
  };

  if (data && typeof data === 'object' && !Array.isArray(data) && Object.keys(data).length === 1) {
    const [k, v] = Object.entries(data as Record<string, unknown>)[0];
    return `<?xml version="1.0" encoding="UTF-8"?>\n${render(v, k, '')}`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n${render(data, rootName, '')}`;
}

export function serializeMarkdownTable(data: unknown): string {
  const rows = normalizeRows(data);
  if (rows.length === 0) return '';
  const headers = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const esc = (v: unknown) =>
    (v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const headerLine = `| ${headers.join(' | ')} |`;
  const sepLine = `| ${headers.map(() => '---').join(' | ')} |`;
  const body = rows.map((r) => `| ${headers.map((h) => esc(r[h])).join(' | ')} |`);
  return [headerLine, sepLine, ...body].join('\n');
}

export function serializeHTMLTable(data: unknown, title = 'Converted Table'): string {
  const rows = normalizeRows(data);
  const headers = rows.length > 0 ? Array.from(new Set(rows.flatMap((r) => Object.keys(r)))) : [];
  const esc = (v: unknown) =>
    String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${esc(title)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; padding: 32px; color: #0f172a; background: #f8fafc; }
  table { border-collapse: collapse; width: 100%; background: #fff; border: 1px solid #e2e8f0; }
  th, td { text-align: left; padding: 10px 14px; border-bottom: 1px solid #e2e8f0; font-size: 14px; }
  th { background: #f1f5f9; font-weight: 600; }
</style>
</head>
<body>
<table>
  <thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
  <tbody>
    ${rows.map((r) => `<tr>${headers.map((h) => `<td>${esc(typeof r[h] === 'object' ? JSON.stringify(r[h]) : r[h])}</td>`).join('')}</tr>`).join('\n    ')}
  </tbody>
</table>
</body>
</html>`;
}

export function serializeSQL(data: unknown, tableName = 'records'): string {
  const rows = normalizeRows(data);
  if (rows.length === 0) return '';
  const headers = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const safeTable = tableName.replace(/[^a-zA-Z0-9_]/g, '_') || 'records';
  const formatVal = (v: unknown) => {
    if (v === null || v === undefined) return 'NULL';
    if (typeof v === 'number') return String(v);
    if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
    const str = typeof v === 'object' ? JSON.stringify(v) : String(v);
    return `'${str.replace(/'/g, "''")}'`;
  };
  const cols = headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(', ');
  return rows
    .map((r) => `INSERT INTO "${safeTable}" (${cols}) VALUES (${headers.map((h) => formatVal(r[h])).join(', ')});`)
    .join('\n');
}

export function parseStructuredData(text: string, ext: string, delimiter: string): unknown {
  const lower = ext.toLowerCase();
  if (lower === 'json') return JSON.parse(text);
  if (lower === 'jsonl') {
    return text
      .split(/\r?\n/)
      .filter((l) => l.trim())
      .map((l) => JSON.parse(l));
  }
  if (lower === 'csv') return parseDelimited(text, delimiter === '\t' ? ',' : delimiter);
  if (lower === 'tsv') return parseDelimited(text, '\t');
  if (lower === 'yaml' || lower === 'yml') return yamlLoad(text);
  if (lower === 'toml') return parseTOML(text);
  if (lower === 'xml') return parseXML(text);
  return JSON.parse(text);
}

// ---------------------------------------------------------------------------
// Subtitle Parsing & Serialization (SRT, VTT, LRC, TXT)
// ---------------------------------------------------------------------------
export interface SubtitleCue {
  startMs: number;
  endMs: number;
  text: string;
}

function parseTimestampToMs(ts: string): number {
  const clean = ts.trim().replace(',', '.');
  const parts = clean.split(':');
  if (parts.length === 3) {
    const h = Number(parts[0]) || 0;
    const m = Number(parts[1]) || 0;
    const s = Number(parts[2]) || 0;
    return Math.round((h * 3600 + m * 60 + s) * 1000);
  }
  if (parts.length === 2) {
    const m = Number(parts[0]) || 0;
    const s = Number(parts[1]) || 0;
    return Math.round((m * 60 + s) * 1000);
  }
  return 0;
}

function formatMs(ms: number, sep: ',' | '.'): string {
  const clamped = Math.max(0, Math.round(ms));
  const hours = Math.floor(clamped / 3600000);
  const mins = Math.floor((clamped % 3600000) / 60000);
  const secs = Math.floor((clamped % 60000) / 1000);
  const millis = clamped % 1000;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}${sep}${String(millis).padStart(3, '0')}`;
}

export function parseSubtitles(text: string, ext: string): SubtitleCue[] {
  const clean = text.replace(/^\uFEFF/, '').trim();
  if (ext === 'lrc') {
    const lines = clean.split(/\r?\n/);
    const cues: SubtitleCue[] = [];
    for (const line of lines) {
      const m = line.match(/^\[(\d{1,2}):(\d{2}(?:\.\d{1,3})?)\](.*)$/);
      if (m) {
        const startMs = Math.round((Number(m[1]) * 60 + Number(m[2])) * 1000);
        const content = m[3].trim();
        if (content) {
          cues.push({ startMs, endMs: startMs + 3500, text: content });
        }
      }
    }
    for (let i = 0; i < cues.length - 1; i++) {
      cues[i].endMs = Math.max(cues[i].startMs + 500, cues[i + 1].startMs);
    }
    return cues;
  }

  // SRT or VTT
  const blocks = clean.replace(/^WEBVTT[^\n]*\n+/, '').split(/\r?\n\s*\r?\n/);
  const cues: SubtitleCue[] = [];
  for (const block of blocks) {
    const lines = block.split(/\r?\n/).map((l) => l.trimEnd());
    const timingIdx = lines.findIndex((l) => l.includes('-->'));
    if (timingIdx === -1) continue;
    const [rawStart, rawEnd] = lines[timingIdx].split('-->').map((s) => s.trim().split(/\s+/)[0]);
    const cueText = lines.slice(timingIdx + 1).join('\n').trim();
    cues.push({
      startMs: parseTimestampToMs(rawStart),
      endMs: parseTimestampToMs(rawEnd),
      text: cueText,
    });
  }
  return cues;
}

export function serializeSubtitles(cues: SubtitleCue[], targetExt: string): string {
  if (targetExt === 'srt') {
    return cues
      .map((c, idx) => `${idx + 1}\n${formatMs(c.startMs, ',')} --> ${formatMs(c.endMs, ',')}\n${c.text}`)
      .join('\n\n');
  }
  if (targetExt === 'vtt') {
    const body = cues
      .map((c) => `${formatMs(c.startMs, '.')} --> ${formatMs(c.endMs, '.')}\n${c.text}`)
      .join('\n\n');
    return `WEBVTT\n\n${body}`;
  }
  if (targetExt === 'lrc') {
    return cues
      .map((c) => {
        const mins = Math.floor(c.startMs / 60000);
        const secs = ((c.startMs % 60000) / 1000).toFixed(2).padStart(5, '0');
        return `[${String(mins).padStart(2, '0')}:${secs}] ${c.text.replace(/\n/g, ' ')}`;
      })
      .join('\n');
  }
  if (targetExt === 'json') {
    return JSON.stringify(cues, null, 2);
  }
  if (targetExt === 'csv') {
    return serializeDelimited(
      cues.map((c, i) => ({ index: i + 1, start: formatMs(c.startMs, '.'), end: formatMs(c.endMs, '.'), text: c.text })),
      ','
    );
  }
  return cues.map((c) => c.text).join('\n');
}

// ---------------------------------------------------------------------------
// Color Palette Parsing & Serialization (GPL, HEX, CSS, JSON, SVG)
// ---------------------------------------------------------------------------
export interface PaletteColor {
  r: number;
  g: number;
  b: number;
  hex: string;
  name: string;
}

export function parsePalette(text: string): PaletteColor[] {
  const colors: PaletteColor[] = [];
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') && !/^#[0-9a-fA-F]{6}\b/.test(trimmed)) continue;
    if (trimmed.startsWith('GIMP') || trimmed.startsWith('Name:') || trimmed.startsWith('Columns:')) continue;

    const hexMatch = trimmed.match(/^#?([0-9a-fA-F]{6})(?:\s+(.*))?$/);
    if (hexMatch) {
      const hex = `#${hexMatch[1].toUpperCase()}`;
      const r = parseInt(hexMatch[1].slice(0, 2), 16);
      const g = parseInt(hexMatch[1].slice(2, 4), 16);
      const b = parseInt(hexMatch[1].slice(4, 6), 16);
      colors.push({ r, g, b, hex, name: (hexMatch[2] || `color-${colors.length + 1}`).trim() });
      continue;
    }

    const rgbMatch = trimmed.match(/^(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})(?:\s+(.*))?$/);
    if (rgbMatch) {
      const r = Math.min(255, Number(rgbMatch[1]));
      const g = Math.min(255, Number(rgbMatch[2]));
      const b = Math.min(255, Number(rgbMatch[3]));
      const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
      colors.push({ r, g, b, hex, name: (rgbMatch[4] || `color-${colors.length + 1}`).trim() });
    }
  }
  return colors;
}

export function serializePaletteSVG(colors: PaletteColor[], title = 'Palette'): string {
  const cols = Math.min(6, Math.max(1, colors.length));
  const cellW = 120;
  const cellH = 110;
  const pad = 24;
  const rows = Math.ceil(colors.length / cols);
  const width = pad * 2 + cols * cellW;
  const height = pad * 2 + 36 + rows * cellH;

  const rects = colors
    .map((c, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = pad + col * cellW + 6;
      const y = pad + 36 + row * cellH + 6;
      return `<g>
        <rect x="${x}" y="${y}" width="${cellW - 12}" height="68" rx="8" fill="${c.hex}" stroke="#e2e8f0" />
        <text x="${x + 4}" y="${y + 84}" font-family="monospace" font-size="11" font-weight="600" fill="#0f172a">${c.hex}</text>
        <text x="${x + 4}" y="${y + 98}" font-family="sans-serif" font-size="10" fill="#64748b">${c.name.slice(0, 16)}</text>
      </g>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="100%" height="100%" fill="#ffffff" />
  <text x="${pad}" y="${pad + 18}" font-family="sans-serif" font-size="16" font-weight="700" fill="#0f172a">${title}</text>
  ${rects}
</svg>`;
}
