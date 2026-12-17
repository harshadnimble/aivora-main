import * as pdfjsLib from 'pdfjs-dist';
import {
  PDFDocument,
  StandardFonts,
  rgb,
  degrees,
  PDFPage,
  PDFFont,
} from 'pdf-lib';
import JSZip from 'jszip';
import mammoth from 'mammoth';
import type {
  AnnotationItem,
  CropOptions,
  HeaderFooterOptions,
  PdfMetadata,
  PdfNativeTextBlock,
  WatermarkOptions,
} from '../types/pdf';

pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 1))} ${sizes[i]}`;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}

export function parsePageRange(rangeStr: string, totalPages: number): number[] {
  const trimmed = rangeStr.trim().toLowerCase();
  if (!trimmed || trimmed === 'all') {
    return Array.from({ length: totalPages }, (_, i) => i);
  }
  const indices = new Set<number>();
  const parts = trimmed.split(',').map((p) => p.trim());
  for (const part of parts) {
    if (!part) continue;
    if (part.includes('-')) {
      const [startRaw, endRaw] = part.split('-').map((s) => parseInt(s.trim(), 10));
      if (!isNaN(startRaw) && !isNaN(endRaw)) {
        const s = Math.max(1, Math.min(startRaw, endRaw));
        const e = Math.min(totalPages, Math.max(startRaw, endRaw));
        for (let p = s; p <= e; p++) indices.add(p - 1);
      }
    } else {
      const p = parseInt(part, 10);
      if (!isNaN(p) && p >= 1 && p <= totalPages) {
        indices.add(p - 1);
      }
    }
  }
  return Array.from(indices).sort((a, b) => a - b);
}

export async function loadPdfProxy(bytes: Uint8Array): Promise<pdfjsLib.PDFDocumentProxy> {
  const loadingTask = pdfjsLib.getDocument({
    data: bytes.slice(),
    useWorkerFetch: false,
  });
  return loadingTask.promise;
}

export async function destroyPdfProxy(
  proxy: pdfjsLib.PDFDocumentProxy | null | undefined
): Promise<void> {
  if (!proxy) return;
  try {
    await proxy.loadingTask.destroy();
  } catch {
    // Ignore cleanup errors
  }
}

export async function getPdfInfo(bytes: Uint8Array): Promise<{
  pageCount: number;
  metadata: PdfMetadata;
}> {
  const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return {
    pageCount: pdfDoc.getPageCount(),
    metadata: {
      title: pdfDoc.getTitle() || '',
      author: pdfDoc.getAuthor() || '',
      subject: pdfDoc.getSubject() || '',
      keywords: pdfDoc.getKeywords() || '',
      creator: pdfDoc.getCreator() || '',
      producer: pdfDoc.getProducer() || '',
    },
  };
}

export async function renderPageToCanvas(
  proxy: pdfjsLib.PDFDocumentProxy,
  pageNumber1Based: number,
  canvas: HTMLCanvasElement,
  scale: number,
  extraRotation = 0
): Promise<{ width: number; height: number }> {
  const page = await proxy.getPage(pageNumber1Based);
  const rotation = (page.rotate + extraRotation) % 360;
  const viewport = page.getViewport({ scale, rotation });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.floor(viewport.width * dpr);
  canvas.height = Math.floor(viewport.height * dpr);
  canvas.style.width = `${Math.floor(viewport.width)}px`;
  canvas.style.height = `${Math.floor(viewport.height)}px`;

  const ctx = canvas.getContext('2d');
  if (!ctx) return { width: viewport.width, height: viewport.height };

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, viewport.width, viewport.height);

  await page.render({
    canvas,
    canvasContext: ctx,
    viewport,
  }).promise;

  return { width: viewport.width, height: viewport.height };
}

export async function extractPdfTextByPage(
  bytes: Uint8Array
): Promise<{ pageNumber: number; text: string; lines: string[] }[]> {
  const proxy = await loadPdfProxy(bytes);
  const results: { pageNumber: number; text: string; lines: string[] }[] = [];

  for (let i = 1; i <= proxy.numPages; i++) {
    const page = await proxy.getPage(i);
    const textContent = await page.getTextContent();
    const items = textContent.items as Array<{
      str: string;
      transform: number[];
      hasEOL?: boolean;
    }>;

    // Group items by Y coordinate into lines
    const lineMap = new Map<number, { x: number; str: string }[]>();
    for (const item of items) {
      if (!item.str) continue;
      const x = item.transform[4];
      const y = Math.round(item.transform[5] / 3) * 3;
      const existing = lineMap.get(y) || [];
      existing.push({ x, str: item.str });
      lineMap.set(y, existing);
    }

    const sortedYs = Array.from(lineMap.keys()).sort((a, b) => b - a);
    const lines = sortedYs.map((y) => {
      const row = lineMap.get(y)!;
      row.sort((a, b) => a.x - b.x);
      return row.map((r) => r.str).join(' ').replace(/\s+/g, ' ').trim();
    });

    results.push({
      pageNumber: i,
      text: lines.join('\n'),
      lines,
    });
  }

  await destroyPdfProxy(proxy);
  return results;
}

function samplePdfBoxColors(
  canvas: HTMLCanvasElement,
  nx: number,
  ny: number,
  nw: number,
  nh: number
): { color: string; bgColor: string } {
  const ctx = canvas.getContext('2d');
  if (!ctx || canvas.width < 4 || canvas.height < 4) {
    return { color: '#111827', bgColor: '#FFFFFF' };
  }
  const cw = canvas.width;
  const ch = canvas.height;
  const x0 = Math.max(0, Math.floor(nx * cw));
  const y0 = Math.max(0, Math.floor(ny * ch));
  const x1 = Math.min(cw - 1, Math.ceil((nx + nw) * cw));
  const y1 = Math.min(ch - 1, Math.ceil((ny + nh) * ch));
  const bw = Math.max(2, x1 - x0);
  const bh = Math.max(2, y1 - y0);

  // Sample outer collar (top & bottom edges 2px outside) for background color
  const bgSamples: Array<[number, number, number]> = [];
  const padY0 = Math.max(0, y0 - 3);
  const padY1 = Math.min(ch - 1, y1 + 3);
  const padX0 = Math.max(0, x0 - 3);
  const padX1 = Math.min(cw - 1, x1 + 3);

  try {
    const patch = ctx.getImageData(
      padX0,
      padY0,
      Math.max(1, padX1 - padX0 + 1),
      Math.max(1, padY1 - padY0 + 1)
    );
    const pw = patch.width;
    const ph = patch.height;
    const d = patch.data;

    for (let lx = 0; lx < pw; lx += Math.max(1, Math.floor(pw / 16))) {
      for (const ly of [0, ph - 1]) {
        const idx = (ly * pw + lx) * 4;
        bgSamples.push([d[idx], d[idx + 1], d[idx + 2]]);
      }
    }

    let bgR = 255;
    let bgG = 255;
    let bgB = 255;
    if (bgSamples.length > 0) {
      bgR = Math.round(bgSamples.reduce((s, p) => s + p[0], 0) / bgSamples.length);
      bgG = Math.round(bgSamples.reduce((s, p) => s + p[1], 0) / bgSamples.length);
      bgB = Math.round(bgSamples.reduce((s, p) => s + p[2], 0) / bgSamples.length);
    }

    // Pick pixel with strongest contrast against bg for foreground ink color
    let bestDist = 0;
    let fgR = bgR < 128 ? 255 : 17;
    let fgG = bgG < 128 ? 255 : 24;
    let fgB = bgB < 128 ? 255 : 39;

    const innerStartX = Math.max(0, x0 - padX0);
    const innerStartY = Math.max(0, y0 - padY0);
    const innerEndX = Math.min(pw - 1, innerStartX + bw);
    const innerEndY = Math.min(ph - 1, innerStartY + bh);

    for (let ly = innerStartY; ly <= innerEndY; ly += 1) {
      for (let lx = innerStartX; lx <= innerEndX; lx += 2) {
        const idx = (ly * pw + lx) * 4;
        const dist = Math.hypot(d[idx] - bgR, d[idx + 1] - bgG, d[idx + 2] - bgB);
        if (dist > bestDist) {
          bestDist = dist;
          fgR = d[idx];
          fgG = d[idx + 1];
          fgB = d[idx + 2];
        }
      }
    }

    const toHex = (n: number) =>
      Math.max(0, Math.min(255, Math.round(n)))
        .toString(16)
        .padStart(2, '0')
        .toUpperCase();
    return {
      color: bestDist > 24 ? `#${toHex(fgR)}${toHex(fgG)}${toHex(fgB)}` : bgR < 128 ? '#FFFFFF' : '#111827',
      bgColor: `#${toHex(bgR)}${toHex(bgG)}${toHex(bgB)}`,
    };
  } catch {
    return { color: '#111827', bgColor: '#FFFFFF' };
  }
}

export async function extractPdfPageTextBlocks(
  proxy: pdfjsLib.PDFDocumentProxy,
  pageNumber1Based: number,
  renderedCanvas: HTMLCanvasElement,
  scale: number,
  extraRotation = 0
): Promise<PdfNativeTextBlock[]> {
  const page = await proxy.getPage(pageNumber1Based);
  const rotation = (page.rotate + extraRotation) % 360;
  const viewport = page.getViewport({ scale, rotation });
  const textContent = await page.getTextContent();

  const styles = (textContent.styles || {}) as Record<
    string,
    { fontFamily?: string; ascent?: number; descent?: number }
  >;

  interface RawPdfPiece {
    str: string;
    x: number;
    y: number;
    w: number;
    h: number;
    fontSizePt: number;
    fontFamily: 'sans' | 'serif' | 'mono';
    bold: boolean;
    italic: boolean;
  }

  const pieces: RawPdfPiece[] = [];
  const vpW = Math.max(1, viewport.width);
  const vpH = Math.max(1, viewport.height);

  for (const rawItem of textContent.items) {
    if (!('str' in rawItem) || !rawItem.str || !rawItem.str.trim()) continue;
    const item = rawItem as {
      str: string;
      transform: number[];
      width: number;
      height: number;
      fontName?: string;
    };

    const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
    const fontHeightPx = Math.max(8, Math.hypot(tx[2], tx[3]) || Math.hypot(tx[0], tx[1]) || 12 * scale);
    const widthPx = Math.max(6, Math.abs(item.width * scale));
    const leftPx = tx[4];
    const topPx = tx[5] - fontHeightPx * 0.88;
    const heightPx = fontHeightPx * 1.18;

    const styleObj = item.fontName ? styles[item.fontName] : undefined;
    const rawFontName = `${item.fontName || ''} ${styleObj?.fontFamily || ''}`.toLowerCase();

    let fontFamily: 'sans' | 'serif' | 'mono' = 'sans';
    if (/serif|times|garamond|georgia|cambria|palatino/.test(rawFontName)) {
      fontFamily = 'serif';
    } else if (/mono|courier|consola|menlo|code/.test(rawFontName)) {
      fontFamily = 'mono';
    }

    const bold = /bold|black|heavy|semibold|demi|700|800|900/.test(rawFontName);
    const italic = /italic|oblique|slant/.test(rawFontName);
    const fontSizePt = Math.max(7, Math.min(96, Math.round(fontHeightPx / Math.max(0.2, scale))));

    pieces.push({
      str: item.str,
      x: Math.max(0, leftPx / vpW),
      y: Math.max(0, topPx / vpH),
      w: Math.min(1, widthPx / vpW),
      h: Math.min(1, heightPx / vpH),
      fontSizePt,
      fontFamily,
      bold,
      italic,
    });
  }

  // Sort top-to-bottom, left-to-right and merge same-line adjacent pieces into clickable lines
  pieces.sort((a, b) => (Math.abs(a.y - b.y) < Math.min(a.h, b.h) * 0.45 ? a.x - b.x : a.y - b.y));

  const merged: RawPdfPiece[] = [];
  for (const piece of pieces) {
    const prev = merged[merged.length - 1];
    if (prev) {
      const sameLine = Math.abs(piece.y - prev.y) < Math.max(prev.h, piece.h) * 0.45;
      const sameSize = Math.abs(piece.fontSizePt - prev.fontSizePt) <= Math.max(3, prev.fontSizePt * 0.22);
      const horizGap = piece.x - (prev.x + prev.w);
      const maxGap = Math.max(prev.h * 1.4, 0.025);

      if (sameLine && sameSize && horizGap >= -0.008 && horizGap <= maxGap) {
        const needsSpace = horizGap > 0.003 && !prev.str.endsWith(' ') && !piece.str.startsWith(' ');
        prev.str = prev.str + (needsSpace ? ' ' : '') + piece.str;
        const newRight = Math.max(prev.x + prev.w, piece.x + piece.w);
        prev.w = Math.min(1 - prev.x, newRight - prev.x);
        prev.y = Math.min(prev.y, piece.y);
        prev.h = Math.max(prev.h, piece.h);
        continue;
      }
    }
    merged.push({ ...piece });
  }

  const pageIndex = pageNumber1Based - 1;
  return merged
    .filter((m) => m.str.trim().length > 0 && m.w > 0.004 && m.h > 0.004)
    .map((m, idx) => {
      const sampled = samplePdfBoxColors(renderedCanvas, m.x, m.y, m.w, m.h);
      return {
        id: `pdf_txt_${pageIndex}_${idx}_${Math.round(m.x * 1000)}_${Math.round(m.y * 1000)}`,
        pageIndex,
        text: m.str.trim(),
        x: m.x,
        y: m.y,
        width: Math.min(1 - m.x, Math.max(0.03, m.w + 0.008)),
        height: Math.min(1 - m.y, Math.max(0.016, m.h)),
        fontSizePt: m.fontSizePt,
        fontFamily: m.fontFamily,
        bold: m.bold,
        italic: m.italic,
        color: sampled.color,
        bgColor: sampled.bgColor,
      };
    });
}

export async function searchPdfText(
  bytes: Uint8Array,
  query: string
): Promise<{ pageNumber: number; matchCount: number; snippets: string[] }[]> {
  if (!query.trim()) return [];
  const pages = await extractPdfTextByPage(bytes);
  const q = query.trim().toLowerCase();
  const hits: { pageNumber: number; matchCount: number; snippets: string[] }[] = [];

  for (const p of pages) {
    const lower = p.text.toLowerCase();
    let idx = lower.indexOf(q);
    let count = 0;
    const snippets: string[] = [];
    while (idx !== -1) {
      count++;
      if (snippets.length < 3) {
        const start = Math.max(0, idx - 28);
        const end = Math.min(p.text.length, idx + q.length + 36);
        snippets.push(
          (start > 0 ? '...' : '') +
            p.text.slice(start, end).replace(/\n/g, ' ') +
            (end < p.text.length ? '...' : '')
        );
      }
      idx = lower.indexOf(q, idx + q.length);
    }
    if (count > 0) {
      hits.push({ pageNumber: p.pageNumber, matchCount: count, snippets });
    }
  }
  return hits;
}

function visualToPdfRect(
  nx: number,
  ny: number,
  nw: number,
  nh: number,
  page: PDFPage
): { x: number; y: number; width: number; height: number } {
  const { width, height } = page.getSize();
  const angle = ((page.getRotation().angle % 360) + 360) % 360;

  if (angle === 90) {
    return {
      x: ny * width,
      y: nx * height,
      width: nh * width,
      height: nw * height,
    };
  }
  if (angle === 180) {
    return {
      x: (1 - nx - nw) * width,
      y: ny * height,
      width: nw * width,
      height: nh * height,
    };
  }
  if (angle === 270) {
    return {
      x: (1 - ny - nh) * width,
      y: (1 - nx - nw) * height,
      width: nh * width,
      height: nw * height,
    };
  }

  return {
    x: nx * width,
    y: height - (ny + nh) * height,
    width: nw * width,
    height: nh * height,
  };
}

function visualToPdfPoint(
  nx: number,
  ny: number,
  page: PDFPage
): { x: number; y: number } {
  const { width, height } = page.getSize();
  const angle = ((page.getRotation().angle % 360) + 360) % 360;

  if (angle === 90) {
    return { x: ny * width, y: nx * height };
  }
  if (angle === 180) {
    return { x: (1 - nx) * width, y: ny * height };
  }
  if (angle === 270) {
    return { x: (1 - ny) * width, y: (1 - nx) * height };
  }
  return { x: nx * width, y: height - ny * height };
}

async function dataUrlToBytes(dataUrl: string): Promise<{ bytes: Uint8Array; isPng: boolean }> {
  const res = await fetch(dataUrl);
  const buf = await res.arrayBuffer();
  const isPng = dataUrl.startsWith('data:image/png');
  return { bytes: new Uint8Array(buf), isPng };
}

async function convertAnyImageDataUrlToPngBytes(dataUrl: string): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || 400;
      c.height = img.naturalHeight || 200;
      const ctx = c.getContext('2d');
      if (!ctx) return reject(new Error('Canvas context unavailable'));
      ctx.drawImage(img, 0, 0);
      c.toBlob(async (blob) => {
        if (!blob) return reject(new Error('Blob failed'));
        resolve(new Uint8Array(await blob.arrayBuffer()));
      }, 'image/png');
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

function wrapTextToLines(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      const w = font.widthOfTextAtSize(test, fontSize);
      if (w > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export async function bakeAnnotationsAndSave(
  bytes: Uint8Array,
  annotations: AnnotationItem[],
  metadata?: Partial<PdfMetadata>,
  burnRedactions = true
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });

  if (metadata) {
    if (metadata.title !== undefined) pdfDoc.setTitle(metadata.title);
    if (metadata.author !== undefined) pdfDoc.setAuthor(metadata.author);
    if (metadata.subject !== undefined) pdfDoc.setSubject(metadata.subject);
    if (metadata.keywords !== undefined) {
      pdfDoc.setKeywords(
        metadata.keywords
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean)
      );
    }
    if (metadata.creator !== undefined) pdfDoc.setCreator(metadata.creator);
  }

  const fontHelvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontHelveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontHelveticaOblique = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);
  const fontTimes = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const fontTimesBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const fontCourier = await pdfDoc.embedFont(StandardFonts.Courier);
  const fontCourierBold = await pdfDoc.embedFont(StandardFonts.CourierBold);

  const pickFont = (ann: AnnotationItem) => {
    if (ann.fontFamily === 'serif') return ann.bold ? fontTimesBold : fontTimes;
    if (ann.fontFamily === 'mono') return ann.bold ? fontCourierBold : fontCourier;
    if (ann.bold) return fontHelveticaBold;
    if (ann.italic) return fontHelveticaOblique;
    return fontHelvetica;
  };

  const pages = pdfDoc.getPages();
  const nonRedactions = annotations.filter((a) => a.type !== 'redact');
  const redactions = annotations.filter((a) => a.type === 'redact');

  for (const ann of nonRedactions) {
    const page = pages[ann.pageIndex];
    if (!page) continue;

    const c = hexToRgb(ann.color || '#111827');
    const color = rgb(c.r, c.g, c.b);
    const rect = visualToPdfRect(ann.x, ann.y, ann.width, ann.height, page);

    if (ann.type === 'highlight') {
      page.drawRectangle({
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        color,
        opacity: ann.opacity ?? 0.35,
      });
    } else if (ann.type === 'whiteout') {
      page.drawRectangle({
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        color: rgb(1, 1, 1),
        opacity: 1,
      });
    } else if (ann.type === 'underline') {
      const start = visualToPdfPoint(ann.x, ann.y + ann.height, page);
      const end = visualToPdfPoint(ann.x + ann.width, ann.y + ann.height, page);
      page.drawLine({
        start,
        end,
        thickness: ann.strokeWidth ?? 2,
        color,
      });
    } else if (ann.type === 'strikeout') {
      const midY = ann.y + ann.height / 2;
      const start = visualToPdfPoint(ann.x, midY, page);
      const end = visualToPdfPoint(ann.x + ann.width, midY, page);
      page.drawLine({
        start,
        end,
        thickness: ann.strokeWidth ?? 2,
        color,
      });
    } else if (ann.type === 'rect') {
      page.drawRectangle({
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        borderColor: color,
        borderWidth: ann.strokeWidth ?? 2,
        opacity: 0,
        borderOpacity: ann.opacity ?? 1,
      });
    } else if (ann.type === 'ellipse') {
      page.drawEllipse({
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
        xScale: Math.max(2, rect.width / 2),
        yScale: Math.max(2, rect.height / 2),
        borderColor: color,
        borderWidth: ann.strokeWidth ?? 2,
        borderOpacity: ann.opacity ?? 1,
      });
    } else if (ann.type === 'draw' && ann.points && ann.points.length > 1) {
      for (let i = 1; i < ann.points.length; i++) {
        const p1 = visualToPdfPoint(ann.points[i - 1].x, ann.points[i - 1].y, page);
        const p2 = visualToPdfPoint(ann.points[i].x, ann.points[i].y, page);
        page.drawLine({
          start: p1,
          end: p2,
          thickness: ann.strokeWidth ?? 2.5,
          color,
          opacity: ann.opacity ?? 1,
        });
      }
    } else if (ann.type === 'arrow' && ann.points && ann.points.length >= 2) {
      const p1 = visualToPdfPoint(ann.points[0].x, ann.points[0].y, page);
      const p2 = visualToPdfPoint(ann.points[1].x, ann.points[1].y, page);
      const thickness = ann.strokeWidth ?? 2.5;
      page.drawLine({ start: p1, end: p2, thickness, color });

      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      const headLen = 10 + thickness * 1.5;
      const a1 = angle + Math.PI * 0.82;
      const a2 = angle - Math.PI * 0.82;
      page.drawLine({
        start: p2,
        end: { x: p2.x + headLen * Math.cos(a1), y: p2.y + headLen * Math.sin(a1) },
        thickness,
        color,
      });
      page.drawLine({
        start: p2,
        end: { x: p2.x + headLen * Math.cos(a2), y: p2.y + headLen * Math.sin(a2) },
        thickness,
        color,
      });
    } else if (ann.type === 'text') {
      if (
        ann.replacesOriginal &&
        ann.origX !== undefined &&
        ann.origY !== undefined &&
        ann.origWidth !== undefined &&
        ann.origHeight !== undefined
      ) {
        const bgRgb = hexToRgb(ann.bgColor || '#FFFFFF');
        const origRect = visualToPdfRect(
          Math.max(0, ann.origX - 0.002),
          Math.max(0, ann.origY - 0.002),
          Math.min(1, ann.origWidth + 0.006),
          Math.min(1, ann.origHeight + 0.004),
          page
        );
        page.drawRectangle({
          x: origRect.x,
          y: origRect.y,
          width: origRect.width,
          height: origRect.height,
          color: rgb(bgRgb.r, bgRgb.g, bgRgb.b),
          opacity: 1,
        });
      }

      if (ann.text && !ann.hidden) {
        const font = pickFont(ann);
        const fontSize = ann.fontSize || 14;
        const lines = wrapTextToLines(ann.text, font, fontSize, Math.max(40, rect.width));
        const lineHeight = fontSize * 1.25;
        lines.forEach((line, idx) => {
          const yPos = rect.y + rect.height - fontSize - idx * lineHeight;
          if (yPos >= rect.y - lineHeight) {
            page.drawText(line, {
              x: rect.x,
              y: yPos,
              size: fontSize,
              font,
              color,
            });
          }
        });
      }
    } else if (ann.type === 'stamp') {
      const label = (ann.stampLabel || 'APPROVED').toUpperCase();
      const fontSize = Math.min(18, Math.max(10, rect.height * 0.48));
      page.drawRectangle({
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        borderColor: color,
        borderWidth: 2.5,
        color,
        opacity: 0.08,
        borderOpacity: 0.9,
      });
      const textW = fontHelveticaBold.widthOfTextAtSize(label, fontSize);
      page.drawText(label, {
        x: rect.x + (rect.width - textW) / 2,
        y: rect.y + (rect.height - fontSize) / 2 + 2,
        size: fontSize,
        font: fontHelveticaBold,
        color,
      });
    } else if (ann.type === 'note') {
      page.drawRectangle({
        x: rect.x,
        y: rect.y,
        width: Math.max(18, rect.width),
        height: Math.max(18, rect.height),
        color: rgb(0.98, 0.8, 0.08),
        borderColor: rgb(0.8, 0.55, 0.02),
        borderWidth: 1,
      });
      if (ann.text) {
        page.drawText(ann.text.slice(0, 60), {
          x: rect.x + 22,
          y: rect.y + 4,
          size: 8.5,
          font: fontHelvetica,
          color: rgb(0.15, 0.15, 0.15),
        });
      }
    } else if ((ann.type === 'image' || ann.type === 'signature') && ann.imageDataUrl) {
      try {
        const { bytes: imgBytes, isPng } = await dataUrlToBytes(ann.imageDataUrl);
        let embedded;
        if (isPng) {
          embedded = await pdfDoc.embedPng(imgBytes);
        } else if (ann.imageDataUrl.startsWith('data:image/jpeg') || ann.imageDataUrl.startsWith('data:image/jpg')) {
          embedded = await pdfDoc.embedJpg(imgBytes);
        } else {
          const pngBytes = await convertAnyImageDataUrlToPngBytes(ann.imageDataUrl);
          embedded = await pdfDoc.embedPng(pngBytes);
        }
        page.drawImage(embedded, {
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
        });
      } catch {
        // Fallback: skip corrupted image
      }
    }
  }

  let outputBytes = await pdfDoc.save();

  // True visual redaction: flatten affected pages so underlying text is permanently wiped
  if (burnRedactions && redactions.length > 0) {
    const redactedPages = new Set(redactions.map((r) => r.pageIndex));
    const proxy = await loadPdfProxy(outputBytes);
    const finalDoc = await PDFDocument.load(outputBytes, { ignoreEncryption: true });

    for (const pageIdx of redactedPages) {
      const pageNum = pageIdx + 1;
      if (pageNum < 1 || pageNum > proxy.numPages) continue;
      const page = await proxy.getPage(pageNum);
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;

      // Burn solid black redaction boxes permanently onto bitmap
      ctx.fillStyle = '#000000';
      for (const r of redactions.filter((item) => item.pageIndex === pageIdx)) {
        ctx.fillRect(
          r.x * canvas.width,
          r.y * canvas.height,
          r.width * canvas.width,
          r.height * canvas.height
        );
      }

      const jpgBlob = await new Promise<Blob>((resolve) =>
        canvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.92)
      );
      const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
      const embeddedJpg = await finalDoc.embedJpg(jpgBytes);
      const targetPage = finalDoc.getPage(pageIdx);
      const { width, height } = targetPage.getSize();
      const rot = targetPage.getRotation().angle;
      finalDoc.removePage(pageIdx);
      const newPage = finalDoc.insertPage(pageIdx, [width, height]);
      if (rot) newPage.setRotation(degrees(rot));
      newPage.drawImage(embeddedJpg, { x: 0, y: 0, width, height });
    }

    await destroyPdfProxy(proxy);
    outputBytes = await finalDoc.save();
  }

  return outputBytes;
}

export async function applyWatermark(
  bytes: Uint8Array,
  options: WatermarkOptions
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pages = pdfDoc.getPages();
  const targetIndices = parsePageRange(options.pageRange, pages.length);
  const c = hexToRgb(options.color);
  const color = rgb(c.r, c.g, c.b);

  for (const idx of targetIndices) {
    const page = pages[idx];
    const { width, height } = page.getSize();
    const textW = font.widthOfTextAtSize(options.text, options.fontSize);

    let x = (width - textW) / 2;
    let y = height / 2;
    let rot = options.rotation;

    if (options.position === 'diagonal') {
      const rad = (rot * Math.PI) / 180;
      x = width / 2 - (textW / 2) * Math.cos(rad);
      y = height / 2 - (textW / 2) * Math.sin(rad);
    } else if (options.position === 'center') {
      rot = 0;
      x = (width - textW) / 2;
      y = (height - options.fontSize) / 2;
    } else if (options.position === 'top') {
      rot = 0;
      x = (width - textW) / 2;
      y = height - options.fontSize - 36;
    } else if (options.position === 'bottom') {
      rot = 0;
      x = (width - textW) / 2;
      y = 36;
    }

    page.drawText(options.text, {
      x,
      y,
      size: options.fontSize,
      font,
      color,
      opacity: options.opacity,
      rotate: degrees(rot),
    });
  }

  return pdfDoc.save();
}

export async function applyHeaderFooter(
  bytes: Uint8Array,
  options: HeaderFooterOptions
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const pages = pdfDoc.getPages();
  const total = pages.length;
  const c = hexToRgb(options.color);
  const color = rgb(c.r, c.g, c.b);

  pages.forEach((page, i) => {
    const { width, height } = page.getSize();
    const m = options.margin;
    const size = options.fontSize;
    const num = options.startNumber + i;

    const replaceVars = (str: string) =>
      str
        .replace(/\{n\}/g, String(num))
        .replace(/\{total\}/g, String(total + options.startNumber - 1));

    const topY = height - m - size;
    const botY = m;

    const hl = replaceVars(options.headerLeft);
    const hc = replaceVars(options.headerCenter);
    const hr = replaceVars(options.headerRight);
    const fl = replaceVars(options.footerLeft);
    let fc = replaceVars(options.footerCenter);
    const fr = replaceVars(options.footerRight);

    if (options.includePageNumbers && !fc) {
      fc = replaceVars(options.pageNumberFormat);
    }

    if (hl) page.drawText(hl, { x: m, y: topY, size, font, color });
    if (hc) {
      const w = font.widthOfTextAtSize(hc, size);
      page.drawText(hc, { x: (width - w) / 2, y: topY, size, font, color });
    }
    if (hr) {
      const w = font.widthOfTextAtSize(hr, size);
      page.drawText(hr, { x: width - m - w, y: topY, size, font, color });
    }

    if (fl) page.drawText(fl, { x: m, y: botY, size, font, color });
    if (fc) {
      const w = font.widthOfTextAtSize(fc, size);
      page.drawText(fc, { x: (width - w) / 2, y: botY, size, font, color });
    }
    if (fr) {
      const w = font.widthOfTextAtSize(fr, size);
      page.drawText(fr, { x: width - m - w, y: botY, size, font, color });
    }
  });

  return pdfDoc.save();
}

export async function applyCrop(bytes: Uint8Array, crop: CropOptions): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();

  pages.forEach((page, idx) => {
    if (crop.applyTo === 'current' && idx !== crop.currentPageIndex) return;
    const box = page.getCropBox();
    const newX = box.x + crop.left;
    const newY = box.y + crop.bottom;
    const newW = Math.max(72, box.width - crop.left - crop.right);
    const newH = Math.max(72, box.height - crop.top - crop.bottom);
    page.setCropBox(newX, newY, newW, newH);
    page.setMediaBox(newX, newY, newW, newH);
  });

  return pdfDoc.save();
}

export async function mergePdfFiles(
  inputs: Array<{ name: string; bytes: Uint8Array; type: 'pdf' | 'image'; mime?: string }>
): Promise<Uint8Array> {
  const merged = await PDFDocument.create();

  for (const item of inputs) {
    if (item.type === 'pdf') {
      const src = await PDFDocument.load(item.bytes, { ignoreEncryption: true });
      const copied = await merged.copyPages(src, src.getPageIndices());
      copied.forEach((p) => merged.addPage(p));
    } else {
      const url = URL.createObjectURL(new Blob([item.bytes.buffer as ArrayBuffer], { type: item.mime || 'image/png' }));
      try {
        let embedded;
        if (item.mime === 'image/jpeg' || item.mime === 'image/jpg') {
          embedded = await merged.embedJpg(item.bytes);
        } else if (item.mime === 'image/png') {
          embedded = await merged.embedPng(item.bytes);
        } else {
          const pngBytes = await convertAnyImageDataUrlToPngBytes(url);
          embedded = await merged.embedPng(pngBytes);
        }
        const page = merged.addPage([embedded.width, embedded.height]);
        page.drawImage(embedded, {
          x: 0,
          y: 0,
          width: embedded.width,
          height: embedded.height,
        });
      } finally {
        URL.revokeObjectURL(url);
      }
    }
  }

  return merged.save();
}

export async function splitPdfFile(
  bytes: Uint8Array,
  baseName: string,
  mode: 'ranges' | 'everyN' | 'allPages',
  value: string | number
): Promise<Array<{ name: string; bytes: Uint8Array }>> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = src.getPageCount();
  const cleanName = baseName.replace(/\.pdf$/i, '');
  const outputs: Array<{ name: string; bytes: Uint8Array }> = [];

  if (mode === 'allPages') {
    for (let i = 0; i < total; i++) {
      const doc = await PDFDocument.create();
      const [p] = await doc.copyPages(src, [i]);
      doc.addPage(p);
      outputs.push({ name: `${cleanName}_page_${i + 1}.pdf`, bytes: await doc.save() });
    }
  } else if (mode === 'everyN') {
    const n = Math.max(1, Number(value) || 1);
    let part = 1;
    for (let i = 0; i < total; i += n) {
      const doc = await PDFDocument.create();
      const indices: number[] = [];
      for (let j = i; j < Math.min(total, i + n); j++) indices.push(j);
      const copied = await doc.copyPages(src, indices);
      copied.forEach((p) => doc.addPage(p));
      outputs.push({
        name: `${cleanName}_part_${part++}_p${i + 1}-${Math.min(total, i + n)}.pdf`,
        bytes: await doc.save(),
      });
    }
  } else {
    const groups = String(value)
      .split(';')
      .map((g) => g.trim())
      .filter(Boolean);
    const effectiveGroups = groups.length > 0 ? groups : ['all'];
    let part = 1;
    for (const grp of effectiveGroups) {
      const indices = parsePageRange(grp, total);
      if (indices.length === 0) continue;
      const doc = await PDFDocument.create();
      const copied = await doc.copyPages(src, indices);
      copied.forEach((p) => doc.addPage(p));
      outputs.push({
        name: `${cleanName}_split_${part++}.pdf`,
        bytes: await doc.save(),
      });
    }
  }

  return outputs;
}

export interface OrganizePageOp {
  id: string;
  sourceIndex: number; // -1 for blank page, >= 0 for source page
  rotationDelta: number; // 0, 90, 180, 270
  externalBytes?: Uint8Array;
  externalPageIndex?: number;
}

export async function applyOrganizePages(
  sourceBytes: Uint8Array,
  ops: OrganizePageOp[]
): Promise<Uint8Array> {
  const src = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();

  for (const op of ops) {
    if (op.sourceIndex === -1 && !op.externalBytes) {
      out.addPage([612, 792]);
      continue;
    }

    if (op.externalBytes && op.externalPageIndex !== undefined) {
      const extDoc = await PDFDocument.load(op.externalBytes, { ignoreEncryption: true });
      const [copied] = await out.copyPages(extDoc, [op.externalPageIndex]);
      if (op.rotationDelta) {
        const cur = copied.getRotation().angle;
        copied.setRotation(degrees((cur + op.rotationDelta) % 360));
      }
      out.addPage(copied);
      continue;
    }

    const [copied] = await out.copyPages(src, [op.sourceIndex]);
    if (op.rotationDelta) {
      const cur = copied.getRotation().angle;
      copied.setRotation(degrees((cur + op.rotationDelta) % 360));
    }
    out.addPage(copied);
  }

  return out.save();
}

export async function compressPdf(
  bytes: Uint8Array,
  jpegQuality: number,
  renderScale: number,
  onProgress?: (current: number, total: number) => void
): Promise<Uint8Array> {
  const proxy = await loadPdfProxy(bytes);
  const out = await PDFDocument.create();
  const total = proxy.numPages;

  for (let i = 1; i <= total; i++) {
    onProgress?.(i, total);
    const page = await proxy.getPage(i);
    const origViewport = page.getViewport({ scale: 1 });
    const renderViewport = page.getViewport({ scale: renderScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(renderViewport.width));
    canvas.height = Math.max(1, Math.floor(renderViewport.height));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvas, canvasContext: ctx, viewport: renderViewport }).promise;

    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b!), 'image/jpeg', jpegQuality)
    );
    const jpgBytes = new Uint8Array(await blob.arrayBuffer());
    const embedded = await out.embedJpg(jpgBytes);
    const newPage = out.addPage([origViewport.width, origViewport.height]);
    newPage.drawImage(embedded, {
      x: 0,
      y: 0,
      width: origViewport.width,
      height: origViewport.height,
    });
  }

  await destroyPdfProxy(proxy);
  return out.save({ useObjectStreams: true });
}

export async function convertPdfToImagesZip(
  bytes: Uint8Array,
  baseName: string,
  format: 'png' | 'jpeg' | 'webp',
  scale: number,
  onProgress?: (current: number, total: number) => void
): Promise<{ zipBlob: Blob; previews: Array<{ pageNumber: number; url: string; blob: Blob }> }> {
  const proxy = await loadPdfProxy(bytes);
  const zip = new JSZip();
  const cleanName = baseName.replace(/\.pdf$/i, '');
  const mime =
    format === 'png' ? 'image/png' : format === 'webp' ? 'image/webp' : 'image/jpeg';
  const previews: Array<{ pageNumber: number; url: string; blob: Blob }> = [];

  for (let i = 1; i <= proxy.numPages; i++) {
    onProgress?.(i, proxy.numPages);
    const page = await proxy.getPage(i);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;

    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b!), mime, 0.92)
    );
    const fileName = `${cleanName}_page_${String(i).padStart(3, '0')}.${format}`;
    zip.file(fileName, blob);
    previews.push({
      pageNumber: i,
      url: URL.createObjectURL(blob),
      blob,
    });
  }

  await destroyPdfProxy(proxy);
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  return { zipBlob, previews };
}

export async function convertPdfToDocumentFormat(
  bytes: Uint8Array,
  title: string,
  format: 'txt' | 'html' | 'doc' | 'csv'
): Promise<{ blob: Blob; filename: string; previewText: string }> {
  const pages = await extractPdfTextByPage(bytes);
  const clean = title.replace(/\.pdf$/i, '');

  if (format === 'txt') {
    const content = pages
      .map((p) => `--- Page ${p.pageNumber} ---\n\n${p.text}`)
      .join('\n\n');
    return {
      blob: new Blob([content], { type: 'text/plain;charset=utf-8' }),
      filename: `${clean}.txt`,
      previewText: content,
    };
  }

  if (format === 'csv') {
    const rows: string[] = ['"Page","Line","Content"'];
    pages.forEach((p) => {
      p.lines.forEach((line, idx) => {
        const escaped = line.replace(/"/g, '""');
        rows.push(`"${p.pageNumber}","${idx + 1}","${escaped}"`);
      });
    });
    const csv = rows.join('\n');
    return {
      blob: new Blob([csv], { type: 'text/csv;charset=utf-8' }),
      filename: `${clean}.csv`,
      previewText: csv,
    };
  }

  const escapeHtml = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const bodyHtml = pages
    .map(
      (p) =>
        `<section style="margin-bottom:28px;padding-bottom:18px;border-bottom:1px solid #e5e7eb;">
          <h3 style="font-size:12px;color:#6b7280;margin-bottom:10px;">Page ${p.pageNumber}</h3>
          ${p.lines.map((l) => `<p style="margin:0 0 6px 0;line-height:1.5;">${escapeHtml(l)}</p>`).join('')}
        </section>`
    )
    .join('\n');

  const fullHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><title>${escapeHtml(clean)}</title></head>
<body style="font-family:Calibri,Arial,sans-serif;max-width:780px;margin:40px auto;color:#111827;">
  <h1 style="font-size:22px;margin-bottom:20px;">${escapeHtml(clean)}</h1>
  ${bodyHtml}
</body>
</html>`;

  const ext = format === 'doc' ? 'doc' : 'html';
  const mime = format === 'doc' ? 'application/msword' : 'text/html;charset=utf-8';

  return {
    blob: new Blob([fullHtml], { type: mime }),
    filename: `${clean}.${ext}`,
    previewText: pages.map((p) => p.text).join('\n\n'),
  };
}

export async function convertTextOrDocxToPdf(input: {
  title: string;
  text?: string;
  docxBuffer?: ArrayBuffer;
}): Promise<Uint8Array> {
  let rawText = input.text || '';
  if (input.docxBuffer) {
    const res = await mammoth.extractRawText({ arrayBuffer: input.docxBuffer });
    rawText = res.value;
  }

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(input.title.replace(/\.[^/.]+$/, ''));
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 612;
  const pageHeight = 792;
  const margin = 54;
  const maxWidth = pageWidth - margin * 2;
  const fontSize = 11;
  const lineHeight = 16;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  // Title header
  const docTitle = input.title.replace(/\.[^/.]+$/, '');
  page.drawText(docTitle, {
    x: margin,
    y: y - 18,
    size: 18,
    font: boldFont,
    color: rgb(0.08, 0.09, 0.12),
  });
  y -= 42;

  const lines = wrapTextToLines(rawText || 'Empty document', font, fontSize, maxWidth);
  for (const line of lines) {
    if (y < margin + lineHeight) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
    if (line) {
      page.drawText(line, {
        x: margin,
        y,
        size: fontSize,
        font,
        color: rgb(0.15, 0.16, 0.2),
      });
    }
    y -= lineHeight;
  }

  return pdfDoc.save();
}

export function downloadBytes(data: Uint8Array | Blob, filename: string): void {
  const blob =
    data instanceof Blob ? data : new Blob([data.buffer as ArrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function createSamplePdf(
  variant: 'contract' | 'report' | 'invoice'
): Promise<{ name: string; bytes: Uint8Array }> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);

  if (variant === 'contract') {
    doc.setTitle('Master Professional Services Agreement');
    doc.setAuthor('Northstar Legal Group');
    doc.setSubject('Enterprise Consulting & Software Licensing');

    const p1 = doc.addPage([612, 792]);
    p1.drawRectangle({ x: 0, y: 726, width: 612, height: 66, color: rgb(0.11, 0.13, 0.17) });
    p1.drawText('MASTER SERVICES AGREEMENT', {
      x: 54,
      y: 754,
      size: 18,
      font: bold,
      color: rgb(1, 1, 1),
    });
    p1.drawText('Agreement Ref: MSA-2026-0418   |   Confidential', {
      x: 54,
      y: 736,
      size: 9.5,
      font,
      color: rgb(0.8, 0.83, 0.88),
    });

    const body1 = [
      'This Master Services Agreement ("Agreement") is entered into as of December 17, 2026,',
      'by and between Meridian Systems Inc. ("Client") and Northstar Advisory LLC ("Provider").',
      '',
      '1. SCOPE OF SERVICES',
      'Provider agrees to deliver software architecture review, security compliance auditing,',
      'and technical documentation deliverables as outlined in each executed Statement of Work.',
      '',
      '2. TERM AND TERMINATION',
      'This Agreement shall remain in effect for an initial period of twelve (12) months unless',
      'terminated earlier by either party upon thirty (30) days prior written notice.',
      '',
      '3. COMPENSATION & INVOICING',
      'Client shall remit payment within thirty (30) calendar days of receipt of an undisputed',
      'invoice. Late balances accrue interest at 1.0% per month or the maximum rate permitted.',
      '',
      '4. CONFIDENTIALITY & INTELLECTUAL PROPERTY',
      'All proprietary source materials, client datasets, and architectural blueprints shared',
      'under this Agreement remain the exclusive property of the disclosing party.',
    ];
    let y = 690;
    for (const line of body1) {
      const isHeading = /^\d\.\s/.test(line);
      p1.drawText(line, {
        x: 54,
        y,
        size: isHeading ? 11.5 : 10.5,
        font: isHeading ? bold : font,
        color: isHeading ? rgb(0.08, 0.1, 0.15) : rgb(0.22, 0.24, 0.28),
      });
      y -= isHeading ? 20 : 16;
    }

    p1.drawRectangle({
      x: 54,
      y: 120,
      width: 504,
      height: 120,
      borderColor: rgb(0.82, 0.84, 0.88),
      borderWidth: 1,
      color: rgb(0.98, 0.98, 0.99),
    });
    p1.drawText('AUTHORIZED SIGNATURES (Use Fill & Sign Tool to Sign Below)', {
      x: 68,
      y: 218,
      size: 10,
      font: bold,
      color: rgb(0.15, 0.2, 0.3),
    });
    p1.drawLine({ start: { x: 68, y: 158 }, end: { x: 278, y: 158 }, thickness: 1, color: rgb(0.6, 0.63, 0.68) });
    p1.drawLine({ start: { x: 324, y: 158 }, end: { x: 538, y: 158 }, thickness: 1, color: rgb(0.6, 0.63, 0.68) });
    p1.drawText('Client Representative / Date', { x: 68, y: 142, size: 9, font, color: rgb(0.42, 0.45, 0.5) });
    p1.drawText('Provider Authorized Signatory / Date', { x: 324, y: 142, size: 9, font, color: rgb(0.42, 0.45, 0.5) });

    const p2 = doc.addPage([612, 792]);
    p2.drawText('EXHIBIT A — DELIVERABLE MILESTONES', {
      x: 54,
      y: 734,
      size: 14,
      font: bold,
      color: rgb(0.1, 0.12, 0.16),
    });
    const rows = [
      ['Phase', 'Deliverable Description', 'Target Week', 'Fee (USD)'],
      ['Phase 01', 'Infrastructure & Threat Model Audit', 'Week 2', '$8,500.00'],
      ['Phase 02', 'Core Architecture Blueprint & Review', 'Week 5', '$14,000.00'],
      ['Phase 03', 'Production Readiness & Sign-off', 'Week 8', '$9,500.00'],
    ];
    let ty = 690;
    rows.forEach((r, idx) => {
      if (idx === 0) {
        p2.drawRectangle({ x: 54, y: ty - 6, width: 504, height: 24, color: rgb(0.93, 0.94, 0.96) });
      }
      p2.drawText(r[0], { x: 62, y: ty, size: 10, font: idx === 0 ? bold : font, color: rgb(0.15, 0.17, 0.2) });
      p2.drawText(r[1], { x: 138, y: ty, size: 10, font: idx === 0 ? bold : font, color: rgb(0.15, 0.17, 0.2) });
      p2.drawText(r[2], { x: 382, y: ty, size: 10, font: idx === 0 ? bold : font, color: rgb(0.15, 0.17, 0.2) });
      p2.drawText(r[3], { x: 476, y: ty, size: 10, font: idx === 0 ? bold : mono, color: rgb(0.15, 0.17, 0.2) });
      ty -= 28;
    });

    return { name: 'Master_Services_Agreement.pdf', bytes: await doc.save() };
  }

  if (variant === 'report') {
    doc.setTitle('Q4 Operational & Financial Summary');
    doc.setAuthor('Finance & Strategy Office');

    for (let pageIdx = 1; pageIdx <= 3; pageIdx++) {
      const p = doc.addPage([612, 792]);
      p.drawRectangle({ x: 54, y: 740, width: 6, height: 28, color: rgb(0.86, 0.15, 0.15) });
      p.drawText(`Q4 EXECUTIVE REPORT — SECTION ${pageIdx}`, {
        x: 70,
        y: 748,
        size: 16,
        font: bold,
        color: rgb(0.1, 0.12, 0.16),
      });
      p.drawLine({ start: { x: 54, y: 724 }, end: { x: 558, y: 724 }, thickness: 1, color: rgb(0.85, 0.87, 0.9) });

      const blocks = [
        `Summary Analysis for Quarter ${pageIdx + 1} Operations:`,
        'Revenue grew 18.4% year-over-year driven by enterprise renewals and reduced churn.',
        'Operating margin expanded by 340 basis points following infrastructure consolidation.',
        '',
        'Key Performance Indicators:',
        '  - Net Retention Rate: 116.2%',
        '  - Gross Margin: 78.5%',
        '  - Enterprise Customer Count: 412 active accounts',
        '  - Average Contract Value: $44,800',
      ];
      let y = 684;
      blocks.forEach((b) => {
        p.drawText(b, { x: 54, y, size: 11, font, color: rgb(0.2, 0.22, 0.26) });
        y -= 20;
      });
      p.drawText(`Page ${pageIdx} of 3`, { x: 280, y: 36, size: 9, font, color: rgb(0.5, 0.52, 0.56) });
    }
    return { name: 'Q4_Executive_Financial_Report.pdf', bytes: await doc.save() };
  }

  // Invoice
  doc.setTitle('Invoice INV-2026-882');
  doc.setAuthor('Studio Billing');
  const p = doc.addPage([612, 792]);
  p.drawText('INVOICE #INV-2026-882', { x: 54, y: 730, size: 20, font: bold, color: rgb(0.1, 0.12, 0.16) });
  p.drawText('Issued: December 17, 2026   |   Due: January 16, 2027', { x: 54, y: 708, size: 10, font, color: rgb(0.4, 0.43, 0.48) });
  p.drawText('Bill To: Apex Logistics Corp, 450 Market St, San Francisco, CA', { x: 54, y: 672, size: 11, font: bold, color: rgb(0.18, 0.2, 0.24) });

  const items = [
    ['Platform Design & Engineering Sprint', '40 hrs', '$175.00', '$7,000.00'],
    ['Document Workflow Integration', '16 hrs', '$175.00', '$2,800.00'],
    ['Security Review & QA Sign-off', '8 hrs', '$150.00', '$1,200.00'],
  ];
  let iy = 610;
  p.drawLine({ start: { x: 54, y: iy + 18 }, end: { x: 558, y: iy + 18 }, thickness: 1.5, color: rgb(0.15, 0.17, 0.22) });
  items.forEach((it) => {
    p.drawText(it[0], { x: 54, y: iy, size: 10.5, font, color: rgb(0.15, 0.17, 0.2) });
    p.drawText(it[1], { x: 320, y: iy, size: 10.5, font: mono, color: rgb(0.25, 0.27, 0.3) });
    p.drawText(it[2], { x: 400, y: iy, size: 10.5, font: mono, color: rgb(0.25, 0.27, 0.3) });
    p.drawText(it[3], { x: 486, y: iy, size: 10.5, font: bold, color: rgb(0.1, 0.12, 0.16) });
    iy -= 26;
  });
  p.drawLine({ start: { x: 54, y: iy + 6 }, end: { x: 558, y: iy + 6 }, thickness: 1, color: rgb(0.8, 0.82, 0.86) });
  p.drawText('TOTAL DUE: $11,000.00', { x: 402, y: iy - 22, size: 13, font: bold, color: rgb(0.86, 0.15, 0.15) });

  return { name: 'Invoice_INV-2026-882.pdf', bytes: await doc.save() };
}
