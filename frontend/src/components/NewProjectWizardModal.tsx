import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Building2,
  Check,
  Cpu,
  FileText,
  FolderPlus,
  Loader2,
  Rocket,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { commandActions, useCommandStore } from '../store/commandStore';
import { ENVIRONMENT_THEMES } from '../scene/themes';
import type { ProjectBlueprint } from '../types/cerberus';

const FALLBACK_BLUEPRINTS: ProjectBlueprint[] = [
  {
    id: 'ap-invoice-audit',
    name: 'AP & Invoice Audit',
    tagline: 'Three-way invoice reconciliation, variance gating & vendor memos.',
    theme: 'midnight-slate',
    preset: 'department-cubicles',
    accent: '#f59e0b',
    crewPreview: [
      { name: 'AP-AUDITOR', role: 'AP Reconciliation Specialist', avatarId: 'auditor', avatarColor: '#f59e0b' },
      { name: 'GL-CONTROLLER', role: 'GL & Variance Controller', avatarId: 'strategist', avatarColor: '#38bdf8' },
      { name: 'VENDOR-OPS', role: 'Vendor Comms & Credit Memos', avatarId: 'analyst', avatarColor: '#10b981' },
    ],
    starterFiles: ['sample-invoices.csv', 'AP-AUDIT-RUNBOOK.md'],
  },
  {
    id: 'legal-contract-review',
    name: 'Legal & Contract Review',
    tagline: 'Clause risk extraction, liability caps, renewal traps & compliance review.',
    theme: 'warm-executive',
    preset: 'executive-suite',
    accent: '#8b5cf6',
    crewPreview: [
      { name: 'COUNSEL', role: 'Contract & Clause Reviewer', avatarId: 'diplomat', avatarColor: '#8b5cf6' },
      { name: 'COMPLIANCE-GUARD', role: 'Policy & Regulatory Auditor', avatarId: 'sentinel', avatarColor: '#f43f5e' },
    ],
    starterFiles: ['MSA-Summary-Draft.md', 'Clause-Risk-Checklist.md'],
  },
  {
    id: 'engineering-qa-sprint',
    name: 'Engineering & QA Sprint',
    tagline: 'Architecture review, automated test matrices & zero-regression shipping.',
    theme: 'emerald-terminal',
    preset: 'high-density-ops',
    accent: '#10b981',
    crewPreview: [
      { name: 'ARCHITECT', role: 'Systems & Code Architect', avatarId: 'architect', avatarColor: '#38bdf8' },
      { name: 'QA-SENTINEL', role: 'Automated QA & Test Engineer', avatarId: 'engineer', avatarColor: '#f59e0b' },
      { name: 'RELEASE-OPS', role: 'Release & Build Engineer', avatarId: 'operator', avatarColor: '#10b981' },
    ],
    starterFiles: ['SPRINT-BRIEF.md', 'QA-TEST-MATRIX.md'],
  },
  {
    id: 'research-intel-desk',
    name: 'Research & Intel Desk',
    tagline: 'Market intelligence, competitive synthesis & verified source briefs.',
    theme: 'daylight-studio',
    preset: 'minimalist-zen',
    accent: '#38bdf8',
    crewPreview: [
      { name: 'LEAD-ANALYST', role: 'Market & Competitive Analyst', avatarId: 'strategist', avatarColor: '#38bdf8' },
      { name: 'FIELD-SCOUT', role: 'Source Discovery & Fact Checker', avatarId: 'scout', avatarColor: '#10b981' },
    ],
    starterFiles: ['RESEARCH-BRIEF.md', 'SOURCE-TRACKER.csv'],
  },
  {
    id: 'custom-overseer',
    name: 'Custom — Ask Overseer',
    tagline: 'Blank isolated studio — let OVERSEER design a tailored squad on demand.',
    theme: 'midnight-slate',
    preset: 'department-cubicles',
    accent: '#22d3ee',
    crewPreview: [],
    starterFiles: ['PROJECT-GOAL.md'],
  },
];

export function NewProjectWizardModal() {
  const store = useCommandStore();
  const blueprints = store.blueprints.length ? store.blueprints : FALLBACK_BLUEPRINTS;

  const [selectedBpId, setSelectedBpId] = useState<string>('ap-invoice-audit');
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [engineChoice, setEngineChoice] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedBp = useMemo(
    () => blueprints.find((b) => b.id === selectedBpId) || blueprints[0],
    [blueprints, selectedBpId]
  );

  const engineOptions = useMemo(() => {
    const opts: Array<{ value: string; label: string; provider: string; model: string }> = [
      { value: '', label: 'Default Configured Overseer Engine', provider: '', model: '' },
    ];
    for (const p of store.providers) {
      if (p.configured && p.model) {
        opts.push({
          value: `${p.id}::${p.model}`,
          label: `${p.label} · ${p.model.split('/').pop() || p.model}`,
          provider: p.id,
          model: p.model,
        });
      }
    }
    for (const m of store.ollamaModels) {
      opts.push({
        value: `ollama::${m.id}`,
        label: `Local Ollama · ${m.id}`,
        provider: 'ollama',
        model: m.id,
      });
    }
    return opts;
  }, [store.providers, store.ollamaModels]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const projectName = name.trim() || selectedBp.name;
    setBusy(true);
    setError(null);
    try {
      let provider: string | undefined;
      let model: string | undefined;
      if (engineChoice) {
        const [p, ...rest] = engineChoice.split('::');
        provider = p || undefined;
        model = rest.join('::') || undefined;
      }
      const res = await commandActions.createProject({
        name: projectName,
        goal: goal.trim() || selectedBp.tagline,
        blueprintId: selectedBp.id,
        provider,
        model,
      });
      if (res.ok) {
        setName('');
        setGoal('');
        setEngineChoice('');
      } else {
        setError(res.error || 'Could not create project workspace');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {store.newProjectWizardOpen && (
        <motion.div
          key="new-project-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => commandActions.setNewProjectWizardOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
        >
          <motion.section
            key="new-project-dialog"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-cyan-400/40 bg-[#0a101b]/96 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800/90 bg-slate-950/60 px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-cyan-400/40 bg-gradient-to-br from-cyan-500/15 to-violet-500/15 p-1.5">
                  <img
                    src="/brand/cereberus-mark.png"
                    alt="CEREBERUS"
                    className="h-full w-full object-contain"
                  />
                </span>
                <div>
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-300">
                    <FolderPlus className="h-3.5 w-3.5" />
                    Overseer Guided Project Setup Wizard
                  </div>
                  <h2 className="text-base font-semibold text-slate-100">
                    Provision an Isolated Multi-Agent Project Workspace
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => commandActions.setNewProjectWizardOpen(false)}
                aria-label="Close Project Wizard"
                className="rounded-xl border border-slate-800 bg-slate-900/70 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                {/* Project Name & Goal */}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <label className="space-y-1 font-mono text-[10.5px] text-slate-300">
                    <span className="uppercase tracking-wider text-slate-400">Project Name</span>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={`e.g. ${selectedBp.name} Q4`}
                      className="w-full rounded-xl border border-slate-700/80 bg-[#070b12] px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/70"
                    />
                  </label>
                  <label className="space-y-1 font-mono text-[10.5px] text-slate-300">
                    <span className="uppercase tracking-wider text-slate-400">Default Engine / Model Override</span>
                    <div className="relative flex items-center">
                      <Cpu className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-cyan-400" />
                      <select
                        value={engineChoice}
                        onChange={(e) => setEngineChoice(e.target.value)}
                        aria-label="Default Engine / Model Override"
                        className="w-full rounded-xl border border-slate-700/80 bg-[#070b12] py-2 pl-9 pr-3 text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                      >
                        {engineOptions.map((opt) => (
                          <option key={opt.value || 'default'} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </label>
                </div>

                <label className="block space-y-1 font-mono text-[10.5px] text-slate-300">
                  <span className="uppercase tracking-wider text-slate-400">Project Mission / Goal</span>
                  <input
                    type="text"
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                    placeholder={selectedBp.tagline}
                    className="w-full rounded-xl border border-slate-700/80 bg-[#070b12] px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/70"
                  />
                </label>

                {/* 5 One-Click Blueprint Cards */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between font-mono text-[10.5px] uppercase tracking-wider text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                      Choose a Guided Blueprint (5 Templates)
                    </span>
                    <span className="text-[9.5px] text-slate-500">
                      Isolated workspace, roster, cache & 3D cubicles
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {blueprints.map((bp) => {
                      const active = bp.id === selectedBp.id;
                      const themeInfo = ENVIRONMENT_THEMES[bp.theme] || ENVIRONMENT_THEMES['midnight-slate'];
                      return (
                        <button
                          key={bp.id}
                          type="button"
                          onClick={() => setSelectedBpId(bp.id)}
                          className={`flex flex-col justify-between rounded-2xl border p-3.5 text-left font-mono transition ${
                            active
                              ? 'border-cyan-400/80 bg-cyan-950/30 ring-1 ring-cyan-400/35'
                              : 'border-slate-800 bg-slate-950/65 hover:border-slate-600 hover:bg-slate-900/70'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-100">{bp.name}</span>
                              {active && (
                                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-slate-950">
                                  <Check className="h-3 w-3" />
                                </span>
                              )}
                            </div>
                            <div className="mt-1 text-[10px] leading-snug text-slate-400">
                              {bp.tagline}
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-800/80 pt-2 text-[9px]">
                            <span className="inline-flex items-center gap-1 rounded bg-slate-900 px-1.5 py-0.5 text-slate-300">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: themeInfo.swatch }}
                              />
                              {themeInfo.shortLabel}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded bg-slate-900 px-1.5 py-0.5 text-cyan-200">
                              <Users className="h-2.5 w-2.5" />
                              {bp.crewPreview.length + 1} crew
                            </span>
                            <span className="inline-flex items-center gap-1 rounded bg-slate-900 px-1.5 py-0.5 text-slate-400">
                              <FileText className="h-2.5 w-2.5" />
                              {bp.starterFiles.length} files
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Blueprint Live Preview */}
                <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-800/90 bg-slate-950/75 p-4 font-mono text-[11px] md:grid-cols-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-cyan-300">
                      <Users className="h-3.5 w-3.5" />
                      Auto-Provisioned Crew Roster ({selectedBp.crewPreview.length + 1})
                    </div>
                    <div className="mt-2 space-y-1.5">
                      <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-1.5">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-100">
                          <span className="h-2 w-2 rounded-full bg-cyan-400" />
                          OVERSEER
                        </span>
                        <span className="text-[9.5px] text-slate-400">Primary Orchestrator</span>
                      </div>
                      {selectedBp.crewPreview.map((c) => (
                        <div
                          key={c.name}
                          className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-1.5"
                        >
                          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-100">
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.avatarColor }} />
                            {c.name}
                          </span>
                          <span className="truncate pl-2 text-[9.5px] text-slate-400">{c.role}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-amber-300">
                        <Building2 className="h-3.5 w-3.5" />
                        3D Studio & Cubicle Layout
                      </div>
                      <div className="mt-1.5 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-[10.5px] text-slate-200">
                        Theme: <strong>{ENVIRONMENT_THEMES[selectedBp.theme]?.label || selectedBp.theme}</strong>
                        <br />
                        Layout: <strong className="uppercase">{selectedBp.preset.replace(/-/g, ' ')}</strong>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-emerald-300">
                        <FileText className="h-3.5 w-3.5" />
                        Starter Workspace Templates
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {selectedBp.starterFiles.map((f) => (
                          <span
                            key={f}
                            className="rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-2 py-1 text-[10px] text-emerald-200"
                          >
                            workspace/{f}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {error && (
                  <div className="rounded-xl border border-rose-500/45 bg-rose-950/35 px-3 py-2 font-mono text-xs text-rose-200">
                    {error}
                  </div>
                )}
              </div>

              {/* Footer CTA */}
              <div className="flex items-center justify-between gap-3 border-t border-slate-800/90 bg-slate-950/75 px-6 py-4 font-mono">
                <div className="text-[10px] text-slate-400">
                  Isolated storage: <code className="text-cyan-300">~/.cerberus/projects/&lt;id&gt;/</code>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => commandActions.setNewProjectWizardOpen(false)}
                    className="rounded-xl border border-slate-700/80 bg-slate-900 px-3.5 py-2 text-xs text-slate-300 hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/60 bg-gradient-to-r from-cyan-500/25 via-emerald-500/25 to-cyan-500/25 px-4 py-2 text-xs font-bold text-emerald-50 shadow-lg transition hover:border-emerald-300 hover:from-cyan-500/35 hover:to-emerald-500/35 disabled:opacity-50"
                  >
                    {busy ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Provisioning Workspace…
                      </>
                    ) : (
                      <>
                        <Rocket className="h-3.5 w-3.5 text-emerald-300" />
                        Create & Provision Workspace
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
