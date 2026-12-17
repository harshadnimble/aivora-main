import React, { useEffect, useRef, useState } from 'react';
import { Eraser, PenTool, Type, Upload, X } from 'lucide-react';
import type { SavedSignature } from '../../types/pdf';

interface SignatureModalProps {
  onClose: () => void;
  onSaveSignature: (sig: SavedSignature) => void;
}

const INK_COLORS = [
  { label: 'Black', hex: '#111827' },
  { label: 'Navy Blue', hex: '#1E3A8A' },
  { label: 'Crimson', hex: '#E1251B' },
];

export const SignatureModal: React.FC<SignatureModalProps> = ({
  onClose,
  onSaveSignature,
}) => {
  const [tab, setTab] = useState<'draw' | 'type' | 'upload'>('draw');
  const [kind, setKind] = useState<'signature' | 'initials'>('signature');
  const [inkColor, setInkColor] = useState('#111827');
  const [typedText, setTypedText] = useState('Alex Morgan');
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const clearCanvas = () => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx?.clearRect(0, 0, c.width, c.height);
  };

  useEffect(() => {
    clearCanvas();
  }, [kind]);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const p = getPos(e);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const p = getPos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setUploadedUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleApply = () => {
    let dataUrl = '';
    if (tab === 'draw') {
      if (!canvasRef.current) return;
      dataUrl = canvasRef.current.toDataURL('image/png');
    } else if (tab === 'type') {
      const c = document.createElement('canvas');
      c.width = kind === 'initials' ? 260 : 520;
      c.height = 160;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = inkColor;
      ctx.font = `700 ${kind === 'initials' ? 76 : 64}px Caveat, cursive`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(typedText.trim() || 'Signature', c.width / 2, c.height / 2);
      dataUrl = c.toDataURL('image/png');
    } else if (uploadedUrl) {
      dataUrl = uploadedUrl;
    }

    if (!dataUrl) return;
    onSaveSignature({
      id: `sig_${Date.now()}`,
      label: tab === 'type' ? typedText.trim() || 'Signature' : kind === 'initials' ? 'Initials' : 'Signature',
      kind,
      dataUrl,
      createdAt: Date.now(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-xl bg-white dark:bg-[#232428] border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-neutral-900 dark:text-white">
            Create Signature or Initials
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-neutral-800">
              {[
                { id: 'draw' as const, label: 'Draw', icon: <PenTool className="w-3.5 h-3.5" /> },
                { id: 'type' as const, label: 'Type', icon: <Type className="w-3.5 h-3.5" /> },
                { id: 'upload' as const, label: 'Image', icon: <Upload className="w-3.5 h-3.5" /> },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                    tab === t.id
                      ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-xs'
                      : 'text-neutral-600 dark:text-neutral-400'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as 'signature' | 'initials')}
                className="px-2.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
              >
                <option value="signature">Signature</option>
                <option value="initials">Initials</option>
              </select>

              <div className="flex items-center gap-1">
                {INK_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setInkColor(c.hex)}
                    style={{ backgroundColor: c.hex }}
                    className={`w-5 h-5 rounded-full border cursor-pointer ${
                      inkColor === c.hex
                        ? 'ring-2 ring-[#1473E6] ring-offset-1 border-white'
                        : 'border-neutral-300'
                    }`}
                    title={c.label}
                  />
                ))}
              </div>
            </div>
          </div>

          {tab === 'draw' && (
            <div className="space-y-2">
              <div className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white overflow-hidden">
                <canvas
                  ref={canvasRef}
                  width={520}
                  height={180}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  className="w-full h-44 cursor-crosshair touch-none block"
                />
              </div>
              <div className="flex justify-between items-center text-xs text-neutral-500">
                <span>Sign smoothly inside the box above</span>
                <button
                  type="button"
                  onClick={clearCanvas}
                  className="flex items-center gap-1 text-neutral-600 dark:text-neutral-300 hover:text-[#E1251B] cursor-pointer"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'type' && (
            <div className="space-y-3">
              <input
                type="text"
                value={typedText}
                onChange={(e) => setTypedText(e.target.value)}
                placeholder={kind === 'initials' ? 'AM' : 'Your full name'}
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-sm focus:outline-none focus:border-[#1473E6]"
              />
              <div
                className="h-32 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white flex items-center justify-center px-4 overflow-hidden"
                style={{
                  fontFamily: 'Caveat, cursive',
                  fontSize: '48px',
                  color: inkColor,
                }}
              >
                {typedText || 'Preview'}
              </div>
            </div>
          )}

          {tab === 'upload' && (
            <div className="space-y-3">
              <label className="block rounded-lg border-2 border-dashed border-neutral-300 dark:border-neutral-700 p-6 text-center cursor-pointer hover:border-[#1473E6]">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUpload}
                  className="hidden"
                />
                {uploadedUrl ? (
                  <img
                    src={uploadedUrl}
                    alt="Uploaded signature"
                    className="h-24 mx-auto object-contain"
                  />
                ) : (
                  <div className="text-xs text-neutral-500">
                    Click to select a PNG or JPG signature image
                  </div>
                )}
              </label>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-neutral-200 dark:border-neutral-800 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-300 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="px-4 py-1.5 rounded-md bg-[#1473E6] hover:bg-[#0D62CC] text-white text-xs font-semibold cursor-pointer"
          >
            Save & Use Signature
          </button>
        </div>
      </div>
    </div>
  );
};
