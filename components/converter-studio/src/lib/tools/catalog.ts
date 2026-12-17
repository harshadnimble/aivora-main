export type WorkbenchId =
  | 'donut-converter'
  | 'pdf-studio'
  | 'photo-studio'
  | 'audio-video-studio'
  | 'archive-inspector'
  | 'dev-tools'
  | 'css-seo-studio'
  | 'calculators';

export type ToolCategoryId =
  | 'converter'
  | 'pdf'
  | 'image'
  | 'audio-video'
  | 'archive'
  | 'developer'
  | 'css-seo'
  | 'calculators';

export interface ToolDefinition {
  id: string;
  name: string;
  description: string;
  category: ToolCategoryId;
  categoryLabel: string;
  workbench: WorkbenchId;
  subMode?: string;
  presetTargetExt?: string;
  presetQuality?: number;
  keywords: string[];
}

export const TOOL_CATEGORIES: { id: 'all' | ToolCategoryId; label: string; workbench?: WorkbenchId }[] = [
  { id: 'all', label: 'All Tools' },
  { id: 'converter', label: 'File Converter', workbench: 'donut-converter' },
  { id: 'pdf', label: 'PDF Studio', workbench: 'pdf-studio' },
  { id: 'image', label: 'Photo & Image', workbench: 'photo-studio' },
  { id: 'audio-video', label: 'Audio & Video', workbench: 'audio-video-studio' },
  { id: 'archive', label: 'Archives', workbench: 'archive-inspector' },
  { id: 'developer', label: 'Developer', workbench: 'dev-tools' },
  { id: 'css-seo', label: 'CSS & SEO', workbench: 'css-seo-studio' },
  { id: 'calculators', label: 'Unit & Time', workbench: 'calculators' },
];

export const ALL_TOOLS: ToolDefinition[] = [
  // File Converter & Compression Presets (Filee Donut + XConvert Format Pairs)
  {
    id: 'donut-converter',
    name: 'Universal Radial File Converter',
    description: 'Drag and drop any image, data, document, subtitle, audio, or palette onto the Filee donut menu.',
    category: 'converter',
    categoryLabel: 'File Converter',
    workbench: 'donut-converter',
    keywords: ['convert', 'filee', 'donut', 'all', 'universal', 'batch'],
  },
  {
    id: 'image-converter',
    name: 'Image Converter (PNG, JPG, WEBP, BMP, ICO, SVG)',
    description: 'Convert between raster and vector image formats locally with quality and resize controls.',
    category: 'converter',
    categoryLabel: 'File Converter',
    workbench: 'donut-converter',
    presetTargetExt: 'webp',
    keywords: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'ico', 'svg', 'avif', 'heic', 'image converter'],
  },
  {
    id: 'compress-png-jpg-webp',
    name: 'Image Compressor (PNG / JPG / WEBP / GIF)',
    description: 'Shrink image file sizes with adjustable quality and max width presets.',
    category: 'converter',
    categoryLabel: 'File Converter',
    workbench: 'donut-converter',
    presetTargetExt: 'webp',
    presetQuality: 75,
    keywords: ['compress png', 'compress jpg', 'compress jpeg', 'compress webp', 'compress gif', 'optimize image'],
  },
  {
    id: 'png-to-jpg',
    name: 'PNG to JPG Converter',
    description: 'Convert transparent PNG graphics to compact JPG photos with white matte background.',
    category: 'converter',
    categoryLabel: 'File Converter',
    workbench: 'donut-converter',
    presetTargetExt: 'jpg',
    keywords: ['png to jpg', 'png to jpeg', 'convert png'],
  },
  {
    id: 'jpg-to-webp',
    name: 'JPG / PNG to WEBP Converter',
    description: 'Convert images to modern high-compression WebP for faster website loading.',
    category: 'converter',
    categoryLabel: 'File Converter',
    workbench: 'donut-converter',
    presetTargetExt: 'webp',
    keywords: ['jpg to webp', 'png to webp', 'webp converter'],
  },
  {
    id: 'image-to-pdf',
    name: 'Image to PDF Converter',
    description: 'Wrap PNG, JPG, WEBP, or SVG artwork directly into a printable PDF document.',
    category: 'converter',
    categoryLabel: 'File Converter',
    workbench: 'donut-converter',
    presetTargetExt: 'pdf',
    keywords: ['image to pdf', 'png to pdf', 'jpg to pdf', 'svg to pdf'],
  },
  {
    id: 'ico-converter',
    name: 'ICO Favicon Converter',
    description: 'Convert any image into a crisp multi-pixel Windows & browser .ico favicon.',
    category: 'converter',
    categoryLabel: 'File Converter',
    workbench: 'donut-converter',
    presetTargetExt: 'ico',
    keywords: ['ico', 'favicon', 'png to ico', 'jpg to ico', 'icon converter'],
  },
  {
    id: 'data-converter',
    name: 'JSON / CSV / YAML / TOML / XML / SQL Converter',
    description: 'Transform structured data and config files across JSON, CSV, TSV, YAML, TOML, XML, Markdown, and SQL.',
    category: 'converter',
    categoryLabel: 'File Converter',
    workbench: 'donut-converter',
    presetTargetExt: 'csv',
    keywords: ['json to csv', 'csv to json', 'json to yaml', 'yaml to json', 'toml', 'xml', 'sql', 'tsv'],
  },
  {
    id: 'subtitle-converter',
    name: 'Subtitle Converter (SRT, VTT, LRC, TXT)',
    description: 'Convert SubRip (.srt), WebVTT (.vtt), and lyric (.lrc) caption files with exact timestamps.',
    category: 'converter',
    categoryLabel: 'File Converter',
    workbench: 'donut-converter',
    presetTargetExt: 'vtt',
    keywords: ['srt to vtt', 'vtt to srt', 'subtitles', 'lrc', 'captions'],
  },
  {
    id: 'markdown-to-pdf-html',
    name: 'Markdown / Text / HTML to PDF & RTF',
    description: 'Compile Markdown, plain text, and HTML documents into clean standalone PDF, HTML, or RTF.',
    category: 'converter',
    categoryLabel: 'File Converter',
    workbench: 'donut-converter',
    presetTargetExt: 'pdf',
    keywords: ['markdown to pdf', 'md to html', 'txt to pdf', 'rtf', 'document converter'],
  },

  // PDF Studio Tools
  {
    id: 'merge-pdf',
    name: 'Merge PDF',
    description: 'Combine multiple PDF documents into a single ordered PDF file.',
    category: 'pdf',
    categoryLabel: 'PDF Studio',
    workbench: 'pdf-studio',
    subMode: 'merge',
    keywords: ['merge pdf', 'combine pdf', 'join pdf'],
  },
  {
    id: 'merge-images-to-pdf',
    name: 'Merge Images to PDF',
    description: 'Combine multiple PNG, JPG, or WEBP images into one multi-page PDF document.',
    category: 'pdf',
    categoryLabel: 'PDF Studio',
    workbench: 'pdf-studio',
    subMode: 'images-to-pdf',
    keywords: ['merge images to pdf', 'jpg to pdf', 'png to pdf', 'combine images pdf'],
  },
  {
    id: 'split-pdf',
    name: 'Split & Extract PDF Pages',
    description: 'Extract specific page ranges (e.g. 1-3, 5) or burst all pages into a ZIP of PDFs.',
    category: 'pdf',
    categoryLabel: 'PDF Studio',
    workbench: 'pdf-studio',
    subMode: 'split',
    keywords: ['split pdf', 'extract pdf pages', 'separate pdf'],
  },
  {
    id: 'compress-pdf',
    name: 'Compress PDF',
    description: 'Re-pack PDF object streams and strip redundant metadata to shrink file size.',
    category: 'pdf',
    categoryLabel: 'PDF Studio',
    workbench: 'pdf-studio',
    subMode: 'compress',
    keywords: ['compress pdf', 'reduce pdf size', 'optimize pdf'],
  },
  {
    id: 'rotate-pdf',
    name: 'Rotate PDF Pages',
    description: 'Rotate all or selected pages by 90°, 180°, or 270°.',
    category: 'pdf',
    categoryLabel: 'PDF Studio',
    workbench: 'pdf-studio',
    subMode: 'rotate',
    keywords: ['rotate pdf', 'turn pdf pages'],
  },
  {
    id: 'delete-pages-pdf',
    name: 'Delete PDF Pages',
    description: 'Remove unwanted page numbers from a PDF document cleanly.',
    category: 'pdf',
    categoryLabel: 'PDF Studio',
    workbench: 'pdf-studio',
    subMode: 'delete',
    keywords: ['delete pages pdf', 'remove pdf pages'],
  },
  {
    id: 'watermark-pdf',
    name: 'Watermark PDF',
    description: 'Stamp a custom diagonal text watermark with adjustable opacity across every PDF page.',
    category: 'pdf',
    categoryLabel: 'PDF Studio',
    workbench: 'pdf-studio',
    subMode: 'watermark',
    keywords: ['watermark pdf', 'stamp pdf'],
  },
  {
    id: 'add-page-numbers-pdf',
    name: 'Add Page Numbers to PDF',
    description: 'Insert clean footer page numbers (Page X of Y) onto every page.',
    category: 'pdf',
    categoryLabel: 'PDF Studio',
    workbench: 'pdf-studio',
    subMode: 'page-numbers',
    keywords: ['add page numbers pdf', 'number pdf pages'],
  },

  // Photo & Image Studio
  {
    id: 'crop-image',
    name: 'Crop & Circle Crop Image',
    description: 'Crop photos to Free, 1:1 Square, 16:9, 4:3, or transparent Circle Crop masks.',
    category: 'image',
    categoryLabel: 'Photo & Image',
    workbench: 'photo-studio',
    subMode: 'crop',
    keywords: ['crop image', 'circle crop', 'profile picture maker', 'make image square', 'crop png', 'crop jpg'],
  },
  {
    id: 'resize-image',
    name: 'Resize Image',
    description: 'Scale images to exact pixel dimensions or percentages with aspect-ratio lock.',
    category: 'image',
    categoryLabel: 'Photo & Image',
    workbench: 'photo-studio',
    subMode: 'resize',
    keywords: ['resize image', 'resize png', 'resize jpg', 'resize webp', 'scale image'],
  },
  {
    id: 'rotate-flip-image',
    name: 'Rotate & Flip Image',
    description: 'Rotate images 90°/180°/270° or mirror horizontally and vertically.',
    category: 'image',
    categoryLabel: 'Photo & Image',
    workbench: 'photo-studio',
    subMode: 'transform',
    keywords: ['rotate image', 'flip image', 'mirror photo'],
  },
  {
    id: 'image-filters-effects',
    name: 'Image Filters, Round Corners & Watermark',
    description: 'Apply Black & White, Invert, Blur, Brightness, Round Corners, Border Outline, or Text Watermark.',
    category: 'image',
    categoryLabel: 'Photo & Image',
    workbench: 'photo-studio',
    subMode: 'effects',
    keywords: [
      'black and white image',
      'invert image',
      'blur',
      'round corners',
      'add watermark',
      'add text to image',
      'add outline',
      'white background',
    ],
  },
  {
    id: 'combine-images',
    name: 'Combine / Stitch Images',
    description: 'Join multiple images side-by-side horizontally or stacked vertically into one PNG.',
    category: 'image',
    categoryLabel: 'Photo & Image',
    workbench: 'photo-studio',
    subMode: 'combine',
    keywords: ['combine images', 'stitch images', 'merge photos'],
  },
  {
    id: 'palette-extractor-eyedropper',
    name: 'Image Eyedropper & Palette Extractor',
    description: 'Click any pixel to inspect HEX/RGB/HSL and extract dominant color palettes to CSS or GPL.',
    category: 'image',
    categoryLabel: 'Photo & Image',
    workbench: 'photo-studio',
    subMode: 'palette',
    keywords: ['eyedropper', 'palette extractor', 'color picker from image'],
  },
  {
    id: 'image-to-base64',
    name: 'Image to Base64 & Favicon Pack',
    description: 'Encode any image as a Data URI Base64 string or export 16/32/48/180/256px favicon icons.',
    category: 'image',
    categoryLabel: 'Photo & Image',
    workbench: 'photo-studio',
    subMode: 'base64-favicon',
    keywords: ['image to base64', 'favicon generator', 'data uri'],
  },

  // Audio & Video Studio
  {
    id: 'audio-trimmer',
    name: 'Audio Trimmer & Cutter (MP3, WAV, OGG, M4A)',
    description: 'Visualize waveform, set exact start/end times, preview playback, and export trimmed WAV or AIFF.',
    category: 'audio-video',
    categoryLabel: 'Audio & Video',
    workbench: 'audio-video-studio',
    subMode: 'audio-trim',
    keywords: ['audio trimmer', 'cut mp3', 'cut wav', 'cut ogg', 'trim audio', 'audio compressor', 'wav compressor'],
  },
  {
    id: 'audio-converter-waveform',
    name: 'Audio Converter & Waveform PNG',
    description: 'Decode MP3, FLAC, OGG, M4A, or WebM audio into 16-bit PCM WAV, AIFF, or waveform artwork.',
    category: 'audio-video',
    categoryLabel: 'Audio & Video',
    workbench: 'audio-video-studio',
    subMode: 'audio-trim',
    keywords: ['mp3 to wav', 'flac to wav', 'audio converter', 'm4a to wav', 'waveform'],
  },
  {
    id: 'video-frame-audio-extractor',
    name: 'Video Frame Capture & Audio Extractor',
    description: 'Load MP4, WebM, or MOV videos locally to capture crisp PNG/JPG/WEBP frames or extract WAV audio.',
    category: 'audio-video',
    categoryLabel: 'Audio & Video',
    workbench: 'audio-video-studio',
    subMode: 'video-tools',
    keywords: ['video converter', 'video compressor', 'mp4 to gif', 'video to image', 'mp4 to wav', 'extract video frame'],
  },

  // Archives
  {
    id: 'extract-zip',
    name: 'Extract & Inspect ZIP Archive',
    description: 'Open .zip archives in-browser, browse compressed files, and download individual items.',
    category: 'archive',
    categoryLabel: 'Archives',
    workbench: 'archive-inspector',
    subMode: 'extract',
    keywords: ['extract zip', 'unzip', 'archive tools', 'zip extractor'],
  },
  {
    id: 'create-zip-tar',
    name: 'Create ZIP / TAR Bundle',
    description: 'Pack multiple files into a single compressed .zip or POSIX .tar archive.',
    category: 'archive',
    categoryLabel: 'Archives',
    workbench: 'archive-inspector',
    subMode: 'create',
    keywords: ['create zip', 'zip files', 'tar archive', 'compress zip'],
  },

  // Developer Tools
  {
    id: 'code-formatters',
    name: 'JSON / HTML / CSS / JS / SQL / XML / YAML Formatter',
    description: 'Format, validate, or minify JSON, HTML, CSS, JavaScript, SQL, XML, YAML, TOML, and .ENV.',
    category: 'developer',
    categoryLabel: 'Developer',
    workbench: 'dev-tools',
    subMode: 'formatter',
    keywords: [
      'json formatter',
      'json minifier',
      'validate json',
      'html formatter',
      'css formatter',
      'css minifier',
      'js formatter',
      'sql formatter',
      'validate xml',
      'validate yaml',
      'toml formatter',
      'env formatter',
    ],
  },
  {
    id: 'encoders-decoders',
    name: 'Base64, URL, HTML Entity & JWT Decoder',
    description: 'Encode/decode Base64 strings, URLs, HTML entities, and inspect JWT header & payload claims.',
    category: 'developer',
    categoryLabel: 'Developer',
    workbench: 'dev-tools',
    subMode: 'encoders',
    keywords: ['base64 encoder', 'base64 decoder', 'url encoder', 'url decoder', 'html entity', 'jwt decoder'],
  },
  {
    id: 'hash-uuid-password',
    name: 'Hash (SHA-256/512), UUID, ULID & Password Generator',
    description: 'Compute cryptographic SHA hashes & HMACs or generate secure UUIDs, ULIDs, NanoIDs, and passwords.',
    category: 'developer',
    categoryLabel: 'Developer',
    workbench: 'dev-tools',
    subMode: 'security',
    keywords: ['hash generator', 'hmac generator', 'uuid generator', 'ulid generator', 'nanoid', 'password generator'],
  },
  {
    id: 'regex-diff-text',
    name: 'Regex Tester, Text Diff, Case & Word Counter',
    description: 'Test regular expressions, compare text diffs, convert text cases, generate slugs, and count words.',
    category: 'developer',
    categoryLabel: 'Developer',
    workbench: 'dev-tools',
    subMode: 'text-regex',
    keywords: ['regex tester', 'text diff', 'text case converter', 'word counter', 'slug generator', 'markdown toc', 'lorem ipsum'],
  },
  {
    id: 'hex-dump-viewer',
    name: 'Hex Dump Viewer',
    description: 'Inspect raw hexadecimal bytes and ASCII offsets for any dropped binary or text file.',
    category: 'developer',
    categoryLabel: 'Developer',
    workbench: 'dev-tools',
    subMode: 'hex',
    keywords: ['hex dump viewer', 'binary inspector', 'hex viewer'],
  },

  // CSS, Color & SEO Generators
  {
    id: 'qr-code-generator',
    name: 'QR Code Generator (SVG & PNG)',
    description: 'Generate high-resolution scannable QR codes with custom colors and instant SVG/PNG export.',
    category: 'css-seo',
    categoryLabel: 'CSS & SEO',
    workbench: 'css-seo-studio',
    subMode: 'qr',
    keywords: ['qr code generator', 'create qr code'],
  },
  {
    id: 'css-generators',
    name: 'CSS Box Shadow, Gradient, Glassmorphism & Clip-Path',
    description: 'Visual generators for CSS box-shadow, border-radius, gradients, glassmorphism, filters, and clip-path.',
    category: 'css-seo',
    categoryLabel: 'CSS & SEO',
    workbench: 'css-seo-studio',
    subMode: 'css',
    keywords: [
      'box shadow generator',
      'border radius generator',
      'gradient generator',
      'glassmorphism generator',
      'clip path generator',
      'css filter generator',
      'flexbox generator',
      'css grid generator',
    ],
  },
  {
    id: 'color-contrast-converter',
    name: 'Color Converter & WCAG Contrast Checker',
    description: 'Convert HEX, RGB, HSL, check WCAG AA/AAA contrast ratios, and generate Tailwind color shades.',
    category: 'css-seo',
    categoryLabel: 'CSS & SEO',
    workbench: 'css-seo-studio',
    subMode: 'color',
    keywords: ['color converter', 'contrast checker', 'tailwind palette builder', 'random color'],
  },
  {
    id: 'seo-meta-generators',
    name: 'Meta Tag, OpenGraph, Robots.txt & Sitemap Generator',
    description: 'Generate SEO meta tags, Twitter cards, JSON-LD schema, robots.txt, and XML sitemaps.',
    category: 'css-seo',
    categoryLabel: 'CSS & SEO',
    workbench: 'css-seo-studio',
    subMode: 'seo',
    keywords: ['meta tag generator', 'twitter card generator', 'robots txt generator', 'sitemap generator', 'json-ld schema'],
  },

  // Calculators, Unit & Time
  {
    id: 'unit-converter',
    name: 'Unit Converter (Length, Weight, Temp, Data, Speed)',
    description: 'Instant metric and imperial unit conversions across length, mass, temperature, storage, and speed.',
    category: 'calculators',
    categoryLabel: 'Unit & Time',
    workbench: 'calculators',
    subMode: 'units',
    keywords: ['unit converter', 'length', 'weight', 'temperature', 'bytes', 'megabytes'],
  },
  {
    id: 'world-clock-time-converter',
    name: 'World Clock, Timezone & Timestamp Converter',
    description: 'Convert between timezones, Unix timestamps, and ISO-8601 date strings.',
    category: 'calculators',
    categoryLabel: 'Unit & Time',
    workbench: 'calculators',
    subMode: 'time',
    keywords: ['time converter', 'world clock', 'unix timestamp', 'iso 8601'],
  },
  {
    id: 'number-base-roman',
    name: 'Number Base & Roman Numeral Converter',
    description: 'Convert numbers between Binary, Octal, Decimal, Hexadecimal, and Roman numerals.',
    category: 'calculators',
    categoryLabel: 'Unit & Time',
    workbench: 'calculators',
    subMode: 'bases',
    keywords: ['number base converter', 'binary', 'hexadecimal', 'roman numeral converter'],
  },
  {
    id: 'aspect-chmod-cron',
    name: 'Aspect Ratio, Unix Chmod & Cron Generator',
    description: 'Calculate proportional screen dimensions, Unix file permissions (chmod 755), and cron schedules.',
    category: 'calculators',
    categoryLabel: 'Unit & Time',
    workbench: 'calculators',
    subMode: 'dev-calc',
    keywords: ['aspect ratio calculator', 'chmod calculator', 'cron generator'],
  },
];

export function searchTools(query: string): ToolDefinition[] {
  const q = query.trim().toLowerCase();
  if (!q) return ALL_TOOLS;
  const terms = q.split(/\s+/).filter(Boolean);
  return ALL_TOOLS.filter((tool) => {
    const haystack = `${tool.name} ${tool.description} ${tool.categoryLabel} ${tool.keywords.join(' ')}`.toLowerCase();
    return terms.every((t) => haystack.includes(t));
  });
}
