import JSZip from 'jszip';
import { degrees, PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import type { AnnotationRecord } from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

export type PdfJsDocument = pdfjsLib.PDFDocumentProxy;

export interface PageSearchMatch {
  pageNumber: number;
  snippet: string;
  count: number;
}

export interface WatermarkConfig {
  enabled: boolean;
  text: string;
  opacity: number;
  rotation: number;
  fontSize: number;
  color: string;
}

/** Always pass a copied Uint8Array to PDF.js so transferring buffers never detaches caller state. */
export async function loadPdfDocument(bytes: Uint8Array): Promise<PdfJsDocument> {
  const copy = bytes.slice(0);
  const task = pdfjsLib.getDocument({ data: copy });
  return await task.promise;
}

export async function renderPageToCanvas(
  doc: PdfJsDocument,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  scale: number,
  rotationOffset = 0
): Promise<{ width: number; height: number }> {
  const page = await doc.getPage(pageNumber);
  const baseRotation = page.rotate || 0;
  const effectiveRotation = (baseRotation + rotationOffset) % 360;
  const viewport = page.getViewport({ scale, rotation: effectiveRotation });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.ceil(viewport.width * dpr);
  canvas.height = Math.ceil(viewport.height * dpr);
  canvas.style.width = `${Math.ceil(viewport.width)}px`;
  canvas.style.height = `${Math.ceil(viewport.height)}px`;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, viewport.width, viewport.height);

  await page.render({
    canvasContext: ctx,
    canvas,
    viewport,
  }).promise;

  return { width: viewport.width, height: viewport.height };
}

export async function renderPageThumbnail(
  doc: PdfJsDocument,
  pageNumber: number,
  rotationOffset = 0
): Promise<string> {
  const page = await doc.getPage(pageNumber);
  const effectiveRotation = ((page.rotate || 0) + rotationOffset) % 360;
  const viewport = page.getViewport({ scale: 0.28, rotation: effectiveRotation });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(viewport.width));
  canvas.height = Math.max(1, Math.ceil(viewport.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, canvas, viewport }).promise;
  return canvas.toDataURL('image/jpeg', 0.78);
}

export async function extractAllPageTexts(doc: PdfJsDocument): Promise<string[]> {
  const texts: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const joined = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    texts.push(joined);
  }
  return texts;
}

export function searchExtractedTexts(pageTexts: string[], query: string): PageSearchMatch[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const results: PageSearchMatch[] = [];
  pageTexts.forEach((text, idx) => {
    const lower = text.toLowerCase();
    let count = 0;
    let pos = 0;
    let firstIdx = -1;
    while ((pos = lower.indexOf(q, pos)) !== -1) {
      if (firstIdx === -1) firstIdx = pos;
      count++;
      pos += q.length;
    }
    if (count > 0) {
      const start = Math.max(0, firstIdx - 32);
      const end = Math.min(text.length, firstIdx + q.length + 52);
      const snippet = `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`;
      results.push({ pageNumber: idx + 1, snippet, count });
    }
  });
  return results;
}

function hexToRgb(hex: string) {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#0F172A';
  return rgb(
    parseInt(clean.slice(1, 3), 16) / 255,
    parseInt(clean.slice(3, 5), 16) / 255,
    parseInt(clean.slice(5, 7), 16) / 255
  );
}

/**
 * Exports the active document with page ordering/deletions, per-page rotations,
 * annotations/signatures/text edits, optional watermark, and TRUE raster redaction
 * (flattens redacted pages so underlying text streams are permanently destroyed).
 */
export async function exportEditedPdf(
  sourceBytes: Uint8Array,
  pageOrder: number[], // 1-indexed original page numbers in desired order
  rotations: Record<number, number>, // keyed by original 1-indexed page number
  annotations: AnnotationRecord[],
  watermark?: WatermarkConfig
): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
  const hasRedactions = annotations.some((a) => a.type === 'redact');
  let pdfJsDoc: PdfJsDocument | null = null;
  if (hasRedactions) {
    pdfJsDoc = await loadPdfDocument(sourceBytes);
  }

  const outDoc = await PDFDocument.create();
  const helvetica = await outDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await outDoc.embedFont(StandardFonts.HelveticaBold);

  for (let outIdx = 0; outIdx < pageOrder.length; outIdx++) {
    const origPageNum = pageOrder[outIdx];
    const extraRot = rotations[origPageNum] ?? 0;
    const pageAnnots = annotations.filter((a) => a.pageNumber === origPageNum);
    const pageRedacts = pageAnnots.filter((a) => a.type === 'redact');

    let page;
    if (pageRedacts.length > 0 && pdfJsDoc) {
      // True redaction: rasterize page + burn solid black rectangles so text cannot be recovered.
      const jsPage = await pdfJsDoc.getPage(origPageNum);
      const effectiveRot = ((jsPage.rotate || 0) + extraRot) % 360;
      const baseViewport = jsPage.getViewport({ scale: 1, rotation: effectiveRot });
      const renderScale = 2;
      const viewport = jsPage.getViewport({ scale: renderScale, rotation: effectiveRot });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await jsPage.render({ canvasContext: ctx, canvas, viewport }).promise;

      ctx.fillStyle = '#000000';
      for (const r of pageRedacts) {
        ctx.fillRect(
          r.x * canvas.width,
          r.y * canvas.height,
          r.width * canvas.width,
          r.height * canvas.height
        );
      }
      const pngDataUrl = canvas.toDataURL('image/png');
      const pngBytes = dataUrlToBytes(pngDataUrl);
      const img = await outDoc.embedPng(pngBytes);
      page = outDoc.addPage([baseViewport.width, baseViewport.height]);
      page.drawImage(img, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      });
    } else {
      const [copied] = await outDoc.copyPages(srcDoc, [origPageNum - 1]);
      const baseRot = copied.getRotation().angle;
      copied.setRotation(degrees((baseRot + extraRot) % 360));
      page = outDoc.addPage(copied);
    }

    const { width, height } = page.getSize();

    // Burn non-redaction annotations
    for (const ann of pageAnnots) {
      if (ann.type === 'redact') continue;
      const color = hexToRgb(ann.color);
      const pdfX = ann.x * width;
      const pdfW = ann.width * width;
      const pdfH = ann.height * height;
      const pdfY = height - ann.y * height - pdfH;

      if (ann.type === 'highlight') {
        page.drawRectangle({
          x: pdfX,
          y: pdfY,
          width: pdfW,
          height: pdfH,
          color,
          opacity: ann.opacity ?? 0.32,
        });
      } else if (ann.type === 'underline') {
        page.drawLine({
          start: { x: pdfX, y: pdfY },
          end: { x: pdfX + pdfW, y: pdfY },
          thickness: 2,
          color,
        });
      } else if (ann.type === 'strikethrough') {
        page.drawLine({
          start: { x: pdfX, y: pdfY + pdfH / 2 },
          end: { x: pdfX + pdfW, y: pdfY + pdfH / 2 },
          thickness: 2,
          color,
        });
      } else if (ann.type === 'draw' && ann.points && ann.points.length > 1) {
        const thickness = ann.strokeWidth ?? 2.2;
        for (let p = 1; p < ann.points.length; p++) {
          const prev = ann.points[p - 1];
          const curr = ann.points[p];
          page.drawLine({
            start: { x: prev.x * width, y: height - prev.y * height },
            end: { x: curr.x * width, y: height - curr.y * height },
            thickness,
            color,
            opacity: ann.opacity ?? 0.95,
          });
        }
      } else if (ann.type === 'note') {
        page.drawRectangle({
          x: pdfX,
          y: pdfY,
          width: Math.max(pdfW, 118),
          height: Math.max(pdfH, 38),
          color: rgb(1, 0.96, 0.72),
          borderColor: rgb(0.85, 0.65, 0.1),
          borderWidth: 1,
          opacity: 0.95,
        });
        if (ann.text) {
          page.drawText(ann.text.slice(0, 60), {
            x: pdfX + 6,
            y: pdfY + Math.max(pdfH, 38) - 16,
            size: 8.5,
            font: helvetica,
            color: rgb(0.15, 0.15, 0.15),
            maxWidth: Math.max(pdfW, 118) - 12,
          });
        }
      } else if (ann.type === 'text' || ann.type === 'date') {
        page.drawText(ann.text ?? '', {
          x: pdfX,
          y: pdfY + 4,
          size: ann.fontSize ?? 13,
          font: helvetica,
          color,
        });
      } else if (ann.type === 'checkmark') {
        const cx = pdfX;
        const cy = pdfY + 4;
        page.drawLine({
          start: { x: cx, y: cy + 5 },
          end: { x: cx + 4.5, y: cy },
          thickness: 2.2,
          color,
        });
        page.drawLine({
          start: { x: cx + 4.5, y: cy },
          end: { x: cx + 12, y: cy + 11 },
          thickness: 2.2,
          color,
        });
      } else if (ann.type === 'signature') {
        if (ann.imageDataUrl) {
          const sigBytes = dataUrlToBytes(ann.imageDataUrl);
          const embedded = ann.imageDataUrl.startsWith('data:image/jpeg')
            ? await outDoc.embedJpg(sigBytes)
            : await outDoc.embedPng(sigBytes);
          page.drawImage(embedded, {
            x: pdfX,
            y: pdfY,
            width: pdfW,
            height: pdfH,
          });
        } else if (ann.text) {
          page.drawText(ann.text, {
            x: pdfX,
            y: pdfY + pdfH * 0.25,
            size: Math.min(28, pdfH * 0.65),
            font: helveticaBold,
            color,
          });
        }
      }
    }

    if (watermark?.enabled && watermark.text.trim()) {
      const wmText = watermark.text.trim();
      const wmSize = Math.min(120, Math.max(12, watermark.fontSize));
      const tw = helveticaBold.widthOfTextAtSize(wmText, wmSize);
      page.drawText(wmText, {
        x: width / 2 - tw * 0.35,
        y: height / 2 - wmSize / 4,
        size: wmSize,
        font: helveticaBold,
        color: hexToRgb(watermark.color),
        opacity: watermark.opacity,
        rotate: degrees(watermark.rotation),
      });
    }
  }

  return await outDoc.save({ useObjectStreams: true });
}

export async function mergePdfBuffers(buffers: Uint8Array[]): Promise<Uint8Array> {
  const merged = await PDFDocument.create();
  for (const buf of buffers) {
    const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
    const copied = await merged.copyPages(doc, doc.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
  }
  return await merged.save({ useObjectStreams: true });
}

export async function convertImagesToPdf(files: File[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const img =
      file.type === 'image/png' ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
    const maxW = 595.28; // A4 width pt
    const maxH = 841.89; // A4 height pt
    const scale = Math.min(maxW / img.width, maxH / img.height, 1);
    const w = img.width * scale;
    const h = img.height * scale;
    const page = doc.addPage([Math.max(w, 200), Math.max(h, 200)]);
    page.drawImage(img, {
      x: (page.getWidth() - w) / 2,
      y: (page.getHeight() - h) / 2,
      width: w,
      height: h,
    });
  }
  return await doc.save({ useObjectStreams: true });
}

export async function exportPdfPagesToZip(
  sourceBytes: Uint8Array,
  format: 'png' | 'jpeg',
  baseName: string,
  scale = 1.75
): Promise<Blob> {
  const doc = await loadPdfDocument(sourceBytes);
  const zip = new JSZip();
  const ext = format === 'png' ? 'png' : 'jpg';
  const mime = format === 'png' ? 'image/png' : 'image/jpeg';

  for (let i = 1; i <= doc.numPages; i++) {
    const canvas = document.createElement('canvas');
    await renderPageToCanvas(doc, i, canvas, scale, 0);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Canvas export failed'))),
        mime,
        format === 'jpeg' ? 0.9 : undefined
      );
    });
    zip.file(`${baseName}-page-${String(i).padStart(2, '0')}.${ext}`, blob);
  }
  return await zip.generateAsync({ type: 'blob' });
}

export async function zipMultiplePdfs(
  items: { name: string; bytes: Uint8Array }[]
): Promise<Blob> {
  const zip = new JSZip();
  for (const item of items) {
    zip.file(item.name, item.bytes);
  }
  return await zip.generateAsync({ type: 'blob' });
}

export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}
