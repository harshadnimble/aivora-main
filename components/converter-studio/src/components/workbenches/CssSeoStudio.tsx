import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, Download } from 'lucide-react';

export type CssSeoMode = 'qr' | 'css' | 'color' | 'seo';

interface CssSeoStudioProps {
  initialMode?: CssSeoMode;
}

const MODES: { id: CssSeoMode; label: string }[] = [
  { id: 'qr', label: 'QR Code Generator' },
  { id: 'css', label: 'CSS Generators' },
  { id: 'color', label: 'Color & WCAG Contrast' },
  { id: 'seo', label: 'SEO Meta / Robots / Sitemap' },
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function rgbToHsl(r: number, g: number, b: number): string {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h /= 6;
  }
  return `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
}

export const CssSeoStudio: React.FC<CssSeoStudioProps> = ({ initialMode = 'qr' }) => {
  const [mode, setMode] = useState<CssSeoMode>(initialMode);
  const [copied, setCopied] = useState(false);

  // QR state
  const [qrText, setQrText] = useState('https://github.com/KnifeLemon/Filee');
  const [qrFg, setQrFg] = useState('#0F172A');
  const [qrBg, setQrBg] = useState('#FFFFFF');
  const [qrPngUrl, setQrPngUrl] = useState('');
  const [qrSvg, setQrSvg] = useState('');

  // CSS state
  const [cssTool, setCssTool] = useState<'shadow' | 'gradient' | 'radius' | 'glass' | 'clip'>('shadow');
  const [shadowX, setShadowX] = useState(0);
  const [shadowY, setShadowY] = useState(14);
  const [shadowBlur, setShadowBlur] = useState(32);
  const [shadowOpacity, setShadowOpacity] = useState(18);
  const [gradStart, setGradStart] = useState('#4F46E5');
  const [gradEnd, setGradEnd] = useState('#0EA5E9');
  const [gradAngle, setGradAngle] = useState(135);
  const [radiusPx, setRadiusPx] = useState(20);
  const [glassBlur, setGlassBlur] = useState(14);
  const [clipShape, setClipShape] = useState<'hexagon' | 'diamond' | 'message' | 'diagonal'>('hexagon');

  // Color & Contrast state
  const [fgColor, setFgColor] = useState('#0F172A');
  const [bgColor, setBgColor] = useState('#F8FAFC');

  // SEO state
  const [seoKind, setSeoKind] = useState<'meta' | 'robots' | 'sitemap'>('meta');
  const [siteTitle, setSiteTitle] = useState('My Website — Online File Converter');
  const [siteDesc, setSiteDesc] = useState('Convert images, PDFs, data, and audio files locally in your browser.');
  const [siteUrl, setSiteUrl] = useState('https://example.com');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (!qrText.trim()) return;
    void QRCode.toDataURL(qrText, {
      width: 512,
      margin: 2,
      color: { dark: qrFg, light: qrBg },
    }).then(setQrPngUrl);
    void QRCode.toString(qrText, {
      type: 'svg',
      margin: 2,
      color: { dark: qrFg, light: qrBg },
    }).then(setQrSvg);
  }, [qrText, qrFg, qrBg]);

  const copyStr = async (s: string) => {
    await navigator.clipboard.writeText(s);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const cssSnippet = useMemo(() => {
    if (cssTool === 'shadow') {
      return `box-shadow: ${shadowX}px ${shadowY}px ${shadowBlur}px rgba(15, 23, 42, ${(shadowOpacity / 100).toFixed(2)});`;
    }
    if (cssTool === 'gradient') {
      return `background: linear-gradient(${gradAngle}deg, ${gradStart}, ${gradEnd});`;
    }
    if (cssTool === 'radius') {
      return `border-radius: ${radiusPx}px;`;
    }
    if (cssTool === 'glass') {
      return `background: rgba(255, 255, 255, 0.22);\nbackdrop-filter: blur(${glassBlur}px);\nborder: 1px solid rgba(255, 255, 255, 0.35);`;
    }
    const map: Record<typeof clipShape, string> = {
      hexagon: 'polygon(25% 5%, 75% 5%, 100% 50%, 75% 95%, 25% 95%, 0% 50%)',
      diamond: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
      message: 'polygon(0% 0%, 100% 0%, 100% 75%, 75% 75%, 75% 100%, 50% 75%, 0% 75%)',
      diagonal: 'polygon(0 0, 100% 10%, 100% 100%, 0 90%)',
    };
    return `clip-path: ${map[clipShape]};`;
  }, [cssTool, shadowX, shadowY, shadowBlur, shadowOpacity, gradStart, gradEnd, gradAngle, radiusPx, glassBlur, clipShape]);

  const contrastRatio = useMemo(() => {
    const [r1, g1, b1] = hexToRgb(fgColor);
    const [r2, g2, b2] = hexToRgb(bgColor);
    const l1 = relativeLuminance(r1, g1, b1);
    const l2 = relativeLuminance(r2, g2, b2);
    const bright = Math.max(l1, l2);
    const dark = Math.min(l1, l2);
    return (bright + 0.05) / (dark + 0.05);
  }, [fgColor, bgColor]);

  const seoOutput = useMemo(() => {
    if (seoKind === 'robots') {
      return `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl.replace(/\/$/, '')}/sitemap.xml`;
    }
    if (seoKind === 'sitemap') {
      const base = siteUrl.replace(/\/$/, '');
      const today = new Date().toISOString().slice(0, 10);
      return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${base}/</loc>\n    <lastmod>${today}</lastmod>\n    <priority>1.0</priority>\n  </url>\n</urlset>`;
    }
    return `<title>${siteTitle}</title>\n<meta name="description" content="${siteDesc}" />\n<meta property="og:title" content="${siteTitle}" />\n<meta property="og:description" content="${siteDesc}" />\n<meta property="og:url" content="${siteUrl}" />\n<meta property="og:type" content="website" />\n<meta name="twitter:card" content="summary_large_image" />`;
  }, [seoKind, siteTitle, siteDesc, siteUrl]);

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-x-auto w-fit max-w-full">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              mode === m.id ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {mode === 'qr' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-7 space-y-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium">URL or Text Content</span>
              <input
                type="text"
                value={qrText}
                onChange={(e) => setQrText(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </label>
            <div className="grid grid-cols-2 gap-4">
              <label className="space-y-1 block">
                <span className="text-xs font-medium">Foreground</span>
                <input type="color" value={qrFg} onChange={(e) => setQrFg(e.target.value)} className="w-full h-9 rounded-lg cursor-pointer" />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs font-medium">Background</span>
                <input type="color" value={qrBg} onChange={(e) => setQrBg(e.target.value)} className="w-full h-9 rounded-lg cursor-pointer" />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              {qrPngUrl && (
                <a
                  href={qrPngUrl}
                  download="qr-code.png"
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PNG</span>
                </a>
              )}
              {qrSvg && (
                <button
                  type="button"
                  onClick={() => {
                    const blob = new Blob([qrSvg], { type: 'image/svg+xml' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'qr-code.svg';
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                >
                  Download SVG
                </button>
              )}
            </div>
          </div>

          <div className="md:col-span-5 flex items-center justify-center p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
            {qrPngUrl && (
              <img
                src={qrPngUrl}
                alt="Generated QR code"
                referrerPolicy="no-referrer"
                className="w-48 h-48 rounded-lg border border-slate-200 dark:border-slate-800"
              />
            )}
          </div>
        </div>
      )}

      {mode === 'css' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {([
              { id: 'shadow', label: 'Box Shadow' },
              { id: 'gradient', label: 'Gradient' },
              { id: 'radius', label: 'Border Radius' },
              { id: 'glass', label: 'Glassmorphism' },
              { id: 'clip', label: 'Clip-Path' },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCssTool(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                  cssTool === t.id ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300' : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 flex items-center justify-center min-h-[220px]"
              style={cssTool === 'glass' ? { background: `linear-gradient(135deg, ${gradStart}, ${gradEnd})` } : undefined}
            >
              <div
                className="w-40 h-28 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-xs font-medium text-slate-700 dark:text-slate-200"
                style={{
                  boxShadow:
                    cssTool === 'shadow'
                      ? `${shadowX}px ${shadowY}px ${shadowBlur}px rgba(15,23,42,${shadowOpacity / 100})`
                      : undefined,
                  background:
                    cssTool === 'gradient'
                      ? `linear-gradient(${gradAngle}deg, ${gradStart}, ${gradEnd})`
                      : cssTool === 'glass'
                      ? 'rgba(255,255,255,0.22)'
                      : undefined,
                  backdropFilter: cssTool === 'glass' ? `blur(${glassBlur}px)` : undefined,
                  borderRadius: cssTool === 'radius' ? `${radiusPx}px` : '14px',
                  clipPath:
                    cssTool === 'clip'
                      ? cssSnippet.replace('clip-path: ', '').replace(';', '')
                      : undefined,
                }}
              >
                Preview
              </div>
            </div>

            <div className="space-y-4">
              {cssTool === 'shadow' && (
                <div className="space-y-2">
                  <label className="block text-xs">Offset X ({shadowX}px)<input type="range" min={-40} max={40} value={shadowX} onChange={(e) => setShadowX(Number(e.target.value))} className="w-full accent-indigo-600" /></label>
                  <label className="block text-xs">Offset Y ({shadowY}px)<input type="range" min={-40} max={40} value={shadowY} onChange={(e) => setShadowY(Number(e.target.value))} className="w-full accent-indigo-600" /></label>
                  <label className="block text-xs">Blur ({shadowBlur}px)<input type="range" min={0} max={80} value={shadowBlur} onChange={(e) => setShadowBlur(Number(e.target.value))} className="w-full accent-indigo-600" /></label>
                  <label className="block text-xs">Opacity ({shadowOpacity}%)<input type="range" min={5} max={70} value={shadowOpacity} onChange={(e) => setShadowOpacity(Number(e.target.value))} className="w-full accent-indigo-600" /></label>
                </div>
              )}
              {cssTool === 'gradient' && (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-3">
                    <input type="color" value={gradStart} onChange={(e) => setGradStart(e.target.value)} className="w-full h-9 rounded-lg" />
                    <input type="color" value={gradEnd} onChange={(e) => setGradEnd(e.target.value)} className="w-full h-9 rounded-lg" />
                  </div>
                  <label className="block text-xs">Angle ({gradAngle}°)<input type="range" min={0} max={360} value={gradAngle} onChange={(e) => setGradAngle(Number(e.target.value))} className="w-full accent-indigo-600" /></label>
                </div>
              )}
              {cssTool === 'radius' && (
                <label className="block text-xs">Radius ({radiusPx}px)<input type="range" min={0} max={64} value={radiusPx} onChange={(e) => setRadiusPx(Number(e.target.value))} className="w-full accent-indigo-600" /></label>
              )}
              {cssTool === 'glass' && (
                <label className="block text-xs">Backdrop Blur ({glassBlur}px)<input type="range" min={2} max={32} value={glassBlur} onChange={(e) => setGlassBlur(Number(e.target.value))} className="w-full accent-indigo-600" /></label>
              )}
              {cssTool === 'clip' && (
                <div className="flex flex-wrap gap-2">
                  {(['hexagon', 'diamond', 'message', 'diagonal'] as const).map((s) => (
                    <button key={s} type="button" onClick={() => setClipShape(s)} className={`px-3 py-1.5 rounded-lg text-xs border capitalize cursor-pointer ${clipShape === s ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-200 dark:border-slate-700'}`}>{s}</button>
                  ))}
                </div>
              )}

              <div className="relative">
                <pre className="p-3.5 rounded-xl bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto">
                  {cssSnippet}
                </pre>
                <button
                  type="button"
                  onClick={() => copyStr(cssSnippet)}
                  className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-slate-800 text-slate-200 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {mode === 'color' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <label className="space-y-1 block">
                <span className="text-xs font-medium">Text / Foreground</span>
                <input type="color" value={fgColor} onChange={(e) => setFgColor(e.target.value)} className="w-full h-10 rounded-lg cursor-pointer" />
                <span className="font-mono text-xs text-slate-500 block">{fgColor.toUpperCase()} · {rgbToHsl(...hexToRgb(fgColor))}</span>
              </label>
              <label className="space-y-1 block">
                <span className="text-xs font-medium">Background</span>
                <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="w-full h-10 rounded-lg cursor-pointer" />
                <span className="font-mono text-xs text-slate-500 block">{bgColor.toUpperCase()} · rgb({hexToRgb(bgColor).join(', ')})</span>
              </label>
            </div>
            <div className="text-sm font-mono tabular-nums">
              Contrast Ratio: <span className="font-bold">{contrastRatio.toFixed(2)}:1</span> ·{' '}
              <span className={contrastRatio >= 4.5 ? 'text-emerald-600' : 'text-red-600'}>
                WCAG AA {contrastRatio >= 4.5 ? 'Pass' : 'Fail'}
              </span>{' '}
              ·{' '}
              <span className={contrastRatio >= 7 ? 'text-emerald-600' : 'text-amber-600'}>
                AAA {contrastRatio >= 7 ? 'Pass' : 'Large Only'}
              </span>
            </div>
          </div>

          <div
            className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2"
            style={{ backgroundColor: bgColor, color: fgColor }}
          >
            <div className="text-xl font-semibold">Readable Typography Sample</div>
            <p className="text-sm opacity-90">
              Ensure body copy meets at least 4.5:1 contrast for accessibility compliance across light and dark interfaces.
            </p>
          </div>
        </div>
      )}

      {mode === 'seo' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            {([
              { id: 'meta', label: 'Meta + OpenGraph' },
              { id: 'robots', label: 'robots.txt' },
              { id: 'sitemap', label: 'sitemap.xml' },
            ] as const).map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setSeoKind(k.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                  seoKind === k.id ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300' : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input type="text" value={siteTitle} onChange={(e) => setSiteTitle(e.target.value)} placeholder="Page title" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs" />
            <input type="text" value={siteUrl} onChange={(e) => setSiteUrl(e.target.value)} placeholder="https://..." className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-mono" />
            <input type="text" value={siteDesc} onChange={(e) => setSiteDesc(e.target.value)} placeholder="Description" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs" />
          </div>
          <div className="relative">
            <pre className="p-4 rounded-xl bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
              {seoOutput}
            </pre>
            <button
              type="button"
              onClick={() => copyStr(seoOutput)}
              className="absolute top-3 right-3 p-1.5 rounded-lg bg-slate-800 text-slate-200 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
