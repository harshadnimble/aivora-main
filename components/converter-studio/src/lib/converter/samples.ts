import { encodeWAV } from './encoders';

export interface SampleSpec {
  id: string;
  filename: string;
  label: string;
  category: string;
  suggestedTarget: string;
  createFile: () => Promise<File>;
}

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#312E81" />
      <stop offset="100%" stop-color="#4F46E5" />
    </linearGradient>
  </defs>
  <rect width="640" height="420" rx="28" fill="url(#bg)" />
  <circle cx="320" cy="210" r="118" fill="none" stroke="#E0E7FF" stroke-width="34" stroke-dasharray="140 28" />
  <circle cx="320" cy="210" r="46" fill="#FFFFFF" />
  <text x="320" y="382" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="600" fill="#E0E7FF">Filee Studio Vector Emblem</text>
</svg>`;

const SAMPLE_JSON = JSON.stringify(
  [
    { format: 'PNG', category: 'Image', engine: 'Canvas2D', localOnly: true, avgTimeMs: 42 },
    { format: 'WEBP', category: 'Image', engine: 'Canvas2D', localOnly: true, avgTimeMs: 58 },
    { format: 'YAML', category: 'Data', engine: 'js-yaml', localOnly: true, avgTimeMs: 8 },
    { format: 'PDF', category: 'Document', engine: 'pdf-lib', localOnly: true, avgTimeMs: 95 },
    { format: 'WAV', category: 'Audio', engine: 'WebAudio', localOnly: true, avgTimeMs: 112 },
  ],
  null,
  2
);

const SAMPLE_SRT = `1
00:00:00,500 --> 00:00:03,200
Drag any file into the radial donut menu.

2
00:00:03,400 --> 00:00:06,800
Only compatible output formats appear around your cursor.

3
00:00:07,000 --> 00:00:10,500
Every byte is converted locally inside your browser.
`;

const SAMPLE_MD = `# Filee Web Release Notes

Filee Web brings Filee's signature cursor-first donut workflow directly to your browser.

## Highlights

- Zero server uploads: all media, data, and document conversions run locally.
- Smart format filtering: the donut wheel adapts automatically to each dropped file type.
- Batch ZIP packaging: convert multiple assets at once and export a single bundle.
`;

const SAMPLE_GPL = `GIMP Palette
Name: Nordic Studio
Columns: 4
#
 15  23  42\tMidnight Slate
 79  70 229\tStudio Indigo
 22 163  74\tSignal Green
217 119   6\tAmber Ochre
248 250 252\tCanvas Alabaster
`;

async function createSampleWav(): Promise<File> {
  const sampleRate = 22050;
  const duration = 1.2;
  const length = Math.floor(sampleRate * duration);
  const offline = new OfflineAudioContext(1, length, sampleRate);
  const buffer = offline.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  const freqs = [523.25, 659.25, 783.99];
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const env = Math.exp(-t * 3.2);
    const sig = freqs.reduce((acc, f) => acc + Math.sin(2 * Math.PI * f * t), 0) / freqs.length;
    data[i] = sig * env * 0.65;
  }
  const wavBytes = encodeWAV(buffer);
  return new File([wavBytes.buffer as ArrayBuffer], 'studio-chime.wav', { type: 'audio/wav' });
}

export const SAMPLE_SPECS: SampleSpec[] = [
  {
    id: 'svg',
    filename: 'emblem-mark.svg',
    label: 'Vector SVG',
    category: 'Image',
    suggestedTarget: 'png',
    createFile: async () => new File([SAMPLE_SVG], 'emblem-mark.svg', { type: 'image/svg+xml' }),
  },
  {
    id: 'json',
    filename: 'formats-dataset.json',
    label: 'Dataset JSON',
    category: 'Data',
    suggestedTarget: 'csv',
    createFile: async () => new File([SAMPLE_JSON], 'formats-dataset.json', { type: 'application/json' }),
  },
  {
    id: 'srt',
    filename: 'intro-captions.srt',
    label: 'Subtitles SRT',
    category: 'Subtitle',
    suggestedTarget: 'vtt',
    createFile: async () => new File([SAMPLE_SRT], 'intro-captions.srt', { type: 'application/x-subrip' }),
  },
  {
    id: 'md',
    filename: 'release-notes.md',
    label: 'Markdown MD',
    category: 'Document',
    suggestedTarget: 'pdf',
    createFile: async () => new File([SAMPLE_MD], 'release-notes.md', { type: 'text/markdown' }),
  },
  {
    id: 'gpl',
    filename: 'nordic-studio.gpl',
    label: 'Palette GPL',
    category: 'Palette',
    suggestedTarget: 'css',
    createFile: async () => new File([SAMPLE_GPL], 'nordic-studio.gpl', { type: 'text/plain' }),
  },
  {
    id: 'wav',
    filename: 'studio-chime.wav',
    label: 'Audio WAV',
    category: 'Audio',
    suggestedTarget: 'png',
    createFile: createSampleWav,
  },
];
