import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  GitBranch,
  Search,
  ShieldAlert,
  Wrench,
  XCircle,
} from 'lucide-react';
import { downloadComplianceExport } from '../lib/api';
import { useCommandStore } from '../store/commandStore';
import type { RunRecord } from '../types/cerberus';

interface DagNode {
  id: string;
  col: number;
  row: number;
  kind: 'prompt' | 'tool' | 'approval' | 'outcome';
  title: string;
  subtitle: string;
  status: 'ok' | 'running' | 'warn' | 'error' | 'neutral';
  detail: string;
}

function outcomeTone(outcome?: string): DagNode['status'] {
  const s = String(outcome || '').toLowerCase();
  if (s === 'succeeded' || s === 'done' || s === 'ok') return 'ok';
  if (s === 'running' || s === 'streaming') return 'running';
  if (s === 'failed' || s === 'error' || s === 'refused') return 'error';
  if (s === 'asked' || s === 'blocked' || s === 'out_of_budget' || s === 'step_limit') return 'warn';
  return 'neutral';
}

export function ExecutionGraphView() {
  const store = useCommandStore();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'ok' | 'error'>('all');
  const [selectedRunId, setSelectedRunId] = useState<string>('');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('');
  const [exportDigest, setExportDigest] = useState<string>('');
  const [exportBusy, setExportBusy] = useState<boolean>(false);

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

  // Build interactive DAG nodes for the selected run (falling back to live tools/approvals if empty)
  const dagNodes = useMemo<DagNode[]>(() => {
    const nodes: DagNode[] = [];
    if (!activeRun) {
      nodes.push({
        id: 'empty-root',
        col: 0,
        row: 0,
        kind: 'prompt',
        title: 'Awaiting Execution',
        subtitle: 'No runs recorded yet',
        status: 'neutral',
        detail: 'Issue a directive from the bottom Command Bar or wait for an autonomous routine/channel run.',
      });
      return nodes;
    }

    nodes.push({
      id: `prompt:${activeRun.runId}`,
      col: 0,
      row: 0,
      kind: 'prompt',
      title: `${activeRun.agentId.toUpperCase()} · ${activeRun.trigger || 'directive'}`,
      subtitle: activeRun.model || 'default model',
      status: 'neutral',
      detail: activeRun.prompt || activeRun.summary || `Run ${activeRun.runId}`,
    });

    const liveTools = store.tools.filter((t) => t.runId === activeRun.runId);
    const mergedTools =
      activeRun.toolCalls && activeRun.toolCalls.length > 0
        ? activeRun.toolCalls.map((t, i) => ({
            id: t.callId || `tc_${i}`,
            name: t.name || 'tool',
            ok: t.ok !== false,
            running: false,
            ms: t.ms,
            args: t.argsSummary || '',
          }))
        : liveTools.map((t) => ({
            id: t.callId,
            name: t.name,
            ok: t.ok !== false,
            running: t.status === 'running',
            ms: t.ms,
            args: t.argsSummary,
          }));

    mergedTools.slice(0, 6).forEach((t, idx) => {
      nodes.push({
        id: `tool:${t.id}`,
        col: 1,
        row: idx,
        kind: 'tool',
        title: t.name,
        subtitle: t.running ? 'running…' : t.ms != null ? `${Math.round(t.ms)} ms` : t.ok ? 'ok' : 'error',
        status: t.running ? 'running' : t.ok ? 'ok' : 'error',
        detail: t.args || `Tool call ${t.id}`,
      });
    });

    const liveApprovals = store.approvals.filter((a) => a.runId === activeRun.runId);
    const histApprovals = activeRun.approvals || [];
    const approvalCountStart = mergedTools.slice(0, 6).length;

    liveApprovals.forEach((a, idx) => {
      nodes.push({
        id: `appr:${a.promptId}`,
        col: 1,
        row: approvalCountStart + idx,
        kind: 'approval',
        title: `APPROVAL · ${a.tool}`,
        subtitle: 'pending',
        status: 'warn',
        detail: `${a.scope}: ${a.argsSummary || a.promptId}`,
      });
    });

    histApprovals.forEach((a, idx) => {
      nodes.push({
        id: `happr:${a.promptId || idx}`,
        col: 1,
        row: approvalCountStart + liveApprovals.length + idx,
        kind: 'approval',
        title: `APPROVAL · ${a.tool || 'consent'}`,
        subtitle: a.decision || 'recorded',
        status: a.decision === 'deny' ? 'error' : 'ok',
        detail: `Decision: ${a.decision || 'unknown'}`,
      });
    });

    const outcomeLabel = activeRun.outcome || activeRun.reason || 'completed';
    const latency =
      activeRun.durationMs != null
        ? `${(activeRun.durationMs / 1000).toFixed(2)}s`
        : activeRun.endedAt && activeRun.startedAt
          ? `${((activeRun.endedAt - activeRun.startedAt) / 1000).toFixed(2)}s`
          : '—';

    nodes.push({
      id: `out:${activeRun.runId}`,
      col: 2,
      row: 0,
      kind: 'outcome',
      title: outcomeLabel.toUpperCase(),
      subtitle: `${activeRun.turns ?? 1} turns · $${(activeRun.usd ?? 0).toFixed(4)} · ${latency}`,
      status: outcomeTone(outcomeLabel),
      detail: activeRun.failureCode
        ? `Failure code: ${activeRun.failureCode}`
        : `Tokens in=${activeRun.tokensIn ?? 0}, out=${activeRun.tokensOut ?? 0} · Cost $${(activeRun.usd ?? 0).toFixed(5)}`,
    });

    return nodes;
  }, [activeRun, store.tools, store.approvals]);

  const inspectedNode =
    dagNodes.find((n) => n.id === selectedNodeId) || dagNodes[0] || null;

  const col0 = dagNodes.filter((n) => n.col === 0);
  const col1 = dagNodes.filter((n) => n.col === 1);
  const col2 = dagNodes.filter((n) => n.col === 2);

  const toneBorder: Record<DagNode['status'], string> = {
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
      {/* Top Pane: Interactive Execution DAG */}
      <section className="flex min-h-[250px] flex-col overflow-hidden rounded-2xl border border-slate-700/60 bg-[#0b1019]/88 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-2.5">
          <div className="flex items-center gap-2 font-mono text-xs font-semibold tracking-wider text-slate-200">
            <GitBranch className="h-3.5 w-3.5 text-cyan-400" />
            EXECUTION GRAPH
            {activeRun && (
              <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-normal text-slate-400">
                {activeRun.runId}
              </span>
            )}
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            Click any node to inspect prompt, tool args, or approval payload
          </span>
        </div>

        <div className="relative grid flex-1 grid-cols-1 gap-4 overflow-auto p-4 md:grid-cols-3 md:items-center">
          {/* Column 0: Directive */}
          <div className="space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
              1. Directive / Trigger
            </div>
            {col0.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => setSelectedNodeId(n.id)}
                className={`w-full rounded-xl border p-3 text-left font-mono transition ${toneBorder[n.status]} ${
                  inspectedNode?.id === n.id ? 'ring-2 ring-cyan-400/60' : ''
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <Cpu className="h-3.5 w-3.5 text-cyan-400" />
                  <span className="truncate">{n.title}</span>
                </div>
                <div className="mt-1 truncate text-[10px] text-slate-400">{n.subtitle}</div>
              </button>
            ))}
          </div>

          {/* Column 1: Tool Calls & Approvals */}
          <div className="space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
              2. Tool Calls & Approvals ({col1.length})
            </div>
            {col1.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 p-3 text-center font-mono text-[11px] text-slate-500">
                Direct model response (0 tool steps)
              </div>
            ) : (
              <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                {col1.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setSelectedNodeId(n.id)}
                    className={`w-full rounded-xl border px-3 py-2 text-left font-mono transition ${toneBorder[n.status]} ${
                      inspectedNode?.id === n.id ? 'ring-2 ring-cyan-400/60' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                      <span className="inline-flex items-center gap-1.5 truncate">
                        {n.kind === 'approval' ? (
                          <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
                        ) : (
                          <Wrench className="h-3.5 w-3.5 text-sky-400" />
                        )}
                        {n.title}
                      </span>
                      <span className="shrink-0 text-[10px] text-slate-400">{n.subtitle}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Column 2: Settlement / Outcome */}
          <div className="space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
              3. Settlement & Cost
            </div>
            {col2.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => setSelectedNodeId(n.id)}
                className={`w-full rounded-xl border p-3 text-left font-mono transition ${toneBorder[n.status]} ${
                  inspectedNode?.id === n.id ? 'ring-2 ring-cyan-400/60' : ''
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  {n.status === 'error' ? (
                    <XCircle className="h-3.5 w-3.5 text-rose-400" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  )}
                  <span>{n.title}</span>
                </div>
                <div className="mt-1 text-[10px] text-slate-300">{n.subtitle}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Selected Node Payload Bar */}
        {inspectedNode && (
          <div className="border-t border-slate-800/80 bg-slate-950/70 px-4 py-2 font-mono text-[11px] text-slate-300">
            <span className="mr-2 text-cyan-400">[{inspectedNode.kind.toUpperCase()}]</span>
            <span className="break-all">{inspectedNode.detail}</span>
          </div>
        )}
      </section>

      {/* Bottom Pane: Filterable Audit Ledger */}
      <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-700/60 bg-[#0b1019]/88 shadow-2xl backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 px-4 py-2.5">
          <div className="flex items-center gap-2 font-mono text-xs font-semibold tracking-wider text-slate-200">
            <Clock className="h-3.5 w-3.5 text-cyan-400" />
            AUDIT LEDGER
            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-400">
              {filteredRuns.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter runs, models, prompts…"
                className="w-52 rounded-lg border border-slate-700/80 bg-slate-950 py-1 pl-8 pr-2.5 font-mono text-[11px] text-slate-200 outline-none focus:border-cyan-400/60"
              />
            </div>

            {(['all', 'ok', 'error'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-lg px-2.5 py-1 font-mono text-[10px] uppercase transition ${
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
                <th className="px-3 py-2">Model</th>
                <th className="px-3 py-2">Trigger</th>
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
                  return (
                    <tr
                      key={r.runId}
                      onClick={() => setSelectedRunId(r.runId)}
                      className={`cursor-pointer transition ${
                        isSelected ? 'bg-cyan-950/30' : 'hover:bg-slate-900/60'
                      }`}
                    >
                      <td className="px-4 py-2 text-slate-400">
                        {r.startedAt ? new Date(r.startedAt).toLocaleTimeString() : '—'}
                      </td>
                      <td className="px-3 py-2 font-semibold text-slate-200">{r.agentId}</td>
                      <td className="max-w-[160px] truncate px-3 py-2 text-slate-400">
                        {r.model || '—'}
                      </td>
                      <td className="px-3 py-2 text-slate-400">{r.trigger || 'directive'}</td>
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
