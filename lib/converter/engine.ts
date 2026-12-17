import JSZip from 'jszip';
import { dump as yamlDump } from 'js-yaml';
import { marked } from 'marked';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  ConversionOptions,
  TARGET_FORMATS,
  detectCategory,
  getExtension,
} from './types';
import {
  encodeAIFF,
  encodeBMP,
  encodeICO,
  encodeRTF,
  encodeTAR,
  encodeWAV,
  parsePalette,
  parseStructuredData,
  parseSubtitles,
  serializeDelimited,
  serializeHTMLTable,
  serializeMarkdownTable,
  serializePaletteSVG,
  serializeSQL,
  serializeSubtitles,
  serializeTOML,
  serializeXML,
} from './encoders';

function stripExt(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx > 0 ? filename.slice(0, idx) : filename;
}

function toSafePdfText(input: string): string {
  // Standard PDF fonts (Helvetica/Courier) use WinAnsi encoding; replace unsupported glyphs safely
  return input
    .replace(/\t/g, '  ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF\n\r]/g, '?');
}

async function renderTextToPDF(title: string, text: string, monospace = false): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(monospace ? StandardFonts.Courier : StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 48;
  const usableWidth = pageWidth - margin * 2;
  const fontSize = monospace ? 9.5 : 11;
  const lineHeight = monospace ? 14 : 16.5;

  const safeText = toSafePdfText(text);
  const paragraphs = safeText.split(/\r?\n/);
  const wrappedLines: string[] = [];

  for (const para of paragraphs) {
    if (para.trim() === '') {
      wrappedLines.push('');
      continue;
    }
    const words = para.split(/(\s+)/);
    let current = '';
    for (const part of words) {
      const candidate = current + part;
      const w = font.widthOfTextAtSize(candidate, fontSize);
      if (w > usableWidth && current.length > 0) {
        wrappedLines.push(current.trimEnd());
        current = part.trimStart();
      } else {
        current = candidate;
      }
    }
    if (current.length > 0) wrappedLines.push(current);
  }

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  page.drawText(toSafePdfText(title), {
    x: margin,
    y: y - 14,
    size: 15,
    font: boldFont,
    color: rgb(0.06, 0.09, 0.16),
  });
  y -= 36;

  for (const line of wrappedLines) {
    if (y < margin + lineHeight) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
    if (line !== '') {
      page.drawText(line, {
        x: margin,
        y,
        size: fontSize,
        font,
        color: rgb(0.12, 0.16, 0.23),
      });
    }
    y -= lineHeight;
  }

  return pdfDoc.save();
}

async function loadImageElement(file: File): Promise<{ img: HTMLImageElement; cleanup: () => void }> {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ img, cleanup: () => URL.revokeObjectURL(url) });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Unable to decode image "${file.name}" in this browser.`));
    };
    img.src = url;
  });
}

async function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error(`Browser failed to encode ${mime}`));
        else resolve(blob);
      },
      mime,
      quality
    );
  });
}

async function convertImageFile(
  file: File,
  targetExt: string,
  options: ConversionOptions,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  onProgress?.(20);
  const { img, cleanup } = await loadImageElement(file);
  try {
    const naturalW = img.naturalWidth || 512;
    const naturalH = img.naturalHeight || 512;
    let targetW = naturalW;
    let targetH = naturalH;

    if (targetExt === 'ico') {
      const side = Math.min(256, Math.max(16, naturalW));
      targetW = side;
      targetH = side;
    } else if (options.maxWidth > 0 && naturalW > options.maxWidth) {
      targetW = options.maxWidth;
      targetH = Math.max(1, Math.round((naturalH / naturalW) * options.maxWidth));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    if (targetExt === 'jpg' || targetExt === 'bmp') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetW, targetH);
    }

    if (targetExt === 'ico') {
      const scale = Math.min(targetW / naturalW, targetH / naturalH);
      const dw = naturalW * scale;
      const dh = naturalH * scale;
      ctx.drawImage(img, (targetW - dw) / 2, (targetH - dh) / 2, dw, dh);
    } else {
      ctx.drawImage(img, 0, 0, targetW, targetH);
    }

    onProgress?.(60);

    if (targetExt === 'png') {
      return await canvasToBlob(canvas, 'image/png');
    }
    if (targetExt === 'jpg') {
      return await canvasToBlob(canvas, 'image/jpeg', options.quality / 100);
    }
    if (targetExt === 'webp') {
      return await canvasToBlob(canvas, 'image/webp', options.quality / 100);
    }
    if (targetExt === 'bmp') {
      const imageData = ctx.getImageData(0, 0, targetW, targetH);
      const bmpBytes = encodeBMP(imageData);
      return new Blob([bmpBytes.buffer as ArrayBuffer], { type: 'image/bmp' });
    }
    if (targetExt === 'ico') {
      const pngBlob = await canvasToBlob(canvas, 'image/png');
      const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
      const icoBytes = encodeICO(pngBytes, targetW, targetH);
      return new Blob([icoBytes.buffer as ArrayBuffer], { type: 'image/x-icon' });
    }
    if (targetExt === 'svg') {
      const pngBlob = await canvasToBlob(canvas, 'image/png');
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.readAsDataURL(pngBlob);
      });
      const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="${targetW}" height="${targetH}" viewBox="0 0 ${targetW} ${targetH}">\n  <image href="${dataUrl}" width="${targetW}" height="${targetH}" />\n</svg>`;
      return new Blob([svgContent], { type: 'image/svg+xml' });
    }
    if (targetExt === 'pdf') {
      const pngBlob = await canvasToBlob(canvas, 'image/png');
      const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
      const pdfDoc = await PDFDocument.create();
      const embedded = await pdfDoc.embedPng(pngBytes);
      const page = pdfDoc.addPage([targetW, targetH]);
      page.drawImage(embedded, { x: 0, y: 0, width: targetW, height: targetH });
      const pdfBytes = await pdfDoc.save();
      return new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
    }

    throw new Error(`Unsupported image target: ${targetExt}`);
  } finally {
    cleanup();
  }
}

async function convertDataFile(
  file: File,
  sourceExt: string,
  targetExt: string,
  options: ConversionOptions
): Promise<Blob> {
  const rawText = await file.text();
  const parsed = parseStructuredData(rawText, sourceExt, options.csvDelimiter);

  if (targetExt === 'json') {
    const out = options.prettyPrint ? JSON.stringify(parsed, null, 2) : JSON.stringify(parsed);
    return new Blob([out], { type: 'application/json' });
  }
  if (targetExt === 'csv') {
    return new Blob([serializeDelimited(parsed, options.csvDelimiter === '\t' ? ',' : options.csvDelimiter)], {
      type: 'text/csv;charset=utf-8',
    });
  }
  if (targetExt === 'tsv') {
    return new Blob([serializeDelimited(parsed, '\t')], { type: 'text/tab-separated-values;charset=utf-8' });
  }
  if (targetExt === 'yaml') {
    return new Blob([yamlDump(parsed, { lineWidth: 120 })], { type: 'text/yaml;charset=utf-8' });
  }
  if (targetExt === 'toml') {
    return new Blob([serializeTOML(parsed)], { type: 'application/toml;charset=utf-8' });
  }
  if (targetExt === 'xml') {
    return new Blob([serializeXML(parsed, stripExt(file.name))], { type: 'application/xml;charset=utf-8' });
  }
  if (targetExt === 'md') {
    return new Blob([serializeMarkdownTable(parsed)], { type: 'text/markdown;charset=utf-8' });
  }
  if (targetExt === 'html') {
    return new Blob([serializeHTMLTable(parsed, stripExt(file.name))], { type: 'text/html;charset=utf-8' });
  }
  if (targetExt === 'sql') {
    return new Blob([serializeSQL(parsed, stripExt(file.name))], { type: 'application/sql;charset=utf-8' });
  }
  if (targetExt === 'pdf') {
    const formatted = serializeMarkdownTable(parsed) || JSON.stringify(parsed, null, 2);
    const pdfBytes = await renderTextToPDF(file.name, formatted, true);
    return new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  }
  throw new Error(`Unsupported data target: ${targetExt}`);
}

async function convertDocumentFile(file: File, sourceExt: string, targetExt: string): Promise<Blob> {
  if (sourceExt === 'pdf') {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const doc = await PDFDocument.load(bytes);
    if (targetExt === 'pdf') {
      const saved = await doc.save();
      return new Blob([saved.buffer as ArrayBuffer], { type: 'application/pdf' });
    }
    if (targetExt === 'json') {
      const info = {
        filename: file.name,
        pageCount: doc.getPageCount(),
        title: doc.getTitle() ?? null,
        author: doc.getAuthor() ?? null,
        subject: doc.getSubject() ?? null,
        pages: doc.getPages().map((p, idx) => ({
          page: idx + 1,
          width: Math.round(p.getWidth()),
          height: Math.round(p.getHeight()),
        })),
      };
      return new Blob([JSON.stringify(info, null, 2)], { type: 'application/json' });
    }
  }

  const text = await file.text();
  let plainText = text;
  if (sourceExt === 'html' || sourceExt === 'htm') {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    plainText = (doc.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
  }

  if (targetExt === 'txt') {
    return new Blob([plainText], { type: 'text/plain;charset=utf-8' });
  }
  if (targetExt === 'md') {
    return new Blob([plainText], { type: 'text/markdown;charset=utf-8' });
  }
  if (targetExt === 'rtf') {
    return new Blob([encodeRTF(plainText)], { type: 'application/rtf' });
  }
  if (targetExt === 'html') {
    const bodyHtml = sourceExt === 'md' || sourceExt === 'markdown' ? await marked.parse(text) : `<pre>${text.replace(/</g, '&lt;')}</pre>`;
    const docHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${stripExt(file.name)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; max-width: 740px; margin: 48px auto; padding: 0 24px; line-height: 1.65; color: #0f172a; }
  pre, code { font-family: ui-monospace, monospace; background: #f1f5f9; padding: 2px 6px; border-radius: 4px; }
  pre { padding: 14px; overflow-x: auto; }
  blockquote { border-left: 3px solid #cbd5e1; margin: 16px 0; padding-left: 16px; color: #475569; }
</style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
    return new Blob([docHtml], { type: 'text/html;charset=utf-8' });
  }
  if (targetExt === 'pdf') {
    const pdfBytes = await renderTextToPDF(stripExt(file.name), plainText, false);
    return new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  }
  throw new Error(`Unsupported document target: ${targetExt}`);
}

async function convertAudioFile(file: File, targetExt: string, onProgress?: (pct: number) => void): Promise<Blob> {
  const arrayBuffer = await file.arrayBuffer();
  onProgress?.(35);
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
    onProgress?.(70);

    if (targetExt === 'wav') {
      const wav = encodeWAV(audioBuffer);
      return new Blob([wav.buffer as ArrayBuffer], { type: 'audio/wav' });
    }
    if (targetExt === 'aiff') {
      const aiff = encodeAIFF(audioBuffer);
      return new Blob([aiff.buffer as ArrayBuffer], { type: 'audio/aiff' });
    }
    if (targetExt === 'json') {
      const ch0 = audioBuffer.getChannelData(0);
      const buckets = 120;
      const step = Math.max(1, Math.floor(ch0.length / buckets));
      const peaks: number[] = [];
      for (let i = 0; i < buckets; i++) {
        let max = 0;
        const start = i * step;
        for (let j = start; j < Math.min(ch0.length, start + step); j++) {
          const abs = Math.abs(ch0[j]);
          if (abs > max) max = abs;
        }
        peaks.push(Number(max.toFixed(4)));
      }
      return new Blob(
        [
          JSON.stringify(
            {
              filename: file.name,
              durationSeconds: Number(audioBuffer.duration.toFixed(3)),
              sampleRate: audioBuffer.sampleRate,
              channels: audioBuffer.numberOfChannels,
              waveformPeaks: peaks,
            },
            null,
            2
          ),
        ],
        { type: 'application/json' }
      );
    }
    if (targetExt === 'png') {
      const width = 1200;
      const height = 360;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const c = canvas.getContext('2d');
      if (!c) throw new Error('Canvas unavailable');

      c.fillStyle = '#0F172A';
      c.fillRect(0, 0, width, height);

      const ch0 = audioBuffer.getChannelData(0);
      const bars = 160;
      const step = Math.max(1, Math.floor(ch0.length / bars));
      const barW = (width - 96) / bars;

      c.fillStyle = '#6366F1';
      for (let i = 0; i < bars; i++) {
        let max = 0;
        const start = i * step;
        for (let j = start; j < Math.min(ch0.length, start + step); j++) {
          const abs = Math.abs(ch0[j]);
          if (abs > max) max = abs;
        }
        const barH = Math.max(6, max * (height - 110));
        const x = 48 + i * barW;
        const y = (height - barH) / 2;
        c.fillRect(x, y, Math.max(2, barW - 2), barH);
      }

      c.fillStyle = '#E2E8F0';
      c.font = '600 14px sans-serif';
      c.fillText(`${file.name}  ·  ${audioBuffer.duration.toFixed(2)}s  ·  ${audioBuffer.sampleRate} Hz`, 48, 34);
      return await canvasToBlob(canvas, 'image/png');
    }

    throw new Error(`Unsupported audio target: ${targetExt}`);
  } finally {
    await ctx.close();
  }
}

async function convertPaletteFile(file: File, targetExt: string): Promise<Blob> {
  const text = await file.text();
  const colors = parsePalette(text);
  if (colors.length === 0) {
    throw new Error('No recognizable RGB or HEX colors found in palette file.');
  }

  if (targetExt === 'css') {
    const lines = colors.map((c, idx) => `  --color-${c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || idx + 1}: ${c.hex};`);
    return new Blob([`:root {\n${lines.join('\n')}\n}\n`], { type: 'text/css;charset=utf-8' });
  }
  if (targetExt === 'hex') {
    return new Blob([colors.map((c) => c.hex).join('\n')], { type: 'text/plain;charset=utf-8' });
  }
  if (targetExt === 'gpl') {
    const rows = colors.map((c) => `${String(c.r).padStart(3)} ${String(c.g).padStart(3)} ${String(c.b).padStart(3)}\t${c.name}`);
    return new Blob([`GIMP Palette\nName: ${stripExt(file.name)}\nColumns: 4\n#\n${rows.join('\n')}\n`], {
      type: 'text/plain;charset=utf-8',
    });
  }
  if (targetExt === 'json') {
    return new Blob([JSON.stringify(colors, null, 2)], { type: 'application/json' });
  }
  const svgStr = serializePaletteSVG(colors, stripExt(file.name));
  if (targetExt === 'svg') {
    return new Blob([svgStr], { type: 'image/svg+xml' });
  }
  if (targetExt === 'png') {
    const svgFile = new File([svgStr], `${stripExt(file.name)}.svg`, { type: 'image/svg+xml' });
    return convertImageFile(svgFile, 'png', { quality: 92, maxWidth: 0, csvDelimiter: ',', prettyPrint: true });
  }
  throw new Error(`Unsupported palette target: ${targetExt}`);
}

export async function bundleFilesToArchive(
  items: { name: string; blob: Blob }[],
  format: 'zip' | 'tar'
): Promise<Blob> {
  if (format === 'zip') {
    const zip = new JSZip();
    for (const item of items) {
      zip.file(item.name, await item.blob.arrayBuffer());
    }
    return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  }
  const entries = await Promise.all(
    items.map(async (item) => ({
      name: item.name,
      data: new Uint8Array(await item.blob.arrayBuffer()),
    }))
  );
  const tarBytes = encodeTAR(entries);
  return new Blob([tarBytes.buffer as ArrayBuffer], { type: 'application/x-tar' });
}

export async function convertFile(
  file: File,
  targetExt: string,
  options: ConversionOptions,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; filename: string; mime: string }> {
  const sourceExt = getExtension(file.name);
  const category = detectCategory(file);
  const base = stripExt(file.name);
  const targetMeta = TARGET_FORMATS[targetExt];
  const outputFilename = `${base}.${targetExt}`;

  onProgress?.(10);

  if (targetExt === 'zip' || targetExt === 'tar') {
    onProgress?.(50);
    const blob = await bundleFilesToArchive([{ name: file.name, blob: file }], targetExt);
    onProgress?.(100);
    return { blob, filename: outputFilename, mime: targetMeta?.mime || 'application/octet-stream' };
  }

  let blob: Blob;
  if (category === 'image') {
    blob = await convertImageFile(file, targetExt, options, onProgress);
  } else if (category === 'data') {
    onProgress?.(50);
    blob = await convertDataFile(file, sourceExt, targetExt, options);
  } else if (category === 'subtitle') {
    onProgress?.(50);
    const text = await file.text();
    const cues = parseSubtitles(text, sourceExt);
    const out = serializeSubtitles(cues, targetExt);
    blob = new Blob([out], { type: targetMeta?.mime || 'text/plain;charset=utf-8' });
  } else if (category === 'audio') {
    blob = await convertAudioFile(file, targetExt, onProgress);
  } else if (category === 'palette') {
    onProgress?.(50);
    blob = await convertPaletteFile(file, targetExt);
  } else {
    onProgress?.(50);
    blob = await convertDocumentFile(file, sourceExt, targetExt);
  }

  onProgress?.(100);
  return {
    blob,
    filename: outputFilename,
    mime: targetMeta?.mime || blob.type || 'application/octet-stream',
  };
}
