import React, { useEffect, useRef, useState } from 'react';
import { Upload, Download, Play, Camera, Music } from 'lucide-react';
import { encodeAIFF, encodeWAV } from '../../lib/converter/encoders';
import { SAMPLE_SPECS } from '../../lib/converter/samples';
import { formatBytes } from '../../lib/converter/types';

export type AudioVideoMode = 'audio-trim' | 'video-tools';

interface AudioVideoStudioProps {
  initialMode?: AudioVideoMode;
}

export const AudioVideoStudio: React.FC<AudioVideoStudioProps> = ({ initialMode = 'audio-trim' }) => {
  const [mode, setMode] = useState<AudioVideoMode>(initialMode);

  // Audio state
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string>('');
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(1);
  const [monoDownmix, setMonoDownmix] = useState(false);
  const [audioFormat, setAudioFormat] = useState<'wav' | 'aiff'>('wav');
  const [audioError, setAudioError] = useState<string | null>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement>(null);

  // Video state
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [videoName, setVideoName] = useState<string>('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [frameUrl, setFrameUrl] = useState<string>('');
  const [videoError, setVideoError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const loadAudioFile = async (file: File) => {
    setAudioError(null);
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    const url = URL.createObjectURL(file);
    setAudioFile(file);
    setAudioUrl(url);

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const buf = await ctx.decodeAudioData(await file.arrayBuffer());
      await ctx.close();
      setAudioBuffer(buf);
      setTrimStart(0);
      setTrimEnd(Number(buf.duration.toFixed(2)));
    } catch {
      setAudioError('This browser could not decode that audio container.');
    }
  };

  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas || !audioBuffer) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, w, h);

    const ch = audioBuffer.getChannelData(0);
    const bars = 120;
    const step = Math.max(1, Math.floor(ch.length / bars));
    const barW = w / bars;

    const startRatio = trimStart / Math.max(0.01, audioBuffer.duration);
    const endRatio = trimEnd / Math.max(0.01, audioBuffer.duration);

    for (let i = 0; i < bars; i++) {
      let max = 0;
      const s = i * step;
      for (let j = s; j < Math.min(ch.length, s + step); j++) {
        const a = Math.abs(ch[j]);
        if (a > max) max = a;
      }
      const ratio = i / bars;
      const inSelection = ratio >= startRatio && ratio <= endRatio;
      ctx.fillStyle = inSelection ? '#6366F1' : '#334155';
      const bh = Math.max(4, max * (h - 24));
      ctx.fillRect(i * barW + 1, (h - bh) / 2, Math.max(2, barW - 2), bh);
    }
  }, [audioBuffer, trimStart, trimEnd]);

  const exportTrimmedAudio = () => {
    if (!audioBuffer) return;
    const startSample = Math.max(0, Math.floor(trimStart * audioBuffer.sampleRate));
    const endSample = Math.min(audioBuffer.length, Math.floor(trimEnd * audioBuffer.sampleRate));
    const len = Math.max(1, endSample - startSample);
    const channels = monoDownmix ? 1 : audioBuffer.numberOfChannels;

    const offline = new OfflineAudioContext(channels, len, audioBuffer.sampleRate);
    const trimmed = offline.createBuffer(channels, len, audioBuffer.sampleRate);

    if (monoDownmix && audioBuffer.numberOfChannels > 1) {
      const dst = trimmed.getChannelData(0);
      const c0 = audioBuffer.getChannelData(0);
      const c1 = audioBuffer.getChannelData(1);
      for (let i = 0; i < len; i++) dst[i] = (c0[startSample + i] + c1[startSample + i]) * 0.5;
    } else {
      for (let c = 0; c < channels; c++) {
        const src = audioBuffer.getChannelData(c);
        const dst = trimmed.getChannelData(c);
        for (let i = 0; i < len; i++) dst[i] = src[startSample + i];
      }
    }

    const bytes = audioFormat === 'wav' ? encodeWAV(trimmed) : encodeAIFF(trimmed);
    const blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: audioFormat === 'wav' ? 'audio/wav' : 'audio/aiff',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(audioFile?.name || 'audio').replace(/\.[^.]+$/, '')}-trimmed.${audioFormat}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const captureVideoFrame = () => {
    const vid = videoRef.current;
    if (!vid || vid.videoWidth === 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = vid.videoWidth;
    canvas.height = vid.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(vid, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      if (frameUrl) URL.revokeObjectURL(frameUrl);
      setFrameUrl(URL.createObjectURL(blob));
    }, 'image/png');
  };

  const extractVideoAudioToWav = async () => {
    if (!videoFile) return;
    setVideoError(null);
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const buf = await ctx.decodeAudioData(await videoFile.arrayBuffer());
      await ctx.close();
      const wav = encodeWAV(buf);
      const blob = new Blob([wav.buffer as ArrayBuffer], { type: 'audio/wav' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${videoName.replace(/\.[^.]+$/, '')}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setVideoError('Could not decode audio track from this video container in-browser.');
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setMode('audio-trim')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              mode === 'audio-trim'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Audio Trimmer & Converter
          </button>
          <button
            type="button"
            onClick={() => setMode('video-tools')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              mode === 'video-tools'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Video Frame & Audio Extractor
          </button>
        </div>

        {mode === 'audio-trim' && (
          <button
            type="button"
            onClick={async () => {
              const sample = await SAMPLE_SPECS[5].createFile();
              await loadAudioFile(sample);
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
          >
            Load Sample Audio
          </button>
        )}
      </div>

      {mode === 'audio-trim' ? (
        <div className="space-y-5">
          <label className="flex flex-col items-center justify-center p-7 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 cursor-pointer hover:border-indigo-500">
            <Upload className="w-5 h-5 text-slate-500 mb-2" />
            <span className="text-sm font-medium text-slate-900 dark:text-white">
              Select MP3, WAV, OGG, M4A, FLAC, or WEBM audio
            </span>
            <input
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void loadAudioFile(f);
                e.target.value = '';
              }}
            />
          </label>

          {audioError && <p className="text-xs text-red-600">{audioError}</p>}

          {audioBuffer && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 font-mono tabular-nums">
                <span>{audioFile?.name}</span>
                <span>
                  {audioBuffer.duration.toFixed(2)}s · {audioBuffer.sampleRate} Hz · {audioBuffer.numberOfChannels}ch ·{' '}
                  {audioFile ? formatBytes(audioFile.size) : ''}
                </span>
              </div>

              <canvas
                ref={waveCanvasRef}
                width={840}
                height={130}
                className="w-full h-32 rounded-xl border border-slate-200 dark:border-slate-800"
              />

              <audio controls src={audioUrl} className="w-full" />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1 block">
                  <span className="flex justify-between text-xs font-medium">
                    <span>Start Time</span>
                    <span className="font-mono tabular-nums">{trimStart.toFixed(2)}s</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0.1, trimEnd - 0.05)}
                    step={0.05}
                    value={trimStart}
                    onChange={(e) => setTrimStart(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="flex justify-between text-xs font-medium">
                    <span>End Time</span>
                    <span className="font-mono tabular-nums">{trimEnd.toFixed(2)}s</span>
                  </span>
                  <input
                    type="range"
                    min={Math.min(audioBuffer.duration, trimStart + 0.05)}
                    max={audioBuffer.duration}
                    step={0.05}
                    value={trimEnd}
                    onChange={(e) => setTrimEnd(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={monoDownmix}
                    onChange={(e) => setMonoDownmix(e.target.checked)}
                  />
                  <span>Downmix to Mono (50% smaller WAV)</span>
                </label>

                <div className="flex items-center gap-2">
                  <select
                    value={audioFormat}
                    onChange={(e) => setAudioFormat(e.target.value as 'wav' | 'aiff')}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                  >
                    <option value="wav">WAV (PCM)</option>
                    <option value="aiff">AIFF</option>
                  </select>
                  <button
                    type="button"
                    onClick={exportTrimmedAudio}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Trimmed Audio</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <label className="flex flex-col items-center justify-center p-7 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 cursor-pointer hover:border-indigo-500">
            <Play className="w-5 h-5 text-slate-500 mb-2" />
            <span className="text-sm font-medium text-slate-900 dark:text-white">
              Select MP4, WEBM, or MOV video file
            </span>
            <span className="text-xs text-slate-500 mt-1">
              Scrub to capture PNG frames or extract audio locally
            </span>
            <input
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  if (videoUrl) URL.revokeObjectURL(videoUrl);
                  setVideoFile(f);
                  setVideoName(f.name);
                  setVideoUrl(URL.createObjectURL(f));
                  setFrameUrl('');
                }
                e.target.value = '';
              }}
            />
          </label>

          {videoError && <p className="text-xs text-red-600">{videoError}</p>}

          {videoUrl && (
            <div className="space-y-4">
              <video
                ref={videoRef}
                controls
                src={videoUrl}
                className="w-full max-h-[360px] rounded-xl bg-black border border-slate-200 dark:border-slate-800"
              />
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={captureVideoFrame}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Capture Current Frame (PNG)</span>
                </button>
                <button
                  type="button"
                  onClick={extractVideoAudioToWav}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Music className="w-3.5 h-3.5" />
                  <span>Extract Audio Track (WAV)</span>
                </button>
              </div>

              {frameUrl && (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <img
                    src={frameUrl}
                    alt="Captured video frame"
                    referrerPolicy="no-referrer"
                    className="max-h-60 rounded-lg border border-slate-200 dark:border-slate-800"
                  />
                  <a
                    href={frameUrl}
                    download={`${videoName.replace(/\.[^.]+$/, '')}-frame.png`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-medium"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Frame PNG</span>
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
