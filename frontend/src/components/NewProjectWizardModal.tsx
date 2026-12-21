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
  Users,
  X,
} from 'lucide-react';
import { commandActions, useCommandStore } from '../store/commandStore';
import { ENVIRONMENT_THEMES } from '../scene/themes';
import type { EnvironmentThemeId, ProjectBlueprint } from '../types/cerberus';

const CUSTOM_BLUEPRINT: ProjectBlueprint = {
  id: 'custom-overseer',
  name: 'Custom Workspace',
  tagline: 'Clean isolated studio — start with OVERSEER and define your own crew or provision specialists on demand.',
  theme: 'midnight-slate',
  preset: 'department-cubicles',
  accent: '#22d3ee',
  crewPreview: [],
  starterFiles: ['PROJECT-GOAL.md'],
};

export function NewProjectWizardModal() {
  const store = useCommandStore();
  const themes = useMemo(() => Object.values(ENVIRONMENT_THEMES), []);

  const [selectedTheme, setSelectedTheme] = useState<EnvironmentThemeId>('midnight-slate');
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [engineChoice, setEngineChoice] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    const projectName = name.trim() || CUSTOM_BLUEPRINT.name;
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
        goal: goal.trim() || CUSTOM_BLUEPRINT.tagline,
        blueprintId: 'custom-overseer',
        theme: selectedTheme,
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

  const activeThemeInfo = ENVIRONMENT_THEMES[selectedTheme] || ENVIRONMENT_THEMES['midnight-slate'];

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
            className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-cyan-400/40 bg-[#0a101b]/96 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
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
                    New Custom Workspace
                  </div>
                  <h2 className="text-base font-semibold text-slate-100">
                    Create an Isolated Multi-Agent Project Workspace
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
                {/* Project Name & Default Engine */}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <label className="space-y-1 font-mono text-[10.5px] text-slate-300">
                    <span className="uppercase tracking-wider text-slate-400">Project Name</span>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Solver R9 Breakthrough Loop"
                      className="w-full rounded-xl border border-slate-700/80 bg-[#070b12] px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/70"
                    />
                  </label>
                  <label className="space-y-1 font-mono text-[10.5px] text-slate-300">
                    <span className="uppercase tracking-wider text-slate-400">Default Engine / Model</span>
                    <div className="relative flex items-center">
                      <Cpu className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-cyan-400" />
                      <select
                        value={engineChoice}
                        onChange={(e) => setEngineChoice(e.target.value)}
                        aria-label="Default Engine / Model"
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

                {/* Mission Goal */}
                <label className="block space-y-1 font-mono text-[10.5px] text-slate-300">
                  <span className="uppercase tracking-wider text-slate-400">
                    Mission Goal / Initial Brief (written to <code className="text-cyan-300">PROJECT-GOAL.md</code>)
                  </span>
                  <textarea
                    rows={3}
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                    placeholder="Describe your objective, constraints, verification gates, and desired agent roles..."
                    className="w-full resize-y rounded-xl border border-slate-700/80 bg-[#070b12] px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/70"
                  />
                </label>

                {/* 3D Studio Theme Picker */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between font-mono text-[10.5px] uppercase tracking-wider text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5 text-amber-300" />
                      3D Studio Theme
                    </span>
                    <span className="text-[9.5px] text-slate-500">Change anytime from the top bar</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {themes.map((t) => {
                      const active = t.id === selectedTheme;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setSelectedTheme(t.id)}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left font-mono text-[11px] transition ${
                            active
                              ? 'border-cyan-400/80 bg-cyan-950/30 text-slate-100 ring-1 ring-cyan-400/35'
                              : 'border-slate-800 bg-slate-950/65 text-slate-300 hover:border-slate-600 hover:bg-slate-900/70'
                          }`}
                        >
                          <span className="inline-flex min-w-0 items-center gap-2">
                            <span
                              className="h-3 w-3 shrink-0 rounded-full border border-white/20"
                              style={{ backgroundColor: t.swatch }}
                            />
                            <span className="truncate">{t.label}</span>
                          </span>
                          {active && (
                            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-slate-950">
                              <Check className="h-2.5 w-2.5" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Workspace Preview */}
                <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-800/90 bg-slate-950/75 p-4 font-mono text-[11px] md:grid-cols-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-cyan-300">
                      <Users className="h-3.5 w-3.5" />
                      Initial Roster
                    </div>
                    <div className="mt-2 space-y-1.5">
                      <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-1.5">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-100">
                          <span className="h-2 w-2 rounded-full bg-cyan-400" />
                          OVERSEER
                        </span>
                        <span className="text-[9.5px] text-slate-400">Primary Orchestrator</span>
                      </div>
                      <p className="pt-1 text-[10px] leading-snug text-slate-400">
                        Starts clean with zero pre-baked agents. Add custom specialists via{' '}
                        <strong className="text-slate-200">Crew</strong> or ask{' '}
                        <code className="text-cyan-300">@OVERSEER</code> to provision them on demand.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-emerald-300">
                        <FileText className="h-3.5 w-3.5" />
                        Workspace Layout
                      </div>
                      <div className="mt-1.5 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-[10.5px] text-slate-200">
                        Theme: <strong>{activeThemeInfo.label}</strong>
                        <br />
                        Starter: <code className="text-emerald-300">workspace/PROJECT-GOAL.md</code>
                        <br />
                        Deliverables: <code className="text-amber-300">OUTBOX/</code>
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
                        Creating Workspace…
                      </>
                    ) : (
                      <>
                        <Rocket className="h-3.5 w-3.5 text-emerald-300" />
                        Create Custom Workspace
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
