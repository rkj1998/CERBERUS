import { useSyncExternalStore } from 'react';
import {
  ackConsent,
  apiFetch,
  cancelRun,
  fetchErpPolicies,
  fetchErpSkills,
  fetchHealth,
  fetchProviderModels,
  fetchProviders,
  fetchRunHistory,
  postConsent,
  saveErpPolicies,
  streamAgentRun,
} from '../lib/api';
import {
  isAudioEnabled,
  playApprovalChime,
  playErrorChime,
  playRunEndChime,
  setAudioEnabled,
} from '../lib/audio';
import { buildSseUrl, getApiToken } from '../lib/tickets';
import type {
  AgentNode,
  AgentVisualState,
  BudgetSnapshot,
  BusinessDiffRow,
  CameraPreset,
  ConduitPulse,
  ErpGovernanceTier,
  ErpPolicies,
  ErpSkillInfo,
  ExecutionStepRecord,
  ModelInfo,
  PendingApproval,
  PermissionsSnapshot,
  ProviderInfo,
  RunRecord,
  SseEventLogEntry,
  SseStatus,
  ThemePreset,
  ToolCallRecord,
  TranscriptEntry,
  ViewMode,
  WorkspaceFileRef,
} from '../types/cerberus';

export interface PeripheralNode {
  id: string;
  label: string;
  category: 'tool' | 'mcp' | 'outbox';
}

export const PERIPHERAL_NODES: PeripheralNode[] = [
  { id: 'tool:fs', label: 'WORKSPACE FS', category: 'tool' },
  { id: 'tool:shell', label: 'SHELL EXEC', category: 'tool' },
  { id: 'tool:web', label: 'WEB / SEARCH', category: 'tool' },
  { id: 'tool:browser', label: 'HEADLESS BROWSER', category: 'tool' },
  { id: 'mcp:connectors', label: 'MCP CONNECTORS', category: 'mcp' },
  { id: 'outbox:handoff', label: 'OUTBOX / HANDOFF', category: 'outbox' },
];

export function resolveToolTarget(toolName: string): string {
  const n = String(toolName || '').toLowerCase();
  if (n.startsWith('fs.') || n.startsWith('file.') || n.includes('read') || n.includes('write') || n.includes('edit') || n.startsWith('notebook.')) {
    return 'tool:fs';
  }
  if (n.startsWith('shell.') || n.includes('exec') || n.includes('terminal') || n.includes('bash')) {
    return 'tool:shell';
  }
  if (n.startsWith('browser.') || n.startsWith('computer.') || n.startsWith('desktop.')) {
    return 'tool:browser';
  }
  if (n.startsWith('web.') || n.includes('search') || n.includes('fetch')) {
    return 'tool:web';
  }
  if (n.startsWith('outbox') || n.startsWith('handoff') || n.startsWith('deliver') || n.startsWith('team.')) {
    return 'outbox:handoff';
  }
  return 'mcp:connectors';
}

export interface CommandState {
  healthOk: boolean;
  healthText: string;
  sseStatus: SseStatus;
  cursor: string;
  viewMode: ViewMode;
  cameraPreset: CameraPreset;
  selectedAgentId: string;
  leftRailOpen: boolean;
  inspectorOpen: boolean;
  inspectorTab: 'transcript' | 'files' | 'approvals';
  providersModalOpen: boolean;
  erpModalOpen: boolean;
  erpSkills: ErpSkillInfo[];
  policies: ErpPolicies;
  sseLog: SseEventLogEntry[];
  audioEnabled: boolean;
  keychainMode: boolean;
  providers: ProviderInfo[];
  ollamaModels: ModelInfo[];
  runs: RunRecord[];
  agents: Record<string, AgentNode>;
  tools: ToolCallRecord[];
  pulses: ConduitPulse[];
  approvals: PendingApproval[];
  transcript: TranscriptEntry[];
  budget: BudgetSnapshot;
  permissions: PermissionsSnapshot;
  activeRunAbort: boolean;
}

const DEFAULT_OVERSEER: AgentNode = {
  agentId: 'agent',
  label: 'OVERSEER',
  runId: '',
  status: 'idle',
  visualState: 'idle',
  model: '',
  trigger: '',
  turns: 0,
  usd: 0,
  tokensIn: 0,
  tokensOut: 0,
  reasoning: false,
  waiting: '',
  lastError: '',
  files: [],
  updatedAt: Date.now(),
};

let state: CommandState = {
  healthOk: false,
  healthText: 'INIT',
  sseStatus: 'connecting',
  cursor: '',
  viewMode: '3d',
  cameraPreset: 'overview',
  selectedAgentId: 'agent',
  leftRailOpen: true,
  inspectorOpen: true,
  inspectorTab: 'transcript',
  providersModalOpen: false,
  erpModalOpen: false,
  erpSkills: [],
  policies: {
    autoApproveVarianceUsd: 50,
    autoApproveVariancePct: 2,
    dailySpendCapUsd: 25,
    nightShiftEnabled: true,
    workspaceTitle: 'CERBERUS',
    themePreset: 'obsidian-cyan',
  },
  sseLog: [],
  audioEnabled: isAudioEnabled(),
  keychainMode: false,
  providers: [],
  ollamaModels: [],
  runs: [],
  agents: { agent: DEFAULT_OVERSEER },
  tools: [],
  pulses: [],
  approvals: [],
  transcript: [],
  budget: { spentTodayUsd: 0, dayCapUsd: null, globalSpentUsd: 0, globalCapUsd: null },
  permissions: { grantsCount: 0, masterBypass: false, envFullAccess: false },
  activeRunAbort: false,
};

let providerAutoPromptDone = false;

const listeners = new Set<() => void>();
let eventSource: EventSource | null = null;
let reconnectTimer: number | null = null;
let pollTimer: number | null = null;
let pulsePruneTimer: number | null = null;
let runAbortController: AbortController | null = null;
let started = false;
let seq = 0;

function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}_${Date.now()}_${seq}`;
}

function emit(): void {
  for (const l of listeners) l();
}

function setState(patch: Partial<CommandState>): void {
  state = { ...state, ...patch };
  emit();
}

function computeVisualState(agentId: string, status: string, lastError: string): AgentVisualState {
  if (state.approvals.some((a) => a.agentId === agentId)) return 'approval';
  const s = String(status || '').toLowerCase();
  if (s === 'error' || s === 'failed' || s === 'refused' || (lastError && s !== 'running' && s !== 'done' && s !== 'idle')) {
    return 'error';
  }
  if (s === 'running' || s === 'working' || s === 'streaming') return 'streaming';
  return 'idle';
}

function upsertAgent(agentId: string, patch: Partial<AgentNode>): void {
  const id = String(agentId || 'agent');
  const prev = state.agents[id] || {
    ...DEFAULT_OVERSEER,
    agentId: id,
    label: id === 'agent' ? 'OVERSEER' : id.toUpperCase(),
  };
  const merged: AgentNode = {
    ...prev,
    ...patch,
    agentId: id,
    updatedAt: Date.now(),
  };
  merged.visualState = patch.visualState ?? computeVisualState(id, merged.status, merged.lastError);
  setState({ agents: { ...state.agents, [id]: merged } });
}

function pushPulse(fromAgentId: string, toTargetId: string, kind: ConduitPulse['kind'], color: string): void {
  const pulse: ConduitPulse = {
    id: nextId('pulse'),
    fromAgentId: fromAgentId || 'agent',
    toTargetId,
    color,
    kind,
    createdAt: performance.now(),
    durationMs: 1400,
  };
  const nextPulses = [...state.pulses.slice(-39), pulse];
  setState({ pulses: nextPulses });
}

function appendTranscript(entry: Omit<TranscriptEntry, 'id' | 'ts'>): void {
  const next: TranscriptEntry = { ...entry, id: nextId('tx'), ts: Date.now() };
  setState({ transcript: [...state.transcript.slice(-199), next] });
}

function appendAssistantDelta(agentId: string, runId: string, delta: string): void {
  if (!delta) return;
  const list = state.transcript;
  const last = list[list.length - 1];
  if (last && last.role === 'assistant' && last.agentId === agentId && last.runId === runId) {
    const updated = list.slice(0, -1);
    updated.push({ ...last, text: last.text + delta, ts: Date.now() });
    setState({ transcript: updated });
  } else {
    appendTranscript({ agentId, runId, role: 'assistant', text: delta });
  }
}

export function ingestEvent(name: string, rawPayload: Record<string, unknown>): void {
  const p = rawPayload || {};
  const agentId = String(p.agentId || 'agent');
  const runId = String(p.runId || '');

  setState({
    sseLog: [
      { id: nextId('ev'), ts: Date.now(), name, payload: p },
      ...state.sseLog.slice(0, 149),
    ],
  });

  switch (name) {
    case 'agent.run.start': {
      upsertAgent(agentId, {
        runId,
        status: 'running',
        visualState: 'streaming',
        model: String(p.model || ''),
        trigger: String(p.trigger || 'directive'),
        reasoning: false,
        waiting: '',
        lastError: '',
      });
      appendTranscript({
        agentId,
        runId,
        role: 'system',
        text: `Run started (${String(p.trigger || 'directive')})`,
        meta: String(p.model || ''),
      });
      break;
    }
    case 'agent.token': {
      const delta = String(p.delta || '');
      upsertAgent(agentId, { runId, status: 'streaming', visualState: 'streaming', waiting: '' });
      appendAssistantDelta(agentId, runId, delta);
      break;
    }
    case 'agent.reasoning': {
      upsertAgent(agentId, { runId, reasoning: Boolean(p.on), visualState: 'streaming' });
      break;
    }
    case 'agent.waiting': {
      const since = Math.round(Number(p.sinceMs || 0) / 1000);
      upsertAgent(agentId, { runId, waiting: `${String(p.phase || 'wait')} (${since}s)` });
      break;
    }
    case 'cost.estimate': {
      const prev = state.agents[agentId];
      upsertAgent(agentId, {
        runId,
        usd: Number(p.usd ?? prev?.usd ?? 0),
        tokensOut: Number(p.tokens ?? prev?.tokensOut ?? 0),
      });
      break;
    }
    case 'agent.cost': {
      upsertAgent(agentId, {
        runId,
        usd: Number(p.usd || 0),
        tokensIn: Number(p.tokensIn || 0),
        tokensOut: Number(p.tokensOut || 0),
        model: String(p.model || state.agents[agentId]?.model || ''),
      });
      break;
    }
    case 'agent.run.end': {
      const reason = String(p.outcome || p.reason || 'done');
      const isErr = reason === 'failed' || reason === 'error' || reason === 'refused';
      upsertAgent(agentId, {
        runId,
        status: reason,
        visualState: isErr ? 'error' : 'idle',
        turns: Number(p.turns ?? state.agents[agentId]?.turns ?? 0),
        usd: Number(p.usd ?? state.agents[agentId]?.usd ?? 0),
        reasoning: false,
        waiting: '',
      });
      appendTranscript({
        agentId,
        runId,
        role: isErr ? 'error' : 'system',
        text: `Run ended: ${reason}`,
        meta: typeof p.usd === 'number' ? `$${Number(p.usd).toFixed(4)}` : undefined,
      });
      if (isErr) playErrorChime();
      else playRunEndChime();
      void pollRuns();
      break;
    }
    case 'agent.run.error': {
      const message = String(p.message || p.failureCode || 'Run error');
      upsertAgent(agentId, {
        runId,
        status: 'error',
        visualState: 'error',
        lastError: message,
        reasoning: false,
        waiting: '',
      });
      appendTranscript({ agentId, runId, role: 'error', text: message });
      playErrorChime();
      break;
    }
    case 'agent.tool_call': {
      const toolName = String(p.name || 'tool');
      const callId = String(p.callId || nextId('call'));
      const targetNodeId = resolveToolTarget(toolName);
      const rec: ToolCallRecord = {
        callId,
        agentId,
        runId,
        name: toolName,
        targetNodeId,
        argsSummary: String(p.argsSummary || ''),
        status: 'running',
        startedAt: Date.now(),
      };
      setState({ tools: [rec, ...state.tools.filter((t) => t.callId !== callId)].slice(0, 60) });
      pushPulse(agentId, targetNodeId, 'tool', '#22d3ee');
      appendTranscript({
        agentId,
        runId,
        role: 'tool',
        text: `→ ${toolName}`,
        meta: rec.argsSummary || callId,
      });
      break;
    }
    case 'agent.tool_result': {
      const callId = String(p.callId || '');
      const ok = Boolean(p.ok);
      const nextTools = state.tools.map((t) =>
        t.callId === callId
          ? { ...t, status: 'done' as const, ok, isError: Boolean(p.isError), ms: Number(p.ms || 0) }
          : t
      );
      setState({ tools: nextTools });
      break;
    }
    case 'crew.tool_step': {
      const toolName = String(p.name || 'crew.step');
      const callId = String(p.callId || nextId('crew'));
      const targetNodeId = resolveToolTarget(toolName);
      if (p.phase === 'call') {
        const rec: ToolCallRecord = {
          callId,
          agentId,
          runId,
          name: toolName,
          targetNodeId,
          argsSummary: String(p.argsSummary || ''),
          status: 'running',
          startedAt: Date.now(),
        };
        setState({ tools: [rec, ...state.tools.filter((t) => t.callId !== callId)].slice(0, 60) });
        pushPulse(agentId, targetNodeId, 'crew', '#38bdf8');
      } else {
        setState({
          tools: state.tools.map((t) =>
            t.callId === callId
              ? { ...t, status: 'done' as const, ok: Boolean(p.ok), isError: Boolean(p.isError), ms: Number(p.ms || 0) }
              : t
          ),
        });
      }
      break;
    }
    case 'workitem.placed':
    case 'workitem.delivered': {
      pushPulse(agentId, 'outbox:handoff', 'workitem', '#34d399');
      break;
    }
    case 'permission.prompt': {
      const promptId = String(p.promptId || nextId('perm'));
      const approval: PendingApproval = {
        promptId,
        runId,
        agentId,
        tool: String(p.tool || 'permission'),
        scope: String(p.scope || 'action'),
        argsSummary: String(p.argsSummary || ''),
        kind: 'permission',
        createdAt: Date.now(),
      };
      const approvals = [approval, ...state.approvals.filter((a) => a.promptId !== promptId)];
      setState({ approvals, inspectorOpen: true, inspectorTab: 'approvals' });
      upsertAgent(agentId, { visualState: 'approval' });
      playApprovalChime();
      void ackConsent(promptId, runId);
      break;
    }
    case 'connector_required': {
      const promptId = `conn_${String(p.connectorId || 'mcp')}_${runId || Date.now()}`;
      const approval: PendingApproval = {
        promptId,
        runId,
        agentId,
        tool: String(p.toolName || p.connectorId || 'connector'),
        scope: String(p.kind || 'mcp'),
        argsSummary: String(p.reason || 'Connector authentication required'),
        kind: 'connector',
        createdAt: Date.now(),
      };
      const approvals = [approval, ...state.approvals.filter((a) => a.promptId !== promptId)];
      setState({ approvals });
      upsertAgent(agentId, { visualState: 'approval' });
      break;
    }
    case 'permission.response': {
      const promptId = String(p.promptId || '');
      const approvals = state.approvals.filter((a) => a.promptId !== promptId);
      setState({ approvals });
      const affected = state.agents[agentId];
      if (affected) {
        upsertAgent(agentId, { visualState: computeVisualState(agentId, affected.status, affected.lastError) });
      }
      break;
    }
    default:
      break;
  }
}

async function pollSnapshots(): Promise<void> {
  const health = await fetchHealth();
  setState({ healthOk: health.ok, healthText: health.text.toUpperCase() });

  try {
    const res = await apiFetch('/api/overseer');
    if (res.ok) {
      const data = (await res.json()) as {
        workers?: Array<{
          id?: string;
          agentId?: string;
          runId?: string;
          status?: string;
          working?: boolean;
          failure?: string;
          files?: WorkspaceFileRef[];
        }>;
      };
      const workers = Array.isArray(data?.workers) ? data.workers : [];
      for (const w of workers) {
        const id = String(w.agentId || w.id || 'agent');
        upsertAgent(id, {
          runId: String(w.runId || ''),
          status: w.working ? 'running' : String(w.status || 'idle'),
          lastError: String(w.failure || ''),
          files: Array.isArray(w.files) ? w.files : state.agents[id]?.files || [],
        });
      }
    }
  } catch {
    // non-fatal poll failure
  }

  try {
    const res = await apiFetch('/api/permissions');
    if (res.ok) {
      const data = (await res.json()) as {
        grants?: unknown[] | Record<string, unknown>;
        masterBypass?: boolean;
        envFullAccess?: boolean;
      };
      const grantsCount = Array.isArray(data?.grants)
        ? data.grants.length
        : Object.keys(data?.grants || {}).length;
      setState({
        permissions: {
          grantsCount,
          masterBypass: Boolean(data?.masterBypass),
          envFullAccess: Boolean(data?.envFullAccess),
        },
      });
    }
  } catch {
    // non-fatal
  }

  try {
    const res = await apiFetch('/api/budget/status');
    if (res.ok) {
      const data = (await res.json()) as {
        day?: { spent?: number; cap?: number | null };
        global?: { spent?: number; cap?: number | null };
        spentTodayUsd?: number;
        dayCapUsd?: number | null;
      };
      setState({
        budget: {
          spentTodayUsd: Number(data?.day?.spent ?? data?.spentTodayUsd ?? 0),
          dayCapUsd: data?.day?.cap ?? data?.dayCapUsd ?? null,
          globalSpentUsd: Number(data?.global?.spent ?? 0),
          globalCapUsd: data?.global?.cap ?? null,
        },
      });
    }
  } catch {
    // non-fatal
  }

  void pollRuns();
}

async function pollProviders(allowAutoPrompt = false): Promise<void> {
  try {
    const [{ providers: raw, keychainMode }, ollama] = await Promise.all([
      fetchProviders(),
      fetchProviderModels('ollama').catch(() => ({ models: [] as ModelInfo[] })),
    ]);
    const providers: ProviderInfo[] = raw.map((p) => ({
      id: String(p.id || ''),
      label: String(p.label || p.id || ''),
      configured: Boolean(p.configured),
      unattendedReady: Boolean(p.unattendedReady),
      credentialStatus: p.credentialStatus ? String(p.credentialStatus) : undefined,
      credentialSource: p.credentialSource ? String(p.credentialSource) : undefined,
      currentBaseUrl: p.currentBaseUrl ? String(p.currentBaseUrl) : undefined,
      reason: p.reason ? String(p.reason) : undefined,
    }));
    const ollamaModels = Array.isArray(ollama.models) ? ollama.models : [];
    const anyReady = providers.some((p) => p.configured) || ollamaModels.length > 0;
    const shouldPrompt = allowAutoPrompt && !providerAutoPromptDone && !anyReady;
    if (allowAutoPrompt) providerAutoPromptDone = true;
    setState({
      providers,
      keychainMode,
      ollamaModels,
      ...(shouldPrompt ? { providersModalOpen: true } : {}),
    });
  } catch {
    // non-fatal
  }
}

async function pollRuns(): Promise<void> {
  try {
    const raw = await fetchRunHistory(100);
    const runs: RunRecord[] = raw.map((r) => ({
      runId: String(r.runId || r.id || ''),
      agentId: String(r.agentId || 'agent'),
      model: r.model ? String(r.model) : undefined,
      trigger: r.trigger ? String(r.trigger) : undefined,
      reason: r.reason ? String(r.reason) : undefined,
      outcome: r.outcome ? String(r.outcome) : undefined,
      failureCode: r.failureCode ? String(r.failureCode) : undefined,
      turns: typeof r.turns === 'number' ? r.turns : undefined,
      usd: typeof r.usd === 'number' ? r.usd : undefined,
      tokensIn: typeof r.tokensIn === 'number' ? r.tokensIn : undefined,
      tokensOut: typeof r.tokensOut === 'number' ? r.tokensOut : undefined,
      startedAt: typeof r.startedAt === 'number' ? r.startedAt : (typeof r.ts === 'number' ? r.ts : undefined),
      endedAt: typeof r.endedAt === 'number' ? r.endedAt : undefined,
      durationMs: typeof r.durationMs === 'number' ? r.durationMs : (typeof r.ms === 'number' ? r.ms : undefined),
      prompt: r.prompt ? String(r.prompt) : (r.directive ? String(r.directive) : undefined),
      summary: r.summary ? String(r.summary) : undefined,
      toolCalls: Array.isArray(r.toolCalls) ? (r.toolCalls as RunRecord['toolCalls']) : undefined,
      approvals: Array.isArray(r.approvals) ? (r.approvals as RunRecord['approvals']) : undefined,
      steps: Array.isArray(r.steps) ? (r.steps as ExecutionStepRecord[]) : undefined,
      diffRows: Array.isArray(r.diffRows) ? (r.diffRows as BusinessDiffRow[]) : undefined,
    }));
    setState({ runs });
  } catch {
    // non-fatal
  }
}

export function reconnectSse(): void {
  if (reconnectTimer !== null) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (eventSource) {
    eventSource.close();
    eventSource = null;
  }

  if (!getApiToken()) {
    setState({ sseStatus: 'no-token' });
    return;
  }

  setState({ sseStatus: 'connecting' });
  const es = new EventSource(buildSseUrl(state.cursor));
  eventSource = es;

  es.onopen = () => setState({ sseStatus: 'live' });

  es.onmessage = (ev) => {
    if (ev.lastEventId) setState({ cursor: ev.lastEventId });
    if (!ev.data) return;
    try {
      const msg = JSON.parse(ev.data) as {
        stream?: string;
        cursor?: string;
        name?: string;
        payload?: Record<string, unknown>;
      };
      if (msg.stream === 'ready') {
        setState({ sseStatus: 'live', cursor: msg.cursor || state.cursor });
        return;
      }
      if (typeof msg.name === 'string') {
        ingestEvent(msg.name, msg.payload || {});
      }
    } catch {
      // ignore malformed frame
    }
  };

  es.onerror = () => {
    setState({ sseStatus: 'reconnecting' });
    es.close();
    eventSource = null;
    reconnectTimer = window.setTimeout(reconnectSse, 3000);
  };
}

async function pollErpSkills(): Promise<void> {
  try {
    const [{ skills }, pol] = await Promise.all([
      fetchErpSkills(),
      fetchErpPolicies(),
    ]);
    const mapped: ErpSkillInfo[] = skills.map((s) => ({
      slug: String(s.slug || ''),
      name: String(s.name || s.slug || ''),
      version: String(s.version || '1.0.0'),
      governanceTier: (String(s.governanceTier || 'read_only') as ErpGovernanceTier),
      systems: Array.isArray(s.systems) ? s.systems.map(String) : [],
      triggers: Array.isArray(s.triggers) ? s.triggers.map(String) : [],
      runnable: Boolean(s.runnable),
      custom: Boolean(s.custom),
      summary: String(s.summary || ''),
      instructions: s.instructions ? String(s.instructions) : undefined,
    }));
    const nextPolicies: ErpPolicies = pol
      ? {
          autoApproveVarianceUsd: Number(pol.autoApproveVarianceUsd ?? 50),
          autoApproveVariancePct: Number(pol.autoApproveVariancePct ?? 2),
          dailySpendCapUsd: Number(pol.dailySpendCapUsd ?? 25),
          nightShiftEnabled: Boolean(pol.nightShiftEnabled ?? true),
          workspaceTitle: String(pol.workspaceTitle || 'CERBERUS'),
          themePreset: (String(pol.themePreset || 'obsidian-cyan') as ThemePreset),
          updatedAt: pol.updatedAt ? String(pol.updatedAt) : null,
        }
      : state.policies;
    setState({ erpSkills: mapped, policies: nextPolicies });
  } catch {
    // non-fatal
  }
}

export function startCommandStore(): void {
  if (started) return;
  started = true;
  void pollSnapshots();
  void pollProviders(true);
  void pollErpSkills();
  reconnectSse();
  pollTimer = window.setInterval(() => void pollSnapshots(), 12000);
  pulsePruneTimer = window.setInterval(() => {
    const now = performance.now();
    const alive = state.pulses.filter((p) => now - p.createdAt < p.durationMs + 250);
    if (alive.length !== state.pulses.length) {
      setState({ pulses: alive });
    }
  }, 500);
}

export function stopCommandStore(): void {
  if (!started) return;
  started = false;
  if (pollTimer !== null) window.clearInterval(pollTimer);
  if (pulsePruneTimer !== null) window.clearInterval(pulsePruneTimer);
  if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
  if (eventSource) eventSource.close();
  pollTimer = null;
  pulsePruneTimer = null;
  reconnectTimer = null;
  eventSource = null;
}

export const commandActions = {
  setViewMode(viewMode: ViewMode) {
    setState({ viewMode });
  },
  setProvidersModalOpen(open: boolean) {
    setState({ providersModalOpen: open });
    if (open) void pollProviders(false);
  },
  setErpModalOpen(open: boolean) {
    setState({ erpModalOpen: open });
    if (open) void pollErpSkills();
  },
  refreshErp() {
    void pollErpSkills();
  },
  async updatePolicies(patch: Partial<ErpPolicies>) {
    const r = await saveErpPolicies(patch as Record<string, unknown>);
    if (r.ok && r.policies) {
      await pollErpSkills();
    }
    return r;
  },
  refreshProviders() {
    void pollProviders(false);
  },
  toggleAudio() {
    const next = setAudioEnabled(!state.audioEnabled);
    setState({ audioEnabled: next });
  },
  setCameraPreset(preset: CameraPreset) {
    setState({ cameraPreset: preset });
  },
  selectAgent(agentId: string, focusCamera = false) {
    setState({
      selectedAgentId: agentId,
      inspectorOpen: true,
      ...(focusCamera ? { cameraPreset: 'focus' as CameraPreset } : {}),
    });
  },
  toggleLeftRail() {
    setState({ leftRailOpen: !state.leftRailOpen });
  },
  toggleInspector() {
    setState({ inspectorOpen: !state.inspectorOpen });
  },
  setInspectorTab(tab: CommandState['inspectorTab']) {
    setState({ inspectorTab: tab, inspectorOpen: true });
  },
  refresh() {
    void pollSnapshots();
  },
  reconnect() {
    reconnectSse();
  },
  async decideApproval(promptId: string, runId: string, decision: 'once' | 'session' | 'always' | 'deny') {
    const ok = await postConsent(promptId, runId, decision);
    if (ok) {
      const target = state.approvals.find((a) => a.promptId === promptId);
      const approvals = state.approvals.filter((a) => a.promptId !== promptId);
      setState({ approvals });
      if (target) {
        const agent = state.agents[target.agentId];
        if (agent) {
          upsertAgent(target.agentId, {
            visualState: computeVisualState(target.agentId, agent.status, agent.lastError),
          });
        }
      }
    }
  },
  async sendPrompt(prompt: string) {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    const agentId = state.selectedAgentId || 'agent';
    appendTranscript({ agentId, runId: '', role: 'user', text: trimmed });
    setState({ inspectorOpen: true, inspectorTab: 'transcript', activeRunAbort: true });

    if (runAbortController) runAbortController.abort();
    runAbortController = new AbortController();

    try {
      await streamAgentRun(
        {
          agentId,
          prompt: trimmed,
          model: window.__CERBERUS_DEV__?.model || undefined,
          provider: window.__CERBERUS_DEV__?.prov || undefined,
          signal: runAbortController.signal,
        },
        (ev) => ingestEvent(ev.name, ev.payload)
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.toLowerCase().includes('abort')) {
        ingestEvent('agent.run.error', { agentId, runId: '', message: msg, transient: true });
      }
    } finally {
      runAbortController = null;
      setState({ activeRunAbort: false });
      void pollSnapshots();
    }
  },
  async stopActiveRun() {
    const agent = state.agents[state.selectedAgentId];
    if (agent?.runId) await cancelRun(agent.runId);
    if (runAbortController) runAbortController.abort();
    setState({ activeRunAbort: false });
  },
};

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): CommandState {
  return state;
}

export function useCommandStore(): CommandState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
