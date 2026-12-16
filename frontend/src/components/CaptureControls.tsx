import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  Download,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  Monitor,
  Play,
  Square,
  Video,
  X,
} from 'lucide-react';
import {
  downloadCaptureFile,
  fetchCaptureObjectUrl,
  fetchCaptures,
  openCapturesFolder,
  uploadCaptureBlob,
} from '../lib/api';
import { useCommandStore } from '../store/commandStore';
import type { CaptureRecord } from '../types/cerberus';

function formatTimer(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${bytes} B`;
}

function pickBestRecorderMime(): string {
  if (typeof MediaRecorder === 'undefined') return 'video/webm';
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c)) return c;
    } catch {
      // ignore
    }
  }
  return 'video/webm';
}

function findPrimaryCanvas(): HTMLCanvasElement | null {
  const canvases = Array.from(document.querySelectorAll('canvas'));
  if (!canvases.length) return null;
  // Pick the largest canvas on screen (the 3D Command Floor canvas)
  canvases.sort((a, b) => b.width * b.height - a.width * a.height);
  return canvases[0] || null;
}

export function CaptureControls() {
  const store = useCommandStore();

  const [menuOpen, setMenuOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordMode, setRecordMode] = useState<'workspace' | 'stage'>('stage');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [saving, setSaving] = useState(false);
  const [flashOk, setFlashOk] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [captures, setCaptures] = useState<CaptureRecord[]>([]);
  const [folderPath, setFolderPath] = useState('');
  const [ffmpegAvailable, setFfmpegAvailable] = useState(false);

  const [previewItem, setPreviewItem] = useState<CaptureRecord | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTsRef = useRef<number>(0);
  const dimsRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const timerRef = useRef<number | null>(null);
  const activeUrlRef = useRef<string | null>(null);

  const loadCaptures = useCallback(async () => {
    const res = await fetchCaptures();
    if (res.ok) {
      setCaptures(res.captures as unknown as CaptureRecord[]);
      setFolderPath(res.folderPath);
      setFfmpegAvailable(res.ffmpegAvailable);
    }
  }, []);

  useEffect(() => {
    void loadCaptures();
  }, [store.activeProjectId, loadCaptures]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (activeUrlRef.current) URL.revokeObjectURL(activeUrlRef.current);
      try {
        streamRef.current?.getTracks().forEach((t) => t.stop());
      } catch {
        // ignore
      }
    };
  }, []);

  const openPreview = useCallback(async (item: CaptureRecord) => {
    setPreviewItem(item);
    setPreviewLoading(true);
    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = null;
    }
    setPreviewUrl(null);
    const targetFile = item.mp4Filename || item.filename;
    const url = await fetchCaptureObjectUrl(targetFile);
    activeUrlRef.current = url;
    setPreviewUrl(url);
    setPreviewLoading(false);
  }, []);

  const clearPreview = () => {
    setPreviewItem(null);
    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = null;
    }
    setPreviewUrl(null);
  };

  const handleTakeScreenshot = async () => {
    setError(null);
    setNotice(null);
    const canvas = findPrimaryCanvas();
    if (!canvas) {
      setError('No 3D canvas visible to capture. Switch to 3D Floor first.');
      setMenuOpen(true);
      return;
    }
    setSaving(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png', 1.0)
      );
      if (!blob) throw new Error('Could not capture PNG frame from WebGL canvas');
      const res = await uploadCaptureBlob(blob, {
        kind: 'screenshot',
        mode: 'stage',
        width: canvas.width,
        height: canvas.height,
      });
      if (!res.ok) throw new Error(res.error || 'Failed to save screenshot');
      if (res.captures) setCaptures(res.captures as unknown as CaptureRecord[]);
      if (res.folderPath) setFolderPath(res.folderPath);
      setFlashOk(true);
      setNotice('Saved HD PNG screenshot to OUTBOX/captures/');
      window.setTimeout(() => setFlashOk(false), 1200);
      if (res.capture) {
        setMenuOpen(true);
        void openPreview(res.capture as unknown as CaptureRecord);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setMenuOpen(true);
    } finally {
      setSaving(false);
    }
  };

  const stopRecording = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    try {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    } catch {
      // ignore
    }
    streamRef.current = null;
    setRecording(false);
  }, []);

  const startRecording = async (mode: 'workspace' | 'stage') => {
    setError(null);
    setNotice(null);
    setMenuOpen(false);
    setRecordMode(mode);

    try {
      let stream: MediaStream;
      let w = window.innerWidth;
      let h = window.innerHeight;

      if (mode === 'workspace') {
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
          throw new Error('Display capture (getDisplayMedia) is not available in this browser');
        }
        const constraints: MediaStreamConstraints & { preferCurrentTab?: boolean } = {
          video: {
            frameRate: { ideal: 60, max: 60 },
          },
          audio: false,
          preferCurrentTab: true,
        };
        stream = await navigator.mediaDevices.getDisplayMedia(constraints);
        const settings = stream.getVideoTracks()[0]?.getSettings();
        if (settings?.width) w = settings.width;
        if (settings?.height) h = settings.height;
      } else {
        const canvas = findPrimaryCanvas();
        if (!canvas || typeof canvas.captureStream !== 'function') {
          throw new Error('Clean 3D Stage capture requires an active 3D Floor canvas');
        }
        stream = canvas.captureStream(60);
        w = canvas.width;
        h = canvas.height;
      }

      streamRef.current = stream;
      dimsRef.current = { w, h };
      chunksRef.current = [];
      startTsRef.current = Date.now();
      setElapsedMs(0);

      const mimeType = pickBestRecorderMime();
      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 8_000_000, // 8 Mbps HD pitch-deck quality
      });
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      // If user clicks native browser "Stop sharing" pill
      const vTrack = stream.getVideoTracks()[0];
      if (vTrack) {
        vTrack.onended = () => {
          stopRecording();
        };
      }

      recorder.onstop = async () => {
        const durationMs = Math.max(200, Date.now() - startTsRef.current);
        const blob = new Blob(chunksRef.current, { type: mimeType.split(';')[0] || 'video/webm' });
        chunksRef.current = [];
        if (blob.size === 0) return;

        setSaving(true);
        try {
          const res = await uploadCaptureBlob(blob, {
            kind: 'video',
            mode,
            durationMs,
            width: dimsRef.current.w,
            height: dimsRef.current.h,
          });
          if (!res.ok) throw new Error(res.error || 'Failed to save recording');
          if (res.captures) setCaptures(res.captures as unknown as CaptureRecord[]);
          if (res.folderPath) setFolderPath(res.folderPath);
          const cap = res.capture as unknown as CaptureRecord | undefined;
          setNotice(
            cap?.mp4Filename
              ? `Saved WebM + MP4 (${formatTimer(durationMs)}) to OUTBOX/captures/`
              : `Saved WebM recording (${formatTimer(durationMs)}) to OUTBOX/captures/`
          );
          setMenuOpen(true);
          if (cap) void openPreview(cap);
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
          setMenuOpen(true);
        } finally {
          setSaving(false);
        }
      };

      recorder.start(250);
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        setElapsedMs(Date.now() - startTsRef.current);
      }, 250);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!/cancel|abort|denied|notallowed/i.test(msg)) {
        setError(msg);
        setMenuOpen(true);
      }
      setRecording(false);
    }
  };

  return (
    <div className="relative flex items-center gap-1">
      {/* Compact HD Screenshot Button */}
      <button
        type="button"
        disabled={saving}
        onClick={() => void handleTakeScreenshot()}
        title="Capture HD PNG Screenshot of 3D Stage to Project Outbox"
        aria-label="Capture HD Screenshot"
        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] transition ${
          flashOk
            ? 'border-emerald-400/75 bg-emerald-500/25 text-emerald-100'
            : 'border-slate-700/70 bg-slate-900/70 text-slate-200 hover:border-cyan-400/50 hover:text-cyan-100'
        } disabled:opacity-50`}
      >
        {saving && !recording ? (
          <Loader2 className="h-3 w-3 animate-spin text-cyan-400" />
        ) : flashOk ? (
          <Check className="h-3 w-3 text-emerald-300" />
        ) : (
          <Camera className="h-3 w-3 text-cyan-400" />
        )}
      </button>

      {/* Record / Stop REC Timer / Captures Menu Button */}
      {recording ? (
        <button
          type="button"
          onClick={stopRecording}
          title={`Stop ${recordMode === 'workspace' ? 'Full Workspace' : 'Clean 3D Stage'} recording`}
          aria-label="Stop Recording"
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/80 bg-rose-600/30 px-2.5 py-1 font-mono text-[10px] font-bold text-rose-100 shadow-[0_0_14px_rgba(244,63,94,0.4)] transition hover:bg-rose-600/45"
        >
          <span className="h-2 w-2 animate-pulse rounded-full bg-rose-400" />
          <span>REC {formatTimer(elapsedMs)}</span>
          <Square className="h-2.5 w-2.5 fill-current" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => {
            const next = !menuOpen;
            setMenuOpen(next);
            if (next) void loadCaptures();
          }}
          title="Screen Recorder (Full Workspace / Clean 3D Stage) & Recent Captures"
          aria-label="Record and Captures"
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] transition ${
            menuOpen
              ? 'border-rose-400/65 bg-rose-950/40 text-rose-100'
              : 'border-slate-700/70 bg-slate-900/70 text-slate-200 hover:border-rose-400/50 hover:text-rose-100'
          }`}
        >
          <Video className="h-3 w-3 text-rose-400" />
          <span className="hidden 2xl:inline">Rec</span>
          {captures.length > 0 && (
            <span className="rounded bg-slate-800 px-1 text-[8.5px] text-slate-300">
              {captures.length}
            </span>
          )}
          <ChevronDown className="h-2.5 w-2.5 text-slate-400" />
        </button>
      )}

      {/* Recording Mode & Recent Captures Popover */}
      {menuOpen && (
        <div className="absolute right-0 top-9 z-[60] w-[24rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0b1019]/98 font-mono shadow-2xl backdrop-blur-2xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-100">
              <Film className="h-3.5 w-3.5 text-rose-400" />
              Studio Recorder & Captures
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void openCapturesFolder()}
                title={folderPath || 'Open OUTBOX/captures folder'}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-900/80 px-2 py-0.5 text-[9px] text-slate-300 transition hover:border-cyan-400/50 hover:text-cyan-100"
              >
                <FolderOpen className="h-3 w-3 text-cyan-400" />
                Open Folder
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  clearPreview();
                }}
                aria-label="Close Capture Popover"
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-3 p-3.5">
            {/* 2 Recording Mode Launchers + Screenshot */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[9px] uppercase tracking-wider text-slate-500">
                <span>Start 60fps · 8 Mbps Recording</span>
                <span>{ffmpegAvailable ? 'WebM + Auto MP4' : 'WebM'}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void startRecording('workspace')}
                  className="flex flex-col items-start rounded-xl border border-slate-700/80 bg-slate-950/80 p-2.5 text-left transition hover:border-rose-400/60 hover:bg-rose-950/20 disabled:opacity-50"
                >
                  <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-100">
                    <Monitor className="h-3.5 w-3.5 text-rose-400" />
                    Full Workspace
                  </span>
                  <span className="mt-0.5 text-[9px] leading-snug text-slate-400">
                    Complete UI, modals & 3D floor (tab capture)
                  </span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void startRecording('stage')}
                  className="flex flex-col items-start rounded-xl border border-slate-700/80 bg-slate-950/80 p-2.5 text-left transition hover:border-cyan-400/60 hover:bg-cyan-950/20 disabled:opacity-50"
                >
                  <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-100">
                    <Video className="h-3.5 w-3.5 text-cyan-400" />
                    Clean 3D Stage
                  </span>
                  <span className="mt-0.5 text-[9px] leading-snug text-slate-400">
                    Pure 3D floor canvas without HUD overlays
                  </span>
                </button>
              </div>
            </div>

            {notice && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/35 px-2.5 py-1.5 text-[10px] text-emerald-200">
                {notice}
              </div>
            )}
            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/35 px-2.5 py-1.5 text-[10px] text-rose-200">
                {error}
              </div>
            )}

            {/* Inline Video / Screenshot Preview Player */}
            {previewItem && (
              <div className="overflow-hidden rounded-xl border border-cyan-500/35 bg-[#05080f]">
                <div className="flex items-center justify-between border-b border-slate-800 px-2.5 py-1.5 text-[9.5px]">
                  <span className="truncate font-semibold text-cyan-200">
                    {previewItem.mp4Filename || previewItem.filename}
                  </span>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void downloadCaptureFile(previewItem.mp4Filename || previewItem.filename)}
                      className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 text-[9px] text-emerald-200 hover:bg-emerald-500/25"
                    >
                      <Download className="h-2.5 w-2.5" />
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={clearPreview}
                      className="rounded p-0.5 text-slate-400 hover:text-slate-200"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <div className="flex max-h-48 items-center justify-center bg-black/80 p-1">
                  {previewLoading ? (
                    <div className="flex items-center gap-1.5 py-8 text-[10px] text-slate-400">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
                      Loading preview…
                    </div>
                  ) : previewUrl ? (
                    previewItem.kind === 'video' ? (
                      <video
                        src={previewUrl}
                        controls
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="max-h-44 w-full rounded object-contain"
                      />
                    ) : (
                      <img
                        src={previewUrl}
                        alt={previewItem.filename}
                        className="max-h-44 w-full rounded object-contain"
                      />
                    )
                  ) : (
                    <div className="py-6 text-[10px] text-slate-500">Preview unavailable</div>
                  )}
                </div>
              </div>
            )}

            {/* Recent Captures List */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[9px] uppercase tracking-wider text-slate-500">
                <span>Recent Captures ({captures.length})</span>
                <span className="truncate pl-2 text-[8.5px] text-slate-600">OUTBOX/captures/</span>
              </div>

              {captures.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 py-4 text-center text-[10px] text-slate-500">
                  No captures in this project yet. Take an HD screenshot or record a 60fps clip above.
                </div>
              ) : (
                <div className="max-h-44 space-y-1 overflow-y-auto">
                  {captures.slice(0, 12).map((cap) => {
                    const isSelected = previewItem?.id === cap.id;
                    const bestFile = cap.mp4Filename || cap.filename;
                    return (
                      <div
                        key={cap.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-[10px] transition ${
                          isSelected
                            ? 'border-cyan-400/55 bg-cyan-950/30 text-cyan-100'
                            : 'border-slate-800/90 bg-slate-950/65 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => void openPreview(cap)}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        >
                          {cap.kind === 'video' ? (
                            <Play className="h-3 w-3 shrink-0 text-rose-400" />
                          ) : (
                            <ImageIcon className="h-3 w-3 shrink-0 text-cyan-400" />
                          )}
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-slate-100">{bestFile}</div>
                            <div className="text-[8.5px] text-slate-400">
                              {cap.mode === 'workspace' ? 'Full UI' : '3D Stage'}
                              {cap.durationMs ? ` · ${formatTimer(cap.durationMs)}` : ''}
                              {' · '}
                              {formatBytes(cap.bytes)}
                              {cap.mp4Filename ? ' · MP4' : ''}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => void downloadCaptureFile(bestFile)}
                          title={`Download ${bestFile}`}
                          className="shrink-0 rounded-lg border border-slate-700/80 bg-slate-900 p-1 text-slate-300 transition hover:border-emerald-400/50 hover:text-emerald-200"
                        >
                          <Download className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
