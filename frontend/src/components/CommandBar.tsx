import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Mic, MicOff, Send, Shield, ShieldAlert, ShieldCheck, Square, Volume2, VolumeX, X } from 'lucide-react';
import { transcribeAudioBlob } from '../lib/api';
import { commandActions, useCommandStore } from '../store/commandStore';
import type { PermissionMode } from '../types/cerberus';

const MIN_COMPOSER_HEIGHT = 44;
const MAX_COMPOSER_HEIGHT = 220;

const PERMISSION_OPTIONS: Array<{
  mode: PermissionMode;
  label: string;
  shortLabel: string;
  desc: string;
  badgeClass: string;
}> = [
  {
    mode: 'ask',
    label: 'Ask',
    shortLabel: 'Ask',
    desc: 'Prompts before writes, shell commands, and dispatches.',
    badgeClass: 'border-slate-700/70 bg-slate-900/80 text-slate-300 hover:border-slate-500',
  },
  {
    mode: 'auto_edit',
    label: 'Auto-Edit',
    shortLabel: 'Auto-Edit',
    desc: 'Auto-approves workspace file reads/writes; asks before shell.',
    badgeClass: 'border-amber-500/45 bg-amber-950/35 text-amber-200 hover:border-amber-400/70',
  },
  {
    mode: 'full',
    label: 'Full Access',
    shortLabel: 'Full Access',
    desc: 'Executes all workspace tools, shell & worker dispatches with zero prompts.',
    badgeClass: 'border-emerald-500/50 bg-emerald-950/40 text-emerald-200 hover:border-emerald-400/80',
  },
];

export function CommandBar() {
  const store = useCommandStore();
  const [prompt, setPrompt] = useState('');
  const [recording, setRecording] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('');
  const [permMenuOpen, setPermMenuOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const permMenuRef = useRef<HTMLDivElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const targetAgent = store.agents[store.selectedAgentId] || Object.values(store.agents)[0];
  const activePerm = PERMISSION_OPTIONS.find((o) => o.mode === store.permissionMode) || PERMISSION_OPTIONS[0];

  useEffect(() => {
    if (!permMenuOpen) return;
    const onOutside = (ev: MouseEvent) => {
      if (permMenuRef.current && !permMenuRef.current.contains(ev.target as Node)) {
        setPermMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [permMenuOpen]);

  // Smoothly auto-expand upward from 1 line (44px) up to ~8 lines (220px)
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = `${MIN_COMPOSER_HEIGHT}px`;
    const nextH = Math.max(MIN_COMPOSER_HEIGHT, Math.min(MAX_COMPOSER_HEIGHT, el.scrollHeight));
    el.style.height = `${nextH}px`;
  }, [prompt]);

  const submitDirective = () => {
    const text = prompt.trim();
    if (!text) return;
    setPrompt('');
    if (store.activeRunAbort) {
      void commandActions.steerActiveRun(text);
    } else {
      void commandActions.sendPrompt(text);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitDirective();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitDirective();
    }
  };

  const toggleVoice = async () => {
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }
    try {
      setVoiceStatus('Listening…');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        if (!blob.size) {
          setVoiceStatus('');
          return;
        }
        try {
          setVoiceStatus('Transcribing…');
          const text = await transcribeAudioBlob(blob);
          if (text) setPrompt((prev) => (prev ? `${prev} ${text}` : text));
          setVoiceStatus('');
        } catch {
          setVoiceStatus('STT unavailable');
          window.setTimeout(() => setVoiceStatus(''), 2500);
        }
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setVoiceStatus('Mic denied');
      window.setTimeout(() => setVoiceStatus(''), 2500);
    }
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
      <form
        onSubmit={handleSubmit}
        className="pointer-events-auto flex w-full max-w-2xl items-end gap-2 rounded-2xl border border-slate-700/60 bg-[#0b0f17]/88 p-2 shadow-2xl backdrop-blur-xl transition-all focus-within:border-cyan-400/65"
      >
        <span className="mb-1 hidden shrink-0 rounded-lg border border-slate-700/70 bg-slate-900/80 px-2.5 py-1.5 font-mono text-[11px] text-cyan-300 sm:inline-block">
          @{targetAgent?.label || 'OVERSEER'}
        </span>

        <div className="relative flex min-w-0 flex-1 items-end">
          <textarea
            ref={textareaRef}
            rows={1}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              voiceStatus ||
              (store.activeRunAbort
                ? `Send mid-run directive / steer ${targetAgent?.label || 'OVERSEER'}… (Enter to queue)`
                : 'Issue directive to Cereberus… (Enter to run, Shift+Enter for newline)')
            }
            style={{ minHeight: `${MIN_COMPOSER_HEIGHT}px`, maxHeight: `${MAX_COMPOSER_HEIGHT}px` }}
            className="w-full resize-none overflow-y-auto bg-transparent px-2 py-2.5 pr-7 text-sm leading-5 text-slate-100 placeholder-slate-500 outline-none"
          />
          {prompt.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setPrompt('');
                textareaRef.current?.focus();
              }}
              title="Clear prompt"
              aria-label="Clear prompt"
              className="absolute right-1 bottom-2 rounded-md p-1 text-slate-500 transition hover:bg-slate-800/80 hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="mb-0.5 flex shrink-0 items-center gap-1.5">
          <div ref={permMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setPermMenuOpen((o) => !o)}
              title={`Permission mode: ${activePerm.label} — ${activePerm.desc}`}
              className={`flex items-center gap-1 rounded-xl border px-2 py-2 font-mono text-[10.5px] font-medium transition ${activePerm.badgeClass}`}
            >
              {activePerm.mode === 'full' ? (
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              ) : activePerm.mode === 'auto_edit' ? (
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Shield className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="hidden sm:inline">{activePerm.shortLabel}</span>
              <ChevronDown className="h-3 w-3 opacity-70" />
            </button>

            {permMenuOpen && (
              <div className="absolute right-0 bottom-11 z-40 w-64 rounded-xl border border-slate-700/80 bg-[#0b0f17]/96 p-1.5 shadow-2xl backdrop-blur-xl">
                <div className="px-2 py-1 font-mono text-[9.5px] font-semibold tracking-wider text-slate-400">
                  EXECUTION PERMISSIONS
                </div>
                {PERMISSION_OPTIONS.map((opt) => {
                  const active = opt.mode === store.permissionMode;
                  return (
                    <button
                      key={opt.mode}
                      type="button"
                      onClick={() => {
                        setPermMenuOpen(false);
                        void commandActions.setProjectPermissionMode(opt.mode);
                      }}
                      className={`mt-0.5 flex w-full flex-col rounded-lg border px-2.5 py-2 text-left transition ${
                        active
                          ? 'border-cyan-500/45 bg-cyan-950/35 text-slate-100'
                          : 'border-transparent text-slate-300 hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[11px] font-semibold">
                        <span className="inline-flex items-center gap-1.5">
                          {opt.mode === 'full' ? (
                            <ShieldAlert className="h-3.5 w-3.5 text-emerald-400" />
                          ) : opt.mode === 'auto_edit' ? (
                            <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
                          ) : (
                            <Shield className="h-3.5 w-3.5 text-slate-400" />
                          )}
                          {opt.label}
                        </span>
                        {active && (
                          <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[8.5px] text-cyan-200">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <span className="mt-0.5 text-[10.5px] leading-snug text-slate-400">
                        {opt.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => commandActions.toggleTts()}
            title={store.ttsEnabled ? 'Disable spoken station voice (TTS)' : 'Enable spoken station voice (TTS)'}
            className={`rounded-xl border p-2 transition ${
              store.ttsEnabled
                ? 'border-amber-500/55 bg-amber-950/40 text-amber-200'
                : 'border-slate-700/70 bg-slate-900/70 text-slate-400 hover:border-cyan-400/50 hover:text-cyan-200'
            }`}
          >
            {store.ttsEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => void toggleVoice()}
            title={recording ? 'Stop voice capture' : 'Push-to-talk voice input'}
            className={`rounded-xl border p-2 transition ${
              recording
                ? 'border-rose-500/60 bg-rose-950/50 text-rose-300 animate-pulse'
                : 'border-slate-700/70 bg-slate-900/70 text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200'
            }`}
          >
            {recording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>

          {store.activeRunAbort ? (
            <>
              <button
                type="submit"
                disabled={!prompt.trim()}
                title="Queue mid-run steering directive without aborting"
                className="flex items-center gap-1.5 rounded-xl border border-cyan-500/45 bg-cyan-500/20 px-3 py-2 font-mono text-xs font-medium text-cyan-100 transition hover:bg-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
                Steer
              </button>
              <button
                type="button"
                onClick={() => void commandActions.stopActiveRun()}
                title="Cancel active run"
                aria-label="Stop active run"
                className="flex items-center gap-1 rounded-xl border border-rose-500/50 bg-rose-950/50 px-2.5 py-2 font-mono text-xs text-rose-200 transition hover:bg-rose-900/60"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop
              </button>
            </>
          ) : (
            <button
              type="submit"
              disabled={!prompt.trim()}
              className="flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/20 px-3.5 py-2 font-mono text-xs font-medium text-cyan-100 transition hover:bg-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              Run
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
