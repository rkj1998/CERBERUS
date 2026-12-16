import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Building2,
  Cpu,
  GitBranch,
  Loader2,
  Maximize2,
  Minimize2,
  Rocket,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { commandActions } from '../store/commandStore';
import type {
  ElicitationAgentDraft,
  ElicitationForm,
  WorkspacePresetId,
} from '../types/cerberus';

interface SquadSetupCardProps {
  form: ElicitationForm;
}

const ORCHESTRATION_OPTIONS: Array<{
  id: 'supervisor' | 'parallel' | 'sequential';
  label: string;
  hint: string;
}> = [
  { id: 'supervisor', label: 'Supervisor', hint: 'Lead routes & reviews' },
  { id: 'parallel', label: 'Parallel Fan-Out', hint: 'Run specialists concurrently' },
  { id: 'sequential', label: 'Sequential', hint: 'Handoff chain pipeline' },
];

const ROOM_LAYOUT_OPTIONS: Array<{ id: WorkspacePresetId; label: string }> = [
  { id: 'department-cubicles', label: 'Department Cubicles' },
  { id: 'executive-suite', label: 'Glass Executive Suite' },
  { id: 'high-density-ops', label: 'Ops Cluster' },
  { id: 'minimalist-zen', label: 'Minimalist Zen Studio' },
];

function shortModelLabel(model: string): string {
  const m = String(model || '').trim();
  if (!m) return 'Default';
  const parts = m.split('/');
  return parts[parts.length - 1].slice(0, 26);
}

export function SquadSetupCard({ form }: SquadSetupCardProps) {
  const [agents, setAgents] = useState<ElicitationAgentDraft[]>(() =>
    form.agents.map((a) => ({ ...a, cacheEnabled: a.cacheEnabled !== false }))
  );
  const [orchestrationPattern, setOrchestrationPattern] = useState<
    'supervisor' | 'parallel' | 'sequential'
  >(form.orchestrationPattern || 'supervisor');
  const [roomLayout, setRoomLayout] = useState<WorkspacePresetId>(
    form.roomLayout || 'department-cubicles'
  );
  const [approvalMode, setApprovalMode] = useState<'ask' | 'auto' | 'full'>(
    form.approvalMode || 'ask'
  );
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const modelOptions = useMemo(() => {
    const opts: Array<{ value: string; label: string; provider: string; model: string }> = [
      {
        value: '',
        label: `Use Overseer Default (${shortModelLabel(form.defaultModel)})`,
        provider: '',
        model: '',
      },
    ];
    for (const p of form.availableProviders || []) {
      const models = Array.isArray(p.models) && p.models.length
        ? p.models
        : (p.defaultModel ? [p.defaultModel] : []);
      for (const m of models) {
        const val = `${p.id}::${m}`;
        if (!opts.some((o) => o.value === val)) {
          opts.push({
            value: val,
            label: `${p.label} · ${shortModelLabel(m)}${p.id === 'ollama' ? ' (Local)' : ''}`,
            provider: p.id,
            model: m,
          });
        }
      }
    }
    return opts;
  }, [form.availableProviders, form.defaultModel]);

  const updateAgentEngine = (idx: number, rawVal: string) => {
    setAgents((prev) =>
      prev.map((a, i) => {
        if (i !== idx) return a;
        if (!rawVal) return { ...a, provider: '', model: '' };
        const [prov, ...rest] = rawVal.split('::');
        return { ...a, provider: prov || '', model: rest.join('::') || '' };
      })
    );
  };

  const updateAgentCallsign = (idx: number, callsign: string) => {
    setAgents((prev) =>
      prev.map((a, i) => (i === idx ? { ...a, callsign: callsign.toUpperCase() } : a))
    );
  };

  const toggleAgentCache = (idx: number) => {
    setAgents((prev) =>
      prev.map((a, i) => (i === idx ? { ...a, cacheEnabled: a.cacheEnabled === false } : a))
    );
  };

  const handleDeploy = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await commandActions.submitElicitation({
        formId: form.formId,
        orchestrationPattern,
        roomLayout,
        approvalMode,
        agents: agents.map((a) => ({
          callsign: a.callsign.trim() || 'SPECIALIST',
          role: a.role,
          persona: a.persona,
          avatarId: a.suggestedAvatarId,
          avatarColor: a.suggestedColor,
          provider: a.provider || undefined,
          model: a.model || undefined,
          approvalMode,
          capabilities: a.capabilities,
          cacheEnabled: a.cacheEnabled !== false,
        })),
      });
      if (!res.ok) {
        setError(res.error || 'Deployment failed');
      } else {
        setExpanded(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const cardBody = (
    <div
      className={`rounded-2xl border border-cyan-400/45 bg-gradient-to-b from-[#0d1828]/96 to-[#080e18]/98 font-mono text-xs shadow-2xl ${
        expanded ? 'w-full max-w-2xl p-5' : 'p-3'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            Squad & Workspace Provisioning
          </div>
          <div className={`mt-0.5 font-semibold text-slate-100 ${expanded ? 'text-sm' : 'text-[11.5px]'}`}>
            {form.title}
          </div>
          <div className="mt-0.5 text-[10px] leading-snug text-slate-400">
            {form.summary}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            title={expanded ? 'Dock in transcript' : 'Expand to center view'}
            className="rounded-lg border border-slate-700/70 bg-slate-900/70 p-1 text-slate-400 transition hover:border-cyan-400/50 hover:text-cyan-200"
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => commandActions.dismissElicitation(form.formId)}
            title="Dismiss provisioning card"
            className="rounded-lg border border-slate-700/70 bg-slate-900/70 p-1 text-slate-400 transition hover:border-rose-400/50 hover:text-rose-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Proposed Agents List */}
      <div className="mt-3 space-y-2">
        <div className="flex items-center justify-between text-[9.5px] uppercase tracking-wider text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Users className="h-3 w-3 text-cyan-400" />
            Proposed Specialists ({agents.length})
          </span>
          <span className="text-slate-500">Per-Agent Engine / Model</span>
        </div>

        <div className={`space-y-1.5 ${expanded ? 'grid grid-cols-1 gap-2 space-y-0 sm:grid-cols-2' : ''}`}>
          {agents.map((ag, idx) => {
            const currentVal = ag.provider && ag.model ? `${ag.provider}::${ag.model}` : '';
            return (
              <div
                key={`${form.formId}-${idx}`}
                className="rounded-xl border border-slate-800/90 bg-slate-950/75 p-2"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-slate-900"
                      style={{ backgroundColor: ag.suggestedColor || '#38bdf8' }}
                    />
                    <input
                      type="text"
                      value={ag.callsign}
                      onChange={(e) => updateAgentCallsign(idx, e.target.value)}
                      aria-label={`Agent ${idx + 1} callsign`}
                      className="w-full min-w-0 bg-transparent text-[11px] font-bold tracking-wide text-slate-100 outline-none focus:text-cyan-200"
                    />
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggleAgentCache(idx)}
                      title={
                        ag.cacheEnabled !== false
                          ? 'Smart Token Cache ON — click to disable caching for this specialist'
                          : 'Smart Token Cache OFF — click to enable token caching for this specialist'
                      }
                      className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[8.5px] font-semibold transition ${
                        ag.cacheEnabled !== false
                          ? 'border border-emerald-500/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                          : 'border border-slate-700 bg-slate-900 text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      <Zap className="h-2.5 w-2.5" />
                      {ag.cacheEnabled !== false ? 'Cache' : 'No Cache'}
                    </button>
                    <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[9px] uppercase text-slate-400">
                      {ag.suggestedAvatarId}
                    </span>
                  </div>
                </div>
                <div className="mt-0.5 truncate text-[10px] text-slate-400" title={ag.role}>
                  {ag.role}
                </div>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <Cpu className="h-3 w-3 shrink-0 text-cyan-400/80" />
                  <select
                    value={currentVal}
                    onChange={(e) => updateAgentEngine(idx, e.target.value)}
                    aria-label={`${ag.callsign} model`}
                    className="w-full rounded-lg border border-slate-800 bg-[#070b12] px-2 py-1 text-[10px] text-slate-200 outline-none focus:border-cyan-400/60"
                  >
                    {modelOptions.map((opt) => (
                      <option key={opt.value || 'default'} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Orchestration, Room Style & Governance Controls */}
      <div className="mt-3 space-y-2 border-t border-slate-800/80 pt-2.5">
        <div>
          <div className="mb-1 flex items-center gap-1 text-[9.5px] uppercase tracking-wider text-slate-400">
            <GitBranch className="h-3 w-3 text-cyan-400" />
            Orchestration Pattern
          </div>
          <div className="grid grid-cols-3 gap-1">
            {ORCHESTRATION_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setOrchestrationPattern(opt.id)}
                title={opt.hint}
                className={`rounded-lg border px-1.5 py-1 text-center text-[9.5px] transition ${
                  orchestrationPattern === opt.id
                    ? 'border-cyan-400/65 bg-cyan-500/20 font-semibold text-cyan-100'
                    : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="mb-1 flex items-center gap-1 text-[9.5px] uppercase tracking-wider text-slate-400">
              <Building2 className="h-3 w-3 text-amber-400" />
              3D Room Style
            </div>
            <select
              value={roomLayout}
              onChange={(e) => setRoomLayout(e.target.value as WorkspacePresetId)}
              aria-label="3D Room Style"
              className="w-full rounded-lg border border-slate-800 bg-[#070b12] px-2 py-1 text-[10px] text-slate-200 outline-none focus:border-cyan-400/60"
            >
              {ROOM_LAYOUT_OPTIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-1 flex items-center gap-1 text-[9.5px] uppercase tracking-wider text-slate-400">
              <ShieldCheck className="h-3 w-3 text-emerald-400" />
              Approval Gate
            </div>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => setApprovalMode('ask')}
                className={`rounded-lg border px-1.5 py-1 text-[9.5px] transition ${
                  approvalMode === 'ask'
                    ? 'border-amber-400/65 bg-amber-500/20 font-semibold text-amber-100'
                    : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                Ask Human
              </button>
              <button
                type="button"
                onClick={() => setApprovalMode('full')}
                className={`rounded-lg border px-1.5 py-1 text-[9.5px] transition ${
                  approvalMode === 'full'
                    ? 'border-emerald-400/65 bg-emerald-500/20 font-semibold text-emerald-100'
                    : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                Auto
              </button>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-2.5 rounded-lg border border-rose-500/45 bg-rose-950/40 px-2.5 py-1.5 text-[10px] text-rose-200">
          {error}
        </div>
      )}

      {/* Deploy CTA */}
      <button
        type="button"
        disabled={busy || agents.length === 0}
        onClick={() => void handleDeploy()}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/60 bg-gradient-to-r from-cyan-500/25 via-emerald-500/25 to-cyan-500/25 px-3 py-2 text-[11px] font-bold tracking-wide text-emerald-100 shadow-lg shadow-emerald-950/30 transition hover:border-emerald-300 hover:from-cyan-500/35 hover:to-emerald-500/35 disabled:opacity-50"
      >
        {busy ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Provisioning Crew & Building Cubicles…
          </>
        ) : (
          <>
            <Rocket className="h-3.5 w-3.5 text-emerald-300" />
            Deploy {agents.length} Agent{agents.length === 1 ? '' : 's'} & Build Cubicles
          </>
        )}
      </button>
    </div>
  );

  if (expanded && typeof document !== 'undefined') {
    return createPortal(
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-md">
        {cardBody}
      </div>,
      document.body
    );
  }

  return cardBody;
}
