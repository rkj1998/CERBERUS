import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Building2,
  FileSpreadsheet,
  Play,
  Plus,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  X,
} from 'lucide-react';
import { createCustomErpSkill, runErpWorkflow } from '../lib/api';
import { commandActions, useCommandStore } from '../store/commandStore';
import type { ErpGovernanceTier, ThemePreset } from '../types/cerberus';

const TIER_STYLE: Record<ErpGovernanceTier, { label: string; cls: string }> = {
  read_only: {
    label: 'READ-ONLY',
    cls: 'border-emerald-500/40 bg-emerald-950/35 text-emerald-300',
  },
  stage_draft: {
    label: 'STAGE DRAFT → OUTBOX',
    cls: 'border-cyan-500/40 bg-cyan-950/35 text-cyan-200',
  },
  commit_write_requires_approval: {
    label: 'COMMIT (APPROVAL REQUIRED)',
    cls: 'border-amber-500/45 bg-amber-950/35 text-amber-200',
  },
};

const ERP_TARGETS = ['Odoo', 'NetSuite', 'SAP', 'QuickBooks', 'PostgreSQL'];

const THEME_OPTIONS: Array<{ id: ThemePreset; label: string; swatch: string }> = [
  { id: 'obsidian-cyan', label: 'Obsidian Cyan', swatch: 'bg-cyan-400' },
  { id: 'emerald-ops', label: 'Emerald Ops', swatch: 'bg-emerald-400' },
  { id: 'titanium-amber', label: 'Titanium Amber', swatch: 'bg-amber-400' },
];

type ModalTab = 'skills' | 'create' | 'policies';

export function ErpWorkflowsModal() {
  const store = useCommandStore();
  const [tab, setTab] = useState<ModalTab>('skills');
  const [runningSlug, setRunningSlug] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Custom Skill Builder state
  const [customName, setCustomName] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [customTier, setCustomTier] = useState<ErpGovernanceTier>('stage_draft');
  const [customSystems, setCustomSystems] = useState<string[]>(['PostgreSQL', 'NetSuite']);
  const [customPrompt, setCustomPrompt] = useState('');
  const [creating, setCreating] = useState(false);

  // Policies & Branding state
  const [varUsd, setVarUsd] = useState(String(store.policies.autoApproveVarianceUsd));
  const [varPct, setVarPct] = useState(String(store.policies.autoApproveVariancePct));
  const [spendCap, setSpendCap] = useState(String(store.policies.dailySpendCapUsd));
  const [nightShift, setNightShift] = useState(store.policies.nightShiftEnabled);
  const [wsTitle, setWsTitle] = useState(store.policies.workspaceTitle);
  const [themePreset, setThemePreset] = useState<ThemePreset>(store.policies.themePreset);
  const [savingPolicies, setSavingPolicies] = useState(false);

  useEffect(() => {
    setVarUsd(String(store.policies.autoApproveVarianceUsd));
    setVarPct(String(store.policies.autoApproveVariancePct));
    setSpendCap(String(store.policies.dailySpendCapUsd));
    setNightShift(store.policies.nightShiftEnabled);
    setWsTitle(store.policies.workspaceTitle);
    setThemePreset(store.policies.themePreset);
  }, [store.policies]);

  const handleRun = async (slug: string) => {
    setRunningSlug(slug);
    setFeedback(null);
    try {
      const res = await runErpWorkflow(slug, store.selectedAgentId || 'agent');
      if (res.ok) {
        if (res.status === 'awaiting_approval') {
          setFeedback({
            ok: true,
            text: `Workflow ${slug} flagged $${Number(res.totalVarianceUsd || 0).toFixed(2)} variance — approval card staged in 3D HUD.`,
          });
          window.setTimeout(() => commandActions.setErpModalOpen(false), 850);
        } else {
          setFeedback({
            ok: true,
            text: `Completed ${slug} (${String(res.status || res.outboxDraft || 'ok')}). Inspect full steps in Graph & Ledger.`,
          });
        }
        commandActions.refresh();
      } else {
        setFeedback({ ok: false, text: String(res.error || 'ERP workflow failed') });
      }
    } finally {
      setRunningSlug(null);
    }
  };

  const toggleSystem = (sys: string) => {
    setCustomSystems((prev) =>
      prev.includes(sys) ? prev.filter((s) => s !== sys) : [...prev, sys]
    );
  };

  const handleCreateSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    setCreating(true);
    setFeedback(null);
    try {
      const r = await createCustomErpSkill({
        name: customName.trim(),
        description: customDesc.trim(),
        systems: customSystems.length ? customSystems : ['PostgreSQL'],
        governanceTier: customTier,
        instructions: customPrompt.trim(),
      });
      if (r.ok) {
        setCustomName('');
        setCustomDesc('');
        setCustomPrompt('');
        setFeedback({ ok: true, text: 'Custom ERP skill registered and ready to run.' });
        commandActions.refreshErp();
        setTab('skills');
      } else {
        setFeedback({ ok: false, text: r.error || 'Could not create skill' });
      }
    } finally {
      setCreating(false);
    }
  };

  const handleSavePolicies = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPolicies(true);
    setFeedback(null);
    try {
      const r = await commandActions.updatePolicies({
        autoApproveVarianceUsd: Number(varUsd) || 0,
        autoApproveVariancePct: Number(varPct) || 0,
        dailySpendCapUsd: Number(spendCap) || 25,
        nightShiftEnabled: nightShift,
        workspaceTitle: wsTitle.trim() || 'CERBERUS',
        themePreset,
      });
      if (r.ok) {
        setFeedback({ ok: true, text: 'Governance policies and workspace branding saved.' });
      } else {
        setFeedback({ ok: false, text: r.error || 'Failed to save policies' });
      }
    } finally {
      setSavingPolicies(false);
    }
  };

  return (
    <AnimatePresence>
      {store.erpModalOpen && (
        <motion.div
          key="erp-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          onClick={() => commandActions.setErpModalOpen(false)}
        >
          <motion.div
            key="erp-dialog"
            initial={{ scale: 0.96, y: 12, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 12, opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700/70 bg-[#0b1019]/95 shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <Building2 className="h-4 w-4 text-cyan-400" />
                <div>
                  <h2 className="font-mono text-xs font-semibold tracking-wider text-slate-100">
                    ENTERPRISE ERP WORKFLOWS, SKILLS & GOVERNANCE
                  </h2>
                  <p className="font-mono text-[10px] text-slate-400">
                    {store.erpSkills.length} installed skills · Policy auto-approve ceiling: ${store.policies.autoApproveVarianceUsd} / {store.policies.autoApproveVariancePct}%
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => commandActions.setErpModalOpen(false)}
                aria-label="Close ERP workflows"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 border-b border-slate-800/80 bg-slate-950/50 px-4 py-2 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => { setTab('skills'); setFeedback(null); }}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  tab === 'skills'
                    ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/50'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                }`}
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Skill Library ({store.erpSkills.length})
              </button>
              <button
                type="button"
                onClick={() => { setTab('create'); setFeedback(null); }}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  tab === 'create'
                    ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/50'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                Create Custom Skill
              </button>
              <button
                type="button"
                onClick={() => { setTab('policies'); setFeedback(null); }}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  tab === 'policies'
                    ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/50'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                }`}
              >
                <Sliders className="h-3.5 w-3.5" />
                Policies & Branding
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {tab === 'skills' && (
                <>
                  {store.erpSkills.map((skill) => {
                    const tier = TIER_STYLE[skill.governanceTier] || TIER_STYLE.read_only;
                    const isRunning = runningSlug === skill.slug;
                    return (
                      <div
                        key={skill.slug}
                        className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-4 transition hover:border-slate-700"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-mono text-xs font-semibold text-slate-100">
                                {skill.name}
                              </h3>
                              {skill.custom && (
                                <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 font-mono text-[9px] text-indigo-300">
                                  CUSTOM
                                </span>
                              )}
                              <span
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[9px] font-semibold ${tier.cls}`}
                              >
                                {skill.governanceTier === 'commit_write_requires_approval' ? (
                                  <ShieldAlert className="h-3 w-3" />
                                ) : (
                                  <ShieldCheck className="h-3 w-3" />
                                )}
                                {tier.label}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400">{skill.summary}</p>
                          </div>

                          <button
                            type="button"
                            disabled={runningSlug !== null}
                            onClick={() => void handleRun(skill.slug)}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-cyan-500/45 bg-cyan-500/20 px-3 py-1.5 font-mono text-[11px] font-medium text-cyan-100 transition hover:bg-cyan-500/30 disabled:opacity-45"
                          >
                            <Play className="h-3 w-3 fill-current" />
                            {isRunning ? 'Running…' : 'Run Demo'}
                          </button>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                          {skill.systems.map((sys) => (
                            <span
                              key={sys}
                              className="rounded border border-slate-800 bg-slate-900/80 px-1.5 py-0.5 text-slate-300"
                            >
                              {sys}
                            </span>
                          ))}
                          <span className="ml-auto text-slate-500">
                            {skill.slug} · v{skill.version}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </>
              )}

              {tab === 'create' && (
                <form onSubmit={(e) => void handleCreateSkill(e)} className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="space-y-1 font-mono text-[11px] text-slate-300">
                      <span>Skill Name</span>
                      <input
                        type="text"
                        required
                        value={customName}
                        onChange={(e) => setCustomName(e.target.value)}
                        placeholder="e.g. Freight Surcharge Auditor"
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                      />
                    </label>
                    <label className="space-y-1 font-mono text-[11px] text-slate-300">
                      <span>Governance Tier</span>
                      <select
                        value={customTier}
                        onChange={(e) => setCustomTier(e.target.value as ErpGovernanceTier)}
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                      >
                        <option value="read_only">read_only (Query & Audit Only)</option>
                        <option value="stage_draft">stage_draft (Draft to OUTBOX)</option>
                        <option value="commit_write_requires_approval">commit_write_requires_approval (Human Gate)</option>
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1 font-mono text-[11px] text-slate-300">
                    <span>Description</span>
                    <input
                      type="text"
                      value={customDesc}
                      onChange={(e) => setCustomDesc(e.target.value)}
                      placeholder="Short business description of what this workflow checks or drafts"
                      className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                    />
                  </label>

                  <div className="space-y-1.5 font-mono text-[11px] text-slate-300">
                    <span>Target ERP Systems</span>
                    <div className="flex flex-wrap gap-1.5">
                      {ERP_TARGETS.map((sys) => {
                        const active = customSystems.includes(sys);
                        return (
                          <button
                            key={sys}
                            type="button"
                            onClick={() => toggleSystem(sys)}
                            className={`rounded-lg border px-2.5 py-1 text-[11px] transition ${
                              active
                                ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                                : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700'
                            }`}
                          >
                            {sys}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label className="block space-y-1 font-mono text-[11px] text-slate-300">
                    <span>Workflow Prompt Instructions</span>
                    <textarea
                      rows={4}
                      value={customPrompt}
                      onChange={(e) => setCustomPrompt(e.target.value)}
                      placeholder="Describe the SQL queries, tolerance thresholds, and output format…"
                      className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={creating || !customName.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/45 bg-cyan-500/20 px-4 py-2 font-mono text-xs font-medium text-cyan-100 transition hover:bg-cyan-500/30 disabled:opacity-45"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {creating ? 'Registering…' : 'Create Custom Skill'}
                  </button>
                </form>
              )}

              {tab === 'policies' && (
                <form onSubmit={(e) => void handleSavePolicies(e)} className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <label className="space-y-1 font-mono text-[11px] text-slate-300">
                      <span>Auto-Approve Variance ($)</span>
                      <input
                        type="number"
                        step="1"
                        min="0"
                        value={varUsd}
                        onChange={(e) => setVarUsd(e.target.value)}
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                      />
                    </label>
                    <label className="space-y-1 font-mono text-[11px] text-slate-300">
                      <span>Variance Tolerance (%)</span>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="100"
                        value={varPct}
                        onChange={(e) => setVarPct(e.target.value)}
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                      />
                    </label>
                    <label className="space-y-1 font-mono text-[11px] text-slate-300">
                      <span>Daily Spend Cap ($)</span>
                      <input
                        type="number"
                        step="1"
                        min="1"
                        value={spendCap}
                        onChange={(e) => setSpendCap(e.target.value)}
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="space-y-1 font-mono text-[11px] text-slate-300">
                      <span>Workspace Display Title</span>
                      <input
                        type="text"
                        value={wsTitle}
                        onChange={(e) => setWsTitle(e.target.value)}
                        placeholder="CERBERUS"
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                      />
                    </label>

                    <div className="space-y-1 font-mono text-[11px] text-slate-300">
                      <span>Accent Theme Preset</span>
                      <div className="flex gap-1.5">
                        {THEME_OPTIONS.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setThemePreset(t.id)}
                            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[10px] transition ${
                              themePreset === t.id
                                ? 'border-cyan-400/60 bg-slate-800 text-slate-100'
                                : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
                            }`}
                          >
                            <span className={`h-2 w-2 rounded-full ${t.swatch}`} />
                            {t.label.split(' ')[0]}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 font-mono text-xs text-slate-200">
                    <span>Night Shift Autonomous Schedule (Stock & AR Guards)</span>
                    <input
                      type="checkbox"
                      checked={nightShift}
                      onChange={(e) => setNightShift(e.target.checked)}
                      className="h-4 w-4 accent-cyan-400"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={savingPolicies}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/45 bg-cyan-500/20 px-4 py-2 font-mono text-xs font-medium text-cyan-100 transition hover:bg-cyan-500/30 disabled:opacity-45"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {savingPolicies ? 'Saving…' : 'Save Policies & Branding'}
                  </button>
                </form>
              )}

              {feedback && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 font-mono text-[11px] ${
                    feedback.ok
                      ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                      : 'border-rose-500/40 bg-rose-950/30 text-rose-200'
                  }`}
                >
                  {feedback.text}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
