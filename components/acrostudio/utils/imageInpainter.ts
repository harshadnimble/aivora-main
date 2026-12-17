import { createWorker, type Worker as TesseractWorker } from 'tesseract.js';
import type { AnnotationItem, OcrTextRegion } from '../types/pdf';

export const AVAILABLE_WEB_FONTS = [
  'Plus Jakarta Sans',
  'DM Sans',
  'Montserrat',
  'Poppins',
  'Raleway',
  'Oswald',
  'Bebas Neue',
  'Playfair Display',
  'Merriweather',
  'Lora',
  'Roboto Mono',
  'JetBrains Mono',
  'Caveat',
] as const;

let cachedOcrWorker: TesseractWorker | null = null;
let cachedOcrWorkerPromise: Promise<TesseractWorker> | null = null;

async function getLocalOcrWorker(): Promise<TesseractWorker> {
  if (cachedOcrWorker) return cachedOcrWorker;
  if (!cachedOcrWorkerPromise) {
    cachedOcrWorkerPromise = createWorker('eng', 1, ({
      workerPath: '/tesseract/worker.min.js',
      corePath: '/tesseract/core/tesseract-core-lstm.wasm.js',
      langPath: '/tesseract/lang/4.0.0_best_int',
      workerBlobURL: false,
      gzip: true,
      lstmOnly: true,
    } as unknown as Parameters<typeof createWorker>[2])).then((w) => {
      cachedOcrWorker = w;
      return w;
    });
  }
  return cachedOcrWorkerPromise;
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image data.'));
    img.src = src;
  });
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to read file.'));
    };
    reader.onerror = () => reject(new Error('File read error.'));
    reader.readAsDataURL(file);
  });
}

interface RawDetectedLine {
  text: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  confidence: number;
  rotationDeg: number;
  wordCount: number;
  avgCharWidthPx: number;
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function boxIou(
  a: { x0: number; y0: number; x1: number; y1: number },
  b: { x0: number; y0: number; x1: number; y1: number }
): number {
  const ix0 = Math.max(a.x0, b.x0);
  const iy0 = Math.max(a.y0, b.y0);
  const ix1 = Math.min(a.x1, b.x1);
  const iy1 = Math.min(a.y1, b.y1);
  if (ix1 <= ix0 || iy1 <= iy0) return 0;
  const inter = (ix1 - ix0) * (iy1 - iy0);
  const areaA = Math.max(1, (a.x1 - a.x0) * (a.y1 - a.y0));
  const areaB = Math.max(1, (b.x1 - b.x0) * (b.y1 - b.y0));
  return inter / Math.min(areaA, areaB);
}

function isPlausibleTextLine(text: string, confidence: number): boolean {
  const clean = text.trim();
  if (!clean) return false;
  const alnum = clean.replace(/[^a-zA-Z0-9]/g, '');
  if (alnum.length === 0) return false;
  if (clean.length === 1 && confidence < 78) return false;
  if (alnum.length <= 2 && confidence < 58) return false;
  if (confidence < 34) return false;
  const punctRatio = (clean.length - alnum.length - (clean.match(/\s/g)?.length || 0)) / clean.length;
  if (punctRatio > 0.55 && clean.length < 6) return false;
  return true;
}

function analyzeLineTypography(
  imgData: Uint8ClampedArray,
  imgW: number,
  imgH: number,
  line: RawDetectedLine,
  lineCount: number
): {
  color: string;
  fontSizePx: number;
  fontWeight: number;
  italic: boolean;
  fontFamily: string;
  detectedFontDescription: string;
  letterSpacingEm: number;
  category: OcrTextRegion['category'];
} {
  const bx = Math.max(0, Math.floor(line.x0));
  const by = Math.max(0, Math.floor(line.y0));
  const bx2 = Math.min(imgW - 1, Math.ceil(line.x1));
  const by2 = Math.min(imgH - 1, Math.ceil(line.y1));
  const bw = Math.max(2, bx2 - bx);
  const bh = Math.max(2, by2 - by);

  const collar = sampleCollarPixels(imgData, imgW, imgH, bx, by, bw, bh);
  let bgR = 255;
  let bgG = 255;
  let bgB = 255;
  if (collar.length > 0) {
    bgR = collar.reduce((s, p) => s + p.r, 0) / collar.length;
    bgG = collar.reduce((s, p) => s + p.g, 0) / collar.length;
    bgB = collar.reduce((s, p) => s + p.b, 0) / collar.length;
  }

  // Gather foreground glyph pixels inside the bounding box
  const candidates: Array<{
    x: number;
    y: number;
    r: number;
    g: number;
    b: number;
    dist: number;
  }> = [];

  const stepX = bw > 300 ? 2 : 1;
  const stepY = bh > 120 ? 2 : 1;
  for (let y = by; y <= by2; y += stepY) {
    for (let x = bx; x <= bx2; x += stepX) {
      const idx = (y * imgW + x) * 4;
      const r = imgData[idx];
      const g = imgData[idx + 1];
      const b = imgData[idx + 2];
      const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
      if (dist > 26) {
        candidates.push({ x, y, r, g, b, dist });
      }
    }
  }

  // Take strongest contrast glyph strokes (top 40% distance from local background)
  candidates.sort((a, b) => b.dist - a.dist);
  const topCount = Math.max(1, Math.floor(candidates.length * 0.45));
  const fgPixels = candidates.slice(0, topCount);

  let color = '#111827';
  if (fgPixels.length > 0) {
    const rs = fgPixels.map((p) => p.r).sort((a, b) => a - b);
    const gs = fgPixels.map((p) => p.g).sort((a, b) => a - b);
    const bs = fgPixels.map((p) => p.b).sort((a, b) => a - b);
    const mid = Math.floor(fgPixels.length / 2);
    color = rgbToHex(rs[mid], gs[mid], bs[mid]);
  } else {
    const bgLum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;
    color = bgLum < 128 ? '#FFFFFF' : '#111827';
  }

  // Estimate ink density & stroke thickness for font weight
  const sampledTotal = Math.max(1, Math.ceil(bw / stepX) * Math.ceil(bh / stepY));
  const inkRatio = candidates.length / sampledTotal;

  // Estimate italic slant from mean X shift between upper and lower halves
  let topXSum = 0;
  let topCountN = 0;
  let botXSum = 0;
  let botCountN = 0;
  const midY = (by + by2) / 2;
  for (const p of fgPixels) {
    if (p.y < midY) {
      topXSum += p.x;
      topCountN++;
    } else {
      botXSum += p.x;
      botCountN++;
    }
  }
  const shear =
    topCountN > 6 && botCountN > 6
      ? (topXSum / topCountN - botXSum / botCountN) / Math.max(6, bh * 0.5)
      : 0;
  const italic = shear > 0.18 && shear < 0.65;

  // Font size in px from box height / line count
  const singleLineH = bh / Math.max(1, lineCount);
  const fontSizePx = Math.max(10, Math.min(220, Math.round(singleLineH * 0.86)));

  let fontWeight = 400;
  if (inkRatio > 0.42 || (fontSizePx >= 40 && inkRatio > 0.3)) fontWeight = 800;
  else if (inkRatio > 0.32 || fontSizePx >= 34) fontWeight = 700;
  else if (inkRatio > 0.25) fontWeight = 600;
  else if (inkRatio > 0.19) fontWeight = 500;
  else if (inkRatio < 0.11) fontWeight = 300;

  // Heuristic font family match from visual proportions & content
  const cleanText = line.text.trim();
  const nonSpaceChars = cleanText.replace(/\s+/g, '').length;
  const upperRatio =
    nonSpaceChars > 0
      ? cleanText.replace(/[^A-Z]/g, '').length / Math.max(1, cleanText.replace(/[^a-zA-Z]/g, '').length)
      : 0;
  const charAspect = line.avgCharWidthPx / Math.max(8, singleLineH);
  const looksLikeUrlOrCode =
    /(\.com|\.org|\.net|\.io|http|www\.|#[0-9A-F]{3,}|[A-Z0-9._-]{10,})/i.test(cleanText) &&
    upperRatio > 0.6;
  const looksLikeNumbersOrDates =
    /^\s*[$€£¥₹+]?[\d,.\-/:|%]+(\s*(off|usd|eur|am|pm|202\d|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))?/i.test(
      cleanText
    ) && /\d/.test(cleanText);

  let fontFamily = 'DM Sans';
  let detectedFontDescription = 'Modern Geometric Sans-Serif';

  if (looksLikeUrlOrCode) {
    fontFamily = 'JetBrains Mono';
    detectedFontDescription = 'Monospace Display';
  } else if (charAspect < 0.44 && upperRatio > 0.75 && fontSizePx >= 24) {
    fontFamily = fontWeight >= 700 ? 'Oswald' : 'Bebas Neue';
    detectedFontDescription = 'Condensed Display Sans';
  } else if (fontSizePx >= 42 && fontWeight >= 700) {
    fontFamily = 'Plus Jakarta Sans';
    detectedFontDescription = 'Bold Display Sans-Serif';
  } else if (upperRatio > 0.8 && fontSizePx >= 14 && fontSizePx <= 28) {
    fontFamily = 'Montserrat';
    detectedFontDescription = 'Uppercase Geometric Sans';
  } else if (lineCount >= 2 && fontSizePx <= 26 && inkRatio < 0.24) {
    fontFamily = 'Lora';
    detectedFontDescription = 'Editorial Serif / Body Copy';
  } else if (fontWeight >= 600) {
    fontFamily = 'Plus Jakarta Sans';
    detectedFontDescription = 'Semibold UI Sans-Serif';
  }

  let category: OcrTextRegion['category'] = 'paragraph';
  if (looksLikeNumbersOrDates && cleanText.length < 36) category = 'number_date';
  else if (fontSizePx >= 38) category = 'headline';
  else if (fontSizePx >= 24) category = 'subheading';
  else if (fontSizePx <= 15) category = 'small';
  else if (upperRatio > 0.85 && cleanText.length < 34) category = 'banner_ad';

  const letterSpacingEm = upperRatio > 0.85 && charAspect > 0.56 ? 0.05 : 0;

  return {
    color,
    fontSizePx,
    fontWeight,
    italic,
    fontFamily,
    detectedFontDescription,
    letterSpacingEm,
    category,
  };
}

/**
 * 100% client-side, zero-API-key OCR + Computer Vision Typography Analyzer.
 * Runs dual-pass Tesseract OCR (normal + inverted luminance for light-on-dark posters)
 * and extracts bounding boxes, colors, weights, sizes, alignment, and closest web fonts.
 */
export async function analyzeImageTextWithAI(
  dataUrl: string,
  _mimeType: string,
  naturalWidth: number,
  naturalHeight: number
): Promise<{ regions: OcrTextRegion[]; modelUsed: string }> {
  const img = await loadImageElement(dataUrl);
  const W = naturalWidth || img.naturalWidth;
  const H = naturalHeight || img.naturalHeight;

  // Source canvas at natural resolution for pixel-level color/stroke analysis
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = W;
  srcCanvas.height = H;
  const srcCtx = srcCanvas.getContext('2d')!;
  srcCtx.drawImage(img, 0, 0, W, H);
  const srcPixels = srcCtx.getImageData(0, 0, W, H).data;

  // Prepare OCR canvas (upscale smaller images so small text recognizes sharply)
  const longest = Math.max(W, H);
  const ocrScale = longest < 1400 ? Math.min(2.0, 1600 / longest) : longest > 2200 ? 2200 / longest : 1;
  const ocrW = Math.max(1, Math.round(W * ocrScale));
  const ocrH = Math.max(1, Math.round(H * ocrScale));

  const ocrCanvas = document.createElement('canvas');
  ocrCanvas.width = ocrW;
  ocrCanvas.height = ocrH;
  const ocrCtx = ocrCanvas.getContext('2d')!;
  ocrCtx.drawImage(img, 0, 0, ocrW, ocrH);

  // Create inverted canvas to catch light text on dark/colored banners & posters
  const invCanvas = document.createElement('canvas');
  invCanvas.width = ocrW;
  invCanvas.height = ocrH;
  const invCtx = invCanvas.getContext('2d')!;
  invCtx.drawImage(ocrCanvas, 0, 0);
  const invImgData = invCtx.getImageData(0, 0, ocrW, ocrH);
  const invData = invImgData.data;
  for (let i = 0; i < invData.length; i += 4) {
    invData[i] = 255 - invData[i];
    invData[i + 1] = 255 - invData[i + 1];
    invData[i + 2] = 255 - invData[i + 2];
  }
  invCtx.putImageData(invImgData, 0, 0);

  const worker = await getLocalOcrWorker();

  const extractLines = (result: Awaited<ReturnType<TesseractWorker['recognize']>>): RawDetectedLine[] => {
    const out: RawDetectedLine[] = [];
    const blocks = result.data.blocks || [];
    for (const block of blocks) {
      for (const para of block.paragraphs || []) {
        for (const line of para.lines || []) {
          const text = line.text.replace(/\s+/g, ' ').trim();
          const conf = line.confidence || 0;
          if (!isPlausibleTextLine(text, conf)) continue;
          const x0 = Math.max(0, line.bbox.x0 / ocrScale);
          const y0 = Math.max(0, line.bbox.y0 / ocrScale);
          const x1 = Math.min(W, line.bbox.x1 / ocrScale);
          const y1 = Math.min(H, line.bbox.y1 / ocrScale);
          if (x1 - x0 < 6 || y1 - y0 < 6) continue;

          const baseDx = (line.baseline?.x1 ?? 100) - (line.baseline?.x0 ?? 0);
          const baseDy = (line.baseline?.y1 ?? 0) - (line.baseline?.y0 ?? 0);
          let rotDeg = (Math.atan2(baseDy, baseDx) * 180) / Math.PI;
          if (Math.abs(rotDeg) < 1.5 || isNaN(rotDeg)) rotDeg = 0;

          const chars = Math.max(1, text.replace(/\s+/g, '').length);
          out.push({
            text,
            x0,
            y0,
            x1,
            y1,
            confidence: conf,
            rotationDeg: Math.round(rotDeg),
            wordCount: line.words?.length || 1,
            avgCharWidthPx: (x1 - x0) / chars,
          });
        }
      }
    }
    return out;
  };

  // Pass 1: Standard layout OCR
  await worker.setParameters({ tessedit_pageseg_mode: '3' as any });
  const pass1 = await worker.recognize(ocrCanvas, {}, { blocks: true });
  const lines1 = extractLines(pass1);

  // Pass 2: Sparse text OCR on inverted image (catches white/bright headlines on dark/colored shapes)
  await worker.setParameters({ tessedit_pageseg_mode: '11' as any });
  const pass2 = await worker.recognize(invCanvas, {}, { blocks: true });
  const lines2 = extractLines(pass2);

  // Merge detections and deduplicate overlapping boxes (keep highest confidence & cleaner text)
  const allCandidates = [...lines1, ...lines2].sort((a, b) => b.confidence - a.confidence);
  const deduped: RawDetectedLine[] = [];
  for (const cand of allCandidates) {
    const overlaps = deduped.some((existing) => boxIou(existing, cand) > 0.35);
    if (!overlaps) {
      deduped.push(cand);
    }
  }

  // Sort top-to-bottom, left-to-right
  deduped.sort((a, b) => (Math.abs(a.y0 - b.y0) < 10 ? a.x0 - b.x0 : a.y0 - b.y0));

  // Group tightly stacked paragraph lines with matching font height & alignment
  const grouped: Array<{ lines: RawDetectedLine[]; x0: number; y0: number; x1: number; y1: number }> = [];
  for (const line of deduped) {
    const h = line.y1 - line.y0;
    const prev = grouped[grouped.length - 1];
    if (prev) {
      const prevLast = prev.lines[prev.lines.length - 1];
      const prevH = prevLast.y1 - prevLast.y0;
      const gapY = line.y0 - prevLast.y1;
      const similarSize = Math.abs(h - prevH) / Math.max(h, prevH) < 0.25;
      const alignedLeftOrCenter =
        Math.abs(line.x0 - prevLast.x0) < prevH * 1.4 ||
        Math.abs((line.x0 + line.x1) / 2 - (prevLast.x0 + prevLast.x1) / 2) < prevH * 1.4;
      const isParagraphLine = h < 34 && gapY >= -4 && gapY < prevH * 1.15;

      if (similarSize && alignedLeftOrCenter && isParagraphLine) {
        prev.lines.push(line);
        prev.x0 = Math.min(prev.x0, line.x0);
        prev.y0 = Math.min(prev.y0, line.y0);
        prev.x1 = Math.max(prev.x1, line.x1);
        prev.y1 = Math.max(prev.y1, line.y1);
        continue;
      }
    }
    grouped.push({
      lines: [line],
      x0: line.x0,
      y0: line.y0,
      x1: line.x1,
      y1: line.y1,
    });
  }

  const regions: OcrTextRegion[] = grouped.map((grp, idx) => {
    const combinedText = grp.lines.map((l) => l.text).join('\n');
    const avgConf =
      grp.lines.reduce((s, l) => s + l.confidence, 0) / Math.max(1, grp.lines.length);
    const primaryLine: RawDetectedLine = {
      ...grp.lines[0],
      text: combinedText,
      x0: grp.x0,
      y0: grp.y0,
      x1: grp.x1,
      y1: grp.y1,
    };

    const typo = analyzeLineTypography(srcPixels, W, H, primaryLine, grp.lines.length);

    let alignment: 'left' | 'center' | 'right' = 'left';
    if (grp.lines.length > 1) {
      const leftSpread = Math.max(...grp.lines.map((l) => Math.abs(l.x0 - grp.x0)));
      const centerX = (grp.x0 + grp.x1) / 2;
      const centerSpread = Math.max(
        ...grp.lines.map((l) => Math.abs((l.x0 + l.x1) / 2 - centerX))
      );
      if (centerSpread < leftSpread * 0.7) alignment = 'center';
    }

    const nx = Math.max(0, grp.x0 / W);
    const ny = Math.max(0, grp.y0 / H);
    const nw = Math.min(1 - nx, Math.max(0.02, (grp.x1 - grp.x0) / W));
    const nh = Math.min(1 - ny, Math.max(0.015, (grp.y1 - grp.y0) / H));

    return {
      id: `ocr_${Date.now()}_${idx}`,
      originalText: combinedText,
      text: combinedText,
      origX: nx,
      origY: ny,
      origWidth: nw,
      origHeight: nh,
      origRotationDeg: grp.lines[0].rotationDeg,
      x: nx,
      y: ny,
      width: nw,
      height: nh,
      category: typo.category,
      detectedFontDescription: typo.detectedFontDescription,
      fontFamily: typo.fontFamily,
      fontWeight: typo.fontWeight,
      fontSizePx: typo.fontSizePx,
      color: typo.color,
      letterSpacingEm: typo.letterSpacingEm,
      lineHeight: grp.lines.length > 1 ? 1.24 : 1.12,
      alignment,
      rotationDeg: grp.lines[0].rotationDeg,
      italic: typo.italic,
      confidence: Math.max(0.1, Math.min(1, avgConf / 100)),
      isModified: false,
      hidden: false,
    };
  });

  return {
    regions,
    modelUsed: 'Local Tesseract OCR + CV Font Analyzer (No API Key)',
  };
}

/**
 * Estimates local background color at (x, y) inside a bounding box by inverse-distance
 * interpolation from the outer 3px collar surrounding the box.
 */
function sampleCollarPixels(
  data: Uint8ClampedArray,
  imgW: number,
  imgH: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): Array<{ x: number; y: number; r: number; g: number; b: number }> {
  const samples: Array<{ x: number; y: number; r: number; g: number; b: number }> = [];
  const pad = 4;
  const x0 = Math.max(0, bx - pad);
  const y0 = Math.max(0, by - pad);
  const x1 = Math.min(imgW - 1, bx + bw + pad);
  const y1 = Math.min(imgH - 1, by + bh + pad);

  const stepX = Math.max(1, Math.floor((x1 - x0) / 28));
  const stepY = Math.max(1, Math.floor((y1 - y0) / 20));

  for (let x = x0; x <= x1; x += stepX) {
    for (const y of [y0, Math.max(0, by - 2), Math.min(imgH - 1, by + bh + 1), y1]) {
      const idx = (y * imgW + x) * 4;
      samples.push({ x, y, r: data[idx], g: data[idx + 1], b: data[idx + 2] });
    }
  }
  for (let y = y0; y <= y1; y += stepY) {
    for (const x of [x0, Math.max(0, bx - 2), Math.min(imgW - 1, bx + bw + 1), x1]) {
      const idx = (y * imgW + x) * 4;
      samples.push({ x, y, r: data[idx], g: data[idx + 1], b: data[idx + 2] });
    }
  }
  return samples;
}

function estimateLocalBgColor(
  x: number,
  y: number,
  samples: Array<{ x: number; y: number; r: number; g: number; b: number }>
): [number, number, number] {
  let wSum = 0;
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  for (const s of samples) {
    const dx = x - s.x;
    const dy = y - s.y;
    const d2 = dx * dx + dy * dy + 1;
    const w = 1 / d2;
    wSum += w;
    rSum += s.r * w;
    gSum += s.g * w;
    bSum += s.b * w;
  }
  if (wSum === 0) return [255, 255, 255];
  return [rSum / wSum, gSum / wSum, bSum / wSum];
}

/**
 * Reconstructs the background behind modified/moved/hidden text regions using:
 * 1. Adaptive glyph-stroke mask extraction against bilinear collar-interpolated background.
 * 2. Multi-pass onion-peel Fast Marching directional diffusion (smoothly preserves gradients).
 * 3. Texture-variance exemplar patch transfer from the surrounding unmasked collar (preserves photos/grain/patterns).
 */
export async function reconstructBackgroundForRegions(
  originalDataUrl: string,
  regions: OcrTextRegion[]
): Promise<string> {
  const dirtyRegions = regions.filter(
    (r) =>
      r.isModified ||
      r.hidden ||
      r.text !== r.originalText ||
      Math.abs(r.x - r.origX) > 0.002 ||
      Math.abs(r.y - r.origY) > 0.002 ||
      Math.abs(r.width - r.origWidth) > 0.004 ||
      Math.abs(r.height - r.origHeight) > 0.004 ||
      Math.abs(r.rotationDeg - r.origRotationDeg) > 0.5
  );

  if (dirtyRegions.length === 0) {
    return originalDataUrl;
  }

  const img = await loadImageElement(originalDataUrl);
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, W, H);

  const imgData = ctx.getImageData(0, 0, W, H);
  const data = imgData.data;

  // Global pixel mask for all regions needing reconstruction
  const mask = new Uint8Array(W * H);

  for (const reg of dirtyRegions) {
    // Expand bounding box slightly for rotated/anti-aliased text glyphs
    const rotRad = Math.abs((reg.origRotationDeg * Math.PI) / 180);
    const basePxW = reg.origWidth * W;
    const basePxH = reg.origHeight * H;
    const rotExpandX = Math.sin(rotRad) * basePxH * 0.45;
    const rotExpandY = Math.sin(rotRad) * basePxW * 0.45;

    const padX = Math.max(4, Math.round(basePxH * 0.08 + rotExpandX));
    const padY = Math.max(4, Math.round(basePxH * 0.08 + rotExpandY));

    const bx = Math.max(0, Math.floor(reg.origX * W) - padX);
    const by = Math.max(0, Math.floor(reg.origY * H) - padY);
    const bx2 = Math.min(W - 1, Math.ceil((reg.origX + reg.origWidth) * W) + padX);
    const by2 = Math.min(H - 1, Math.ceil((reg.origY + reg.origHeight) * H) + padY);
    const bw = Math.max(1, bx2 - bx);
    const bh = Math.max(1, by2 - by);

    const collar = sampleCollarPixels(data, W, H, bx, by, bw, bh);

    // Measure collar color variance to adapt threshold for textured vs flat backgrounds
    let meanR = 0;
    let meanG = 0;
    let meanB = 0;
    for (const s of collar) {
      meanR += s.r;
      meanG += s.g;
      meanB += s.b;
    }
    const nCol = Math.max(1, collar.length);
    meanR /= nCol;
    meanG /= nCol;
    meanB /= nCol;

    let varSum = 0;
    for (const s of collar) {
      const dr = s.r - meanR;
      const dg = s.g - meanG;
      const db = s.b - meanB;
      varSum += Math.sqrt(dr * dr + dg * dg + db * db);
    }
    const collarSpread = varSum / nCol;
    const diffThreshold = Math.max(22, Math.min(68, collarSpread * 1.85 + 20));

    const localMask = new Uint8Array(bw * bh);
    let hitCount = 0;

    for (let ly = 0; ly < bh; ly++) {
      const y = by + ly;
      for (let lx = 0; lx < bw; lx++) {
        const x = bx + lx;
        const idx = (y * W + x) * 4;
        const [bgR, bgG, bgB] = estimateLocalBgColor(x, y, collar);
        const dist = Math.hypot(data[idx] - bgR, data[idx + 1] - bgG, data[idx + 2] - bgB);
        if (dist > diffThreshold) {
          localMask[ly * bw + lx] = 1;
          hitCount++;
        }
      }
    }

    const hitRatio = hitCount / (bw * bh);

    // If adaptive threshold matched either nothing or nearly the whole busy photo region,
    // use inner-stroke band masking so surrounding borders remain clean and text is still removed
    if (hitRatio < 0.015 || hitRatio > 0.9) {
      const innerPadX = Math.max(2, Math.floor(padX * 0.6));
      const innerPadY = Math.max(2, Math.floor(padY * 0.6));
      for (let ly = innerPadY; ly < bh - innerPadY; ly++) {
        for (let lx = innerPadX; lx < bw - innerPadX; lx++) {
          mask[(by + ly) * W + (bx + lx)] = 1;
        }
      }
    } else {
      // Dilate local glyph mask by 2px to absorb anti-aliased fringes and subtle drop shadows
      const dilateR = Math.max(2, Math.min(4, Math.round(basePxH * 0.04)));
      for (let ly = 0; ly < bh; ly++) {
        for (let lx = 0; lx < bw; lx++) {
          if (localMask[ly * bw + lx] === 1) {
            for (let dy = -dilateR; dy <= dilateR; dy++) {
              const ny = by + ly + dy;
              if (ny < 0 || ny >= H) continue;
              for (let dx = -dilateR; dx <= dilateR; dx++) {
                if (dx * dx + dy * dy > dilateR * dilateR + 1) continue;
                const nx = bx + lx + dx;
                if (nx < 0 || nx >= W) continue;
                mask[ny * W + nx] = 1;
              }
            }
          }
        }
      }
    }
  }

  // Onion-peel Fast Marching Diffusion (preserves gradients and soft directional lighting)
  const known = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    known[i] = mask[i] === 1 ? 0 : 1;
  }

  // Collect bounding region of all masked pixels to run BFS efficiently
  let queue: number[] = [];
  const inQueue = new Uint8Array(W * H);

  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const p = y * W + x;
      if (known[p] === 0) {
        if (
          known[p - 1] === 1 ||
          known[p + 1] === 1 ||
          known[p - W] === 1 ||
          known[p + W] === 1
        ) {
          queue.push(p);
          inQueue[p] = 1;
        }
      }
    }
  }

  const neighborOffsets = [
    [-1, 0, 1],
    [1, 0, 1],
    [0, -1, 1],
    [0, 1, 1],
    [-1, -1, 0.707],
    [1, -1, 0.707],
    [-1, 1, 0.707],
    [1, 1, 0.707],
    [-2, 0, 0.4],
    [2, 0, 0.4],
    [0, -2, 0.4],
    [0, 2, 0.4],
  ];

  // Store original clean pixels for texture sampling
  const cleanCopy = new Uint8ClampedArray(data);

  while (queue.length > 0) {
    const nextQueue: number[] = [];
    // Compute values for current frontier simultaneously
    const updates: Array<{ p: number; r: number; g: number; b: number }> = [];

    for (const p of queue) {
      const x = p % W;
      const y = (p - x) / W;
      let wSum = 0;
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;

      for (const [dx, dy, baseW] of neighborOffsets) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
        const np = ny * W + nx;
        if (known[np] === 1) {
          const idx = np * 4;
          rSum += data[idx] * baseW;
          gSum += data[idx + 1] * baseW;
          bSum += data[idx + 2] * baseW;
          wSum += baseW;
        }
      }

      if (wSum > 0) {
        updates.push({
          p,
          r: Math.round(rSum / wSum),
          g: Math.round(gSum / wSum),
          b: Math.round(bSum / wSum),
        });
      }
    }

    for (const u of updates) {
      known[u.p] = 1;
      const idx = u.p * 4;
      data[idx] = u.r;
      data[idx + 1] = u.g;
      data[idx + 2] = u.b;
      data[idx + 3] = 255;

      const x = u.p % W;
      const y = (u.p - x) / W;
      const dirs = [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ];
      for (const [nx, ny] of dirs) {
        if (nx >= 0 && nx < W && ny >= 0 && ny < H) {
          const np = ny * W + nx;
          if (known[np] === 0 && inQueue[np] === 0) {
            inQueue[np] = 1;
            nextQueue.push(np);
          }
        }
      }
    }
    queue = nextQueue;
  }

  // Texture grain synthesis pass for regions sitting on textured photos/patterns:
  // Transfers high-frequency local detail from clean collar neighbors while keeping diffused gradient base
  for (const reg of dirtyRegions) {
    const bx = Math.max(4, Math.floor(reg.origX * W) - 4);
    const by = Math.max(4, Math.floor(reg.origY * H) - 4);
    const bx2 = Math.min(W - 5, Math.ceil((reg.origX + reg.origWidth) * W) + 4);
    const by2 = Math.min(H - 5, Math.ceil((reg.origY + reg.origHeight) * H) + 4);

    // Measure local grain/texture variance in clean outer band
    const topBandY = Math.max(2, by - 4);
    const botBandY = Math.min(H - 3, by2 + 4);
    let textureEnergy = 0;
    let samplesCount = 0;
    const grainPool: Array<{ dr: number; dg: number; db: number }> = [];

    for (let x = bx; x <= bx2; x += 2) {
      for (const sy of [topBandY, botBandY]) {
        const sp = sy * W + x;
        if (mask[sp] === 1) continue;
        const idx = sp * 4;
        const idxN = (sy * W + Math.min(W - 1, x + 2)) * 4;
        const dr = cleanCopy[idx] - cleanCopy[idxN];
        const dg = cleanCopy[idx + 1] - cleanCopy[idxN + 1];
        const db = cleanCopy[idx + 2] - cleanCopy[idxN + 2];
        const energy = Math.abs(dr) + Math.abs(dg) + Math.abs(db);
        textureEnergy += energy;
        samplesCount++;
        if (energy < 42) {
          grainPool.push({ dr: dr * 0.4, dg: dg * 0.4, db: db * 0.4 });
        }
      }
    }

    const avgEnergy = samplesCount > 0 ? textureEnergy / samplesCount : 0;
    if (avgEnergy > 6 && avgEnergy < 55 && grainPool.length > 8) {
      for (let y = by; y <= by2; y++) {
        for (let x = bx; x <= bx2; x++) {
          const p = y * W + x;
          if (mask[p] !== 1) continue;
          const g = grainPool[(x * 31 + y * 17) % grainPool.length];
          const idx = p * 4;
          data[idx] = Math.max(0, Math.min(255, Math.round(data[idx] + g.dr)));
          data[idx + 1] = Math.max(0, Math.min(255, Math.round(data[idx + 1] + g.dg)));
          data[idx + 2] = Math.max(0, Math.min(255, Math.round(data[idx + 2] + g.db)));
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}

export function isRegionModified(r: OcrTextRegion): boolean {
  return (
    r.isModified ||
    Boolean(r.hidden) ||
    r.text !== r.originalText ||
    Math.abs(r.x - r.origX) > 0.002 ||
    Math.abs(r.y - r.origY) > 0.002 ||
    Math.abs(r.width - r.origWidth) > 0.004 ||
    Math.abs(r.height - r.origHeight) > 0.004 ||
    Math.abs(r.rotationDeg - r.origRotationDeg) > 0.5
  );
}

/**
 * Composites the reconstructed background + all modified/moved text layers into a full-resolution
 * exported PNG or JPEG Blob (or DataURL).
 */
export async function exportCompositedImage(
  bgDataUrl: string,
  regions: OcrTextRegion[],
  naturalWidth: number,
  naturalHeight: number,
  format: 'png' | 'jpeg' = 'png',
  annotations: AnnotationItem[] = []
): Promise<Blob> {
  const bgImg = await loadImageElement(bgDataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = naturalWidth;
  canvas.height = naturalHeight;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bgImg, 0, 0, naturalWidth, naturalHeight);

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  for (const reg of regions) {
    if (reg.hidden || !isRegionModified(reg)) continue;

    const px = reg.x * naturalWidth;
    const py = reg.y * naturalHeight;
    const pw = reg.width * naturalWidth;
    const ph = reg.height * naturalHeight;

    ctx.save();
    ctx.translate(px + pw / 2, py + ph / 2);
    if (reg.rotationDeg) {
      ctx.rotate((reg.rotationDeg * Math.PI) / 180);
    }

    const fontStyle = reg.italic ? 'italic' : 'normal';
    ctx.font = `${fontStyle} ${reg.fontWeight} ${reg.fontSizePx}px "${reg.fontFamily}", sans-serif`;
    ctx.fillStyle = reg.color;
    ctx.textBaseline = 'top';

    const lineHeightPx = reg.fontSizePx * reg.lineHeight;
    const paragraphs = reg.text.split('\n');
    const wrappedLines: string[] = [];

    for (const para of paragraphs) {
      if (!para) {
        wrappedLines.push('');
        continue;
      }
      const words = para.split(/\s+/);
      let line = '';
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        const measured = measureTextWithSpacing(ctx, test, reg.letterSpacingEm * reg.fontSizePx);
        if (measured > pw + 6 && line) {
          wrappedLines.push(line);
          line = word;
        } else {
          line = test;
        }
      }
      if (line) wrappedLines.push(line);
    }

    let curY = -ph / 2;
    for (const line of wrappedLines) {
      const lineW = measureTextWithSpacing(ctx, line, reg.letterSpacingEm * reg.fontSizePx);
      let startX = -pw / 2;
      if (reg.alignment === 'center') startX = -lineW / 2;
      else if (reg.alignment === 'right') startX = pw / 2 - lineW;

      drawTextWithSpacing(
        ctx,
        line,
        startX,
        curY,
        reg.letterSpacingEm * reg.fontSizePx
      );
      curY += lineHeightPx;
    }

    ctx.restore();
  }

  // Composite any additional freehand/stamp/signature/shape annotations added over the image
  for (const ann of annotations) {
    const ax = ann.x * naturalWidth;
    const ay = ann.y * naturalHeight;
    const aw = ann.width * naturalWidth;
    const ah = ann.height * naturalHeight;
    ctx.save();
    if (ann.type === 'highlight') {
      ctx.globalAlpha = ann.opacity ?? 0.36;
      ctx.fillStyle = ann.color;
      ctx.fillRect(ax, ay, aw, ah);
    } else if (ann.type === 'rect') {
      ctx.strokeStyle = ann.color;
      ctx.lineWidth = (ann.strokeWidth ?? 2.5) * Math.max(1, naturalWidth / 700);
      ctx.strokeRect(ax, ay, aw, ah);
    } else if (ann.type === 'ellipse') {
      ctx.strokeStyle = ann.color;
      ctx.lineWidth = (ann.strokeWidth ?? 2.5) * Math.max(1, naturalWidth / 700);
      ctx.beginPath();
      ctx.ellipse(ax + aw / 2, ay + ah / 2, aw / 2, ah / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ann.type === 'draw' && ann.points && ann.points.length > 1) {
      ctx.strokeStyle = ann.color;
      ctx.lineWidth = (ann.strokeWidth ?? 2.5) * Math.max(1, naturalWidth / 700);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(ann.points[0].x * naturalWidth, ann.points[0].y * naturalHeight);
      for (let i = 1; i < ann.points.length; i++) {
        ctx.lineTo(ann.points[i].x * naturalWidth, ann.points[i].y * naturalHeight);
      }
      ctx.stroke();
    } else if (ann.type === 'stamp' && ann.stampLabel) {
      ctx.strokeStyle = ann.color;
      ctx.fillStyle = ann.color;
      ctx.lineWidth = 3;
      ctx.strokeRect(ax, ay, aw, ah);
      ctx.font = `700 ${Math.max(14, Math.round(ah * 0.48))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ann.stampLabel, ax + aw / 2, ay + ah / 2);
    } else if ((ann.type === 'image' || ann.type === 'signature') && ann.imageDataUrl) {
      const overlayImg = await loadImageElement(ann.imageDataUrl);
      ctx.drawImage(overlayImg, ax, ay, aw, ah);
    }
    ctx.restore();
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to export composited image.'));
      },
      format === 'jpeg' ? 'image/jpeg' : 'image/png',
      0.95
    );
  });
}

function measureTextWithSpacing(
  ctx: CanvasRenderingContext2D,
  text: string,
  spacingPx: number
): number {
  if (!spacingPx || text.length <= 1) return ctx.measureText(text).width;
  return ctx.measureText(text).width + spacingPx * (text.length - 1);
}

function drawTextWithSpacing(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  spacingPx: number
) {
  if (!spacingPx || Math.abs(spacingPx) < 0.2) {
    ctx.fillText(text, x, y);
    return;
  }
  let curX = x;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    ctx.fillText(ch, curX, y);
    curX += ctx.measureText(ch).width + spacingPx;
  }
}

/**
 * Generates a realistic promotional poster image in-browser for testing OCR & Click-to-Edit.
 */
export function createSamplePosterImage(): {
  name: string;
  dataUrl: string;
  mimeType: string;
  width: number;
  height: number;
} {
  const W = 900;
  const H = 1200;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Rich gradient backdrop
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#0F172A');
  grad.addColorStop(0.55, '#1E293B');
  grad.addColorStop(1, '#312E81');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Decorative subtle diagonal bands (testing gradient/texture reconstruction)
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.beginPath();
  ctx.arc(760, 220, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(140, 960, 290, 0, Math.PI * 2);
  ctx.fill();

  // Top badge banner
  ctx.fillStyle = '#E1251B';
  ctx.fillRect(72, 88, 250, 44);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 20px Montserrat, sans-serif';
  ctx.fillText('ANNUAL DESIGN SUMMIT', 92, 117);

  // Main Headline
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 76px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('CRAFTING', 72, 240);
  ctx.fillText('DIGITAL FUTURES', 72, 326);

  // Subheading
  ctx.fillStyle = '#93C5FD';
  ctx.font = '600 30px "DM Sans", sans-serif';
  ctx.fillText('Keynotes, Live Workshops & Studio Critiques', 72, 396);

  // Price / Date accent banner
  const cardGrad = ctx.createLinearGradient(72, 470, 828, 660);
  cardGrad.addColorStop(0, '#F59E0B');
  cardGrad.addColorStop(1, '#EA580C');
  ctx.fillStyle = cardGrad;
  ctx.fillRect(72, 470, 756, 170);

  ctx.fillStyle = '#111827';
  ctx.font = '800 44px Oswald, sans-serif';
  ctx.fillText('DECEMBER 18 - 20, 2026  |  SAN FRANCISCO', 106, 542);
  ctx.font = '600 26px "DM Sans", sans-serif';
  ctx.fillText('Early Bird Pass: $249   ·   Students: $99', 106, 598);

  // Body paragraph
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '400 25px Lora, serif';
  ctx.fillText('Join 1,200+ product designers, creative technologists,', 72, 735);
  ctx.fillText('and visual artists for three days of hands-on sessions.', 72, 774);

  // Footer small text
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 20px "JetBrains Mono", monospace';
  ctx.fillText('REGISTER AT STUDIO.SUMMIT2026.ORG', 72, 1110);

  return {
    name: 'Design_Summit_Poster.png',
    dataUrl: c.toDataURL('image/png'),
    mimeType: 'image/png',
    width: W,
    height: H,
  };
}
