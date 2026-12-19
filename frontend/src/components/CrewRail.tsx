import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Cpu, Gauge, Users, Zap } from 'lucide-react';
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
  const agents = Object.values(store.agents).sort((a, b) =>
    a.agentId === 'agent' ? -1 : b.agentId === 'agent' ? 1 : a.agentId.localeCompare(b.agentId)
  );

  const totalUsd = agents.reduce((acc, a) => acc + (a.usd || 0), 0);
  const totalTokens = agents.reduce((acc, a) => acc + (a.tokensIn || 0) + (a.tokensOut || 0), 0);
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
            <div className="border-b border-slate-800/70 bg-slate-950/40 px-3.5 py-2 font-mono text-[10px]">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="text-slate-500">BURN RATE</div>
                  <div className="text-slate-200">${totalUsd.toFixed(4)}</div>
                </div>
                <div>
                  <div className="text-slate-500">TOKENS</div>
                  <div className="text-slate-200">{totalTokens.toLocaleString()}</div>
                </div>
              </div>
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
                                  : dispProv === 'openrouter'
                                    ? 'bg-violet-500/20 text-violet-200'
                                    : 'bg-slate-800 text-slate-300'
                              }${isOverride ? '' : ' opacity-75'}`}
                            >
                              {dispProv}
                            </span>
                            <span className="truncate">{dispModel}</span>
                          </span>
                          <span className="shrink-0 text-slate-300">${a.usd.toFixed(4)}</span>
                        </div>
                      );
                    })()}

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
