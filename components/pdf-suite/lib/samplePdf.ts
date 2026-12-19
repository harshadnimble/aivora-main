import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

/** Generates a clean 3-page sample PDF on demand so users can test every tool immediately. */
export async function generateSamplePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const titleFont = await doc.embedFont(StandardFonts.HelveticaBold);
  const bodyFont = await doc.embedFont(StandardFonts.Helvetica);

  const ink = rgb(0.06, 0.09, 0.16);
  const muted = rgb(0.39, 0.45, 0.55);
  const crimson = rgb(0.78, 0.12, 0.12);
  const line = rgb(0.88, 0.9, 0.93);
  const cardBg = rgb(0.97, 0.98, 0.99);

  // Page 1 — Executive Summary
  const p1 = doc.addPage([612, 792]);
  p1.drawRectangle({ x: 0, y: 720, width: 612, height: 72, color: ink });
  p1.drawText('PDF SUITE', { x: 48, y: 752, size: 11, font: titleFont, color: rgb(0.95, 0.45, 0.45) });
  p1.drawText('Quarterly Operations & Service Agreement', {
    x: 48,
    y: 730,
    size: 18,
    font: titleFont,
    color: rgb(1, 1, 1),
  });

  p1.drawText('Document Reference: OPS-2026-Q4', { x: 48, y: 678, size: 10, font: bodyFont, color: muted });
  p1.drawText('1. Executive Summary', { x: 48, y: 642, size: 16, font: titleFont, color: ink });
  p1.drawLine({ start: { x: 48, y: 632 }, end: { x: 564, y: 632 }, thickness: 1, color: line });

  const p1Lines = [
    'This sample document demonstrates real client-side viewing, text search, page organization,',
    'annotations, digital signature placement, watermark stamping, permanent redaction, merging,',
    'splitting, and server-side Ghostscript compression.',
    '',
    'Key deliverable targets for the fourth quarter include migrating core ingestion workers to',
    'autoscaling containers, maintaining P95 compression latency under 10 seconds for files',
    'smaller than 50 MB, and enforcing automatic 24-hour expiration across temporary storage.',
  ];
  p1Lines.forEach((txt, idx) => {
    p1.drawText(txt, { x: 48, y: 604 - idx * 18, size: 11, font: bodyFont, color: ink });
  });

  // Summary metrics block
  p1.drawRectangle({ x: 48, y: 380, width: 516, height: 74, color: cardBg, borderColor: line, borderWidth: 1 });
  const metrics = [
    ['Compression SLA', '< 10s P95', 70],
    ['Max Upload Cap', '200 MB', 240],
    ['Retention TTL', '24 Hours', 405],
  ] as const;
  for (const [label, val, x] of metrics) {
    p1.drawText(label, { x, y: 428, size: 9.5, font: bodyFont, color: muted });
    p1.drawText(val, { x, y: 400, size: 18, font: titleFont, color: ink });
  }

  p1.drawText('Try searching for "confidential", "Ghostscript", or "signature" using the Search tool.', {
    x: 48,
    y: 332,
    size: 10.5,
    font: titleFont,
    color: crimson,
  });
  p1.drawText('Confidential sample content: SSN 000-00-0000 (test the Redact tool on this line).', {
    x: 48,
    y: 294,
    size: 10.5,
    font: bodyFont,
    color: ink,
  });
  p1.drawLine({ start: { x: 48, y: 56 }, end: { x: 564, y: 56 }, thickness: 1, color: line });
  p1.drawText('Page 1 of 3', { x: 506, y: 38, size: 9, font: bodyFont, color: muted });

  // Page 2 — Technical Architecture Notes
  const p2 = doc.addPage([612, 792]);
  p2.drawText('2. Processing Pipeline & Security', { x: 48, y: 726, size: 16, font: titleFont, color: ink });
  p2.drawLine({ start: { x: 48, y: 716 }, end: { x: 564, y: 716 }, thickness: 1, color: line });
  const rows = [
    ['Viewer & Search', 'Mozilla PDF.js (local bundled worker, no external CDN)'],
    ['Client Editing', 'pdf-lib in browser for zero-upload rotate, reorder, merge, split'],
    ['Server Compress', 'Ghostscript (-dSAFER) with screen, ebook, printer, prepress presets'],
    ['Redaction Mode', 'Flattened pixel burn-in removing underlying selectable text'],
    ['Access Control', 'Signed short-lived upload & download URLs with TTL cleanup'],
  ];
  rows.forEach(([k, v], i) => {
    const y = 674 - i * 44;
    p2.drawRectangle({ x: 48, y: y - 10, width: 516, height: 34, color: i % 2 === 0 ? cardBg : rgb(1, 1, 1), borderColor: line, borderWidth: 0.6 });
    p2.drawText(k, { x: 60, y: y + 3, size: 10.5, font: titleFont, color: ink });
    p2.drawText(v, { x: 196, y: y + 3, size: 10, font: bodyFont, color: muted });
  });
  p2.drawLine({ start: { x: 48, y: 56 }, end: { x: 564, y: 56 }, thickness: 1, color: line });
  p2.drawText('Page 2 of 3', { x: 506, y: 38, size: 9, font: bodyFont, color: muted });

  // Page 3 — Signature Page
  const p3 = doc.addPage([612, 792]);
  p3.drawText('3. Authorization & Signature', { x: 48, y: 726, size: 16, font: titleFont, color: ink });
  p3.drawLine({ start: { x: 48, y: 716 }, end: { x: 564, y: 716 }, thickness: 1, color: line });
  p3.drawText('Use the Fill & Sign tool to draw, type, or upload a signature and stamp it below.', {
    x: 48,
    y: 676,
    size: 11,
    font: bodyFont,
    color: muted,
  });
  p3.drawText('Authorized Signature', { x: 48, y: 584, size: 10, font: titleFont, color: ink });
  p3.drawRectangle({ x: 48, y: 500, width: 320, height: 74, color: cardBg, borderColor: line, borderWidth: 1 });
  p3.drawText('Date Signed', { x: 396, y: 584, size: 10, font: titleFont, color: ink });
  p3.drawRectangle({ x: 396, y: 500, width: 168, height: 74, color: cardBg, borderColor: line, borderWidth: 1 });

  p3.drawText('Reviewed and Approved:', { x: 48, y: 446, size: 10.5, font: titleFont, color: ink });
  p3.drawRectangle({ x: 48, y: 416, width: 16, height: 16, borderColor: muted, borderWidth: 1 });
  p3.drawText('I confirm this document is ready for distribution.', { x: 74, y: 420, size: 10, font: bodyFont, color: muted });

  p3.drawLine({ start: { x: 48, y: 56 }, end: { x: 564, y: 56 }, thickness: 1, color: line });
  p3.drawText('Page 3 of 3', { x: 506, y: 38, size: 9, font: bodyFont, color: muted });

  return await doc.save({ useObjectStreams: true });
}
