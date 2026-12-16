import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  CalendarClock,
  CheckCircle2,
  Coins,
  FileSearch,
  GitBranch,
  LayoutDashboard,
  Loader2,
  PackageSearch,
  Play,
  ReceiptText,
  Scale,
  ShieldAlert,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { runErpWorkflow } from '../lib/api';
import { commandActions, useCommandStore } from '../store/commandStore';

const QUICK_WORKFLOWS = [
  {
    slug: 'invoice-po-reconcile',
    title: 'Invoice-to-PO Audit',
    desc: 'Cross-check vendor invoice CSV against PO ledger & stage approval gate.',
    tier: 'APPROVAL GATE',
    Icon: ReceiptText,
    tone: 'border-amber-500/35 hover:border-amber-400/70 bg-amber-950/15',
  },
  {
    slug: 'three-way-match-ap',
    title: '3-Way AP Match',
    desc: 'Match Invoice + PO + Warehouse Receiving Slip for quantity & price deltas.',
    tier: 'APPROVAL GATE',
    Icon: Scale,
    tone: 'border-cyan-500/35 hover:border-cyan-400/70 bg-cyan-950/15',
  },
  {
    slug: 'inventory-exception-guard',
    title: 'Night Shift Stock Scan',
    desc: 'Detect low stock & stalled orders, drafting supplier restock POs to Outbox.',
    tier: 'STAGE DRAFT',
    Icon: PackageSearch,
    tone: 'border-emerald-500/35 hover:border-emerald-400/70 bg-emerald-950/15',
  },
  {
    slug: 'contract-clause-auditor',
    title: 'Contract Clause Auditor',
    desc: 'Extract renewal windows, Net terms, and liability caps (read-only).',
    tier: 'READ-ONLY',
    Icon: FileSearch,
    tone: 'border-indigo-500/35 hover:border-indigo-400/70 bg-indigo-950/15',
  },
];

function formatDuration(ms?: number): string {
  if (!ms || ms <= 0) return '—';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export function MissionHomeModal() {
  const store = useCommandStore();
  const [launchingSlug, setLaunchingSlug] = useState<string | null>(null);

  const agents = useMemo(
    () =>
      Object.values(store.agents).sort((a, b) =>
        a.agentId === 'agent' ? -1 : b.agentId === 'agent' ? 1 : a.agentId.localeCompare(b.agentId)
      ),
    [store.agents]
  );

  const activeCrewCount = agents.filter((a) => a.visualState === 'streaming').length;
  const totalTokens = agents.reduce((acc, a) => acc + (a.tokensIn || 0) + (a.tokensOut || 0), 0);
  const distinctModels = useMemo(() => {
    const set = new Set<string>();
    for (const a of agents) {
      if (a.model) set.add(a.model.split('/').pop() || a.model);
    }
    return [...set];
  }, [agents]);

  const enabledCronCount = store.cronJobs.filter((j) => j.enabled).length;
  const recentRuns = store.runs.slice(0, 8);

  const handleLaunchWorkflow = async (slug: string) => {
    setLaunchingSlug(slug);
    try {
      commandActions.setMissionHomeOpen(false);
      commandActions.setInspectorTab('transcript');
      await runErpWorkflow(slug, store.selectedAgentId || 'agent');
    } finally {
      setLaunchingSlug(null);
    }
  };

  return (
    <AnimatePresence>
      {store.missionHomeOpen && (
        <motion.div
          key="mission-home-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/72 p-4 backdrop-blur-md"
        >
          <motion.section
            key="mission-home-modal"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="flex max-h-[86vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-slate-700/70 bg-[#0a101b]/96 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800/90 bg-slate-950/60 px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-cyan-400/40 bg-gradient-to-br from-cyan-500/15 to-violet-500/15 p-1.5 shadow-[0_0_16px_rgba(56,189,248,0.22)]">
                  <img
                    src="/brand/cereberus-mark.png"
                    alt="CEREBERUS"
                    className="h-full w-full object-contain drop-shadow-[0_0_6px_rgba(56,189,248,0.75)]"
                  />
                </span>
                <div>
                  <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em]">
                    <span className="bg-gradient-to-r from-cyan-300 via-sky-200 to-violet-400 bg-clip-text text-transparent">
                      {!store.policies.workspaceTitle || store.policies.workspaceTitle.toUpperCase() === 'CERBERUS'
                        ? 'CEREBERUS'
                        : store.policies.workspaceTitle}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="inline-flex items-center gap-1 text-cyan-300">
                      <LayoutDashboard className="h-3 w-3" />
                      Executive Mission Control
                    </span>
                  </div>
                  <h2 className="text-base font-semibold text-slate-100">
                    Fleet Telemetry, Spend Ledger & 1-Click ERP Operations
                  </h2>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    commandActions.setMissionHomeOpen(false);
                    commandActions.setViewMode('graph');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-1.5 font-mono text-[11px] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-100"
                >
                  <GitBranch className="h-3.5 w-3.5 text-cyan-400" />
                  Audit Ledger
                </button>
                <button
                  type="button"
                  onClick={() => commandActions.setMissionHomeOpen(false)}
                  aria-label="Close Mission Overview"
                  className="rounded-xl border border-slate-800 bg-slate-900/70 p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* 4 Executive KPI Cards */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                <div className="rounded-2xl border border-cyan-500/30 bg-cyan-950/20 p-4 font-mono">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-cyan-300/80">
                    <span>Active Crew</span>
                    <Users className="h-3.5 w-3.5" />
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-slate-50">{agents.length}</span>
                    <span className="text-[10.5px] text-cyan-300">
                      {activeCrewCount} running
                    </span>
                  </div>
                  <div className="mt-1 truncate text-[10px] text-slate-400">
                    {distinctModels.length ? distinctModels.slice(0, 2).join(' · ') : 'Default engine ready'}
                  </div>
                </div>

                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-4 font-mono">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-emerald-300/80">
                    <span>Spend & Burn</span>
                    <Coins className="h-3.5 w-3.5" />
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-emerald-100">
                      ${store.budget.spentTodayUsd.toFixed(4)}
                    </span>
                    <span className="text-[10px] text-slate-400">today</span>
                  </div>
                  <div className="mt-1 text-[10px] text-slate-400">
                    Global ${store.budget.globalSpentUsd.toFixed(4)} · {totalTokens.toLocaleString()} tok
                  </div>
                </div>

                <div className="rounded-2xl border border-teal-400/35 bg-gradient-to-br from-emerald-950/35 to-cyan-950/25 p-4 font-mono">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-emerald-300">
                    <span>Cache Savings</span>
                    <Zap className="h-3.5 w-3.5 text-emerald-400" />
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-emerald-200">
                      ${store.cacheStats.global.totalUsdSaved.toFixed(4)}
                    </span>
                    <span className="text-[10px] text-cyan-300">
                      {store.cacheStats.global.hitRatePct}% hit
                    </span>
                  </div>
                  <div className="mt-1 text-[10px] text-slate-300">
                    {store.cacheStats.global.totalTokensSaved.toLocaleString()} tok · {store.cacheStats.global.totalHits} hit{store.cacheStats.global.totalHits === 1 ? '' : 's'}
                  </div>
                </div>

                <div
                  className={`rounded-2xl border p-4 font-mono ${
                    store.approvals.length > 0
                      ? 'border-amber-400/50 bg-amber-950/30'
                      : 'border-slate-800 bg-slate-900/55'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-amber-300/85">
                    <span>Pending Approvals</span>
                    <ShieldAlert className="h-3.5 w-3.5" />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className="text-2xl font-bold text-slate-50">{store.approvals.length}</span>
                    {store.approvals.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          commandActions.setMissionHomeOpen(false);
                          commandActions.openDecisionStage('summary');
                        }}
                        className="rounded-lg border border-amber-400/50 bg-amber-500/20 px-2 py-1 text-[10px] font-semibold text-amber-100 hover:bg-amber-500/30"
                      >
                        Review Now
                      </button>
                    )}
                  </div>
                  <div className="mt-1 text-[10px] text-slate-400">
                    {store.approvals.length > 0 ? 'Operator gate awaiting decision' : 'Zero-trust gates clear'}
                  </div>
                </div>

                <div className="rounded-2xl border border-sky-500/30 bg-sky-950/20 p-4 font-mono">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-sky-300/80">
                    <span>Scheduled Jobs</span>
                    <CalendarClock className="h-3.5 w-3.5" />
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-slate-50">{enabledCronCount}</span>
                    <span className="text-[10px] text-sky-300">
                      {store.cronArmed ? 'ARMED' : 'STANDBY'}
                    </span>
                  </div>
                  <div className="mt-1 text-[10px] text-slate-400">
                    Night Shift: {store.nightShift.beatsToday} beat{store.nightShift.beatsToday === 1 ? '' : 's'} today
                  </div>
                </div>
              </div>

              {/* 1-Click Workflow Starters */}
              <div>
                <div className="mb-2 flex items-center justify-between font-mono text-[10.5px] uppercase tracking-wider text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Play className="h-3 w-3 text-cyan-400" />
                    1-Click Enterprise Workflow Starters
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      commandActions.setMissionHomeOpen(false);
                      commandActions.setErpModalOpen(true);
                    }}
                    className="text-[10px] text-cyan-300 hover:underline"
                  >
                    View all {store.erpSkills.length || 8} ERP skills →
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {QUICK_WORKFLOWS.map((wf) => (
                    <button
                      key={wf.slug}
                      type="button"
                      disabled={launchingSlug !== null}
                      onClick={() => void handleLaunchWorkflow(wf.slug)}
                      className={`flex flex-col justify-between rounded-2xl border p-3.5 text-left transition ${wf.tone}`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <wf.Icon className="h-4 w-4 text-slate-100" />
                          <span className="rounded bg-slate-950/75 px-1.5 py-0.5 font-mono text-[8.5px] font-semibold text-slate-300">
                            {wf.tier}
                          </span>
                        </div>
                        <div className="mt-2 font-mono text-xs font-bold text-slate-100">
                          {wf.title}
                        </div>
                        <div className="mt-1 text-[11px] leading-snug text-slate-400">
                          {wf.desc}
                        </div>
                      </div>
                      <div className="mt-3 inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-cyan-200">
                        {launchingSlug === wf.slug ? (
                          <>
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Launching…
                          </>
                        ) : (
                          <>
                            <Play className="h-2.5 w-2.5" />
                            Run Workflow
                          </>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Stationed Crew Strip */}
              <div>
                <div className="mb-2 flex items-center justify-between font-mono text-[10.5px] uppercase tracking-wider text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3 w-3 text-cyan-400" />
                    Stationed Crew ({agents.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      commandActions.setMissionHomeOpen(false);
                      commandActions.setCrewModalOpen(true);
                    }}
                    className="text-[10px] text-cyan-300 hover:underline"
                  >
                    Manage Crew & Avatars →
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {agents.map((ag) => (
                    <button
                      key={ag.agentId}
                      type="button"
                      onClick={() => {
                        commandActions.selectAgent(ag.agentId, true);
                        commandActions.setMissionHomeOpen(false);
                      }}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-800/90 bg-slate-950/65 px-3 py-2 text-left font-mono transition hover:border-cyan-400/50"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-100">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              ag.visualState === 'streaming'
                                ? 'bg-cyan-400'
                                : ag.visualState === 'approval'
                                  ? 'bg-amber-400'
                                  : ag.visualState === 'error'
                                    ? 'bg-rose-400'
                                    : 'bg-emerald-400/80'
                            }`}
                          />
                          <span className="truncate">{ag.label}</span>
                        </div>
                        <div className="mt-0.5 truncate text-[9.5px] text-slate-400">
                          {ag.model ? (ag.model.split('/').pop() || ag.model) : (ag.role || 'Specialist')}
                        </div>
                      </div>
                      <span className="shrink-0 text-[9px] uppercase text-slate-500">
                        {ag.status || 'idle'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Recent Run History */}
              <div>
                <div className="mb-2 flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-wider text-slate-400">
                  <Activity className="h-3 w-3 text-emerald-400" />
                  Recent Run History ({store.runs.length})
                </div>
                <div className="overflow-hidden rounded-2xl border border-slate-800/90 bg-[#070b12]">
                  {recentRuns.length === 0 ? (
                    <div className="p-5 text-center font-mono text-xs text-slate-500">
                      No completed runs recorded yet. Launch a workflow starter above or issue a directive.
                    </div>
                  ) : (
                    <table className="w-full border-collapse font-mono text-[11px]">
                      <thead>
                        <tr className="border-b border-slate-800 bg-slate-900/85 text-left text-[10px] uppercase tracking-wider text-slate-400">
                          <th className="px-3.5 py-2">Workflow / Directive</th>
                          <th className="px-3 py-2">Agent</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2">Duration</th>
                          <th className="px-3.5 py-2 text-right">Cost</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentRuns.map((r) => {
                          const ok = r.outcome === 'succeeded' || r.reason === 'done';
                          return (
                            <tr
                              key={r.runId}
                              className="border-b border-slate-800/60 hover:bg-white/[0.02] last:border-b-0"
                            >
                              <td className="max-w-[18rem] truncate px-3.5 py-2 text-slate-200">
                                {r.prompt || r.summary || r.runId}
                              </td>
                              <td className="px-3 py-2 text-slate-400">
                                {(store.agents[r.agentId]?.label || r.agentId).toUpperCase()}
                              </td>
                              <td className="px-3 py-2">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-semibold uppercase ${
                                    ok
                                      ? 'bg-emerald-500/15 text-emerald-300'
                                      : 'bg-amber-500/15 text-amber-300'
                                  }`}
                                >
                                  {ok && <CheckCircle2 className="h-2.5 w-2.5" />}
                                  {r.outcome || r.reason || 'done'}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-slate-400">{formatDuration(r.durationMs)}</td>
                              <td className="px-3.5 py-2 text-right text-emerald-300">
                                ${Number(r.usd || 0).toFixed(4)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
