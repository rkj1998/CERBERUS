import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bot, Plus, Shield, Trash2, Users, X } from 'lucide-react';
import { commandActions, useCommandStore } from '../store/commandStore';

const ROLE_PRESETS = [
  { role: 'AP Reconciliation Specialist', persona: 'Strict three-way AP auditor. Flags every unit price or quantity variance and never posts unapproved entries.' },
  { role: 'Inventory & Supply Chain Guard', persona: 'Monitors SKU stock levels, stalled orders, and drafts optimal supplier restock POs into OUTBOX.' },
  { role: 'Contract & Compliance Auditor', persona: 'Read-only legal and procurement analyst extracting renewal windows, Net terms, and liability caps.' },
  { role: 'Systems & SQL Engineer', persona: 'Executes read-only SQL diagnostics, verifies schema integrity, and runs automated test suites.' },
];

const CAPABILITY_LOADOUTS = [
  { id: 'cabinet', label: 'Workspace FS' },
  { id: 'mcp', label: 'MCP / ERP Connectors' },
  { id: 'dish', label: 'Web & Channels' },
  { id: 'workbench', label: 'Shell & Code Exec' },
  { id: 'browser', label: 'Headless Browser' },
  { id: 'outbox', label: 'Outbox Staging' },
];

export function CrewBuilderModal() {
  const store = useCommandStore();
  const [name, setName] = useState('');
  const [role, setRole] = useState(ROLE_PRESETS[0].role);
  const [persona, setPersona] = useState(ROLE_PRESETS[0].persona);
  const [model, setModel] = useState('');
  const [approvalMode, setApprovalMode] = useState<'ask' | 'auto' | 'full'>('ask');
  const [executionProfile, setExecutionProfile] = useState<'standard' | 'safe-cell' | 'full-access'>('safe-cell');
  const [capabilities, setCapabilities] = useState<string[]>(['cabinet', 'mcp', 'outbox']);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const agents = Object.values(store.agents);

  const toggleCap = (id: string) => {
    setCapabilities((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  };

  const handleSummon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const r = await commandActions.summonAgent({
        name: name.trim(),
        role: role.trim(),
        persona: persona.trim(),
        model: model.trim() || undefined,
        approvalMode,
        executionProfile,
        capabilities,
      });
      if (r.ok) {
        setName('');
        setFeedback({ ok: true, text: `Summoned specialist "${r.agentId}" and deployed a new 3D Operations Bay.` });
      } else {
        setFeedback({ ok: false, text: r.error || 'Could not sync roster with sidecar' });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {store.crewModalOpen && (
        <motion.div
          key="crew-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          onClick={() => commandActions.setCrewModalOpen(false)}
        >
          <motion.div
            key="crew-dialog"
            initial={{ scale: 0.96, y: 12, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 12, opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700/70 bg-[#0b1019]/95 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <Users className="h-4 w-4 text-cyan-400" />
                <div>
                  <h2 className="font-mono text-xs font-semibold tracking-wider text-slate-100">
                    CREW & SPECIALIST AGENT BUILDER
                  </h2>
                  <p className="font-mono text-[10px] text-slate-400">
                    Deploy isolated specialist agents onto the 3D operations floor (POST /api/roster)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => commandActions.setCrewModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 md:grid-cols-5">
              {/* Summon form */}
              <form onSubmit={(e) => void handleSummon(e)} className="space-y-3 md:col-span-3">
                <div className="flex flex-wrap gap-1">
                  {ROLE_PRESETS.map((p) => (
                    <button
                      key={p.role}
                      type="button"
                      onClick={() => { setRole(p.role); setPersona(p.persona); }}
                      className="rounded-md border border-slate-800 bg-slate-900/80 px-2 py-0.5 font-mono text-[9px] text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200"
                    >
                      {p.role.split(' ')[0]} Preset
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="space-y-1 font-mono text-[10px] text-slate-300">
                    <span>Agent Callsign</span>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. LEDGER-01"
                      className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                    />
                  </label>
                  <label className="space-y-1 font-mono text-[10px] text-slate-300">
                    <span>Model Override (optional)</span>
                    <input
                      type="text"
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                      placeholder="e.g. claude-3.7-sonnet"
                      className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                    />
                  </label>
                </div>

                <label className="block space-y-1 font-mono text-[10px] text-slate-300">
                  <span>Role / Specialty</span>
                  <input
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                  />
                </label>

                <label className="block space-y-1 font-mono text-[10px] text-slate-300">
                  <span>Persona & Guardrails</span>
                  <textarea
                    rows={2}
                    value={persona}
                    onChange={(e) => setPersona(e.target.value)}
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="space-y-1 font-mono text-[10px] text-slate-300">
                    <span>Approval Mode</span>
                    <select
                      value={approvalMode}
                      onChange={(e) => setApprovalMode(e.target.value as 'ask' | 'auto' | 'full')}
                      className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
                    >
                      <option value="ask">Ask Human (Zero-Trust)</option>
                      <option value="auto">Auto (Read/Draft Only)</option>
                      <option value="full">Full Access (Policy-Gated)</option>
                    </select>
                  </label>
                  <label className="space-y-1 font-mono text-[10px] text-slate-300">
                    <span>Workspace Isolation</span>
                    <select
                      value={executionProfile}
                      onChange={(e) => setExecutionProfile(e.target.value as 'standard' | 'safe-cell' | 'full-access')}
                      className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
                    >
                      <option value="safe-cell">Safe Cell (Sandboxed)</option>
                      <option value="standard">Standard Workspace Jail</option>
                      <option value="full-access">Host Project Access</option>
                    </select>
                  </label>
                </div>

                <div className="space-y-1 font-mono text-[10px] text-slate-300">
                  <span>Capability Loadout</span>
                  <div className="flex flex-wrap gap-1.5">
                    {CAPABILITY_LOADOUTS.map((c) => {
                      const active = capabilities.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleCap(c.id)}
                          className={`rounded-lg border px-2 py-1 text-[10px] transition ${
                            active
                              ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                              : 'border-slate-800 bg-slate-900 text-slate-400'
                          }`}
                        >
                          {c.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy || !name.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/45 bg-cyan-500/20 px-4 py-2 font-mono text-xs font-medium text-cyan-100 transition hover:bg-cyan-500/30 disabled:opacity-45"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {busy ? 'Deploying Bay…' : 'Summon Specialist Agent'}
                </button>

                {feedback && (
                  <div
                    className={`rounded-xl border px-3 py-2 font-mono text-[11px] ${
                      feedback.ok
                        ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                        : 'border-rose-500/40 bg-rose-950/30 text-rose-200'
                    }`}
                  >
                    {feedback.text}
                  </div>
                )}
              </form>

              {/* Current Roster */}
              <div className="space-y-2 border-t border-slate-800 pt-3 md:col-span-2 md:border-l md:border-t-0 md:pl-4 md:pt-0">
                <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  Stationed Crew ({agents.length})
                </div>
                <div className="space-y-2">
                  {agents.map((a) => (
                    <div
                      key={a.agentId}
                      className="rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 font-mono text-[11px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-100">
                          <Bot className="h-3.5 w-3.5 text-cyan-400" />
                          {a.label}
                        </span>
                        {a.agentId !== 'agent' && (
                          <button
                            type="button"
                            onClick={() => void commandActions.removeAgent(a.agentId)}
                            title="Decommission specialist"
                            className="rounded p-1 text-slate-500 hover:bg-rose-950/40 hover:text-rose-300"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                      <div className="mt-1 truncate text-[10px] text-slate-400">
                        {a.role || 'Primary Orchestrator'}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-[9px] text-slate-500">
                        <Shield className="h-3 w-3 text-amber-400" />
                        <span>{a.approvalMode || 'ask'}</span>
                        <span>·</span>
                        <span>{a.executionProfile || 'standard'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
