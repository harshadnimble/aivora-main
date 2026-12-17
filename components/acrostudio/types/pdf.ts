export type MainView = 'home' | 'all-tools' | 'document';

export type EditorToolMode =
  | 'select'
  | 'pan'
  | 'text'
  | 'highlight'
  | 'underline'
  | 'strikeout'
  | 'draw'
  | 'rect'
  | 'ellipse'
  | 'arrow'
  | 'note'
  | 'stamp'
  | 'image'
  | 'signature'
  | 'whiteout'
  | 'redact'
  | 'measure';

export type StudioModalType =
  | 'organize'
  | 'merge'
  | 'split'
  | 'convert'
  | 'compress'
  | 'compare'
  | 'watermark'
  | 'headerFooter'
  | 'crop'
  | 'signature'
  | null;

export interface Point2D {
  x: number; // normalized [0..1] relative to page width
  y: number; // normalized [0..1] relative to page height
}

export interface AnnotationItem {
  id: string;
  pageIndex: number; // 0-based
  type:
    | 'text'
    | 'highlight'
    | 'underline'
    | 'strikeout'
    | 'draw'
    | 'rect'
    | 'ellipse'
    | 'arrow'
    | 'note'
    | 'stamp'
    | 'image'
    | 'signature'
    | 'whiteout'
    | 'redact';
  x: number; // normalized [0..1]
  y: number; // normalized [0..1]
  width: number; // normalized [0..1]
  height: number; // normalized [0..1]
  color: string;
  opacity?: number;
  strokeWidth?: number;
  text?: string;
  fontSize?: number; // in PDF points
  fontFamily?: 'sans' | 'serif' | 'mono';
  bold?: boolean;
  italic?: boolean;
  points?: Point2D[]; // for 'draw' and 'arrow'
  imageDataUrl?: string; // for 'image' and 'signature'
  stampLabel?: string; // for 'stamp'
  author?: string;
  replacesOriginal?: boolean;
  origX?: number;
  origY?: number;
  origWidth?: number;
  origHeight?: number;
  bgColor?: string;
  originalText?: string;
  hidden?: boolean;
  createdAt: number;
}

export interface PdfNativeTextBlock {
  id: string;
  pageIndex: number;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSizePt: number;
  fontFamily: 'sans' | 'serif' | 'mono';
  bold: boolean;
  italic: boolean;
  color: string;
  bgColor: string;
}

export interface OcrTextRegion {
  id: string;
  originalText: string;
  text: string;
  origX: number; // normalized [0..1]
  origY: number;
  origWidth: number;
  origHeight: number;
  origRotationDeg: number;
  x: number; // current editable normalized [0..1]
  y: number;
  width: number;
  height: number;
  category:
    | 'headline'
    | 'subheading'
    | 'paragraph'
    | 'small'
    | 'number_date'
    | 'banner_ad';
  detectedFontDescription: string;
  fontFamily: string;
  fontWeight: number;
  fontSizePx: number;
  color: string;
  letterSpacingEm: number;
  lineHeight: number;
  alignment: 'left' | 'center' | 'right';
  rotationDeg: number;
  italic: boolean;
  confidence: number;
  isModified: boolean;
  hidden?: boolean;
}

export interface ImageOcrState {
  originalDataUrl: string;
  reconstructedBgDataUrl: string;
  mimeType: string;
  naturalWidth: number;
  naturalHeight: number;
  regions: OcrTextRegion[];
  ocrUndoStack: OcrTextRegion[][];
  ocrRedoStack: OcrTextRegion[][];
  isScanning: boolean;
  isReconstructing: boolean;
  scanError: string | null;
  modelUsed?: string;
}

export interface PdfMetadata {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
}

export interface PdfDocumentTab {
  id: string;
  name: string;
  kind?: 'pdf' | 'image-ocr';
  bytes: Uint8Array;
  originalSize: number;
  pageCount: number;
  annotations: AnnotationItem[];
  undoStack: AnnotationItem[][];
  redoStack: AnnotationItem[][];
  metadata: PdfMetadata;
  imageOcr?: ImageOcrState;
  dirty: boolean;
  createdAt: number;
}

export interface SavedSignature {
  id: string;
  label: string;
  kind: 'signature' | 'initials';
  dataUrl: string;
  createdAt: number;
}

export interface WatermarkOptions {
  text: string;
  fontSize: number;
  opacity: number;
  rotation: number;
  color: string;
  position: 'diagonal' | 'center' | 'top' | 'bottom';
  pageRange: string; // e.g., "all" or "1-3, 5"
}

export interface HeaderFooterOptions {
  headerLeft: string;
  headerCenter: string;
  headerRight: string;
  footerLeft: string;
  footerCenter: string;
  footerRight: string;
  includePageNumbers: boolean;
  pageNumberFormat: 'Page {n} of {total}' | '{n} / {total}' | 'Bates {n}';
  startNumber: number;
  fontSize: number;
  color: string;
  margin: number;
}

export interface CropOptions {
  top: number; // points
  right: number;
  bottom: number;
  left: number;
  applyTo: 'all' | 'current';
  currentPageIndex: number;
}

export interface ToolStyleConfig {
  color: string;
  strokeWidth: number;
  opacity: number;
  fontSize: number;
  fontFamily: 'sans' | 'serif' | 'mono';
  bold: boolean;
  italic: boolean;
  stampLabel: string;
}
