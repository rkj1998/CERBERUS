import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock,
  Code2,
  Database,
  Download,
  FileSearch,
  GitBranch,
  Search,
  Send,
  ShieldAlert,
  Wrench,
  XCircle,
} from 'lucide-react';
import { downloadComplianceExport } from '../lib/api';
import { useCommandStore } from '../store/commandStore';
import type { ExecutionStepRecord, RunRecord } from '../types/cerberus';

function outcomeTone(outcome?: string): ExecutionStepRecord['status'] {
  const s = String(outcome || '').toLowerCase();
  if (s === 'succeeded' || s === 'done' || s === 'ok' || s === 'auto_approved') return 'ok';
  if (s === 'running' || s === 'streaming') return 'running';
  if (s === 'failed' || s === 'error' || s === 'refused') return 'error';
  if (s === 'asked' || s === 'blocked' || s === 'warn' || s === 'awaiting_approval') return 'warn';
  return 'neutral';
}

function StepIcon({ kind, status }: { kind: string; status: ExecutionStepRecord['status'] }) {
  if (status === 'error') return <XCircle className="h-3.5 w-3.5 text-rose-400" />;
  if (kind === 'read') return <FileSearch className="h-3.5 w-3.5 text-cyan-400" />;
  if (kind === 'query') return <Database className="h-3.5 w-3.5 text-sky-400" />;
  if (kind === 'approval') return <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />;
  if (kind === 'outbox' || kind === 'commit') return <Send className="h-3.5 w-3.5 text-emerald-400" />;
  if (kind === 'analyze') return <Wrench className="h-3.5 w-3.5 text-indigo-400" />;
  return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />;
}

export function ExecutionGraphView() {
  const store = useCommandStore();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'ok' | 'error'>('all');
  const [selectedRunId, setSelectedRunId] = useState<string>('');
  const [selectedStepId, setSelectedStepId] = useState<string>('');
  const [inspectMode, setInspectMode] = useState<'business' | 'dev'>('business');
  const [devSearch, setDevSearch] = useState('');
  const [exportDigest, setExportDigest] = useState('');
  const [exportBusy, setExportBusy] = useState(false);

  const handleExport = async (fmt: 'json' | 'csv') => {
    setExportBusy(true);
    try {
      const r = await downloadComplianceExport(fmt);
      if (r.ok && r.digest) {
        setExportDigest(`${fmt.toUpperCase()} · ${r.digest.slice(0, 22)}…`);
      }
    } finally {
      setExportBusy(false);
    }
  };

  // Merge live in-flight agents with durable /api/runs history
  const allRuns = useMemo<RunRecord[]>(() => {
    const byId = new Map<string, RunRecord>();
    for (const r of store.runs) {
      if (r.runId) byId.set(r.runId, r);
    }
    for (const a of Object.values(store.agents)) {
      if (a.runId && !byId.has(a.runId)) {
        byId.set(a.runId, {
          runId: a.runId,
          agentId: a.agentId,
          model: a.model,
          trigger: a.trigger || 'directive',
          outcome: a.status,
          turns: a.turns,
          usd: a.usd,
          tokensIn: a.tokensIn,
          tokensOut: a.tokensOut,
          startedAt: a.updatedAt,
        });
      }
    }
    return Array.from(byId.values()).sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
  }, [store.runs, store.agents]);

  const filteredRuns = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allRuns.filter((r) => {
      const tone = outcomeTone(r.outcome || r.reason);
      if (filter === 'ok' && tone !== 'ok') return false;
      if (filter === 'error' && tone !== 'error') return false;
      if (!q) return true;
      const hay = `${r.runId} ${r.agentId} ${r.model || ''} ${r.trigger || ''} ${r.prompt || ''} ${r.outcome || r.reason || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [allRuns, query, filter]);

  const activeRun =
    filteredRuns.find((r) => r.runId === selectedRunId) || filteredRuns[0] || null;

  // Build true multi-step timeline for the selected run
  const timelineSteps = useMemo<ExecutionStepRecord[]>(() => {
    if (!activeRun) return [];
    if (Array.isArray(activeRun.steps) && activeRun.steps.length > 0) {
      return activeRun.steps;
    }
    const out: ExecutionStepRecord[] = [
      {
        id: `prompt:${activeRun.runId}`,
        label: 'Directive Input',
        kind: 'read',
        status: 'ok',
        startedAt: activeRun.startedAt || Date.now(),
        durationMs: 0,
        businessSummary: activeRun.prompt || `Triggered ${activeRun.agentId} (${activeRun.trigger || 'directive'}).`,
        inputJson: { agentId: activeRun.agentId, model: activeRun.model, prompt: activeRun.prompt || '' },
        outputJson: { accepted: true },
      },
    ];
    const tools = activeRun.toolCalls || [];
    tools.forEach((t, i) => {
      out.push({
        id: `tool:${t.callId || i}`,
        label: t.name || 'Tool Step',
        kind: 'query',
        status: t.ok === false ? 'error' : 'ok',
        startedAt: activeRun.startedAt || Date.now(),
        durationMs: Number(t.ms || 0),
        businessSummary: `Executed ${t.name || 'tool'} (${t.argsSummary || 'no args'}).`,
        inputJson: { callId: t.callId, argsSummary: t.argsSummary },
        outputJson: { ok: t.ok !== false, ms: t.ms },
      });
    });
    const apprs = activeRun.approvals || [];
    apprs.forEach((a, i) => {
      out.push({
        id: `appr:${a.promptId || i}`,
        label: `Approval: ${a.tool || 'consent'}`,
        kind: 'approval',
        status: a.decision === 'deny' ? 'error' : 'ok',
        startedAt: activeRun.endedAt || Date.now(),
        durationMs: 0,
        businessSummary: `Operator decision: ${a.decision || 'recorded'}.`,
        inputJson: a,
        outputJson: { decision: a.decision },
      });
    });
    out.push({
      id: `end:${activeRun.runId}`,
      label: `Outcome: ${(activeRun.outcome || activeRun.reason || 'done').toUpperCase()}`,
      kind: 'commit',
      status: outcomeTone(activeRun.outcome || activeRun.reason),
      startedAt: activeRun.endedAt || Date.now(),
      durationMs: activeRun.durationMs || 0,
      businessSummary: `Completed in ${activeRun.turns ?? 1} turn(s) · Cost $${(activeRun.usd ?? 0).toFixed(4)}.`,
      inputJson: { turns: activeRun.turns, tokensIn: activeRun.tokensIn, tokensOut: activeRun.tokensOut },
      outputJson: { outcome: activeRun.outcome || activeRun.reason, usd: activeRun.usd },
    });
    return out;
  }, [activeRun]);

  const activeStep =
    timelineSteps.find((s) => s.id === selectedStepId) || timelineSteps[0] || null;

  const filteredSse = useMemo(() => {
    const q = devSearch.trim().toLowerCase();
    if (!q) return store.sseLog.slice(0, 30);
    return store.sseLog
      .filter((e) => e.name.toLowerCase().includes(q) || JSON.stringify(e.payload).toLowerCase().includes(q))
      .slice(0, 30);
  }, [store.sseLog, devSearch]);

  const toneBorder: Record<ExecutionStepRecord['status'], string> = {
    ok: 'border-emerald-500/45 bg-emerald-950/20 text-emerald-100',
    running: 'border-cyan-400/60 bg-cyan-950/25 text-cyan-100',
    warn: 'border-amber-500/50 bg-amber-950/25 text-amber-100',
    error: 'border-rose-500/50 bg-rose-950/25 text-rose-100',
    neutral: 'border-slate-700/70 bg-slate-900/70 text-slate-100',
  };

  return (
    <motion.div
      key="execution-graph-view"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="fixed inset-x-0 top-16 bottom-20 z-20 mx-auto flex max-w-6xl flex-col gap-3 px-4"
    >
      {/* Top Pane: Multi-Step Execution Timeline + Deep Process Inspector */}
      <section className="flex max-h-[54%] min-h-[290px] flex-col overflow-hidden rounded-2xl border border-slate-700/60 bg-[#0b1019]/90 shadow-2xl backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 px-4 py-2">
          <div className="flex items-center gap-2 font-mono text-xs font-semibold tracking-wider text-slate-200">
            <GitBranch className="h-3.5 w-3.5 text-cyan-400" />
            DEEP PROCESS TIMELINE
            {activeRun && (
              <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-normal text-slate-400">
                {activeRun.prompt || activeRun.runId}
              </span>
            )}
          </div>

          {/* Business View vs Developer Logs Toggle */}
          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950/70 p-0.5 font-mono text-[10px]">
            <button
              type="button"
              onClick={() => setInspectMode('business')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                inspectMode === 'business'
                  ? 'bg-cyan-500/20 text-cyan-100 ring-1 ring-cyan-400/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Briefcase className="h-3 w-3" />
              Business View
            </button>
            <button
              type="button"
              onClick={() => setInspectMode('dev')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                inspectMode === 'dev'
                  ? 'bg-cyan-500/20 text-cyan-100 ring-1 ring-cyan-400/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Code2 className="h-3 w-3" />
              Developer Logs
            </button>
          </div>
        </div>

        {/* Horizontal Interactive Step Pipeline */}
        <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-800/70 bg-slate-950/40 px-4 py-3">
          {timelineSteps.length === 0 ? (
            <div className="w-full py-2 text-center font-mono text-xs text-slate-500">
              No execution steps recorded yet. Trigger an ERP Quick-Start workflow or send a prompt.
            </div>
          ) : (
            timelineSteps.map((step, idx) => {
              const selected = activeStep?.id === step.id;
              return (
                <div key={step.id} className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedStepId(step.id)}
                    className={`min-w-[160px] rounded-xl border px-3 py-2 text-left font-mono transition ${toneBorder[step.status]} ${
                      selected ? 'ring-2 ring-cyan-400/70' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <StepIcon kind={step.kind} status={step.status} />
                        {step.label}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[9px] text-slate-400">
                      <span className="uppercase">{step.kind}</span>
                      <span>{step.durationMs > 0 ? `${step.durationMs}ms` : 'instant'}</span>
                    </div>
                  </button>
                  {idx < timelineSteps.length - 1 && (
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-600" />
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Deep Process Inspector Body */}
        <div className="flex-1 overflow-auto p-3.5">
          {inspectMode === 'business' ? (
            <div className="space-y-3">
              {activeStep && (
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-200">
                  <span className="mr-2 font-mono text-[10px] uppercase text-cyan-400">
                    {activeStep.label}:
                  </span>
                  {activeStep.businessSummary}
                </div>
              )}

              {activeRun?.diffRows && activeRun.diffRows.length > 0 ? (
                <div className="overflow-hidden rounded-xl border border-slate-800/90">
                  <table className="w-full border-collapse text-left font-mono text-[11px]">
                    <thead className="bg-slate-950/90 text-[10px] uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-1.5">Item / SKU</th>
                        <th className="px-3 py-1.5">Field</th>
                        <th className="px-3 py-1.5">Expected</th>
                        <th className="px-3 py-1.5">Actual</th>
                        <th className="px-3 py-1.5">Variance</th>
                        <th className="px-3 py-1.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 bg-slate-950/40">
                      {activeRun.diffRows.map((d, i) => (
                        <tr key={i}>
                          <td className="px-3 py-1.5 font-semibold text-slate-200">{d.item}</td>
                          <td className="px-3 py-1.5 text-slate-400">{d.field}</td>
                          <td className="px-3 py-1.5 text-slate-300">{d.expected}</td>
                          <td className="px-3 py-1.5 text-slate-200">{d.actual}</td>
                          <td className="px-3 py-1.5 text-amber-200">{d.variance}</td>
                          <td className="px-3 py-1.5 text-right">
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[9px] uppercase ${
                                d.status === 'flagged'
                                  ? 'border-amber-500/45 bg-amber-950/40 text-amber-200'
                                  : 'border-emerald-500/40 bg-emerald-950/35 text-emerald-300'
                              }`}
                            >
                              {d.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="font-mono text-[11px] text-slate-500">
                  No line-item variance table for this run. Switch to Developer Logs for raw JSON payloads.
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="space-y-1.5">
                <div className="font-mono text-[10px] uppercase text-slate-400">
                  Selected Step Raw JSON ({activeStep?.label || 'none'})
                </div>
                <pre className="max-h-36 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-2.5 font-mono text-[10px] text-cyan-200">
                  {JSON.stringify(
                    {
                      id: activeStep?.id,
                      startedAt: activeStep?.startedAt ? new Date(activeStep.startedAt).toISOString() : null,
                      durationMs: activeStep?.durationMs,
                      input: activeStep?.inputJson,
                      output: activeStep?.outputJson,
                    },
                    null,
                    2
                  )}
                </pre>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase text-slate-400">
                    Live SSE Event Log ({filteredSse.length})
                  </span>
                  <input
                    type="search"
                    value={devSearch}
                    onChange={(e) => setDevSearch(e.target.value)}
                    placeholder="Search events…"
                    className="w-36 rounded border border-slate-800 bg-slate-950 px-2 py-0.5 font-mono text-[10px] text-slate-200 outline-none focus:border-cyan-400/50"
                  />
                </div>
                <div className="max-h-36 space-y-1 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-2 font-mono text-[10px]">
                  {filteredSse.length === 0 ? (
                    <div className="text-slate-500">No SSE frames captured yet.</div>
                  ) : (
                    filteredSse.map((ev) => (
                      <div key={ev.id} className="truncate text-slate-300">
                        <span className="text-slate-500">{new Date(ev.ts).toTimeString().slice(0, 8)}</span>{' '}
                        <span className="text-cyan-400">{ev.name}</span>{' '}
                        <span className="text-slate-400">{JSON.stringify(ev.payload)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Bottom Pane: Filterable Audit Ledger + Signed Compliance Export */}
      <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-700/60 bg-[#0b1019]/90 shadow-2xl backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 px-4 py-2">
          <div className="flex items-center gap-2 font-mono text-xs font-semibold tracking-wider text-slate-200">
            <Clock className="h-3.5 w-3.5 text-cyan-400" />
            AUDIT LEDGER
            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-400">
              {filteredRuns.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1.5 h-3.5 w-3.5 text-slate-500" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter runs, models, prompts…"
                className="w-44 rounded-lg border border-slate-700/80 bg-slate-950 py-1 pl-8 pr-2 font-mono text-[11px] text-slate-200 outline-none focus:border-cyan-400/60"
              />
            </div>

            {(['all', 'ok', 'error'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-lg px-2 py-1 font-mono text-[10px] uppercase transition ${
                  filter === f
                    ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/50'
                    : 'text-slate-400 hover:bg-slate-800/70'
                }`}
              >
                {f}
              </button>
            ))}

            <span className="h-4 w-px bg-slate-800" />

            <button
              type="button"
              disabled={exportBusy}
              onClick={() => void handleExport('json')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/60 hover:text-cyan-100 disabled:opacity-45"
            >
              <Download className="h-3 w-3 text-cyan-400" />
              Export JSON
            </button>
            <button
              type="button"
              disabled={exportBusy}
              onClick={() => void handleExport('csv')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/60 hover:text-cyan-100 disabled:opacity-45"
            >
              <Download className="h-3 w-3 text-emerald-400" />
              Export CSV
            </button>
            {exportDigest && (
              <span className="hidden rounded border border-emerald-500/35 bg-emerald-950/30 px-2 py-0.5 font-mono text-[9px] text-emerald-300 lg:inline">
                {exportDigest}
              </span>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-auto">
          <table className="w-full border-collapse text-left font-mono text-[11px]">
            <thead className="sticky top-0 bg-slate-950/90 text-[10px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">Time</th>
                <th className="px-3 py-2">Agent</th>
                <th className="px-3 py-2">Workflow / Prompt</th>
                <th className="px-3 py-2">Steps</th>
                <th className="px-3 py-2">Latency</th>
                <th className="px-3 py-2">Cost</th>
                <th className="px-4 py-2 text-right">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredRuns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No runs in the sidecar ledger match this filter.
                  </td>
                </tr>
              ) : (
                filteredRuns.map((r) => {
                  const isSelected = activeRun?.runId === r.runId;
                  const tone = outcomeTone(r.outcome || r.reason);
                  const ms =
                    r.durationMs ?? (r.endedAt && r.startedAt ? r.endedAt - r.startedAt : undefined);
                  const stepCount = r.steps?.length || (r.toolCalls?.length || 0) + 1;
                  return (
                    <tr
                      key={r.runId}
                      onClick={() => {
                        setSelectedRunId(r.runId);
                        setSelectedStepId('');
                      }}
                      className={`cursor-pointer transition ${
                        isSelected ? 'bg-cyan-950/30' : 'hover:bg-slate-900/60'
                      }`}
                    >
                      <td className="px-4 py-2 text-slate-400">
                        {r.startedAt ? new Date(r.startedAt).toLocaleTimeString() : '—'}
                      </td>
                      <td className="px-3 py-2 font-semibold text-slate-200">{r.agentId}</td>
                      <td className="max-w-[240px] truncate px-3 py-2 text-slate-300">
                        {r.prompt || r.model || r.runId}
                      </td>
                      <td className="px-3 py-2 text-slate-400">{stepCount}</td>
                      <td className="px-3 py-2 text-slate-300">
                        {ms != null ? `${(ms / 1000).toFixed(2)}s` : '—'}
                      </td>
                      <td className="px-3 py-2 text-slate-200">${(r.usd ?? 0).toFixed(4)}</td>
                      <td className="px-4 py-2 text-right">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-[10px] uppercase ${toneBorder[tone]}`}
                        >
                          {r.outcome || r.reason || 'done'}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </motion.div>
  );
}
