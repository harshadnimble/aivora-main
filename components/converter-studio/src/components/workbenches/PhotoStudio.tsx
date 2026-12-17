import React, { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import { Upload, Download, RotateCw, FlipHorizontal, FlipVertical, Copy, Check } from 'lucide-react';
import { encodeICO } from '../../lib/converter/encoders';
import { formatBytes } from '../../lib/converter/types';

export type PhotoMode =
  | 'crop'
  | 'resize'
  | 'transform'
  | 'effects'
  | 'combine'
  | 'palette'
  | 'base64-favicon';

interface PhotoStudioProps {
  initialMode?: PhotoMode;
}

const MODES: { id: PhotoMode; label: string }[] = [
  { id: 'crop', label: 'Crop & Circle' },
  { id: 'resize', label: 'Resize' },
  { id: 'transform', label: 'Rotate & Flip' },
  { id: 'effects', label: 'Filters & Watermark' },
  { id: 'combine', label: 'Combine Images' },
  { id: 'palette', label: 'Eyedropper & Palette' },
  { id: 'base64-favicon', label: 'Base64 & Favicon' },
];

export const PhotoStudio: React.FC<PhotoStudioProps> = ({ initialMode = 'crop' }) => {
  const [mode, setMode] = useState<PhotoMode>(initialMode);
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | null>(null);
  const [fileName, setFileName] = useState('photo.png');
  const [extraImages, setExtraImages] = useState<HTMLImageElement[]>([]);
  const [combineDir, setCombineDir] = useState<'horizontal' | 'vertical'>('horizontal');

  // Crop state (% from edges)
  const [cropPreset, setCropPreset] = useState<'free' | 'square' | 'circle' | '16:9'>('free');
  const [cropX, setCropX] = useState(0);
  const [cropY, setCropY] = useState(0);
  const [cropW, setCropW] = useState(100);
  const [cropH, setCropH] = useState(100);

  // Resize state
  const [resizeW, setResizeW] = useState(800);
  const [resizeH, setResizeH] = useState(600);
  const [lockAspect, setLockAspect] = useState(true);

  // Transform state
  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);

  // Effects state
  const [grayscale, setGrayscale] = useState(false);
  const [invert, setInvert] = useState(false);
  const [blurPx, setBlurPx] = useState(0);
  const [brightness, setBrightness] = useState(100);
  const [roundRadius, setRoundRadius] = useState(0);
  const [borderWidth, setBorderWidth] = useState(0);
  const [borderColor, setBorderColor] = useState('#4F46E5');
  const [watermark, setWatermark] = useState('');

  // Palette & Eyedropper
  const [pickedHex, setPickedHex] = useState<string>('#4F46E5');
  const [extractedColors, setExtractedColors] = useState<string[]>([]);

  // Output format & Base64
  const [outFormat, setOutFormat] = useState<'png' | 'jpg' | 'webp'>('png');
  const [base64Uri, setBase64Uri] = useState('');
  const [copied, setCopied] = useState(false);
  const [resultInfo, setResultInfo] = useState<{ size: number; w: number; h: number } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const loadSampleImage = () => {
    const c = document.createElement('canvas');
    c.width = 960;
    c.height = 640;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 960, 640);
    grad.addColorStop(0, '#1E1B4B');
    grad.addColorStop(0.55, '#4F46E5');
    grad.addColorStop(1, '#0EA5E9');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 960, 640);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(700, 220, 160, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText('Filee Photo Studio', 72, 300);
    ctx.font = '24px sans-serif';
    ctx.fillStyle = '#E0E7FF';
    ctx.fillText('Crop, resize, apply filters, extract palettes, and build favicons.', 72, 355);

    const img = new Image();
    img.onload = () => {
      setSourceImg(img);
      setFileName('sample-studio.png');
      setResizeW(img.naturalWidth);
      setResizeH(img.naturalHeight);
    };
    img.src = c.toDataURL('image/png');
  };

  const handleFileUpload = (files: File[]) => {
    if (files.length === 0) return;
    if (mode === 'combine') {
      Promise.all(
        files.map(
          (f) =>
            new Promise<HTMLImageElement>((resolve) => {
              const url = URL.createObjectURL(f);
              const img = new Image();
              img.onload = () => {
                URL.revokeObjectURL(url);
                resolve(img);
              };
              img.src = url;
            })
        )
      ).then((imgs) => {
        setExtraImages((prev) => [...prev, ...imgs]);
        if (!sourceImg && imgs[0]) setSourceImg(imgs[0]);
      });
      return;
    }

    const file = files[0];
    setFileName(file.name);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      setSourceImg(img);
      setResizeW(img.naturalWidth);
      setResizeH(img.naturalHeight);
    };
    img.src = url;
  };

  // Render live canvas preview
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !sourceImg) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (mode === 'combine' && extraImages.length > 0) {
      const list = extraImages;
      const totalW =
        combineDir === 'horizontal'
          ? list.reduce((a, im) => a + im.naturalWidth, 0)
          : Math.max(...list.map((im) => im.naturalWidth));
      const totalH =
        combineDir === 'vertical'
          ? list.reduce((a, im) => a + im.naturalHeight, 0)
          : Math.max(...list.map((im) => im.naturalHeight));
      canvas.width = totalW;
      canvas.height = totalH;
      ctx.clearRect(0, 0, totalW, totalH);
      let offset = 0;
      for (const im of list) {
        if (combineDir === 'horizontal') {
          ctx.drawImage(im, offset, 0);
          offset += im.naturalWidth;
        } else {
          ctx.drawImage(im, 0, offset);
          offset += im.naturalHeight;
        }
      }
      setResultInfo({ size: 0, w: totalW, h: totalH });
      return;
    }

    const natW = sourceImg.naturalWidth;
    const natH = sourceImg.naturalHeight;

    let sx = 0;
    let sy = 0;
    let sw = natW;
    let sh = natH;

    if (mode === 'crop') {
      sx = Math.round((cropX / 100) * natW);
      sy = Math.round((cropY / 100) * natH);
      sw = Math.max(1, Math.round((cropW / 100) * natW));
      sh = Math.max(1, Math.round((cropH / 100) * natH));
      if (cropPreset === 'square' || cropPreset === 'circle') {
        const side = Math.min(sw, sh);
        sw = side;
        sh = side;
      } else if (cropPreset === '16:9') {
        sh = Math.min(sh, Math.round((sw * 9) / 16));
      }
    }

    let outW = mode === 'resize' ? Math.max(1, resizeW) : sw;
    let outH = mode === 'resize' ? Math.max(1, resizeH) : sh;

    if (mode === 'transform' && (rotation === 90 || rotation === 270)) {
      outW = sh;
      outH = sw;
    }

    canvas.width = outW;
    canvas.height = outH;
    ctx.clearRect(0, 0, outW, outH);
    ctx.save();

    if (mode === 'crop' && cropPreset === 'circle') {
      ctx.beginPath();
      ctx.arc(outW / 2, outH / 2, Math.min(outW, outH) / 2, 0, Math.PI * 2);
      ctx.clip();
    }

    if (mode === 'effects' && roundRadius > 0) {
      const r = Math.min(roundRadius * 2, Math.min(outW, outH) / 2);
      ctx.beginPath();
      ctx.roundRect(0, 0, outW, outH, r);
      ctx.clip();
    }

    if (mode === 'effects') {
      const parts: string[] = [];
      if (grayscale) parts.push('grayscale(100%)');
      if (invert) parts.push('invert(100%)');
      if (blurPx > 0) parts.push(`blur(${blurPx}px)`);
      if (brightness !== 100) parts.push(`brightness(${brightness}%)`);
      ctx.filter = parts.length > 0 ? parts.join(' ') : 'none';
    }

    if (mode === 'transform') {
      ctx.translate(outW / 2, outH / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      ctx.drawImage(sourceImg, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
    } else {
      ctx.drawImage(sourceImg, sx, sy, sw, sh, 0, 0, outW, outH);
    }

    ctx.restore();

    if (mode === 'effects' && borderWidth > 0) {
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = borderWidth * 2;
      ctx.strokeRect(0, 0, outW, outH);
    }

    if (mode === 'effects' && watermark.trim()) {
      ctx.save();
      ctx.font = `600 ${Math.max(18, Math.round(outW * 0.045))}px sans-serif`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.textAlign = 'right';
      ctx.fillText(watermark, outW - 28, outH - 28);
      ctx.restore();
    }

    if (mode === 'base64-favicon') {
      setBase64Uri(canvas.toDataURL('image/png'));
    }

    if (mode === 'palette') {
      // Sample quantized colors from canvas
      const sampleData = ctx.getImageData(0, 0, outW, outH).data;
      const buckets = new Map<string, number>();
      const step = Math.max(4, Math.floor((sampleData.length / 4) / 2500)) * 4;
      for (let i = 0; i < sampleData.length; i += step) {
        if (sampleData[i + 3] < 128) continue;
        const r = Math.round(sampleData[i] / 24) * 24;
        const g = Math.round(sampleData[i + 1] / 24) * 24;
        const b = Math.round(sampleData[i + 2] / 24) * 24;
        const hex = `#${[r, g, b].map((v) => Math.min(255, v).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
        buckets.set(hex, (buckets.get(hex) || 0) + 1);
      }
      const top = Array.from(buckets.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([hex]) => hex);
      setExtractedColors(top);
    }

    setResultInfo({ size: 0, w: outW, h: outH });
  }, [
    sourceImg,
    extraImages,
    combineDir,
    mode,
    cropPreset,
    cropX,
    cropY,
    cropW,
    cropH,
    resizeW,
    resizeH,
    rotation,
    flipH,
    flipV,
    grayscale,
    invert,
    blurPx,
    brightness,
    roundRadius,
    borderWidth,
    borderColor,
    watermark,
  ]);

  const downloadCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const mime = outFormat === 'jpg' ? 'image/jpeg' : outFormat === 'webp' ? 'image/webp' : 'image/png';
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const base = fileName.replace(/\.[^.]+$/, '');
        a.download = `${base}-${mode}.${outFormat}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setResultInfo((prev) => (prev ? { ...prev, size: blob.size } : null));
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      mime,
      0.92
    );
  };

  const downloadFaviconBundle = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const zip = new JSZip();
    const sizes = [16, 32, 48, 180, 256];
    for (const s of sizes) {
      const c = document.createElement('canvas');
      c.width = s;
      c.height = s;
      const cx = c.getContext('2d')!;
      cx.drawImage(canvas, 0, 0, s, s);
      const blob = await new Promise<Blob>((res) => c.toBlob((b) => res(b!), 'image/png'));
      const bytes = new Uint8Array(await blob.arrayBuffer());
      zip.file(`favicon-${s}x${s}.png`, bytes);
      if (s === 64 || s === 48) {
        zip.file('favicon.ico', encodeICO(bytes, s, s));
      }
    }
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'favicon-pack.zip';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (mode !== 'palette' || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * canvas.width);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * canvas.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const [r, g, b] = ctx.getImageData(x, y, 1, 1).data;
    const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
    setPickedHex(hex);
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-x-auto max-w-full">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                mode === m.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap">
            <Upload className="w-3.5 h-3.5" />
            <span>{mode === 'combine' ? 'Add Images' : 'Upload Image'}</span>
            <input
              type="file"
              accept="image/*"
              multiple={mode === 'combine'}
              className="hidden"
              onChange={(e) => {
                handleFileUpload(Array.from(e.target.files || []));
                e.target.value = '';
              }}
            />
          </label>
          <button
            type="button"
            onClick={loadSampleImage}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            Load Sample
          </button>
        </div>
      </div>

      {!sourceImg ? (
        <div className="p-10 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Upload an image or load the sample to crop, resize, filter, combine, or extract palettes.
          </p>
          <button
            type="button"
            onClick={loadSampleImage}
            className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium cursor-pointer"
          >
            Open Sample Photo
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Canvas Preview */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 flex flex-col items-center justify-center min-h-[300px]">
            <canvas
              ref={canvasRef}
              onClick={handleCanvasClick}
              className={`max-w-full max-h-[360px] rounded-lg border border-slate-200 dark:border-slate-800 object-contain ${
                mode === 'palette' ? 'cursor-crosshair' : ''
              }`}
            />
            {resultInfo && (
              <div className="mt-3 text-xs font-mono text-slate-500 tabular-nums">
                {resultInfo.w} × {resultInfo.h} px
                {resultInfo.size > 0 ? ` · ${formatBytes(resultInfo.size)}` : ''}
              </div>
            )}
          </div>

          {/* Controls Panel */}
          <div className="lg:col-span-5 space-y-4">
            {mode === 'crop' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {(['free', 'square', 'circle', '16:9'] as const).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCropPreset(preset)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border capitalize cursor-pointer ${
                        cropPreset === preset
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {preset === 'circle' ? 'Circle Mask' : preset}
                    </button>
                  ))}
                </div>
                {[
                  { label: 'Offset X (%)', val: cropX, set: setCropX, max: 80 },
                  { label: 'Offset Y (%)', val: cropY, set: setCropY, max: 80 },
                  { label: 'Width (%)', val: cropW, set: setCropW, max: 100 },
                  { label: 'Height (%)', val: cropH, set: setCropH, max: 100 },
                ].map((ctrl) => (
                  <label key={ctrl.label} className="block space-y-1">
                    <span className="flex justify-between text-xs text-slate-600 dark:text-slate-400">
                      <span>{ctrl.label}</span>
                      <span className="font-mono tabular-nums">{ctrl.val}%</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={ctrl.max}
                      value={ctrl.val}
                      onChange={(e) => ctrl.set(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                  </label>
                ))}
              </div>
            )}

            {mode === 'resize' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1 block">
                    <span className="text-xs font-medium">Width (px)</span>
                    <input
                      type="number"
                      value={resizeW}
                      onChange={(e) => {
                        const w = Math.max(1, Number(e.target.value));
                        setResizeW(w);
                        if (lockAspect && sourceImg) {
                          setResizeH(Math.max(1, Math.round((w * sourceImg.naturalHeight) / sourceImg.naturalWidth)));
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-xs font-medium">Height (px)</span>
                    <input
                      type="number"
                      value={resizeH}
                      onChange={(e) => {
                        const h = Math.max(1, Number(e.target.value));
                        setResizeH(h);
                        if (lockAspect && sourceImg) {
                          setResizeW(Math.max(1, Math.round((h * sourceImg.naturalWidth) / sourceImg.naturalHeight)));
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                    />
                  </label>
                </div>
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                  <input type="checkbox" checked={lockAspect} onChange={(e) => setLockAspect(e.target.checked)} />
                  <span>Lock aspect ratio</span>
                </label>
              </div>
            )}

            {mode === 'transform' && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setRotation((r) => (((r + 90) % 360) as 0 | 90 | 180 | 270))}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Rotate 90° ({rotation}°)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFlipH((f) => !f)}
                  className={`px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                    flipH ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <FlipHorizontal className="w-3.5 h-3.5" />
                  <span>Flip Horizontal</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFlipV((f) => !f)}
                  className={`px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                    flipV ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <FlipVertical className="w-3.5 h-3.5" />
                  <span>Flip Vertical</span>
                </button>
              </div>
            )}

            {mode === 'effects' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-3">
                  <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                    <input type="checkbox" checked={grayscale} onChange={(e) => setGrayscale(e.target.checked)} />
                    <span>Black & White</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                    <input type="checkbox" checked={invert} onChange={(e) => setInvert(e.target.checked)} />
                    <span>Invert Colors</span>
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="flex justify-between text-xs"><span>Blur</span><span className="font-mono">{blurPx}px</span></span>
                  <input type="range" min={0} max={20} value={blurPx} onChange={(e) => setBlurPx(Number(e.target.value))} className="w-full accent-indigo-600" />
                </label>
                <label className="block space-y-1">
                  <span className="flex justify-between text-xs"><span>Brightness</span><span className="font-mono">{brightness}%</span></span>
                  <input type="range" min={40} max={180} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full accent-indigo-600" />
                </label>
                <label className="block space-y-1">
                  <span className="flex justify-between text-xs"><span>Round Corners</span><span className="font-mono">{roundRadius}px</span></span>
                  <input type="range" min={0} max={120} value={roundRadius} onChange={(e) => setRoundRadius(Number(e.target.value))} className="w-full accent-indigo-600" />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs">Outline (px)</span>
                    <input type="number" min={0} max={60} value={borderWidth} onChange={(e) => setBorderWidth(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono" />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs">Outline Color</span>
                    <input type="color" value={borderColor} onChange={(e) => setBorderColor(e.target.value)} className="w-full h-8 rounded-lg cursor-pointer" />
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="text-xs">Watermark Text</span>
                  <input type="text" value={watermark} onChange={(e) => setWatermark(e.target.value)} placeholder="© Your Brand" className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
                </label>
              </div>
            )}

            {mode === 'combine' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Loaded {extraImages.length} image(s). Upload multiple images together using "Add Images".
                </p>
                <div className="flex gap-2">
                  {(['horizontal', 'vertical'] as const).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      onClick={() => setCombineDir(dir)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border capitalize cursor-pointer ${
                        combineDir === dir ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {dir}
                    </button>
                  ))}
                  {extraImages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setExtraImages([])}
                      className="px-3 py-1.5 rounded-lg text-xs text-red-600 cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
            )}

            {mode === 'palette' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Click anywhere on the image to sample a pixel color.
                </p>
                <div className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="w-8 h-8 rounded-lg border border-slate-200" style={{ backgroundColor: pickedHex }} />
                  <span className="font-mono text-sm font-semibold">{pickedHex}</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {extractedColors.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => {
                        setPickedHex(hex);
                        void navigator.clipboard.writeText(hex);
                      }}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-left cursor-pointer"
                    >
                      <div className="w-full h-6 rounded mb-1" style={{ backgroundColor: hex }} />
                      <div className="font-mono text-[10px] truncate">{hex}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mode === 'base64-favicon' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">Data URI (Base64)</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(base64Uri);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy URI'}</span>
                  </button>
                </div>
                <textarea
                  readOnly
                  rows={4}
                  value={base64Uri}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-[11px]"
                />
                <button
                  type="button"
                  onClick={downloadFaviconBundle}
                  className="w-full px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium cursor-pointer"
                >
                  Download Multi-Size Favicon Pack (.zip + .ico)
                </button>
              </div>
            )}

            {/* Export bar */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <select
                value={outFormat}
                onChange={(e) => setOutFormat(e.target.value as 'png' | 'jpg' | 'webp')}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
              >
                <option value="png">PNG</option>
                <option value="jpg">JPG</option>
                <option value="webp">WEBP</option>
              </select>
              <button
                type="button"
                onClick={downloadCanvas}
                className="flex-1 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Image</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
