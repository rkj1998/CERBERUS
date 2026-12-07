import { useRef, useState } from 'react';
import { Mic, MicOff, Send, Square, Volume2, VolumeX } from 'lucide-react';
import { transcribeAudioBlob } from '../lib/api';
import { commandActions, useCommandStore } from '../store/commandStore';

export function CommandBar() {
  const store = useCommandStore();
  const [prompt, setPrompt] = useState('');
  const [recording, setRecording] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const targetAgent = store.agents[store.selectedAgentId] || Object.values(store.agents)[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = prompt.trim();
    if (!text) return;
    setPrompt('');
    void commandActions.sendPrompt(text);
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
        className="pointer-events-auto flex w-full max-w-2xl items-center gap-2 rounded-2xl border border-slate-700/60 bg-[#0b0f17]/85 p-2 shadow-2xl backdrop-blur-xl focus-within:border-cyan-400/60"
      >
        <span className="hidden shrink-0 rounded-lg border border-slate-700/70 bg-slate-900/80 px-2.5 py-1.5 font-mono text-[11px] text-cyan-300 sm:inline-block">
          @{targetAgent?.label || 'OVERSEER'}
        </span>

        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={voiceStatus || 'Issue directive to Cerberus…'}
          className="min-w-0 flex-1 bg-transparent px-2 py-1.5 text-sm text-slate-100 placeholder-slate-500 outline-none"
        />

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
          <button
            type="button"
            onClick={() => void commandActions.stopActiveRun()}
            title="Cancel active run"
            className="flex items-center gap-1.5 rounded-xl border border-rose-500/50 bg-rose-950/50 px-3 py-2 font-mono text-xs text-rose-200 transition hover:bg-rose-900/60"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            Stop
          </button>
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
      </form>
    </div>
  );
}
