import { useEffect, useRef, useState } from 'react';
import { Circle, Square, Upload, Video, X } from 'lucide-react';
import { formatTimecode } from '../edl-schema';

interface CameraRecorderModalProps {
  open: boolean;
  onClose: () => void;
  onCaptured: (blob: Blob, filename: string) => Promise<void>;
}

export function CameraRecorderModal({ open, onClose, onCaptured }: CameraRecorderModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const stopStream = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  useEffect(() => {
    if (!open) {
      stopStream();
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
      setRecordedBlob(null);
      setRecordedUrl(null);
      setRecording(false);
      setElapsed(0);
      setError(null);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        setError(null);
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 1280 } },
          audio: true,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      } catch {
        setError('Camera or microphone permission was denied. You can upload a video clip instead.');
      }
    })();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [open]);

  if (!open) return null;

  const startRecording = () => {
    const stream = streamRef.current;
    if (!stream) return;
    chunksRef.current = [];
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
      ? 'video/webm;codecs=vp8,opus'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType: mime });
    recorderRef.current = recorder;

    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunksRef.current.push(ev.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: 'video/webm' });
      setRecordedBlob(blob);
      const url = URL.createObjectURL(blob);
      setRecordedUrl(url);
    };

    recorder.start(200);
    setRecording(true);
    setElapsed(0);
    const startedAt = Date.now();
    timerRef.current = window.setInterval(() => {
      setElapsed((Date.now() - startedAt) / 1000);
    }, 100);
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecording(false);
  };

  const handleRetake = () => {
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    setRecordedBlob(null);
    setRecordedUrl(null);
    setElapsed(0);
    if (videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  };

  const handleUseClip = async () => {
    if (!recordedBlob) return;
    setUploading(true);
    setError(null);
    try {
      await onCaptured(recordedBlob, `camera_${Date.now()}.webm`);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to upload recorded clip.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-[#272B35] bg-[#13151A] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#272B35] px-4 py-3">
          <div className="flex items-center gap-2">
            <Video className="h-4 w-4 text-[#FF5C38]" />
            <h2 className="font-display text-sm font-semibold text-[#F2F4F8]">Record Camera Clip</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#9BA3B4] hover:bg-[#1F232C] hover:text-white"
            aria-label="Close recorder"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative aspect-[9/16] max-h-[58vh] w-full bg-[#07080A]">
          {error ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <Video className="mb-3 h-8 w-8 text-[#5A6275]" />
              <p className="text-sm text-[#C4CAD6]">{error}</p>
            </div>
          ) : recordedUrl ? (
            <video src={recordedUrl} controls className="h-full w-full object-cover" />
          ) : (
            <video ref={videoRef} muted playsInline className="h-full w-full scale-x-[-1] object-cover" />
          )}

          {recording && (
            <div className="absolute left-3 top-3 flex items-center gap-2 rounded-md bg-black/70 px-2.5 py-1 font-mono text-xs tabular-nums text-white">
              <span className="h-2 w-2 rounded-full bg-[#EF4444]" />
              {formatTimecode(elapsed)}
            </div>
          )}
        </div>

        <div className="flex items-center justify-center gap-3 border-t border-[#272B35] px-4 py-3.5">
          {!recordedBlob ? (
            !recording ? (
              <button
                type="button"
                disabled={Boolean(error)}
                onClick={startRecording}
                className="flex h-10 items-center gap-2 rounded-lg bg-[#FF5C38] px-5 text-sm font-medium text-white transition-colors hover:bg-[#E54D2B] disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <Circle className="h-3.5 w-3.5 fill-white" />
                Start Recording
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="flex h-10 items-center gap-2 rounded-lg bg-[#EF4444] px-5 text-sm font-medium text-white transition-colors hover:bg-[#DC2626] whitespace-nowrap shrink-0"
              >
                <Square className="h-3.5 w-3.5 fill-white" />
                Stop ({formatTimecode(elapsed)})
              </button>
            )
          ) : (
            <>
              <button
                type="button"
                onClick={handleRetake}
                disabled={uploading}
                className="h-10 rounded-lg border border-[#323744] px-4 text-sm font-medium text-[#D6DBE5] hover:bg-[#1F232C] whitespace-nowrap shrink-0"
              >
                Retake
              </button>
              <button
                type="button"
                onClick={handleUseClip}
                disabled={uploading}
                className="flex h-10 items-center gap-2 rounded-lg bg-[#FF5C38] px-5 text-sm font-medium text-white hover:bg-[#E54D2B] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Upload className="h-4 w-4" />
                {uploading ? 'Uploading...' : 'Add to Timeline'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
