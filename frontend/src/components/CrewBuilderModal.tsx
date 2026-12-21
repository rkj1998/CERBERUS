import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bot, Check, Eraser, MapPin, Palette, Pencil, Plus, Shield, Trash2, Users, X, Zap } from 'lucide-react';
import { commandActions, useCommandStore } from '../store/commandStore';
import type { AgentCacheMode, AgentNode, ReasoningEffort } from '../types/cerberus';
import { AVATAR_ARCHETYPES, AVATAR_SWATCHES, resolveAvatarArchetype } from '../scene/avatarCatalog';
import { AvatarPreviewCanvas } from '../scene/CrewAvatar';
import { CUBICLE_BAY_SLOTS } from '../scene/layout';
import { ModelCatalogPicker } from './ModelCatalogPicker';

const ROLE_PRESETS = [
  { role: 'Lead Architect & Moderator', persona: 'Resolves debates between thinkers and outputs one crisp build spec + exact go/no-go threshold per round.' },
  { role: 'Adversarial Critic / Thinker', persona: 'Hunts blind spots, challenges assumptions, and proposes high-ROI algorithmic improvements (concise, no tools required).' },
  { role: 'Implementation & Verification Worker', persona: 'Implements approved specs in versioned files, runs fast smoke tests, and validates outputs with deterministic verifiers.' },
  { role: 'Research & Synthesis Analyst', persona: 'Gathers evidence, compares benchmarks, and logs structured reports to workspace files.' },
];

const CAPABILITY_LOADOUTS = [
  { id: 'cabinet', label: 'Workspace FS' },
  { id: 'mcp', label: 'MCP / ERP Connectors' },
  { id: 'dish', label: 'Web & Channels' },
  { id: 'workbench', label: 'Shell & Code Exec' },
  { id: 'browser', label: 'Headless Browser' },
  { id: 'outbox', label: 'Outbox Staging' },
  { id: 'delegation', label: 'Task Delegation' },
];

const PROVIDER_OPTIONS = [
  { id: '', label: 'Use Project Default' },
  { id: 'gemini', label: 'Google (Gemini Direct)' },
  { id: 'vertex', label: 'Vertex AI (ADC)' },
  { id: 'openrouter', label: 'OpenRouter' },
  { id: 'anthropic', label: 'Anthropic' },
  { id: 'openai', label: 'OpenAI' },
  { id: 'ollama', label: 'Local Ollama' },
];

const CACHE_TTL_OPTIONS = [
  { ms: 60 * 60 * 1000, label: '1 Hour' },
  { ms: 24 * 60 * 60 * 1000, label: '24 Hours' },
  { ms: 7 * 24 * 60 * 60 * 1000, label: '7 Days' },
  { ms: 0, label: 'Until Files Change' },
];

type ProfileValue = 'safe-cell' | 'trusted-project' | 'this-computer' | 'station-gear';

function normalizeUiProfile(raw?: string): ProfileValue {
  const v = String(raw || '').trim().toLowerCase();
  if (v === 'safe-cell') return 'safe-cell';
  if (v === 'this-computer' || v === 'full-access') return 'this-computer';
  if (v === 'station-gear') return 'station-gear';
  return 'trusted-project';
}

function defaultCapsForAgent(a?: AgentNode): string[] {
  if (a && Array.isArray(a.capabilities) && a.capabilities.length > 0) return a.capabilities;
  if (a && (a.agentId === 'agent' || /^(overseer|gemini)$/i.test(a.agentId) || /^(overseer|gemini)$/i.test(a.label))) {
    return ['cabinet', 'mcp', 'outbox', 'delegation', 'dish', 'workbench'];
  }
  return ['cabinet', 'mcp', 'outbox', 'delegation'];
}

export function CrewBuilderModal() {
  const store = useCommandStore();
  const [editingAgentId, setEditingAgentId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [role, setRole] = useState(ROLE_PRESETS[0].role);
  const [persona, setPersona] = useState(ROLE_PRESETS[0].persona);
  const [provider, setProvider] = useState('');
  const [model, setModel] = useState('');
  const [fallbackProvider, setFallbackProvider] = useState('');
  const [fallbackModel, setFallbackModel] = useState('');
  const [reasoningEffort, setReasoningEffort] = useState<ReasoningEffort>('');
  const [avatarId, setAvatarId] = useState('commander');
  const [avatarColor, setAvatarColor] = useState('#38bdf8');
  const [approvalMode, setApprovalMode] = useState<'ask' | 'auto' | 'full'>('ask');
  const [dispatchTimeoutSec, setDispatchTimeoutSec] = useState<number>(480);
  const [maxRunUsd, setMaxRunUsd] = useState<number>(0);
  const [maxTurns, setMaxTurns] = useState<number>(0);
  const [executionProfile, setExecutionProfile] = useState<ProfileValue>('trusted-project');
  const [capabilities, setCapabilities] = useState<string[]>(['cabinet', 'mcp', 'outbox', 'delegation']);
  const [cacheEnabled, setCacheEnabled] = useState(false);
  const [cacheTtlMs, setCacheTtlMs] = useState<number>(24 * 60 * 60 * 1000);
  const [cacheMode, setCacheMode] = useState<AgentCacheMode>('exact_and_normalized');
  const [clearingCache, setClearingCache] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const agents = Object.values(store.agents);
  const pendingBayMeta =
    store.pendingBaySlot != null
      ? CUBICLE_BAY_SLOTS.find((s) => s.slotId === store.pendingBaySlot) || null
      : null;

  useEffect(() => {
    if (!pendingBayMeta) return;
    setEditingAgentId(null);
    const preset = ROLE_PRESETS.find((r) => r.role === pendingBayMeta.suggestedRole) || ROLE_PRESETS[0];
    setRole(preset.role);
    setPersona(preset.persona);
    const arch = resolveAvatarArchetype(pendingBayMeta.suggestedAvatarId);
    setAvatarId(arch.id);
    setAvatarColor(arch.defaultAccent);
    setFeedback(null);
  }, [pendingBayMeta]);

  const projectDefaultProvider =
    store.defaultProvider === 'google'
      ? 'gemini'
      : store.defaultProvider || store.providers.find((p) => p.configured)?.id || 'openrouter';
  const projectDefaultModel =
    store.defaultModel ||
    store.providers.find((p) => p.id === projectDefaultProvider)?.model ||
    (projectDefaultProvider === 'gemini' ? 'gemini-4-hydrogen' : 'google/gemini-4-hydrogen');
  const orderedProviderTabs = [
    PROVIDER_OPTIONS[0],
    ...PROVIDER_OPTIONS.slice(1).sort((a, b) => {
      const aConf = store.providers.some((p) => p.id === a.id && p.configured) ? 1 : 0;
      const bConf = store.providers.some((p) => p.id === b.id && p.configured) ? 1 : 0;
      return bConf - aConf;
    }),
  ];

  const toggleCap = (id: string) => {
    setCapabilities((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  };

  const resetToCreateMode = () => {
    setEditingAgentId(null);
    setName('');
    setRole(ROLE_PRESETS[0].role);
    setPersona(ROLE_PRESETS[0].persona);
    setProvider('');
    setModel('');
    setFallbackProvider('');
    setFallbackModel('');
    setReasoningEffort('');
    setAvatarId('commander');
    setAvatarColor('#38bdf8');
    setApprovalMode('ask');
    setDispatchTimeoutSec(480);
    setMaxRunUsd(0);
    setMaxTurns(0);
    setExecutionProfile('trusted-project');
    setCapabilities(['cabinet', 'mcp', 'outbox', 'delegation']);
    setCacheEnabled(false);
    setCacheTtlMs(24 * 60 * 60 * 1000);
    setCacheMode('exact_and_normalized');
    setFeedback(null);
  };

  const selectAgentForEdit = (agent: AgentNode) => {
    setEditingAgentId(agent.agentId);
    setName(agent.label || agent.agentId);
    setRole(agent.role || (agent.agentId === 'agent' ? 'Primary Orchestrator' : ''));
    setPersona(agent.persona || '');
    const arch = resolveAvatarArchetype(agent.avatarId, agent.agentId);
    const normProv = agent.provider === 'google' ? 'gemini' : (agent.provider || '');
    setProvider(normProv);
    setModel(agent.model || '');
    setFallbackProvider(agent.fallbackProvider === 'google' ? 'gemini' : (agent.fallbackProvider || ''));
    setFallbackModel(agent.fallbackModel || '');
    setReasoningEffort(agent.reasoningEffort || '');
    setAvatarId(agent.avatarId || arch.id);
    setAvatarColor(agent.avatarColor || arch.defaultAccent);
    setApprovalMode(agent.approvalMode === 'auto_edit' ? 'auto' : (agent.approvalMode || 'ask'));
    setDispatchTimeoutSec(typeof agent.dispatchTimeoutSec === 'number' ? agent.dispatchTimeoutSec : 480);
    setMaxRunUsd(typeof agent.maxRunUsd === 'number' ? agent.maxRunUsd : 0);
    setMaxTurns(typeof agent.maxTurns === 'number' ? agent.maxTurns : 0);
    setExecutionProfile(normalizeUiProfile(agent.executionProfile));
    setCapabilities(defaultCapsForAgent(agent));
    setCacheEnabled(Boolean(agent.cacheEnabled));
    setCacheTtlMs(typeof agent.cacheTtlMs === 'number' ? agent.cacheTtlMs : 24 * 60 * 60 * 1000);
    setCacheMode(agent.cacheMode === 'strict' ? 'strict' : 'exact_and_normalized');
    setFeedback(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      if (editingAgentId) {
        const r = await commandActions.updateAgent(editingAgentId, {
          name: name.trim(),
          role: role.trim(),
          persona: persona.trim(),
          provider,
          model: model.trim(),
          fallbackProvider,
          fallbackModel: fallbackModel.trim(),
          reasoningEffort,
          avatarId,
          avatarColor,
          baySlot: store.pendingBaySlot ?? undefined,
          approvalMode,
          dispatchTimeoutSec: Math.max(60, Math.min(1800, Math.round(dispatchTimeoutSec || 480))),
          maxRunUsd: Math.max(0, Number(maxRunUsd) || 0),
          maxTurns: Math.max(0, Math.floor(Number(maxTurns) || 0)),
          executionProfile,
          capabilities,
          cacheEnabled,
          cacheTtlMs,
          cacheMode,
        });
        if (r.ok) {
          const toolCount = r.tools?.length || 0;
          setFeedback({
            ok: true,
            text:
              toolCount > 0
                ? `Saved changes to "${name.trim().toUpperCase()}" · ${toolCount} active runtime tools attached.`
                : `Saved changes to "${name.trim().toUpperCase()}" and updated runtime permissions.`,
          });
        } else {
          setFeedback({ ok: false, text: r.error || 'Could not update agent configuration' });
        }
      } else {
        const r = await commandActions.summonAgent({
          name: name.trim(),
          role: role.trim(),
          persona: persona.trim(),
          provider: provider || undefined,
          model: model.trim() || undefined,
          reasoningEffort: reasoningEffort || undefined,
          avatarId,
          avatarColor,
          baySlot: store.pendingBaySlot ?? undefined,
          approvalMode,
          dispatchTimeoutSec: Math.max(60, Math.min(1800, Math.round(dispatchTimeoutSec || 480))),
          maxRunUsd: Math.max(0, Number(maxRunUsd) || 0),
          maxTurns: Math.max(0, Math.floor(Number(maxTurns) || 0)),
          executionProfile,
          capabilities,
          cacheEnabled,
          cacheTtlMs,
          cacheMode,
        });
        if (r.ok) {
          setName('');
          commandActions.clearPendingBaySlot();
          setFeedback({
            ok: true,
            text: pendingBayMeta
              ? `Stationed specialist "${r.agentId}" directly inside ${pendingBayMeta.label}.`
              : `Summoned specialist "${r.agentId}" and deployed a new 3D Operations Bay.`,
          });
        } else {
          setFeedback({ ok: false, text: r.error || 'Could not sync roster with sidecar' });
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (e: React.MouseEvent, agentId: string) => {
    e.stopPropagation();
    await commandActions.removeAgent(agentId);
    if (editingAgentId === agentId) {
      resetToCreateMode();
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
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700/70 bg-[#0b1019]/95 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <Users className="h-4 w-4 text-cyan-400" />
                <div>
                  <h2 className="font-mono text-xs font-semibold tracking-wider text-slate-100">
                    CREW & SPECIALIST AGENT BUILDER
                  </h2>
                  <p className="font-mono text-[10px] text-slate-400">
                    {editingAgentId
                      ? `Editing stationed unit "${editingAgentId}" (PATCH /api/roster/${editingAgentId})`
                      : 'Deploy or click any stationed crew card to edit model, guardrails & active tools'}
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
              {/* Summon / Edit form */}
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 md:col-span-3">
                {pendingBayMeta && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-400/50 bg-emerald-950/35 px-3 py-2 font-mono text-[10.5px] text-emerald-100">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                      Target Bay: <strong>{pendingBayMeta.label}</strong> (Slot #{pendingBayMeta.slotId})
                    </span>
                    <button
                      type="button"
                      onClick={() => commandActions.clearPendingBaySlot()}
                      className="rounded px-1.5 py-0.5 text-[9px] text-slate-300 hover:bg-slate-800"
                    >
                      Clear
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  {editingAgentId ? (
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md border border-cyan-400/50 bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
                        <Pencil className="h-2.5 w-2.5" />
                        Editing: {name || editingAgentId}
                      </span>
                      <button
                        type="button"
                        onClick={resetToCreateMode}
                        className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200"
                      >
                        + New Agent
                      </button>
                    </div>
                  ) : (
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
                  )}
                </div>

                <label className="block space-y-1 font-mono text-[10px] text-slate-300">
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

                {/* Live Character & Style Creator with Rotating 3D Preview */}
                <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-950/55 p-3 sm:grid-cols-5">
                  <div className="sm:col-span-2">
                    <AvatarPreviewCanvas avatarId={avatarId} avatarColor={avatarColor} />
                  </div>
                  <div className="space-y-2 sm:col-span-3">
                    <div className="flex items-center justify-between font-mono text-[10px] text-slate-300">
                      <span className="inline-flex items-center gap-1 uppercase tracking-wider">
                        <Palette className="h-3 w-3 text-cyan-400" />
                        Character Archetype (12)
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {AVATAR_ARCHETYPES.map((arch) => {
                        const active = avatarId === arch.id;
                        return (
                          <button
                            key={arch.id}
                            type="button"
                            onClick={() => setAvatarId(arch.id)}
                            className={`truncate rounded-lg border px-1.5 py-1 font-mono text-[9.5px] transition ${
                              active
                                ? 'border-cyan-400/70 bg-cyan-500/20 font-semibold text-cyan-100'
                                : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                            }`}
                          >
                            {arch.label}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="font-mono text-[9.5px] uppercase text-slate-400">Accent Swatch</span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {AVATAR_SWATCHES.map((sw) => {
                          const active = avatarColor.toLowerCase() === sw.hex.toLowerCase();
                          return (
                            <button
                              key={sw.id}
                              type="button"
                              title={sw.label}
                              onClick={() => setAvatarColor(sw.hex)}
                              style={{ backgroundColor: sw.hex }}
                              className={`h-4 w-4 rounded-full transition ${
                                active ? 'scale-110 ring-2 ring-white ring-offset-1 ring-offset-slate-950' : 'opacity-75 hover:opacity-100'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Per-Agent Provider Selector Tabs & Model Catalog */}
                <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/55 p-3">
                  <div className="flex items-center justify-between font-mono text-[10px] text-slate-300">
                    <span>Engine & Model Override</span>
                    {(provider || model) && (
                      <button
                        type="button"
                        onClick={() => { setProvider(''); setModel(''); setReasoningEffort(''); }}
                        className="text-[9px] text-slate-400 hover:text-rose-300"
                      >
                        Reset to Project Default
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {orderedProviderTabs.map((p) => {
                      const active = provider === p.id;
                      const configured = p.id === '' || store.providers.some((sp) => sp.id === p.id && sp.configured);
                      return (
                        <button
                          key={p.id || 'default'}
                          type="button"
                          onClick={() => {
                            if (p.id !== provider) {
                              setProvider(p.id);
                              setModel('');
                              setReasoningEffort('');
                            }
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 font-mono text-[9.5px] transition ${
                            active
                              ? 'border-cyan-400/70 bg-cyan-500/20 font-semibold text-cyan-100'
                              : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                          }`}
                        >
                          {p.id !== '' && (
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                configured ? 'bg-emerald-400' : 'bg-slate-600'
                              }`}
                            />
                          )}
                          <span>{p.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {!provider ? (
                    <div className="flex items-center justify-between rounded-lg border border-cyan-500/25 bg-cyan-950/20 px-3 py-2 font-mono text-[10px]">
                      <span className="text-slate-300">
                        Inheriting project default:{' '}
                        <strong className="text-cyan-200">
                          {projectDefaultProvider === 'gemini' ? 'google' : projectDefaultProvider}
                        </strong>
                        {' · '}
                        <span className="text-slate-100">{projectDefaultModel}</span>
                      </span>
                      <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[8.5px] font-semibold text-cyan-300">
                        AUTO
                      </span>
                    </div>
                  ) : (
                    <ModelCatalogPicker
                      provider={provider === 'gemini' ? 'google' : provider}
                      selectedModel={model}
                      onSelectModel={(modelId) => setModel(modelId)}
                      reasoningEffort={reasoningEffort}
                      onChangeReasoningEffort={setReasoningEffort}
                      compact
                    />
                  )}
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
                    <span>Fallback Provider (Optional)</span>
                    <select
                      value={fallbackProvider}
                      onChange={(e) => setFallbackProvider(e.target.value)}
                      className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
                    >
                      <option value="">None / Project Default</option>
                      <option value="openrouter">OpenRouter</option>
                      <option value="gemini">Google (Gemini Direct)</option>
                      <option value="vertex">Vertex AI (ADC)</option>
                      <option value="openai">OpenAI</option>
                      <option value="anthropic">Anthropic</option>
                    </select>
                  </label>
                  <label className="space-y-1 font-mono text-[10px] text-slate-300">
                    <span>Fallback Model (Optional)</span>
                    <input
                      type="text"
                      value={fallbackModel}
                      onChange={(e) => setFallbackModel(e.target.value)}
                      placeholder="e.g. google/gemini-4-neon"
                      className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                    />
                  </label>
                </div>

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
                      onChange={(e) => setExecutionProfile(e.target.value as ProfileValue)}
                      className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
                    >
                      <option value="safe-cell">Safe Cell (Sandboxed)</option>
                      <option value="trusted-project">Standard Workspace Jail</option>
                      <option value="this-computer">Host Project Access</option>
                      <option value="station-gear">Capability Loadout Only</option>
                    </select>
                  </label>
                </div>

                <div className="space-y-1.5 rounded-xl border border-slate-800/80 bg-slate-950/50 p-2.5 font-mono text-[10px] text-slate-300">
                  <div className="flex items-center justify-between gap-2">
                    <span>Dispatch Timeout (Hard Ceiling)</span>
                    <span className="text-[9.5px] text-cyan-300">
                      {dispatchTimeoutSec >= 60 ? `${Math.round(dispatchTimeoutSec / 60)}m (${dispatchTimeoutSec}s)` : `${dispatchTimeoutSec}s`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { label: '2m', sec: 120 },
                      { label: '5m', sec: 300 },
                      { label: '8m', sec: 480 },
                      { label: '15m', sec: 900 },
                      { label: '25m', sec: 1500 },
                    ].map((preset) => {
                      const active = dispatchTimeoutSec === preset.sec;
                      return (
                        <button
                          key={preset.sec}
                          type="button"
                          onClick={() => setDispatchTimeoutSec(preset.sec)}
                          className={`rounded-lg border px-2 py-1 text-[9.5px] font-semibold transition ${
                            active
                              ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100'
                              : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                    <input
                      type="number"
                      min={60}
                      max={1800}
                      step={30}
                      value={dispatchTimeoutSec}
                      onChange={(e) => setDispatchTimeoutSec(Math.max(60, Math.min(1800, Number(e.target.value) || 480)))}
                      aria-label="Custom dispatch timeout in seconds"
                      className="ml-auto w-20 rounded-lg border border-slate-700/80 bg-slate-950 px-2 py-1 text-right text-[10px] text-slate-100 outline-none focus:border-cyan-400/70"
                    />
                    <span className="text-[9px] text-slate-500">sec</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="space-y-1 font-mono text-[10px] text-slate-300">
                    <span>Run Budget (USD, 0 = uncapped)</span>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={maxRunUsd}
                      onChange={(e) => setMaxRunUsd(Math.max(0, Number(e.target.value) || 0))}
                      placeholder="0 (uncapped)"
                      className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                    />
                  </label>
                  <label className="space-y-1 font-mono text-[10px] text-slate-300">
                    <span>Max Turns (0 = uncapped)</span>
                    <input
                      type="number"
                      min={0}
                      max={500}
                      step={5}
                      value={maxTurns}
                      onChange={(e) => setMaxTurns(Math.max(0, Math.min(500, Math.floor(Number(e.target.value) || 0))))}
                      placeholder="0 (uncapped)"
                      className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                    />
                  </label>
                </div>

                <div className="space-y-1 font-mono text-[10px] text-slate-300">
                  <span>Capability Loadout (Runtime Tools)</span>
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

                {/* Per-Agent Smart Token Cache & Savings Panel */}
                {(() => {
                  const agentStats = editingAgentId ? store.cacheStats.agents[editingAgentId] : undefined;
                  return (
                    <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-950/15 p-3 font-mono">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Zap className="h-3.5 w-3.5 text-emerald-400" />
                          <div>
                            <div className="text-[10.5px] font-semibold text-emerald-100">
                              Save Tokens (Smart Cache)
                            </div>
                            <div className="text-[9px] text-slate-400">
                              Auto-invalidates when touched workspace files change
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={cacheEnabled}
                          aria-label="Save Tokens (Smart Cache)"
                          onClick={() => setCacheEnabled((v) => !v)}
                          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${
                            cacheEnabled
                              ? 'border-emerald-400/70 bg-emerald-500/35'
                              : 'border-slate-700 bg-slate-900'
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 rounded-full transition-transform ${
                              cacheEnabled
                                ? 'translate-x-4 bg-emerald-300 shadow-[0_0_8px_#34d399]'
                                : 'translate-x-0.5 bg-slate-500'
                            }`}
                          />
                        </button>
                      </div>

                      {cacheEnabled && (
                        <div className="grid grid-cols-2 gap-2 pt-0.5">
                          <label className="space-y-1 text-[9.5px] text-slate-300">
                            <span>Cache TTL</span>
                            <select
                              value={cacheTtlMs}
                              onChange={(e) => setCacheTtlMs(Number(e.target.value))}
                              className="w-full rounded-lg border border-slate-700/80 bg-slate-950 px-2 py-1 text-[10.5px] text-slate-100"
                            >
                              {CACHE_TTL_OPTIONS.map((opt) => (
                                <option key={opt.ms} value={opt.ms}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="space-y-1 text-[9.5px] text-slate-300">
                            <span>Prompt Matching</span>
                            <select
                              value={cacheMode}
                              onChange={(e) => setCacheMode(e.target.value as AgentCacheMode)}
                              className="w-full rounded-lg border border-slate-700/80 bg-slate-950 px-2 py-1 text-[10.5px] text-slate-100"
                            >
                              <option value="exact_and_normalized">Exact & Normalized</option>
                              <option value="strict">Strict Match</option>
                            </select>
                          </label>
                        </div>
                      )}

                      {editingAgentId && (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-500/20 pt-2 text-[9.5px]">
                          <div className="flex items-center gap-2 text-emerald-200">
                            <span>
                              Saved: <strong>${(agentStats?.usdSaved || 0).toFixed(4)}</strong>
                            </span>
                            <span className="text-slate-600">·</span>
                            <span>
                              <strong>{(agentStats?.tokensSaved || 0).toLocaleString()}</strong> tok
                            </span>
                            <span className="text-slate-600">·</span>
                            <span className="text-slate-400">
                              {agentStats?.hits || 0} hit{(agentStats?.hits || 0) === 1 ? '' : 's'} ({agentStats?.entriesCount || 0} cached)
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={clearingCache}
                            onClick={async () => {
                              setClearingCache(true);
                              try {
                                const r = await commandActions.clearCache(editingAgentId);
                                setFeedback({
                                  ok: r.ok,
                                  text: r.ok
                                    ? `Cleared ${r.clearedEntries || 0} cached entries for "${name || editingAgentId}".`
                                    : (r.error || 'Could not clear cache'),
                                });
                              } finally {
                                setClearingCache(false);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2 py-0.5 text-[9.5px] text-slate-300 transition hover:border-rose-400/50 hover:text-rose-200 disabled:opacity-45"
                          >
                            <Eraser className="h-3 w-3" />
                            Clear Cache
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={busy || !name.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/45 bg-cyan-500/20 px-4 py-2 font-mono text-xs font-medium text-cyan-100 transition hover:bg-cyan-500/30 disabled:opacity-45"
                  >
                    {editingAgentId ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                    {busy
                      ? editingAgentId
                        ? 'Saving Changes…'
                        : 'Deploying Bay…'
                      : editingAgentId
                        ? 'Save Agent Changes'
                        : 'Summon Specialist Agent'}
                  </button>
                  {editingAgentId && (
                    <button
                      type="button"
                      onClick={resetToCreateMode}
                      className="rounded-xl border border-slate-700/80 bg-slate-900 px-3 py-2 font-mono text-xs text-slate-300 transition hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                  )}
                </div>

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
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  <span>Stationed Crew ({agents.length})</span>
                  <span className="text-[9px] text-slate-500">Click to edit</span>
                </div>
                <div className="space-y-2">
                  {agents.map((a) => {
                    const isSelected = editingAgentId === a.agentId;
                    const capCount = defaultCapsForAgent(a).length;
                    return (
                      <div
                        key={a.agentId}
                        role="button"
                        tabIndex={0}
                        onClick={() => selectAgentForEdit(a)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            selectAgentForEdit(a);
                          }
                        }}
                        className={`cursor-pointer rounded-xl border p-2.5 font-mono text-[11px] transition ${
                          isSelected
                            ? 'border-cyan-400/70 bg-cyan-950/35 ring-1 ring-cyan-400/30'
                            : 'border-slate-800 bg-slate-950/60 hover:border-slate-600 hover:bg-slate-900/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-100">
                            <Bot className="h-3.5 w-3.5 text-cyan-400" />
                            {a.label}
                          </span>
                          <div className="flex items-center gap-1">
                            {pendingBayMeta && a.baySlot !== pendingBayMeta.slotId && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void commandActions.assignAgentToBay(a.agentId, pendingBayMeta.slotId);
                                }}
                                title={`Move ${a.label} to ${pendingBayMeta.label}`}
                                className="rounded border border-emerald-400/50 bg-emerald-500/20 px-1.5 py-0.5 text-[8.5px] font-semibold text-emerald-200 hover:bg-emerald-500/35"
                              >
                                Station Here
                              </button>
                            )}
                            {isSelected && (
                              <span className="rounded bg-cyan-500/25 px-1.5 py-0.5 text-[8px] font-semibold text-cyan-200">
                                EDITING
                              </span>
                            )}
                            {a.agentId !== 'agent' && (
                              <button
                                type="button"
                                onClick={(e) => void handleRemove(e, a.agentId)}
                                title="Decommission specialist"
                                className="rounded p-1 text-slate-500 hover:bg-rose-950/40 hover:text-rose-300"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="mt-1 truncate text-[10px] text-slate-400">
                          {a.role || 'Primary Orchestrator'}
                        </div>
                        {(a.model || a.provider) && (
                          <div className="mt-0.5 truncate text-[9px] text-cyan-300/80">
                            {a.provider ? `[${a.provider}] ` : ''}
                            {a.model || 'default'}
                            {a.reasoningEffort ? ` · ${a.reasoningEffort}` : ''}
                          </div>
                        )}
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[9px] text-slate-500">
                          <Shield className="h-3 w-3 text-amber-400" />
                          <span>{a.approvalMode || 'ask'}</span>
                          <span>·</span>
                          <span>{a.executionProfile || 'trusted-project'}</span>
                          <span>·</span>
                          <span className="text-slate-400">{capCount} caps</span>
                          {a.cacheEnabled && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 px-1 py-0.5 text-[8.5px] font-semibold text-emerald-300">
                              <Zap className="h-2.5 w-2.5" />
                              CACHE
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
