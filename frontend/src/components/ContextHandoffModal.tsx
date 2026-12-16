import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Eraser,
  FileCode2,
  Gauge,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import { fetchAgentContextPreview } from '../lib/api';
import { commandActions, useCommandStore } from '../store/commandStore';
import type { AgentContextMeter } from '../types/cerberus';

function formatCtxK(tokens: number): string {
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(2)}M`;
  if (tokens >= 1000) return `${(tokens / 1000).toFixed(1)}k`;
  return String(tokens);
}

export function ContextHandoffModal() {
  const store = useCommandStore();
  const agentId = store.contextHandoffAgentId;
  const agent = agentId ? store.agents[agentId] : null;

  const [loading, setLoading] = useState(false);
  const [busyMode, setBusyMode] = useState<'handoff' | 'blank' | null>(null);
  const [meter, setMeter] = useState<AgentContextMeter | null>(null);
  const [directive, setDirective] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!agentId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    void fetchAgentContextPreview(agentId)
      .then((res) => {
        if (cancelled) return;
        if (res && res.ok !== false) {
          if (res.context) setMeter(res.context as AgentContextMeter);
          setDirective(String(res.draftDirective || ''));
        } else {
          setError('Could not load agent context preview');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [agentId]);

  const liveMeter = meter || (agentId ? store.agentContexts[agentId] : null);
  const used = liveMeter?.contextTokensUsed ?? agent?.contextTokensUsed ?? 0;
  const maxCtx = liveMeter?.modelMaxContext ?? agent?.modelMaxContext ?? 128000;
  const recLimit = liveMeter?.recommendedContextLimit ?? agent?.recommendedContextLimit ?? Math.floor(maxCtx * 0.75);
  const pct = maxCtx > 0 ? Math.min(100, Number(((used / maxCtx) * 100).toFixed(1))) : 0;

  const barTone =
    pct >= 85
      ? 'bg-rose-500 shadow-[0_0_10px_#f43f5e]'
      : pct >= 65
        ? 'bg-amber-400 shadow-[0_0_10px_#f59e0b]'
        : 'bg-cyan-400 shadow-[0_0_10px_#22d3ee]';

  const handleReset = async (mode: 'handoff' | 'blank') => {
    if (!agentId) return;
    setBusyMode(mode);
    setError(null);
    try {
      const res = await commandActions.resetAgentContext(
        agentId,
        mode,
        mode === 'handoff' ? directive : undefined
      );
      if (!res.ok) {
        setError(res.error || 'Context reset failed');
      }
    } finally {
      setBusyMode(null);
    }
  };

  return (
    <AnimatePresence>
      {agentId && (
        <motion.div
          key="context-handoff-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => commandActions.openContextHandoff(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
        >
          <motion.section
            key="context-handoff-dialog"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-cyan-400/45 bg-[#0a101b]/96 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800/90 bg-slate-950/60 px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl border border-cyan-400/45 bg-cyan-500/15 text-cyan-300">
                  <Gauge className="h-5 w-5" />
                </span>
                <div>
                  <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-300">
                    <span>Context Window & Smart Handoff</span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">
                      {agent?.label || agentId.toUpperCase()}
                    </span>
                  </div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    Compact Context to ~2% with Pinned Handoff Directive
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => commandActions.openContextHandoff(null)}
                aria-label="Close Context Handoff Modal"
                className="rounded-xl border border-slate-800 bg-slate-900/70 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 font-mono">
              {/* Live Context Window Gauge */}
              <div className="rounded-2xl border border-slate-800/90 bg-slate-950/75 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-300">
                    Used: <strong className="text-slate-50">{formatCtxK(used)}</strong> / {formatCtxK(maxCtx)} ctx ({pct}%)
                  </span>
                  <div className="flex items-center gap-2 text-[10px]">
                    <span className="text-slate-400">
                      Recommended limit (75%): {formatCtxK(recLimit)}
                    </span>
                    {pct >= 85 && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/50 bg-rose-500/20 px-2 py-0.5 font-semibold text-rose-200">
                        <AlertTriangle className="h-3 w-3" />
                        Reset Recommended
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress Bar with 75% threshold tick */}
                <div className="relative mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-900 ring-1 ring-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barTone}`}
                    style={{ width: `${Math.max(2, pct)}%` }}
                  />
                  <div
                    title="Recommended Compaction Limit (75%)"
                    className="pointer-events-none absolute inset-y-0 left-3/4 w-0.5 bg-amber-300/75"
                  />
                </div>

                {liveMeter && liveMeter.filesTouched.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                    <FileCode2 className="h-3 w-3 text-cyan-400" />
                    <span>Files tracked:</span>
                    {liveMeter.filesTouched.slice(0, 4).map((f) => (
                      <span key={f} className="rounded bg-slate-900 px-1.5 py-0.5 text-cyan-200">
                        {f}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Editable Handoff Directive */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10.5px] uppercase tracking-wider text-slate-400">
                  <span className="inline-flex items-center gap-1.5 text-cyan-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    Editable Handoff Directive (Pinned After Compaction)
                  </span>
                  <span className="text-[9.5px] text-slate-500">Prior transcript archived safely</span>
                </div>

                {loading ? (
                  <div className="flex h-48 items-center justify-center gap-2 rounded-2xl border border-slate-800 bg-[#070b12] text-xs text-slate-400">
                    <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                    Summarizing session work into Handoff Directive…
                  </div>
                ) : (
                  <textarea
                    rows={10}
                    value={directive}
                    onChange={(e) => setDirective(e.target.value)}
                    aria-label="Handoff Directive"
                    className="w-full rounded-2xl border border-slate-700/80 bg-[#070b12] p-3.5 font-mono text-[11px] leading-relaxed text-slate-100 outline-none focus:border-cyan-400/70"
                  />
                )}
              </div>

              {error && (
                <div className="rounded-xl border border-rose-500/45 bg-rose-950/35 px-3 py-2 text-xs text-rose-200">
                  {error}
                </div>
              )}
            </div>

            {/* Footer Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/90 bg-slate-950/75 px-6 py-4 font-mono">
              <button
                type="button"
                disabled={busyMode !== null}
                onClick={() => void handleReset('blank')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/45 bg-rose-950/35 px-3.5 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-900/45 disabled:opacity-45"
              >
                {busyMode === 'blank' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eraser className="h-3.5 w-3.5" />}
                Blank Reset (0% ctx)
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => commandActions.openContextHandoff(null)}
                  className="rounded-xl border border-slate-700/80 bg-slate-900 px-3.5 py-2 text-xs text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busyMode !== null || loading}
                  onClick={() => void handleReset('handoff')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/60 bg-gradient-to-r from-cyan-500/25 via-emerald-500/25 to-cyan-500/25 px-4 py-2 text-xs font-bold text-emerald-50 shadow-lg transition hover:border-emerald-300 hover:from-cyan-500/35 hover:to-emerald-500/35 disabled:opacity-45"
                >
                  {busyMode === 'handoff' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                  )}
                  Compact & Continue (~2% ctx)
                </button>
              </div>
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
