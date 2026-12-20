import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, ChevronLeft, ChevronRight, Cpu, Gauge, Trash2, Users, X, Zap } from 'lucide-react';
import { commandActions, useCommandStore } from '../store/commandStore';
import type { AgentVisualState } from '../types/cerberus';

function formatCompactTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M tok`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k tok`;
  return `${n} tok`;
}

function formatCtxShort(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(n);
}

const LED_CLASS: Record<AgentVisualState, string> = {
  idle: 'bg-slate-500',
  streaming: 'bg-cyan-400 shadow-[0_0_8px_#22d3ee]',
  approval: 'bg-amber-400 shadow-[0_0_8px_#f59e0b]',
  error: 'bg-rose-500 shadow-[0_0_8px_#ef4444]',
};

export function CrewRail() {
  const store = useCommandStore();
  const [burnOpen, setBurnOpen] = useState(false);
  const [costAgentId, setCostAgentId] = useState<string | null>(null);
  const [subagentsOpen, setSubagentsOpen] = useState(false);
  const allAgents = Object.values(store.agents).sort((a, b) =>
    a.agentId === 'agent' ? -1 : b.agentId === 'agent' ? 1 : a.agentId.localeCompare(b.agentId)
  );
  const agents = allAgents.filter((a) => !a.agentId.startsWith('sub-'));
  const subagents = allAgents.filter((a) => a.agentId.startsWith('sub-'));
  const hasRunningSub = subagents.some(
    (s) => s.status === 'running' || s.status === 'streaming' || s.visualState === 'streaming'
  );

  const totalUsd = allAgents.reduce((acc, a) => acc + (a.usd || 0), 0);
  const totalInUsd = allAgents.reduce((acc, a) => acc + (a.inputUsd || 0), 0);
  const totalOutUsd = allAgents.reduce((acc, a) => acc + (a.outputUsd || 0), 0);
  const totalInTok = allAgents.reduce((acc, a) => acc + (a.tokensIn || 0), 0);
  const totalOutTok = allAgents.reduce((acc, a) => acc + (a.tokensOut || 0), 0);
  const totalCachedTok = allAgents.reduce((acc, a) => acc + (a.cachedTokens || 0), 0);
  const totalTokens = totalInTok + totalOutTok;
  const hasEstimated = allAgents.some((a) => a.costSource === 'estimated');
  const globalSavedUsd = store.cacheStats.global.totalUsdSaved || 0;
  const globalSavedTok = store.cacheStats.global.totalTokensSaved || 0;
  const globalHits = store.cacheStats.global.totalHits || 0;

  return (
    <div className="pointer-events-none fixed left-4 top-18 bottom-24 z-20 flex items-start gap-2">
      <AnimatePresence initial={false}>
        {store.leftRailOpen && (
          <motion.aside
            key="crew-rail"
            initial={{ x: -24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -24, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="pointer-events-auto flex max-h-full w-68 flex-col overflow-hidden rounded-2xl border border-slate-700/50 bg-[#0b0f17]/78 shadow-2xl backdrop-blur-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800/80 px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <Users className="h-3.5 w-3.5 text-cyan-400" />
                <span className="font-mono text-[11px] font-semibold tracking-wider text-slate-200">
                  ACTIVE CREW
                </span>
                <span className="rounded-full bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                  {agents.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => commandActions.toggleLeftRail()}
                aria-label="Collapse crew rail"
                className="rounded p-1 text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Live burn rate & smart cache savings strip */}
            <div className="relative border-b border-slate-800/70 bg-slate-950/40 px-3.5 py-2 font-mono text-[10px]">
              <div
                role="button"
                tabIndex={0}
                onClick={() => setBurnOpen((v) => !v)}
                onMouseEnter={() => setBurnOpen(true)}
                onMouseLeave={() => setBurnOpen(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setBurnOpen((v) => !v);
                  }
                }}
                title="Hover or click for session cost breakdown (input/output tokens & USD)"
                className="grid cursor-pointer grid-cols-2 gap-2 rounded-lg p-1 -m-1 transition hover:bg-slate-900/60"
              >
                <div>
                  <div className="flex items-center gap-1 text-slate-500">
                    BURN RATE
                    {hasEstimated && (
                      <span className="rounded bg-amber-500/20 px-1 text-[7.5px] font-semibold text-amber-200">
                        est.
                      </span>
                    )}
                  </div>
                  <div className="text-slate-200">${totalUsd.toFixed(4)}</div>
                </div>
                <div>
                  <div className="text-slate-500">TOKENS</div>
                  <div className="text-slate-200">{totalTokens.toLocaleString()}</div>
                </div>
              </div>

              {burnOpen && (
                <div
                  onMouseEnter={() => setBurnOpen(true)}
                  onMouseLeave={() => setBurnOpen(false)}
                  className="mt-2 rounded-lg border border-slate-700/80 bg-[#0b0f17]/96 p-2.5 text-[9.5px] shadow-xl"
                >
                  <div className="mb-1.5 flex items-center justify-between font-semibold text-slate-200">
                    <span>SESSION COST BREAKDOWN</span>
                    <span className={hasEstimated ? 'text-amber-300' : 'text-emerald-300'}>
                      {hasEstimated ? 'includes est.' : 'provider'}
                    </span>
                  </div>
                  <div className="space-y-1 text-slate-300">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Input ({totalInTok.toLocaleString()} tok)</span>
                      <span>${totalInUsd.toFixed(4)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Output ({totalOutTok.toLocaleString()} tok)</span>
                      <span>${totalOutUsd.toFixed(4)}</span>
                    </div>
                    {totalCachedTok > 0 && (
                      <div className="flex justify-between">
                        <span className="text-slate-400">Cached Input</span>
                        <span>{totalCachedTok.toLocaleString()} tok</span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-slate-800 pt-1 font-semibold text-cyan-200">
                      <span>Total Session</span>
                      <span>${totalUsd.toFixed(4)}</span>
                    </div>
                  </div>
                </div>
              )}
              <div className="mt-2 flex items-center justify-between gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-950/25 px-2 py-1 text-[9.5px] text-emerald-200">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Zap className="h-3 w-3 text-emerald-400" />
                  Saved: ${globalSavedUsd.toFixed(4)}
                </span>
                <span className="text-cyan-200">
                  {formatCompactTokens(globalSavedTok)}
                  {globalHits > 0 ? ` (${globalHits})` : ''}
                </span>
              </div>
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
              {agents.map((a) => {
                const selected = store.selectedAgentId === a.agentId;
                return (
                  <button
                    key={a.agentId}
                    type="button"
                    onClick={() => commandActions.selectAgent(a.agentId, true)}
                    className={`w-full rounded-xl border p-2.5 text-left transition ${
                      selected
                        ? 'border-cyan-400/50 bg-cyan-950/25'
                        : 'border-slate-800/80 bg-slate-950/40 hover:border-slate-700 hover:bg-slate-900/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`h-2 w-2 shrink-0 rounded-full ${LED_CLASS[a.visualState]}`} />
                        <span className="truncate font-mono text-xs font-semibold text-slate-100">
                          {a.label}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] uppercase text-slate-400">
                        {a.visualState}
                      </span>
                    </div>

                    {(() => {
                      const rawProv = a.provider || store.defaultProvider || 'openrouter';
                      const dispProv = rawProv === 'gemini' ? 'google' : rawProv;
                      const dispModel = a.model || store.defaultModel || 'default';
                      const isOverride = Boolean(a.provider || a.model);
                      return (
                        <div className="mt-1.5 flex items-center justify-between gap-1.5 font-mono text-[10px] text-slate-400">
                          <span className="inline-flex min-w-0 items-center gap-1 truncate">
                            <Cpu className="h-3 w-3 shrink-0 text-slate-500" />
                            <span
                              className={`shrink-0 rounded px-1 py-0.2 text-[8.5px] font-semibold lowercase ${
                                dispProv === 'google'
                                  ? 'bg-sky-500/20 text-sky-200'
                                  : dispProv === 'vertex'
                                    ? 'bg-emerald-500/20 text-emerald-200'
                                    : dispProv === 'openrouter'
                                      ? 'bg-violet-500/20 text-violet-200'
                                      : 'bg-slate-800 text-slate-300'
                              }${isOverride ? '' : ' opacity-75'}`}
                            >
                              {dispProv}
                            </span>
                            <span className="truncate">{dispModel}</span>
                          </span>
                          <span
                            role="button"
                            tabIndex={0}
                            onClick={(e) => {
                              e.stopPropagation();
                              setCostAgentId((cur) => (cur === a.agentId ? null : a.agentId));
                            }}
                            onMouseEnter={() => setCostAgentId(a.agentId)}
                            onMouseLeave={() => setCostAgentId((cur) => (cur === a.agentId ? null : cur))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                e.stopPropagation();
                                setCostAgentId((cur) => (cur === a.agentId ? null : a.agentId));
                              }
                            }}
                            title={`Input: ${(a.tokensIn || 0).toLocaleString()} tok ($${(a.inputUsd || 0).toFixed(4)}) · Output: ${(a.tokensOut || 0).toLocaleString()} tok ($${(a.outputUsd || 0).toFixed(4)}) · Source: ${a.costSource || 'estimated'}`}
                            className="inline-flex shrink-0 items-center gap-1 rounded px-1 py-0.5 text-slate-300 transition hover:bg-slate-800/80"
                          >
                            ${a.usd.toFixed(4)}
                            {a.costSource === 'estimated' && a.usd > 0 && (
                              <span className="text-[7.5px] text-amber-300">est</span>
                            )}
                          </span>
                        </div>
                      );
                    })()}

                    {costAgentId === a.agentId && (a.tokensIn > 0 || a.tokensOut > 0 || a.usd > 0) && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="mt-1.5 rounded-lg border border-slate-700/80 bg-[#0b0f17]/96 p-2 font-mono text-[9px] text-slate-300 shadow-lg"
                      >
                        <div className="mb-1 flex items-center justify-between text-[8.5px] text-slate-400">
                          <span>COST BREAKDOWN</span>
                          <span className={a.costSource === 'provider' ? 'text-emerald-300' : 'text-amber-300'}>
                            {a.costSource === 'provider' ? 'provider' : a.costSource === 'unpriced' ? 'unpriced' : 'estimated'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">In ({(a.tokensIn || 0).toLocaleString()})</span>
                          <span>${(a.inputUsd || 0).toFixed(4)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Out ({(a.tokensOut || 0).toLocaleString()})</span>
                          <span>${(a.outputUsd || 0).toFixed(4)}</span>
                        </div>
                        {(a.cachedTokens || 0) > 0 && (
                          <div className="flex justify-between">
                            <span className="text-slate-400">Cached</span>
                            <span>{(a.cachedTokens || 0).toLocaleString()} tok</span>
                          </div>
                        )}
                        <div className="mt-0.5 flex justify-between border-t border-slate-800 pt-0.5 font-semibold text-cyan-200">
                          <span>Total</span>
                          <span>${a.usd.toFixed(4)}</span>
                        </div>
                      </div>
                    )}

                    {(() => {
                      const cs = store.cacheStats.agents[a.agentId];
                      if (cs && (cs.tokensSaved > 0 || cs.hits > 0)) {
                        return (
                          <div className="mt-1.5 inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-950/35 px-1.5 py-0.5 font-mono text-[9px] text-emerald-200">
                            <Zap className="h-2.5 w-2.5 text-emerald-400" />
                            Saved ${cs.usdSaved.toFixed(4)} · {formatCompactTokens(cs.tokensSaved)}
                          </div>
                        );
                      }
                      if (a.cacheEnabled) {
                        return (
                          <div className="mt-1.5 inline-flex items-center gap-1 rounded-md border border-cyan-500/25 bg-cyan-950/25 px-1.5 py-0.5 font-mono text-[8.5px] text-cyan-300/90">
                            <Zap className="h-2.5 w-2.5 text-cyan-400" />
                            Smart Cache Armed
                          </div>
                        );
                      }
                      return null;
                    })()}

                    {(() => {
                      const ctx = store.agentContexts[a.agentId];
                      const used = ctx?.contextTokensUsed ?? a.contextTokensUsed ?? 0;
                      const maxCtx = ctx?.modelMaxContext ?? a.modelMaxContext ?? 128000;
                      const pct = maxCtx > 0 ? Math.min(100, Number(((used / maxCtx) * 100).toFixed(1))) : 0;
                      const fillCls =
                        pct >= 85
                          ? 'bg-rose-500'
                          : pct >= 65
                            ? 'bg-amber-400'
                            : 'bg-cyan-400';
                      return (
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation();
                            commandActions.openContextHandoff(a.agentId);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              e.stopPropagation();
                              commandActions.openContextHandoff(a.agentId);
                            }
                          }}
                          title="Click to inspect Context Window or run Smart Handoff Compaction"
                          className="mt-2 rounded-lg border border-slate-800/90 bg-slate-950/70 px-2 py-1 font-mono transition hover:border-cyan-400/50"
                        >
                          <div className="flex items-center justify-between gap-1 text-[8.5px]">
                            <span className="inline-flex items-center gap-1 text-slate-400">
                              <Gauge className="h-2.5 w-2.5 text-cyan-400" />
                              {formatCtxShort(used)} / {formatCtxShort(maxCtx)} ctx
                            </span>
                            {pct >= 85 ? (
                              <span className="rounded bg-rose-500/25 px-1 text-[8px] font-semibold text-rose-200">
                                Reset Rec.
                              </span>
                            ) : (
                              <span className="text-slate-400">{pct}%</span>
                            )}
                          </div>
                          <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                            <div
                              className={`h-full rounded-full transition-all ${fillCls}`}
                              style={{ width: `${Math.max(used > 0 ? 4 : 0, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })()}

                    {a.lastError && (
                      <div className="mt-1 truncate font-mono text-[10px] text-rose-400">
                        {a.lastError}
                      </div>
                    )}
                  </button>
                );
              })}

              {subagents.length > 0 && (
                <div className="mt-2 rounded-xl border border-slate-800/80 bg-slate-950/35">
                  <div className="flex items-center justify-between px-2.5 py-1.5 font-mono text-[9.5px] text-slate-400">
                    <button
                      type="button"
                      onClick={() => setSubagentsOpen((v) => !v)}
                      className="flex items-center gap-1 hover:text-slate-200"
                    >
                      {subagentsOpen ? (
                        <ChevronDown className="h-3 w-3" />
                      ) : (
                        <ChevronRight className="h-3 w-3" />
                      )}
                      {hasRunningSub && (
                        <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_6px_#22d3ee]" />
                      )}
                      <span>Subagents ({subagents.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void commandActions.clearFinishedSubagents()}
                      title="Permanently delete finished/errored subagents"
                      className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[8.5px] font-semibold text-rose-300 transition hover:bg-rose-950/50 hover:text-rose-200"
                    >
                      <Trash2 className="h-2.5 w-2.5" />
                      Clear Finished
                    </button>
                  </div>
                  {subagentsOpen && (
                    <div className="space-y-1 border-t border-slate-800/70 p-2">
                      {subagents.map((sub) => (
                        <div
                          key={sub.agentId}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/70 bg-slate-950/60 px-2 py-1.5 font-mono text-[9.5px]"
                        >
                          <button
                            type="button"
                            onClick={() => commandActions.selectAgent(sub.agentId, false)}
                            className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                          >
                            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${LED_CLASS[sub.visualState]}`} />
                            <span className="truncate text-slate-300">{sub.label}</span>
                            <span className="shrink-0 text-[8.5px] uppercase text-slate-500">
                              {sub.status}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void commandActions.removeAgent(sub.agentId)}
                            title="Delete subagent permanently"
                            className="rounded p-0.5 text-slate-500 hover:bg-rose-950/60 hover:text-rose-300"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {!store.leftRailOpen && (
        <button
          type="button"
          onClick={() => commandActions.toggleLeftRail()}
          aria-label="Expand crew rail"
          className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-slate-700/50 bg-[#0b0f17]/78 px-2.5 py-2 font-mono text-[11px] text-slate-300 shadow-lg backdrop-blur-xl hover:border-cyan-400/50 hover:text-cyan-200"
        >
          <Users className="h-3.5 w-3.5 text-cyan-400" />
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
