import { useEffect, useRef, useState } from 'react';
import { Mic, Square, Upload, X } from 'lucide-react';
import { formatTimecode } from '../edl-schema';

interface VoiceoverModalProps {
  open: boolean;
  playheadTime: number;
  onClose: () => void;
  onSaveVoiceover: (blob: Blob, filename: string, startTimeSec: number) => Promise<void>;
}

export function VoiceoverModal({
  open,
  playheadTime,
  onClose,
  onSaveVoiceover,
}: VoiceoverModalProps) {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const levelRafRef = useRef<number | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cleanup = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    if (levelRafRef.current) cancelAnimationFrame(levelRafRef.current);
    levelRafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    analyserRef.current = null;
  };

  useEffect(() => {
    if (!open) {
      cleanup();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setAudioBlob(null);
      setAudioUrl(null);
      setRecording(false);
      setElapsed(0);
      setLevel(0);
      setError(null);
    }
    return cleanup;
  }, [open]);

  if (!open) return null;

  const startRec = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;
      const data = new Uint8Array(analyser.frequencyBinCount);

      const updateLevel = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(data);
        const avg = data.reduce((sum, v) => sum + v, 0) / data.length;
        setLevel(Math.min(1, avg / 95));
        levelRafRef.current = requestAnimationFrame(updateLevel);
      };
      updateLevel();

      chunksRef.current = [];
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : 'audio/webm';
      const rec = new MediaRecorder(stream, { mimeType: mime });
      recorderRef.current = rec;
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        cleanup();
      };
      rec.start(150);
      setRecording(true);
      setElapsed(0);
      const started = Date.now();
      timerRef.current = window.setInterval(() => {
        setElapsed((Date.now() - started) / 1000);
      }, 80);
    } catch {
      setError('Microphone access was denied. Allow mic permissions to record a voiceover.');
    }
  };

  const stopRec = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
    setLevel(0);
  };

  const handleSave = async () => {
    if (!audioBlob) return;
    setSaving(true);
    setError(null);
    try {
      await onSaveVoiceover(audioBlob, `voiceover_${Date.now()}.webm`, Number(playheadTime.toFixed(2)));
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to upload voiceover');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-[#232732] bg-[#111318] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#1E222B] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Mic className="h-4 w-4 text-[#FF5C38]" />
            <h2 className="font-display text-sm font-semibold text-white">Voiceover</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#9BA3B4] hover:bg-[#1E222B] hover:text-white"
            aria-label="Close voiceover recorder"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col items-center px-6 py-7 text-center">
          <p className="text-xs text-[#8C95A6]">
            Inserts at timeline playhead{' '}
            <span className="font-mono tabular-nums text-[#F2F4F8]">{formatTimecode(playheadTime)}</span>
          </p>

          <div className="my-6 flex h-20 w-full items-center justify-center gap-1">
            {Array.from({ length: 24 }).map((_, i) => {
              const dist = Math.abs(i - 11.5) / 11.5;
              const h = recording
                ? Math.max(10, Math.round((1 - dist * 0.55) * (0.18 + level * 0.85) * 76 * (0.65 + 0.35 * Math.sin(i * 1.7 + elapsed * 14))))
                : 8;
              return (
                <span
                  key={i}
                  className="w-1.5 rounded-full transition-[height] duration-75"
                  style={{
                    height: `${h}px`,
                    backgroundColor: recording ? '#FF5C38' : '#2C313F',
                  }}
                />
              );
            })}
          </div>

          <p className="font-mono text-2xl font-semibold tabular-nums text-white">
            {formatTimecode(elapsed)}
          </p>

          {audioUrl && (
            <audio src={audioUrl} controls className="mt-5 w-full" />
          )}

          {error && (
            <p className="mt-4 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-center gap-3 border-t border-[#1E222B] px-5 py-4">
          {!audioBlob ? (
            recording ? (
              <button
                type="button"
                onClick={stopRec}
                className="flex h-11 items-center gap-2 rounded-full bg-[#EF4444] px-6 text-sm font-semibold text-white hover:bg-[#DC2626] whitespace-nowrap shrink-0"
              >
                <Square className="h-3.5 w-3.5 fill-white" />
                Stop Recording
              </button>
            ) : (
              <button
                type="button"
                onClick={startRec}
                className="flex h-11 items-center gap-2 rounded-full bg-[#FF5C38] px-6 text-sm font-semibold text-white hover:bg-[#E54D2B] whitespace-nowrap shrink-0"
              >
                <Mic className="h-4 w-4" />
                Record Voiceover
              </button>
            )
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  if (audioUrl) URL.revokeObjectURL(audioUrl);
                  setAudioBlob(null);
                  setAudioUrl(null);
                  setElapsed(0);
                }}
                className="h-10 rounded-full border border-[#2F3543] px-4 text-xs font-medium text-[#D6DBE5] hover:bg-[#1E222B]"
              >
                Retake
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="flex h-10 items-center gap-2 rounded-full bg-[#FF5C38] px-5 text-xs font-semibold text-white hover:bg-[#E54D2B] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Upload className="h-3.5 w-3.5" />
                {saving ? 'Adding...' : 'Insert on Timeline'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
