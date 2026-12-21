import { useSyncExternalStore } from 'react';
import {
  ackConsent,
  activateProjectApi,
  activateSessionApi,
  apiFetch,
  cancelRun,
  clearAgentCache,
  clearFinishedSubagents,
  clearBrowserSession,
  connectChannel,
  createCronJob,
  createProjectApi,
  createSessionApi,
  deleteProjectApi,
  deleteRosterAgent,
  deleteSessionApi,
  disconnectChannel,
  fetchAutonomyPosture,
  fetchBrowserSession,
  fetchCacheStats,
  fetchChannelsStatus,
  fetchConnectors,
  fetchCronJobs,
  fetchErpPolicies,
  fetchErpSkills,
  fetchHealth,
  fetchNightShiftStatus,
  fetchOutbox,
  fetchProjectFiles,
  fetchProjects,
  fetchProviderModels,
  fetchProviders,
  fetchRoster,
  fetchRunHistory,
  fetchWorkspaceLayout,
  fetchWorkspaceStatus,
  importStarNetWorkspace,
  openProjectFolder as openProjectFolderApi,
  patchRosterAgent,
  postConsent,
  pushRoster,
  removeConnector,
  removeCronJob,
  resetAgentContextApi,
  runCronJobNow,
  saveAutonomyPosture,
  saveErpPolicies,
  saveProjectDefaultProvider,
  saveProjectPermissionMode,
  saveWorkspaceLayout,
  setBrowserLiveCapture,
  speakStationText,
  steerAgentRun,
  steerProjectRun,
  streamAgentRun,
  submitElicitationForm,
  triggerNightShiftBeat,
  updateCronJob,
  upsertConnector,
} from '../lib/api';
import {
  isAudioEnabled,
  playApprovalChime,
  playBayActivateChime,
  playErrorChime,
  playHandoffWhoosh,
  playRunEndChime,
  setAudioEnabled,
} from '../lib/audio';
import { buildSseUrl, getApiToken } from '../lib/tickets';
import type {
  AgentCacheMode,
  AgentContextMeter,
  AgentNode,
  AgentTransit,
  AgentVisualState,
  ApprovalRequestedCard,
  AutonomyPosture,
  BrowserActivityEntry,
  BudgetSnapshot,
  BuildToolMode,
  BusinessDiffRow,
  CacheStatsSnapshot,
  CameraPreset,
  ChannelStatusRecord,
  ConduitPulse,
  ConnectorRecord,
  CostSource,
  CronJobRecord,
  ElicitationForm,
  EnvironmentThemeId,
  ErpGovernanceTier,
  ErpPolicies,
  ErpSkillInfo,
  ExecutionStepRecord,
  FurnitureItem,
  FurnitureKind,
  ModelInfo,
  NightShiftStatus,
  PermissionMode,
  OutboxItem,
  ProjectFileRecord,
  PendingApproval,
  PermissionsSnapshot,
  PlacedCapabilityModule,
  ProjectBlueprint,
  ProjectSummary,
  ProviderInfo,
  RunRecord,
  SessionSummary,
  SseEventLogEntry,
  SseStatus,
  TaskBriefCard,
  ThemePreset,
  ToolCallRecord,
  TranscriptEntry,
  ViewMode,
  WorkspaceFileRef,
  WorkspacePresetId,
  WorkspaceStatus,
} from '../types/cerberus';
import { WORKSPACE_PRESETS } from '../scene/workspacePresets';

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
  devLogsEnabled: boolean;
  decisionStageOpen: boolean;
  decisionStageMinimized: boolean;
  decisionStageTab: 'summary' | 'deliverables';
  activeApprovalRequest: ApprovalRequestedCard | null;
  missionHomeOpen: boolean;
  newProjectWizardOpen: boolean;
  contextHandoffAgentId: string | null;
  projects: ProjectSummary[];
  activeProjectId: string;
  blueprints: ProjectBlueprint[];
  sessions: SessionSummary[];
  activeSessionId: string;
  agentContexts: Record<string, AgentContextMeter>;
  providersModalOpen: boolean;
  erpModalOpen: boolean;
  crewModalOpen: boolean;
  pendingBaySlot: number | null;
  connectorsModalOpen: boolean;
  schedulesModalOpen: boolean;
  outboxModalOpen: boolean;
  browserModalOpen: boolean;
  browserPipMode: boolean;
  browserAutoPip: boolean;
  browserLiveCaptureEnabled: boolean;
  browserPlaywrightAvailable: boolean;
  browserActivities: BrowserActivityEntry[];
  selectedBrowserActivityId: string | null;
  placementMode: boolean;
  environmentTheme: EnvironmentThemeId;
  workspacePreset: WorkspacePresetId;
  furnitureItems: FurnitureItem[];
  buildToolMode: BuildToolMode;
  buildSelectedKind: FurnitureKind;
  buildRotation: number;
  ttsEnabled: boolean;
  erpSkills: ErpSkillInfo[];
  policies: ErpPolicies;
  connectors: ConnectorRecord[];
  channels: ChannelStatusRecord[];
  cronJobs: CronJobRecord[];
  cronArmed: boolean;
  nightShift: NightShiftStatus;
  autonomyPosture: AutonomyPosture;
  outboxItems: OutboxItem[];
  projectFiles: ProjectFileRecord[];
  taskBriefs: TaskBriefCard[];
  elicitationForms: ElicitationForm[];
  placedModules: PlacedCapabilityModule[];
  transits: AgentTransit[];
  sseLog: SseEventLogEntry[];
  audioEnabled: boolean;
  showAgentBadges: boolean;
  keychainMode: boolean;
  defaultProvider: string;
  defaultModel: string;
  defaultReasoningEffort: AgentNode['reasoningEffort'];
  defaultFallbackProvider: string;
  defaultFallbackModel: string;
  permissionMode: PermissionMode;
  projectRootPath: string;
  projectWorkspacePath: string;
  projectOutboxPath: string;
  providers: ProviderInfo[];
  ollamaModels: ModelInfo[];
  runs: RunRecord[];
  agents: Record<string, AgentNode>;
  tools: ToolCallRecord[];
  pulses: ConduitPulse[];
  approvals: PendingApproval[];
  transcript: TranscriptEntry[];
  budget: BudgetSnapshot;
  cacheStats: CacheStatsSnapshot;
  permissions: PermissionsSnapshot;
  workspaceStatus: WorkspaceStatus | null;
  activeRunAbort: boolean;
}

const DEFAULT_OVERSEER: AgentNode = {
  agentId: 'agent',
  label: 'OVERSEER',
  role: 'Primary Orchestrator',
  approvalMode: 'ask',
  executionProfile: 'trusted-project',
  capabilities: ['cabinet', 'mcp', 'outbox', 'delegation', 'dish', 'workbench'],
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

function placedFromCapabilities(capabilities?: string[], isPrimary?: boolean): string[] {
  const caps = Array.isArray(capabilities) && capabilities.length
    ? capabilities
    : (isPrimary ? ['cabinet', 'mcp', 'outbox', 'delegation', 'dish', 'workbench'] : ['cabinet', 'outbox', 'delegation']);
  const out = new Set<string>();
  for (const raw of caps) {
    const c = String(raw || '').toLowerCase();
    if (c === 'cabinet' || c === 'outbox') {
      out.add('cabinet');
      out.add('notebook');
    } else if (c === 'workbench') {
      out.add('workbench');
    } else if (c === 'dish' || c === 'browser') {
      out.add('dish');
    } else if (c === 'notebook' || c === 'memory' || c === 'mcp') {
      out.add('notebook');
    }
  }
  if (isPrimary) {
    out.add('cabinet');
    out.add('notebook');
  }
  return [...out];
}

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
  devLogsEnabled: false,
  decisionStageOpen: false,
  decisionStageMinimized: false,
  decisionStageTab: 'summary',
  activeApprovalRequest: null,
  missionHomeOpen: false,
  newProjectWizardOpen: false,
  contextHandoffAgentId: null,
  projects: [],
  activeProjectId: 'default',
  blueprints: [],
  sessions: [],
  activeSessionId: '',
  agentContexts: {},
  providersModalOpen: false,
  erpModalOpen: false,
  crewModalOpen: false,
  pendingBaySlot: null,
  connectorsModalOpen: false,
  schedulesModalOpen: false,
  outboxModalOpen: false,
  browserModalOpen: false,
  browserPipMode: false,
  browserAutoPip: true,
  browserLiveCaptureEnabled: false,
  browserPlaywrightAvailable: false,
  browserActivities: [],
  selectedBrowserActivityId: null,
  placementMode: false,
  environmentTheme: 'midnight-slate',
  workspacePreset: 'department-cubicles',
  furnitureItems: WORKSPACE_PRESETS['department-cubicles'].items.map((it) => ({ ...it })),
  buildToolMode: 'place',
  buildSelectedKind: 'desk',
  buildRotation: 0,
  ttsEnabled: false,
  erpSkills: [],
  policies: {
    autoApproveVarianceUsd: 50,
    autoApproveVariancePct: 2,
    dailySpendCapUsd: 25,
    nightShiftEnabled: true,
    workspaceTitle: 'CERBERUS',
    themePreset: 'obsidian-cyan',
  },
  connectors: [],
  channels: [],
  cronJobs: [],
  cronArmed: false,
  nightShift: { active: false, halted: false, beatsToday: 0 },
  autonomyPosture: { initiative: 'suggest', reach: 'workspace', leashPerDay: 5 },
  outboxItems: [],
  projectFiles: [],
  taskBriefs: [],
  elicitationForms: [],
  placedModules: [],
  transits: [],
  sseLog: [],
  audioEnabled: isAudioEnabled(),
  showAgentBadges: true,
  keychainMode: false,
  defaultProvider: '',
  defaultModel: '',
  defaultReasoningEffort: '',
  defaultFallbackProvider: '',
  defaultFallbackModel: '',
  permissionMode: 'ask',
  projectRootPath: '',
  projectWorkspacePath: '',
  projectOutboxPath: '',
  providers: [],
  ollamaModels: [],
  runs: [],
  agents: { agent: DEFAULT_OVERSEER },
  tools: [],
  pulses: [],
  approvals: [],
  transcript: [],
  budget: { spentTodayUsd: 0, dayCapUsd: null, globalSpentUsd: 0, globalCapUsd: null },
  cacheStats: {
    global: {
      totalHits: 0,
      totalMisses: 0,
      hitRatePct: 0,
      totalTokensSaved: 0,
      totalUsdSaved: 0,
      totalTimeSavedMs: 0,
      totalEntries: 0,
    },
    agents: {},
  },
  permissions: { grantsCount: 0, masterBypass: false, envFullAccess: false },
  workspaceStatus: null,
  activeRunAbort: false,
};

let providerAutoPromptDone = false;

const listeners = new Set<() => void>();
let eventSource: EventSource | null = null;
let reconnectTimer: number | null = null;
let pollTimer: number | null = null;
let pulsePruneTimer: number | null = null;
let runAbortController: AbortController | null = null;
const deletedAgentIds = new Set<string>();
let started = false;
let seq = 0;
const seenCacheHitRunIds = new Set<string>();
const pendingCacheMetaByRun = new Map<string, {
  tokensSaved: number;
  usdSaved: number;
  timeSavedMs: number;
  hitCount: number;
  prompt?: string;
}>();
const lastPromptByAgent = new Map<string, string>();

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
  if (prev.visualState === 'idle' && merged.visualState === 'streaming') {
    playBayActivateChime();
  }
  setState({ agents: { ...state.agents, [id]: merged } });
}

function pushPulse(fromAgentId: string, toTargetId: string, kind: ConduitPulse['kind'], color: string): void {
  const now = performance.now();
  const senderId = fromAgentId || 'agent';
  const pulse: ConduitPulse = {
    id: nextId('pulse'),
    fromAgentId: senderId,
    toTargetId,
    color,
    kind,
    createdAt: now,
    durationMs: 1400,
  };
  const isOutboxDelivery = kind === 'workitem';
  const isRealAgentHandoff = kind === 'crew' && Boolean(state.agents[toTargetId]) && toTargetId !== senderId;

  if (!isOutboxDelivery && !isRealAgentHandoff) {
    setState({
      pulses: [...state.pulses.slice(-39), pulse],
    });
    return;
  }

  playHandoffWhoosh();
  const transit: AgentTransit = {
    id: nextId('tr'),
    agentId: senderId,
    targetNodeId: isOutboxDelivery ? 'outbox:handoff' : toTargetId,
    createdAt: now,
    durationMs: 3200,
  };
  setState({
    pulses: [...state.pulses.slice(-39), pulse],
    transits: [...state.transits.filter((t) => t.agentId !== transit.agentId), transit],
  });
}

function appendTranscript(entry: Omit<TranscriptEntry, 'id' | 'ts'>): void {
  const next: TranscriptEntry = { ...entry, id: nextId('tx'), ts: Date.now() };
  setState({ transcript: [...state.transcript.slice(-199), next] });
}

function appendThinkingDelta(agentId: string, runId: string, parentRunId: string, delta: string): void {
  if (!delta) return;
  const list = state.transcript;
  // 1. Check if this thinking stream belongs to a live sub-agent team.dispatch card
  const handoffIdx = list.findIndex(
    (tr) =>
      tr.handoff &&
      ((tr.handoff.dispatchId && tr.handoff.dispatchId === runId) ||
        (parentRunId && tr.runId === parentRunId && tr.handoff.toAgentId === agentId && tr.status === 'running'))
  );
  if (handoffIdx >= 0) {
    const next = list.slice();
    const target = next[handoffIdx];
    next[handoffIdx] = {
      ...target,
      handoff: {
        ...target.handoff!,
        thinkingTrace: (target.handoff!.thinkingTrace || '') + delta,
        thinkingStreaming: true,
      },
    };
    setState({ transcript: next });
    return;
  }

  // 2. Otherwise attach to the lead agent's active assistant message (or start one)
  const last = list[list.length - 1];
  if (last && last.role === 'assistant' && last.agentId === agentId && (!runId || last.runId === runId)) {
    const updated = list.slice(0, -1);
    updated.push({
      ...last,
      thinkingTrace: (last.thinkingTrace || '') + delta,
      thinkingStreaming: true,
      ts: Date.now(),
    });
    setState({ transcript: updated });
  } else {
    appendTranscript({
      agentId,
      runId,
      role: 'assistant',
      text: '',
      thinkingTrace: delta,
      thinkingStreaming: true,
    });
  }
}

function appendAssistantDelta(agentId: string, runId: string, delta: string): void {
  if (!delta) return;
  const list = state.transcript;
  const last = list[list.length - 1];
  const cacheMeta = runId ? pendingCacheMetaByRun.get(runId) : undefined;
  if (last && last.role === 'assistant' && last.agentId === agentId && last.runId === runId) {
    const updated = list.slice(0, -1);
    updated.push({
      ...last,
      text: last.text + delta,
      thinkingStreaming: false,
      ts: Date.now(),
      ...(cacheMeta ? { cached: true, cacheMeta } : {}),
    });
    setState({ transcript: updated });
  } else {
    appendTranscript({
      agentId,
      runId,
      role: 'assistant',
      text: delta,
      ...(cacheMeta ? { cached: true, cacheMeta } : {}),
    });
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
    case 'agent.thinking': {
      const delta = String(p.delta || '');
      const parentRunId = String(p.parentRunId || '');
      upsertAgent(agentId, { runId, reasoning: true, visualState: 'streaming' });
      appendThinkingDelta(agentId, runId, parentRunId, delta);
      break;
    }
    case 'team.dispatch': {
      const phase = String(p.phase || 'start');
      const dispatchId = String(p.dispatchId || nextId('disp'));
      const parentRunId = String(p.parentRunId || runId || '');
      const fromAgentId = String(p.fromAgent || 'agent');
      const targetAgentId = String(p.targetAgent || 'specialist');
      const fromAgent = state.agents[fromAgentId];
      const targetAgent = state.agents[targetAgentId];
      const fromLabel = fromAgent?.label || fromAgentId.toUpperCase();
      const targetLabel = String(p.targetLabel || targetAgent?.label || targetAgentId.toUpperCase());
      const assignedTask = String(p.assignedTask || '').trim();
      const model = String(p.model || targetAgent?.model || '');
      const thinkingTrace = typeof p.thinkingTrace === 'string' ? p.thinkingTrace : '';
      const toolCallsSummary = Array.isArray(p.toolCallsSummary) ? p.toolCallsSummary.map(String) : [];
      const findings = typeof p.findings === 'string' ? p.findings : '';
      const tokens = typeof p.tokens === 'number' ? p.tokens : undefined;
      const costUsd = typeof p.costUsd === 'number' ? p.costUsd : undefined;
      const durationMs = typeof p.durationMs === 'number' ? p.durationMs : undefined;
      const timeoutSec = typeof p.timeoutSec === 'number' ? p.timeoutSec : undefined;
      const rawStatus = String(p.status || (phase === 'start' ? 'running' : 'done'));
      const cardStatus: 'running' | 'done' | 'error' =
        phase === 'start'
          ? 'running'
          : (rawStatus === 'error' || rawStatus === 'timeout' || rawStatus === 'refused' || rawStatus === 'failed'
              ? 'error'
              : 'done');

      // Remove any generic preliminary agent.tool_call team.dispatch row for this parentRunId once rich per-worker cards arrive
      const cleanedList = parentRunId
        ? state.transcript.filter(
            (tr) =>
              !(
                tr.runId === parentRunId &&
                tr.role === 'tool' &&
                /^team[._]dispatch$/i.test(tr.toolName || '') &&
                !tr.handoff?.dispatchId
              )
          )
        : state.transcript;
      if (cleanedList.length !== state.transcript.length) {
        setState({ transcript: cleanedList });
      }
      const list = state.transcript;
      const existingIdx = list.findIndex(
        (tr) => tr.handoff?.dispatchId === dispatchId || (tr.callId && tr.callId === dispatchId)
      );

      if (phase === 'start') {
        pushPulse(fromAgentId, targetAgentId, 'crew', '#f59e0b');
        upsertAgent(targetAgentId, { status: 'streaming', visualState: 'streaming', runId: dispatchId });
      } else {
        upsertAgent(targetAgentId, {
          status: cardStatus === 'error' ? 'error' : 'idle',
          visualState: cardStatus === 'error' ? 'error' : 'idle',
          ...(typeof costUsd === 'number' ? { usd: (targetAgent?.usd || 0) + costUsd } : {}),
        });
      }

      if (existingIdx >= 0) {
        const next = list.slice();
        const prev = next[existingIdx];
        const prevHandoff = prev.handoff!;
        const bestThinking =
          thinkingTrace.length >= (prevHandoff.thinkingTrace || '').length
            ? thinkingTrace
            : (prevHandoff.thinkingTrace || '');
        next[existingIdx] = {
          ...prev,
          status: cardStatus,
          durationMs: durationMs ?? prev.durationMs,
          resultPreview: findings || prev.resultPreview,
          handoff: {
            ...prevHandoff,
            dispatchId,
            model: model || prevHandoff.model,
            assignedTask: assignedTask || prevHandoff.assignedTask,
            taskSummary: assignedTask || prevHandoff.taskSummary,
            thinkingTrace: bestThinking,
            thinkingStreaming: phase === 'start',
            toolCallsSummary: toolCallsSummary.length ? toolCallsSummary : prevHandoff.toolCallsSummary,
            findings: findings || prevHandoff.findings,
            output: findings || prevHandoff.output,
            tokens: tokens ?? prevHandoff.tokens,
            costUsd: costUsd ?? prevHandoff.costUsd,
            durationMs: durationMs ?? prevHandoff.durationMs,
            timeoutSec: timeoutSec ?? prevHandoff.timeoutSec,
          },
        };
        setState({ transcript: next });
      } else {
        appendTranscript({
          agentId: fromAgentId,
          runId: parentRunId,
          role: 'tool',
          text: `→ team.dispatch (${targetLabel})`,
          callId: dispatchId,
          toolName: 'team.dispatch',
          argsSummary: assignedTask,
          resultPreview: findings || undefined,
          status: cardStatus,
          durationMs,
          handoff: {
            dispatchId,
            fromAgentId,
            fromLabel,
            toAgentId: targetAgentId,
            toLabel: targetLabel,
            model: model || undefined,
            taskSummary: assignedTask || `Delegated task to ${targetLabel}`,
            assignedTask: assignedTask || `Delegated task to ${targetLabel}`,
            thinkingTrace,
            thinkingStreaming: phase === 'start',
            toolCallsSummary,
            findings: findings || undefined,
            timeoutSec,
            output: findings || undefined,
            tokens,
            costUsd,
            durationMs,
          },
        });
      }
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
      const prev = state.agents[agentId];
      const turnUsd = Number(p.usd || 0);
      const turnIn = Number(p.tokensIn || 0);
      const turnOut = Number(p.tokensOut || 0);
      const turnCached = Number(p.cachedTokens || 0);
      const turnInUsd = Number(p.inputUsd ?? 0);
      const turnOutUsd = Number(p.outputUsd ?? 0);
      const nextSource = (p.costSource === 'provider' || p.costSource === 'estimated' || p.costSource === 'unpriced')
        ? (p.costSource as CostSource)
        : (p.unpriced ? 'unpriced' : (turnUsd > 0 ? 'estimated' : prev?.costSource));
      const sameRun = Boolean(prev?.runId && prev.runId === runId);
      upsertAgent(agentId, {
        runId,
        usd: turnUsd > 0 ? turnUsd : (prev?.usd || 0),
        inputUsd: p.inputUsd !== undefined ? (sameRun ? (prev?.inputUsd || 0) + turnInUsd : turnInUsd) : prev?.inputUsd,
        outputUsd: p.outputUsd !== undefined ? (sameRun ? (prev?.outputUsd || 0) + turnOutUsd : turnOutUsd) : prev?.outputUsd,
        cachedTokens: p.cachedTokens !== undefined ? (sameRun ? (prev?.cachedTokens || 0) + turnCached : turnCached) : prev?.cachedTokens,
        costSource: nextSource,
        tokensIn: turnIn || prev?.tokensIn || 0,
        tokensOut: turnOut || prev?.tokensOut || 0,
        model: String(p.model || prev?.model || ''),
      });
      break;
    }
    case 'agent.run.end': {
      const reason = String(p.outcome || p.reason || 'done');
      const isErr = reason === 'failed' || reason === 'error' || reason === 'refused';
      const endErr = String(p.error || p.message || p.failureMessage || '').trim();
      const prevAgent = state.agents[agentId];
      upsertAgent(agentId, {
        runId,
        status: reason,
        visualState: isErr ? 'error' : 'idle',
        turns: Number(p.turns ?? prevAgent?.turns ?? 0),
        usd: Number(p.usd ?? prevAgent?.usd ?? 0),
        reasoning: false,
        waiting: '',
        ...(isErr && (endErr || !prevAgent?.lastError) ? { lastError: endErr || String(p.failureCode || reason) } : {}),
        ...(isErr ? {} : { lastCompletedAt: performance.now() }),
      });
      if (state.transcript.some((tr) => tr.runId === runId && (tr.thinkingStreaming || tr.handoff?.thinkingStreaming))) {
        setState({
          transcript: state.transcript.map((tr) =>
            tr.runId === runId
              ? {
                  ...tr,
                  thinkingStreaming: false,
                  handoff: tr.handoff ? { ...tr.handoff, thinkingStreaming: false } : undefined,
                }
              : tr
          ),
        });
      }
      appendTranscript({
        agentId,
        runId,
        role: isErr ? 'error' : 'system',
        text: `Run ended: ${reason}`,
        meta: typeof p.usd === 'number' ? `$${Number(p.usd).toFixed(4)}` : undefined,
      });
      if (isErr) playErrorChime();
      else playRunEndChime();
      const lastAssistant = [...state.transcript].reverse().find((t) => t.role === 'assistant' && t.agentId === agentId);
      if (state.ttsEnabled && !isErr) {
        if (lastAssistant?.text) void speakStationText(lastAssistant.text);
      }
      if (!isErr && lastAssistant?.text) {
        const looksLikeDecision =
          /\b(approve\s*(?:&|and)?\s*continue|awaiting\s+(?:your\s+)?(?:approval|confirmation)|held\s+back|approval\s+gate|reconciliation\s+summary|total\s+billed)\b/i.test(
            lastAssistant.text
          ) || (lastAssistant.text.includes('|') && /\$[0-9]/.test(lastAssistant.text));
        if (looksLikeDecision && !state.decisionStageMinimized) {
          setState({ decisionStageOpen: true, decisionStageTab: 'summary' });
        }
      }
      void pollRuns();
      void pollOutbox();
      break;
    }
    case 'taskbrief.settled': {
      const objective = String(p.objective || '');
      if (objective) {
        const assumptions = Array.isArray(p.assumptions) ? p.assumptions.map(String) : [];
        const options = Array.isArray(p.options)
          ? p.options.map(String)
          : ['Proceed as planned', 'Tighten scope (read-only first)', 'Pause for manual review'];
        const card: TaskBriefCard = {
          id: nextId('tb'),
          agentId,
          runId,
          objective,
          deliverable: p.deliverable ? String(p.deliverable) : undefined,
          assumptions,
          options,
          createdAt: Date.now(),
        };
        setState({
          taskBriefs: [card, ...state.taskBriefs.slice(0, 9)],
          inspectorOpen: true,
          inspectorTab: 'transcript',
        });
      }
      break;
    }
    case 'elicitation_form': {
      const formId = String(p.formId || nextId('elic'));
      const rawAgents = Array.isArray(p.agents) ? (p.agents as Array<Record<string, unknown>>) : [];
      if (rawAgents.length) {
        const form: ElicitationForm = {
          formId,
          runId,
          agentId,
          kind: String(p.kind || 'crew_setup'),
          title: String(p.title || `Deploy ${rawAgents.length} Specialist Sub-Agents`),
          summary: String(p.summary || 'Configure models, orchestration pattern, and 3D room layout before deploying.'),
          orchestrationPattern: (['supervisor', 'parallel', 'sequential'].includes(String(p.orchestrationPattern))
            ? String(p.orchestrationPattern)
            : 'supervisor') as ElicitationForm['orchestrationPattern'],
          roomLayout: (['department-cubicles', 'executive-suite', 'high-density-ops', 'minimalist-zen'].includes(String(p.roomLayout))
            ? String(p.roomLayout)
            : 'department-cubicles') as WorkspacePresetId,
          approvalMode: (['ask', 'auto', 'full'].includes(String(p.approvalMode))
            ? String(p.approvalMode)
            : 'ask') as ElicitationForm['approvalMode'],
          defaultProvider: String(p.defaultProvider || 'openrouter'),
          defaultModel: String(p.defaultModel || 'google/gemini-4-hydrogen'),
          availableProviders: Array.isArray(p.availableProviders)
            ? (p.availableProviders as ElicitationForm['availableProviders'])
            : [],
          agents: rawAgents.map((a, idx) => ({
            callsign: String(a.callsign || `SPEC-${idx + 1}`).toUpperCase(),
            role: String(a.role || 'Specialist Agent'),
            persona: String(a.persona || ''),
            suggestedAvatarId: String(a.suggestedAvatarId || 'specialist'),
            suggestedColor: String(a.suggestedColor || '#38bdf8'),
            capabilities: Array.isArray(a.capabilities) ? a.capabilities.map(String) : ['cabinet', 'mcp', 'outbox', 'delegation'],
            cacheEnabled: a.cacheEnabled === false ? false : true,
            provider: String(a.provider || ''),
            model: String(a.model || ''),
          })),
          createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now(),
        };
        const deduped = [form, ...state.elicitationForms.filter((f) => f.formId !== formId)].slice(0, 6);
        setState({
          elicitationForms: deduped,
          inspectorOpen: true,
          inspectorTab: 'transcript',
        });
        playApprovalChime();
      }
      break;
    }
    case 'roster.updated':
    case 'workspace.updated': {
      const eventProjectId = typeof p.projectId === 'string' ? p.projectId.trim() : '';
      const rawProject = p.project && typeof p.project === 'object' ? (p.project as Record<string, unknown>) : null;
      const rawRoster = Array.isArray(p.roster)
        ? (p.roster as Array<Record<string, unknown>>)
        : (name === 'roster.updated' && Array.isArray(p.agents) ? (p.agents as Array<Record<string, unknown>>) : null);
      const rawLayout = p.layout && typeof p.layout === 'object' ? (p.layout as Record<string, unknown>) : null;

      // If this event belongs to a different project, only update its project summary metadata
      if (eventProjectId && state.activeProjectId && eventProjectId !== state.activeProjectId) {
        if (rawProject) applyProjectSummaryPatch(rawProject);
        break;
      }

      if (rawRoster && rawRoster.length > 0) {
        applyRosterSnapshot(rawRoster, true, eventProjectId || state.activeProjectId);
      }
      if (rawLayout) {
        applyWorkspaceLayoutSnapshot(rawLayout);
      }
      if (rawProject) {
        applyProjectSummaryPatch(rawProject);
      }
      // Fallback refresh if either roster or layout was not carried inline on the SSE event
      if (!rawRoster || !rawLayout) {
        void refreshWorkspaceState();
      }
      break;
    }
    case 'outbox.updated': {
      const eventProjectId = typeof p.projectId === 'string' ? p.projectId.trim() : '';
      if (eventProjectId && state.activeProjectId && eventProjectId !== state.activeProjectId) {
        break;
      }
      if (Array.isArray(p.items)) {
        const outboxItems: OutboxItem[] = (p.items as Array<Record<string, unknown>>).map((i) => ({
          name: String(i.name || ''),
          ext: String(i.ext || ''),
          bytes: Number(i.bytes || 0),
          mtimeMs: Number(i.mtimeMs || 0),
          source: String(i.source || 'project-outbox'),
          projectId: i.projectId ? String(i.projectId) : eventProjectId || undefined,
        }));
        setState({ outboxItems });
      }
      void pollOutbox();
      break;
    }
    case 'browser.activity': {
      const eventProjectId = typeof p.projectId === 'string' ? p.projectId.trim() : '';
      if (eventProjectId && state.activeProjectId && eventProjectId !== state.activeProjectId) {
        break;
      }
      const entry = normalizeBrowserActivity(p);
      if (!entry.id) break;
      const existingIdx = state.browserActivities.findIndex((b) => b.id === entry.id);
      const nextList =
        existingIdx >= 0
          ? state.browserActivities.map((b, idx) => (idx === existingIdx ? entry : b))
          : [entry, ...state.browserActivities].slice(0, 80);
      const shouldAutoPopPip =
        state.browserAutoPip &&
        !state.browserModalOpen &&
        !state.browserPipMode &&
        entry.status === 'loading';
      setState({
        browserActivities: nextList,
        selectedBrowserActivityId: entry.id,
        ...(shouldAutoPopPip ? { browserPipMode: true } : {}),
      });
      break;
    }
    case 'approval.requested': {
      const eventProjectId = typeof p.projectId === 'string' ? p.projectId.trim() : '';
      if (eventProjectId && state.activeProjectId && eventProjectId !== state.activeProjectId) {
        break;
      }
      const card: ApprovalRequestedCard = {
        id: String(p.id || nextId('apr')),
        projectId: eventProjectId || state.activeProjectId || 'default',
        agentId: String(p.agentId || agentId || 'agent'),
        agentLabel: String(p.agentLabel || p.agentId || 'OVERSEER').toUpperCase(),
        runId: String(p.runId || runId || ''),
        promptId: p.promptId ? String(p.promptId) : undefined,
        tool: p.tool ? String(p.tool) : undefined,
        scope: p.scope ? String(p.scope) : 'write',
        title: String(p.title || 'Approval Required — Commit to Outbox'),
        summary: String(p.summary || ''),
        markdown: typeof p.markdown === 'string' ? p.markdown : '',
        targetFiles: Array.isArray(p.targetFiles) ? p.targetFiles.map(String).filter(Boolean) : [],
        actionLabel: String(p.actionLabel || 'Approve & Commit to Outbox'),
        ts: Number(p.ts || Date.now()),
      };
      setState({
        activeApprovalRequest: card,
        decisionStageOpen: true,
        decisionStageMinimized: false,
        decisionStageTab: 'summary',
      });
      playApprovalChime();
      break;
    }
    case 'cache.hit': {
      const tokensSaved = Number(p.tokensSaved || 0);
      const usdSaved = Number(p.usdSaved || 0);
      const timeSavedMs = Number(p.timeSavedMs || 0);
      const hitCount = Number(p.hitCount || 1);
      const prompt = lastPromptByAgent.get(agentId) || '';
      if (runId) {
        pendingCacheMetaByRun.set(runId, { tokensSaved, usdSaved, timeSavedMs, hitCount, prompt });
      }
      if (!runId || !seenCacheHitRunIds.has(runId)) {
        if (runId) seenCacheHitRunIds.add(runId);
        const curGlobal = state.cacheStats.global;
        const curAgent = state.cacheStats.agents[agentId] || {
          hits: 0,
          misses: 0,
          hitRatePct: 0,
          tokensSaved: 0,
          usdSaved: 0,
          timeSavedMs: 0,
          entriesCount: 0,
        };
        const nextAgentHits = curAgent.hits + 1;
        const nextAgentDenom = nextAgentHits + curAgent.misses;
        const nextGlobalHits = curGlobal.totalHits + 1;
        const nextGlobalDenom = nextGlobalHits + curGlobal.totalMisses;
        setState({
          cacheStats: {
            global: {
              ...curGlobal,
              totalHits: nextGlobalHits,
              hitRatePct: nextGlobalDenom > 0 ? Number(((nextGlobalHits / nextGlobalDenom) * 100).toFixed(1)) : 100,
              totalTokensSaved: curGlobal.totalTokensSaved + tokensSaved,
              totalUsdSaved: Number((curGlobal.totalUsdSaved + usdSaved).toFixed(6)),
              totalTimeSavedMs: curGlobal.totalTimeSavedMs + timeSavedMs,
            },
            agents: {
              ...state.cacheStats.agents,
              [agentId]: {
                ...curAgent,
                hits: nextAgentHits,
                hitRatePct: nextAgentDenom > 0 ? Number(((nextAgentHits / nextAgentDenom) * 100).toFixed(1)) : 100,
                tokensSaved: curAgent.tokensSaved + tokensSaved,
                usdSaved: Number((curAgent.usdSaved + usdSaved).toFixed(6)),
                timeSavedMs: curAgent.timeSavedMs + timeSavedMs,
              },
            },
          },
        });
        void pollCacheStats();
      }
      break;
    }
    case 'provider.fallback': {
      const toProv = String(p.toProvider || '').trim();
      const toModel = String(p.toModel || '').trim();
      const reason = String(p.reason || 'failover').trim();
      const badge = toProv ? `${toProv}/${toModel}` : toModel;
      appendTranscript({
        agentId,
        runId,
        role: 'system',
        text: `Switched to fallback (${reason}): ${badge}`,
        fallbackBadge: badge,
      });
      break;
    }
    case 'agent.steer.applied': {
      const noteId = String(p.noteId || '').trim();
      const noteText = String(p.text || '').trim();
      let updated = false;
      const nextTranscript = state.transcript.map((tr) => {
        if (updated || tr.role !== 'user' || tr.steerStatus !== 'queued') return tr;
        if (noteId && tr.steerNoteId === noteId) {
          updated = true;
          return { ...tr, steerStatus: 'applied' as const };
        }
        if (!noteId && tr.agentId === agentId && (!noteText || tr.text === noteText)) {
          updated = true;
          return { ...tr, steerStatus: 'applied' as const };
        }
        return tr;
      });
      if (updated) {
        setState({ transcript: nextTranscript });
      }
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
      const argsSummary = String(p.argsSummary || '');
      const targetNodeId = resolveToolTarget(toolName);
      const rec: ToolCallRecord = {
        callId,
        agentId,
        runId,
        name: toolName,
        targetNodeId,
        argsSummary,
        status: 'running',
        startedAt: Date.now(),
      };
      const isDispatch = /^team[._](dispatch|spawn)$/i.test(toolName);
      let handoff: TranscriptEntry['handoff'];
      if (isDispatch) {
        let parsedObj: Record<string, unknown> | null = null;
        try {
          if (argsSummary.trim().startsWith('{')) parsedObj = JSON.parse(argsSummary) as Record<string, unknown>;
        } catch {
          // non-JSON or truncated JSON summary string
        }
        const rawTargets: string[] = [];
        if (parsedObj && Array.isArray(parsedObj.workers) && parsedObj.workers.length) {
          for (const w of parsedObj.workers) {
            const candidate =
              typeof w === 'string'
                ? w
                : String((w as Record<string, unknown>)?.agentId || (w as Record<string, unknown>)?.agent || (w as Record<string, unknown>)?.name || '').trim();
            if (candidate) rawTargets.push(candidate);
          }
        }
        if (!rawTargets.length && parsedObj) {
          const single = String(
            parsedObj.agentId || parsedObj.agent || parsedObj.worker || parsedObj.to || parsedObj.target || ''
          ).trim();
          if (single) rawTargets.push(single);
        }
        if (!rawTargets.length) {
          const re = /(?:["']?(?:agentId|agent|worker|to|target)["']?\s*[:=]\s*["']?)([A-Za-z0-9_-]{2,40})/gi;
          let m: RegExpExecArray | null;
          while ((m = re.exec(argsSummary)) !== null) {
            const val = m[1].trim();
            if (val && !rawTargets.includes(val)) rawTargets.push(val);
          }
        }
        const resolvedTargets = rawTargets.map((rt) => {
          const matched =
            state.agents[rt] ||
            Object.values(state.agents).find(
              (a) => a.agentId.toLowerCase() === rt.toLowerCase() || a.label.toLowerCase() === rt.toLowerCase()
            );
          return {
            id: matched?.agentId || rt,
            label: matched?.label || rt.toUpperCase(),
            model: matched?.model,
          };
        });
        const uniqueLabels = Array.from(new Set(resolvedTargets.map((t) => t.label)));
        const firstTarget = resolvedTargets[0];
        const fromAgent = state.agents[agentId];
        const firstWorker =
          parsedObj && Array.isArray(parsedObj.workers) && parsedObj.workers.length && typeof parsedObj.workers[0] === 'object'
            ? (parsedObj.workers[0] as Record<string, unknown>)
            : null;
        const promptRegexMatch = argsSummary.match(/["']?(?:prompt|task|objective|instruction)["']?\s*[:=]\s*["']([^"']{4,240})/i)?.[1];
        const taskSummary = String(
          firstWorker?.prompt ||
            firstWorker?.task ||
            firstWorker?.objective ||
            firstWorker?.instruction ||
            parsedObj?.task ||
            parsedObj?.prompt ||
            parsedObj?.objective ||
            parsedObj?.instruction ||
            parsedObj?.message ||
            promptRegexMatch ||
            (argsSummary && !argsSummary.trim().startsWith('{') ? argsSummary : '') ||
            `Delegated task to ${uniqueLabels.join(', ') || 'specialist'}`
        ).trim();
        handoff = {
          fromAgentId: agentId,
          fromLabel: fromAgent?.label || agentId.toUpperCase(),
          toAgentId: firstTarget?.id || 'specialist',
          toLabel: uniqueLabels.length ? uniqueLabels.join(', ') : 'SPECIALIST',
          model: firstTarget?.model || (parsedObj?.model ? String(parsedObj.model) : undefined),
          taskSummary,
        };
      }

      setState({ tools: [rec, ...state.tools.filter((t) => t.callId !== callId)].slice(0, 60) });
      pushPulse(agentId, targetNodeId, isDispatch ? 'crew' : 'tool', isDispatch ? '#f59e0b' : '#22d3ee');
      appendTranscript({
        agentId,
        runId,
        role: 'tool',
        text: `→ ${toolName}`,
        meta: argsSummary || callId,
        callId,
        toolName,
        argsSummary,
        status: 'running',
        handoff,
      });
      break;
    }
    case 'agent.tool_result': {
      const callId = String(p.callId || '');
      const ok = Boolean(p.ok);
      const isError = Boolean(p.isError);
      const ms = Number(p.ms || 0);
      const resultPreview = String(p.summary || p.output || p.preview || p.result || p.error || '').slice(0, 1200);
      const nextTools = state.tools.map((t) =>
        t.callId === callId
          ? { ...t, status: 'done' as const, ok, isError, ms }
          : t
      );
      const nextTranscript = state.transcript.map((tr) =>
        tr.callId && tr.callId === callId
          ? {
              ...tr,
              status: (ok && !isError ? 'done' : 'error') as 'done' | 'error',
              durationMs: ms || Math.max(1, Date.now() - tr.ts),
              resultPreview: resultPreview || tr.resultPreview,
              handoff: tr.handoff
                ? { ...tr.handoff, output: resultPreview || tr.handoff.output }
                : undefined,
            }
          : tr
      );
      setState({ tools: nextTools, transcript: nextTranscript });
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
      void pollOutbox();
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
      setState({
        approvals,
        inspectorOpen: true,
        inspectorTab: 'transcript',
        decisionStageOpen: true,
        decisionStageMinimized: false,
        decisionStageTab: 'summary',
      });
      upsertAgent(agentId, { visualState: 'approval' });
      playApprovalChime();
      void ackConsent(promptId, runId);
      void pollOutbox();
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
    case 'project.switched': {
      void pollProjects();
      void pollRoster(true);
      void pollWorkspaceStatus();
      void pollCacheStats();
      void pollBrowserSession();
      break;
    }
    case 'agent.context.updated': {
      const aid = String(p.agentId || agentId || 'agent');
      const meter: AgentContextMeter = {
        agentId: aid,
        projectId: String(p.projectId || state.activeProjectId || 'default'),
        sessionId: String(p.sessionId || state.activeSessionId || ''),
        contextTokensUsed: Number(p.contextTokensUsed || 0),
        modelMaxContext: Number(p.modelMaxContext || 128000),
        recommendedContextLimit: Number(p.recommendedContextLimit || 96000),
        utilizationPct: Number(p.utilizationPct || 0),
        resetRecommended: Boolean(p.resetRecommended),
        turnsCount: Number(p.turnsCount || 0),
        filesTouched: Array.isArray(p.filesTouched) ? p.filesTouched.map(String) : [],
        handoffDirective: String(p.handoffDirective || ''),
        lastResetAt: Number(p.lastResetAt || 0),
      };
      const existing = state.agents[aid];
      setState({
        agentContexts: { ...state.agentContexts, [aid]: meter },
        ...(existing
          ? {
              agents: {
                ...state.agents,
                [aid]: {
                  ...existing,
                  contextTokensUsed: meter.contextTokensUsed,
                  modelMaxContext: meter.modelMaxContext,
                  recommendedContextLimit: meter.recommendedContextLimit,
                  utilizationPct: meter.utilizationPct,
                  resetRecommended: meter.resetRecommended,
                  handoffDirective: meter.handoffDirective,
                },
              },
            }
          : {}),
      });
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
          projectId?: string;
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
        // Never resurrect deleted agents or leak sub-* workers from other projects
        if (deletedAgentIds.has(id) || (w.id && deletedAgentIds.has(String(w.id)))) continue;
        if (w.projectId && state.activeProjectId && w.projectId !== state.activeProjectId) continue;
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
    const [{ providers: raw, keychainMode, defaultProvider, defaultModel, defaultReasoningEffort }, ollama] = await Promise.all([
      fetchProviders(),
      fetchProviderModels('ollama').catch(() => ({ models: [] as ModelInfo[] })),
    ]);
    const providers: ProviderInfo[] = raw.map((p) => ({
      id: String(p.id || ''),
      label: String(p.label || p.id || ''),
      configured: Boolean(p.configured),
      model: p.model ? String(p.model) : undefined,
      reasoningEffort: (p.reasoningEffort ? String(p.reasoningEffort) : '') as ProviderInfo['reasoningEffort'],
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
    const normDefProv = defaultProvider === 'google' ? 'gemini' : (defaultProvider || state.defaultProvider);
    setState({
      providers,
      keychainMode,
      ollamaModels,
      ...(normDefProv ? { defaultProvider: normDefProv } : {}),
      ...(defaultModel !== undefined ? { defaultModel: defaultModel || state.defaultModel } : {}),
      ...(defaultReasoningEffort !== undefined
        ? { defaultReasoningEffort: (defaultReasoningEffort || '') as AgentNode['reasoningEffort'] }
        : {}),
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

function mapRawRosterAgents(raw: Array<Record<string, unknown>>, replaceAll: boolean): Record<string, AgentNode> {
  const nextAgents: Record<string, AgentNode> = replaceAll ? {} : { ...state.agents };
  for (const r of raw) {
    const id = String(r.agentId || 'agent');
    const prev = state.agents[id] || { ...DEFAULT_OVERSEER, agentId: id, label: String(r.name || id).toUpperCase() };
    nextAgents[id] = {
      ...prev,
      agentId: id,
      label: String(r.name || prev.label || id).toUpperCase(),
      persona: r.persona !== undefined ? String(r.persona) : prev.persona,
      role: r.role !== undefined ? String(r.role) : prev.role,
      model: r.model !== undefined ? String(r.model) : prev.model,
      provider: r.provider !== undefined ? String(r.provider) : prev.provider,
      fallbackProvider: r.fallbackProvider !== undefined ? String(r.fallbackProvider) : prev.fallbackProvider,
      fallbackModel: r.fallbackModel !== undefined ? String(r.fallbackModel) : prev.fallbackModel,
      reasoningEffort: (r.reasoningEffort ? String(r.reasoningEffort) : prev.reasoningEffort || '') as AgentNode['reasoningEffort'],
      approvalMode: (r.approvalMode as AgentNode['approvalMode']) || prev.approvalMode,
      dispatchTimeoutSec: typeof r.dispatchTimeoutSec === 'number' ? r.dispatchTimeoutSec : (prev.dispatchTimeoutSec ?? 480),
      maxRunUsd: typeof r.maxRunUsd === 'number' ? r.maxRunUsd : (prev.maxRunUsd ?? 0),
      maxTurns: typeof r.maxTurns === 'number' ? r.maxTurns : (prev.maxTurns ?? 0),
      executionProfile: (r.executionProfile as AgentNode['executionProfile']) || prev.executionProfile,
      capabilities: Array.isArray(r.capabilities) ? r.capabilities.map(String) : prev.capabilities,
      avatarId: r.avatarId ? String(r.avatarId) : prev.avatarId,
      avatarColor: r.avatarColor ? String(r.avatarColor) : prev.avatarColor,
      baySlot: typeof r.baySlot === 'number' ? r.baySlot : (replaceAll ? undefined : prev.baySlot),
      cacheEnabled: typeof r.cacheEnabled === 'boolean' ? r.cacheEnabled : Boolean(prev.cacheEnabled),
      cacheTtlMs: typeof r.cacheTtlMs === 'number' ? r.cacheTtlMs : (prev.cacheTtlMs ?? 86400000),
      cacheMode: (r.cacheMode === 'strict' ? 'strict' : (r.cacheMode === 'exact_and_normalized' ? 'exact_and_normalized' : (prev.cacheMode || 'exact_and_normalized'))) as AgentCacheMode,
      contextTokensUsed: typeof r.contextTokensUsed === 'number' ? r.contextTokensUsed : prev.contextTokensUsed,
      modelMaxContext: typeof r.modelMaxContext === 'number' ? r.modelMaxContext : prev.modelMaxContext,
      recommendedContextLimit: typeof r.recommendedContextLimit === 'number' ? r.recommendedContextLimit : prev.recommendedContextLimit,
      utilizationPct: typeof r.utilizationPct === 'number' ? r.utilizationPct : prev.utilizationPct,
      resetRecommended: typeof r.resetRecommended === 'boolean' ? r.resetRecommended : prev.resetRecommended,
      handoffDirective: typeof r.handoffDirective === 'string' ? r.handoffDirective : prev.handoffDirective,
    };
  }
  return nextAgents;
}

function applyProjectSummaryPatch(projectObj: Record<string, unknown>): void {
  const pid = String(projectObj.id || '').trim();
  if (!pid) return;
  const nextProjects = state.projects.map((proj) =>
    proj.id === pid
      ? {
          ...proj,
          name: typeof projectObj.name === 'string' && projectObj.name ? projectObj.name : proj.name,
          theme: (typeof projectObj.theme === 'string' && projectObj.theme ? projectObj.theme : proj.theme) as EnvironmentThemeId,
          preset: (typeof projectObj.preset === 'string' && projectObj.preset ? projectObj.preset : proj.preset) as WorkspacePresetId,
          agentsCount: typeof projectObj.agentsCount === 'number' ? projectObj.agentsCount : proj.agentsCount,
        }
      : proj
  );
  setState({ projects: nextProjects });
}

function applyRosterSnapshot(
  raw: Array<Record<string, unknown>>,
  replaceAll = true,
  projectId?: string
): void {
  if (!raw.length) return;
  const nextAgents = mapRawRosterAgents(raw, replaceAll);
  const nextSelected = nextAgents[state.selectedAgentId]
    ? state.selectedAgentId
    : (Object.keys(nextAgents)[0] || 'agent');
  const pid = projectId || state.activeProjectId;
  const nextProjects = pid
    ? state.projects.map((proj) =>
        proj.id === pid ? { ...proj, agentsCount: Object.keys(nextAgents).length } : proj
      )
    : state.projects;
  setState({ agents: nextAgents, selectedAgentId: nextSelected, projects: nextProjects });
}

function applyWorkspaceLayoutSnapshot(layout: Record<string, unknown>): void {
  const patch: Partial<CommandState> = {};
  const theme = (String(layout.theme || state.environmentTheme || 'midnight-slate')) as EnvironmentThemeId;
  const preset = (String(layout.preset || state.workspacePreset || 'department-cubicles')) as WorkspacePresetId;
  patch.environmentTheme = theme;
  patch.workspacePreset = preset;
  if (Array.isArray(layout.items)) {
    patch.furnitureItems = (layout.items as Array<Record<string, unknown>>).map((it) => ({
      id: String(it.id || nextId('furn')),
      kind: String(it.kind || 'desk') as FurnitureKind,
      x: Number(it.x || 0),
      z: Number(it.z || 0),
      rotation: Number(it.rotation || 0),
      label: it.label ? String(it.label) : undefined,
    }));
  } else if (WORKSPACE_PRESETS[preset]) {
    patch.furnitureItems = WORKSPACE_PRESETS[preset].items.map((it) => ({ ...it }));
  }
  setState(patch);
}

async function refreshWorkspaceState(): Promise<void> {
  await Promise.all([pollRoster(true), pollWorkspaceStatus(), pollProjects()]);
}

async function pollRoster(replaceAll = false): Promise<void> {
  try {
    const raw = await fetchRoster();
    if (!raw.length) return;
    applyRosterSnapshot(raw, replaceAll);
  } catch {
    // non-fatal
  }
}

async function pollProjects(): Promise<void> {
  try {
    const res = await fetchProjects();
    if (!res || res.ok === false) return;
    const patch: Partial<CommandState> = {};
    if (Array.isArray(res.projects)) patch.projects = res.projects as ProjectSummary[];
    if (typeof res.activeProjectId === 'string') {
      patch.activeProjectId = res.activeProjectId;
      const activeMeta = (patch.projects || state.projects).find((p) => p.id === res.activeProjectId);
      if (activeMeta?.defaultProvider) {
        patch.defaultProvider = activeMeta.defaultProvider === 'google' ? 'gemini' : activeMeta.defaultProvider;
      }
      if (activeMeta?.defaultModel) {
        patch.defaultModel = activeMeta.defaultModel;
      }
      if (activeMeta?.defaultReasoningEffort !== undefined) {
        patch.defaultReasoningEffort = activeMeta.defaultReasoningEffort || '';
      }
      if (activeMeta?.defaultFallbackProvider !== undefined) {
        patch.defaultFallbackProvider = activeMeta.defaultFallbackProvider || '';
      }
      if (activeMeta?.defaultFallbackModel !== undefined) {
        patch.defaultFallbackModel = activeMeta.defaultFallbackModel || '';
      }
      if (activeMeta?.permissionMode) {
        patch.permissionMode = activeMeta.permissionMode;
      }
    }
    if (Array.isArray(res.blueprints)) patch.blueprints = res.blueprints as ProjectBlueprint[];
    if (Array.isArray(res.sessions)) patch.sessions = res.sessions as SessionSummary[];
    if (typeof res.activeSessionId === 'string') patch.activeSessionId = res.activeSessionId;
    if (res.agentContexts && typeof res.agentContexts === 'object') {
      patch.agentContexts = res.agentContexts as Record<string, AgentContextMeter>;
    }
    if (res.cacheStats && typeof res.cacheStats === 'object') {
      const cs = res.cacheStats as CacheStatsSnapshot;
      if (cs.global) patch.cacheStats = cs;
    }
    setState(patch);
  } catch {
    // non-fatal
  }
}

async function pollConnectorsAndChannels(): Promise<void> {
  try {
    const [rawConn, rawCh] = await Promise.all([fetchConnectors(), fetchChannelsStatus()]);
    const connectors: ConnectorRecord[] = rawConn.map((c) => ({
      id: String(c.id || ''),
      label: c.label ? String(c.label) : undefined,
      transport: String(c.transport || 'http') === 'stdio' ? 'stdio' : 'http',
      url: c.url ? String(c.url) : undefined,
      command: c.command ? String(c.command) : undefined,
      enabled: c.enabled !== false,
      connected: Boolean(c.connected),
      status: c.status ? String(c.status) : (c.connected ? 'connected' : 'standby'),
      toolsCount: typeof c.toolsCount === 'number' ? c.toolsCount : (Array.isArray(c.tools) ? c.tools.length : 0),
      error: c.error ? String(c.error) : undefined,
    }));
    const channelIds = ['telegram', 'discord', 'slack', 'signal', 'matrix'];
    const channels: ChannelStatusRecord[] = channelIds.map((id) => {
      const rec = (rawCh[id] || (rawCh.channels as Record<string, Record<string, unknown>> | undefined)?.[id] || {}) as Record<string, unknown>;
      const connected = Boolean(rec.connected || rec.state === 'up' || rec.configured);
      return {
        id,
        label: id.charAt(0).toUpperCase() + id.slice(1),
        connected,
        state: String(rec.state || (connected ? 'up' : 'disconnected')),
        detail: rec.detail ? String(rec.detail) : (rec.username ? `@${String(rec.username)}` : undefined),
      };
    });
    setState({ connectors, channels });
  } catch {
    // non-fatal
  }
}

async function pollSchedules(): Promise<void> {
  try {
    const [cron, ns, pos] = await Promise.all([
      fetchCronJobs(),
      fetchNightShiftStatus(),
      fetchAutonomyPosture(),
    ]);
    const cronJobs: CronJobRecord[] = cron.jobs.map((j) => ({
      id: String(j.id || ''),
      name: String(j.name || j.id || 'Routine'),
      schedule: String(j.schedule || ''),
      prompt: String(j.prompt || ''),
      agentId: String(j.agentId || 'agent'),
      enabled: j.enabled !== false,
      lastOutcome: j.lastOutcome ? String(j.lastOutcome) : undefined,
      lastRunAt: typeof j.lastRunAt === 'number' ? j.lastRunAt : undefined,
      nextRunAt: typeof j.nextRunAt === 'number' ? j.nextRunAt : undefined,
    }));
    const postureObj = (pos.posture || pos) as Record<string, unknown>;
    setState({
      cronJobs,
      cronArmed: cron.armed,
      nightShift: {
        active: Boolean(ns.active || ns.running),
        halted: Boolean(ns.halted),
        beatsToday: Number(ns.beatsToday || ns.beats || 0),
        lastBeatAt: typeof ns.lastBeatAt === 'number' ? ns.lastBeatAt : undefined,
      },
      autonomyPosture: {
        initiative: String(postureObj.initiative || 'suggest'),
        reach: String(postureObj.reach || 'workspace'),
        leashPerDay: Number(postureObj.leashPerDay ?? 5),
      },
    });
  } catch {
    // non-fatal
  }
}

async function pollOutbox(): Promise<void> {
  try {
    const [raw, projFilesRes] = await Promise.all([fetchOutbox(), fetchProjectFiles()]);
    const outboxItems: OutboxItem[] = raw.map((i) => ({
      name: String(i.name || ''),
      ext: String(i.ext || ''),
      bytes: Number(i.bytes || 0),
      mtimeMs: Number(i.mtimeMs || 0),
      source: String(i.source || 'project-outbox'),
      projectId: i.projectId ? String(i.projectId) : undefined,
    }));
    setState({
      outboxItems,
      projectFiles: projFilesRes.ok ? projFilesRes.files : state.projectFiles,
      ...(projFilesRes.ok && projFilesRes.projectRoot ? { projectRootPath: projFilesRes.projectRoot } : {}),
      ...(projFilesRes.ok && projFilesRes.workspaceDir ? { projectWorkspacePath: projFilesRes.workspaceDir } : {}),
      ...(projFilesRes.ok && projFilesRes.outboxDir ? { projectOutboxPath: projFilesRes.outboxDir } : {}),
    });
  } catch {
    // non-fatal
  }
}

async function pollWorkspaceStatus(): Promise<void> {
  try {
    const [ws, layout] = await Promise.all([fetchWorkspaceStatus(), fetchWorkspaceLayout()]);
    const patch: Partial<CommandState> = {};
    if (ws) patch.workspaceStatus = ws;
    if (layout) {
      const theme = (layout.theme || 'midnight-slate') as EnvironmentThemeId;
      const preset = (layout.preset || 'department-cubicles') as WorkspacePresetId;
      patch.environmentTheme = theme;
      patch.workspacePreset = preset;
      if (Array.isArray(layout.items)) {
        patch.furnitureItems = layout.items.map((it) => ({
          id: String(it.id || nextId('furn')),
          kind: String(it.kind || 'desk') as FurnitureKind,
          x: Number(it.x || 0),
          z: Number(it.z || 0),
          rotation: Number(it.rotation || 0),
          label: it.label ? String(it.label) : undefined,
        }));
      } else if (WORKSPACE_PRESETS[preset]) {
        patch.furnitureItems = WORKSPACE_PRESETS[preset].items.map((it) => ({ ...it }));
      }
    }
    if (Object.keys(patch).length) setState(patch);
  } catch {
    // non-fatal
  }
}

async function pollCacheStats(): Promise<void> {
  try {
    const res = await fetchCacheStats();
    if (res && res.global) {
      setState({
        cacheStats: {
          global: res.global,
          agents: res.agents || {},
        },
      });
    }
  } catch {
    // non-fatal
  }
}

function normalizeBrowserActivity(raw: Record<string, unknown>): BrowserActivityEntry {
  const act = String(raw.action || 'visit');
  const st = String(raw.status || 'done');
  const rawLinks = Array.isArray(raw.links) ? (raw.links as Array<Record<string, unknown>>) : [];
  return {
    id: String(raw.id || ''),
    projectId: String(raw.projectId || state.activeProjectId || 'default'),
    agentId: String(raw.agentId || 'agent'),
    agentLabel: String(raw.agentLabel || raw.agentId || 'OVERSEER').toUpperCase(),
    runId: String(raw.runId || ''),
    toolName: String(raw.toolName || ''),
    action: act === 'search' ? 'search' : act === 'extract' ? 'extract' : 'visit',
    query: String(raw.query || ''),
    url: String(raw.url || ''),
    title: String(raw.title || raw.query || raw.url || 'Web Activity'),
    status: st === 'loading' ? 'loading' : st === 'error' ? 'error' : 'done',
    durationMs: Number(raw.durationMs || 0),
    extractedPreview: String(raw.extractedPreview || ''),
    links: rawLinks
      .filter((l) => l && typeof l.url === 'string')
      .map((l) => ({
        title: String(l.title || l.url || ''),
        url: String(l.url || ''),
        snippet: l.snippet ? String(l.snippet) : undefined,
      })),
    screenshotDataUrl:
      typeof raw.screenshotDataUrl === 'string' && raw.screenshotDataUrl.startsWith('data:image/')
        ? raw.screenshotDataUrl
        : undefined,
    ts: Number(raw.ts || Date.now()),
  };
}

async function pollBrowserSession(): Promise<void> {
  try {
    const res = await fetchBrowserSession();
    if (!res.ok) return;
    const entries = res.entries.map(normalizeBrowserActivity).filter((e) => Boolean(e.id));
    setState({
      browserActivities: entries,
      browserLiveCaptureEnabled: res.liveCaptureEnabled,
      browserPlaywrightAvailable: res.playwrightAvailable,
      selectedBrowserActivityId:
        state.selectedBrowserActivityId && entries.some((e) => e.id === state.selectedBrowserActivityId)
          ? state.selectedBrowserActivityId
          : entries[0]?.id || null,
    });
  } catch {
    // non-fatal
  }
}

export function startCommandStore(): void {
  if (started) return;
  started = true;
  void pollSnapshots();
  void pollWorkspaceStatus();
  void pollProviders(true);
  void pollErpSkills();
  void pollProjects();
  void pollRoster(true);
  void pollCacheStats();
  void pollConnectorsAndChannels();
  void pollSchedules();
  void pollOutbox();
  void pollBrowserSession();
  reconnectSse();
  pollTimer = window.setInterval(() => {
    void pollSnapshots();
    void pollOutbox();
  }, 12000);
  pulsePruneTimer = window.setInterval(() => {
    const now = performance.now();
    const alivePulses = state.pulses.filter((p) => now - p.createdAt < p.durationMs + 250);
    const aliveTransits = state.transits.filter((t) => now - t.createdAt < t.durationMs + 200);
    if (alivePulses.length !== state.pulses.length || aliveTransits.length !== state.transits.length) {
      setState({ pulses: alivePulses, transits: aliveTransits });
    }
  }, 450);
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
  setCrewModalOpen(open: boolean) {
    setState({ crewModalOpen: open, ...(open ? {} : { pendingBaySlot: null }) });
    if (open) {
      void pollRoster();
      void pollCacheStats();
    }
  },
  openCrewForBaySlot(slotId: number) {
    setState({ crewModalOpen: true, pendingBaySlot: slotId });
    void pollRoster();
  },
  clearPendingBaySlot() {
    setState({ pendingBaySlot: null });
  },
  async assignAgentToBay(agentId: string, baySlot: number) {
    const existing = state.agents[agentId];
    if (!existing) return { ok: false, error: 'Unknown agent' };
    const res = await patchRosterAgent(agentId, { baySlot });
    if (res.ok) {
      setState({
        agents: {
          ...state.agents,
          [agentId]: { ...existing, baySlot, updatedAt: Date.now() },
        },
        selectedAgentId: agentId,
        pendingBaySlot: null,
        crewModalOpen: false,
      });
    }
    return { ok: res.ok, error: res.error };
  },
  setConnectorsModalOpen(open: boolean) {
    setState({ connectorsModalOpen: open });
    if (open) void pollConnectorsAndChannels();
  },
  setSchedulesModalOpen(open: boolean) {
    setState({ schedulesModalOpen: open });
    if (open) void pollSchedules();
  },
  setOutboxModalOpen(open: boolean) {
    setState({ outboxModalOpen: open });
    if (open) void pollOutbox();
  },
  setBrowserModalOpen(open: boolean) {
    setState({
      browserModalOpen: open,
      ...(open ? { browserPipMode: false } : {}),
    });
    if (open) void pollBrowserSession();
  },
  setBrowserPipMode(pip: boolean) {
    setState({
      browserPipMode: pip,
      ...(pip ? { browserModalOpen: false } : {}),
    });
    if (pip) void pollBrowserSession();
  },
  setBrowserAutoPip(enabled: boolean) {
    setState({ browserAutoPip: enabled });
  },
  selectBrowserActivity(id: string | null) {
    setState({ selectedBrowserActivityId: id });
  },
  async toggleBrowserLiveCapture(enabled: boolean) {
    const res = await setBrowserLiveCapture(enabled);
    if (res.ok) {
      setState({
        browserLiveCaptureEnabled: res.liveCaptureEnabled,
        browserPlaywrightAvailable: res.playwrightAvailable,
      });
    }
  },
  async clearBrowserActivities() {
    await clearBrowserSession();
    setState({ browserActivities: [], selectedBrowserActivityId: null });
  },
  refreshBrowserSession() {
    void pollBrowserSession();
  },
  togglePlacementMode() {
    setState({ placementMode: !state.placementMode });
  },
  setEnvironmentTheme(environmentTheme: EnvironmentThemeId) {
    setState({ environmentTheme });
    void saveWorkspaceLayout({
      theme: environmentTheme,
      preset: state.workspacePreset,
      items: state.furnitureItems as unknown as Array<Record<string, unknown>>,
    });
  },
  applyWorkspacePreset(preset: WorkspacePresetId) {
    const meta = WORKSPACE_PRESETS[preset];
    if (!meta) return;
    const items = meta.items.map((it) => ({ ...it }));
    setState({ workspacePreset: preset, furnitureItems: items });
    void saveWorkspaceLayout({
      theme: state.environmentTheme,
      preset,
      items: items as unknown as Array<Record<string, unknown>>,
    });
  },
  setBuildToolMode(buildToolMode: BuildToolMode) {
    setState({ buildToolMode });
  },
  setBuildSelectedKind(buildSelectedKind: FurnitureKind) {
    setState({ buildSelectedKind, buildToolMode: 'place' });
  },
  rotateBuildSelection() {
    setState({ buildRotation: (state.buildRotation + 1) % 4 });
  },
  placeFurnitureAt(x: number, z: number) {
    const gx = Math.max(-12, Math.min(12, Math.round(x)));
    const gz = Math.max(-12, Math.min(12, Math.round(z)));
    const newItem: FurnitureItem = {
      id: nextId('furn'),
      kind: state.buildSelectedKind,
      x: gx,
      z: gz,
      rotation: state.buildRotation,
      label: state.buildSelectedKind.replace(/_/g, ' ').toUpperCase(),
    };
    const nextItems = [...state.furnitureItems.filter((it) => !(it.x === gx && it.z === gz)), newItem];
    setState({ furnitureItems: nextItems });
    void saveWorkspaceLayout({
      theme: state.environmentTheme,
      preset: state.workspacePreset,
      items: nextItems as unknown as Array<Record<string, unknown>>,
    });
  },
  removeFurnitureItem(id: string) {
    const nextItems = state.furnitureItems.filter((it) => it.id !== id);
    setState({ furnitureItems: nextItems });
    void saveWorkspaceLayout({
      theme: state.environmentTheme,
      preset: state.workspacePreset,
      items: nextItems as unknown as Array<Record<string, unknown>>,
    });
  },
  toggleTts() {
    setState({ ttsEnabled: !state.ttsEnabled });
  },
  async summonAgent(spec: {
    name: string;
    role: string;
    persona: string;
    model?: string;
    provider?: string;
    reasoningEffort?: AgentNode['reasoningEffort'];
    avatarId?: string;
    avatarColor?: string;
    approvalMode?: 'ask' | 'auto' | 'full';
    dispatchTimeoutSec?: number;
    maxRunUsd?: number;
    maxTurns?: number;
    executionProfile?: AgentNode['executionProfile'];
    capabilities: string[];
    baySlot?: number;
    cacheEnabled?: boolean;
    cacheTtlMs?: number;
    cacheMode?: AgentCacheMode;
  }) {
    const slug = spec.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || ('agent-' + Date.now().toString(36));
    const agentId = state.agents[slug] ? `${slug}-${Math.floor(Math.random() * 90 + 10)}` : slug;
    const newAgent: AgentNode = {
      ...DEFAULT_OVERSEER,
      agentId,
      label: spec.name.toUpperCase(),
      role: spec.role,
      persona: spec.persona,
      model: spec.model || '',
      provider: spec.provider || '',
      reasoningEffort: spec.reasoningEffort || '',
      avatarId: spec.avatarId || '',
      avatarColor: spec.avatarColor || '',
      approvalMode: spec.approvalMode || 'ask',
      ...(typeof spec.dispatchTimeoutSec === 'number' ? { dispatchTimeoutSec: spec.dispatchTimeoutSec } : {}),
      ...(typeof spec.maxRunUsd === 'number' ? { maxRunUsd: spec.maxRunUsd } : {}),
      ...(typeof spec.maxTurns === 'number' ? { maxTurns: spec.maxTurns } : {}),
      executionProfile: spec.executionProfile || 'trusted-project',
      capabilities: spec.capabilities,
      baySlot: spec.baySlot,
      cacheEnabled: Boolean(spec.cacheEnabled),
      cacheTtlMs: spec.cacheTtlMs ?? 86400000,
      cacheMode: spec.cacheMode || 'exact_and_normalized',
      updatedAt: Date.now(),
    };
    const nextAgents = { ...state.agents, [agentId]: newAgent };
    setState({ agents: nextAgents, selectedAgentId: agentId });
    const rosterPayload = Object.values(nextAgents).map((a) => ({
      agentId: a.agentId,
      name: a.label,
      role: a.role || '',
      persona: a.persona || '',
      model: a.model || '',
      provider: a.provider || '',
      reasoningEffort: a.reasoningEffort || null,
      avatarId: a.avatarId || '',
      avatarColor: a.avatarColor || '',
      approvalMode: a.approvalMode || 'ask',
      executionProfile: a.executionProfile || 'trusted-project',
      capabilities: a.capabilities || [],
      baySlot: a.baySlot,
      cacheEnabled: Boolean(a.cacheEnabled),
      cacheTtlMs: a.cacheTtlMs ?? 86400000,
      cacheMode: a.cacheMode || 'exact_and_normalized',
    }));
    const res = await pushRoster(rosterPayload);
    if (res.ok) await pollRoster();
    return { ok: res.ok, agentId, error: res.error };
  },
  async updateAgent(
    agentId: string,
    spec: {
      name: string;
      role: string;
      persona: string;
      model?: string;
      provider?: string;
      fallbackProvider?: string;
      fallbackModel?: string;
      reasoningEffort?: AgentNode['reasoningEffort'];
      avatarId?: string;
      avatarColor?: string;
      baySlot?: number;
      approvalMode?: 'ask' | 'auto' | 'full';
      dispatchTimeoutSec?: number;
      maxRunUsd?: number;
      maxTurns?: number;
      executionProfile?: AgentNode['executionProfile'];
      capabilities: string[];
      cacheEnabled?: boolean;
      cacheTtlMs?: number;
      cacheMode?: AgentCacheMode;
    }
  ) {
    const res = await patchRosterAgent(agentId, {
      name: spec.name,
      role: spec.role,
      persona: spec.persona,
      model: spec.model || '',
      ...(spec.provider !== undefined ? { provider: spec.provider } : {}),
      ...(spec.fallbackProvider !== undefined ? { fallbackProvider: spec.fallbackProvider } : {}),
      ...(spec.fallbackModel !== undefined ? { fallbackModel: spec.fallbackModel } : {}),
      ...(spec.reasoningEffort !== undefined ? { reasoningEffort: spec.reasoningEffort } : {}),
      ...(spec.avatarId !== undefined ? { avatarId: spec.avatarId } : {}),
      ...(spec.avatarColor !== undefined ? { avatarColor: spec.avatarColor } : {}),
      ...(typeof spec.baySlot === 'number' ? { baySlot: spec.baySlot } : {}),
      ...(typeof spec.cacheEnabled === 'boolean' ? { cacheEnabled: spec.cacheEnabled } : {}),
      ...(typeof spec.cacheTtlMs === 'number' ? { cacheTtlMs: spec.cacheTtlMs } : {}),
      ...(spec.cacheMode ? { cacheMode: spec.cacheMode } : {}),
      approvalMode: spec.approvalMode || 'ask',
      ...(typeof spec.dispatchTimeoutSec === 'number' ? { dispatchTimeoutSec: spec.dispatchTimeoutSec } : {}),
      ...(typeof spec.maxRunUsd === 'number' ? { maxRunUsd: spec.maxRunUsd } : {}),
      ...(typeof spec.maxTurns === 'number' ? { maxTurns: spec.maxTurns } : {}),
      executionProfile: spec.executionProfile || 'trusted-project',
      capabilities: spec.capabilities,
    });
    if (res.ok) {
      const prev = state.agents[agentId] || { ...DEFAULT_OVERSEER, agentId };
      const srv = res.agent || {};
      const updatedAgent: AgentNode = {
        ...prev,
        agentId,
        label: String(srv.name || spec.name || prev.label).toUpperCase(),
        role: String(srv.role ?? spec.role ?? prev.role ?? ''),
        persona: String(srv.persona ?? spec.persona ?? prev.persona ?? ''),
        model: String(srv.model ?? spec.model ?? ''),
        provider: String(srv.provider !== undefined ? srv.provider : (spec.provider ?? prev.provider ?? '')),
        fallbackProvider: String(srv.fallbackProvider !== undefined ? srv.fallbackProvider : (spec.fallbackProvider ?? prev.fallbackProvider ?? '')),
        fallbackModel: String(srv.fallbackModel !== undefined ? srv.fallbackModel : (spec.fallbackModel ?? prev.fallbackModel ?? '')),
        reasoningEffort: String(srv.reasoningEffort ?? spec.reasoningEffort ?? prev.reasoningEffort ?? '') as AgentNode['reasoningEffort'],
        avatarId: String(srv.avatarId ?? spec.avatarId ?? prev.avatarId ?? ''),
        avatarColor: String(srv.avatarColor ?? spec.avatarColor ?? prev.avatarColor ?? ''),
        baySlot: typeof srv.baySlot === 'number' ? srv.baySlot : (typeof spec.baySlot === 'number' ? spec.baySlot : prev.baySlot),
        cacheEnabled: typeof srv.cacheEnabled === 'boolean' ? srv.cacheEnabled : (typeof spec.cacheEnabled === 'boolean' ? spec.cacheEnabled : Boolean(prev.cacheEnabled)),
        cacheTtlMs: typeof srv.cacheTtlMs === 'number' ? srv.cacheTtlMs : (typeof spec.cacheTtlMs === 'number' ? spec.cacheTtlMs : (prev.cacheTtlMs ?? 86400000)),
        cacheMode: (srv.cacheMode === 'strict' ? 'strict' : (spec.cacheMode || prev.cacheMode || 'exact_and_normalized')) as AgentCacheMode,
        approvalMode: (srv.approvalMode as AgentNode['approvalMode']) || spec.approvalMode || 'ask',
        dispatchTimeoutSec: typeof srv.dispatchTimeoutSec === 'number' ? srv.dispatchTimeoutSec : (typeof spec.dispatchTimeoutSec === 'number' ? spec.dispatchTimeoutSec : (prev.dispatchTimeoutSec ?? 480)),
        maxRunUsd: typeof srv.maxRunUsd === 'number' ? srv.maxRunUsd : (typeof spec.maxRunUsd === 'number' ? spec.maxRunUsd : (prev.maxRunUsd ?? 0)),
        maxTurns: typeof srv.maxTurns === 'number' ? srv.maxTurns : (typeof spec.maxTurns === 'number' ? spec.maxTurns : (prev.maxTurns ?? 0)),
        executionProfile: (srv.executionProfile as AgentNode['executionProfile']) || spec.executionProfile || 'trusted-project',
        capabilities: Array.isArray(srv.capabilities) ? srv.capabilities.map(String) : spec.capabilities,
        updatedAt: Date.now(),
      };
      setState({
        agents: { ...state.agents, [agentId]: updatedAgent },
        selectedAgentId: agentId,
        pendingBaySlot: null,
      });
    }
    return { ok: res.ok, agentId, tools: res.tools || [], error: res.error };
  },
  async clearCache(agentId?: string) {
    const res = await clearAgentCache(agentId);
    await pollCacheStats();
    return res;
  },
  async removeAgent(agentId: string) {
    if (agentId === 'agent') return { ok: false, error: 'Cannot remove primary OVERSEER' };
    deletedAgentIds.add(agentId);
    await deleteRosterAgent(agentId);
    const nextAgents = { ...state.agents };
    delete nextAgents[agentId];
    setState({
      agents: nextAgents,
      selectedAgentId: state.selectedAgentId === agentId ? 'agent' : state.selectedAgentId,
    });
    return { ok: true };
  },
  async clearFinishedSubagents() {
    const res = await clearFinishedSubagents(state.activeProjectId || undefined);
    const nextAgents: Record<string, AgentNode> = {};
    for (const [id, agent] of Object.entries(state.agents)) {
      const isSub = id.startsWith('sub-');
      const isLive = agent.status === 'running' || agent.status === 'streaming' || agent.visualState === 'streaming';
      if (isSub && !isLive) {
        deletedAgentIds.add(id);
        continue;
      }
      nextAgents[id] = agent;
    }
    setState({
      agents: nextAgents,
      selectedAgentId: nextAgents[state.selectedAgentId] ? state.selectedAgentId : 'agent',
    });
    return res;
  },
  placeCapabilityModule(slotId: number, kind: PlacedCapabilityModule['kind'], label: string) {
    const filtered = state.placedModules.filter((m) => m.slotId !== slotId);
    setState({ placedModules: [...filtered, { slotId, kind, label }], placementMode: false });
  },
  async saveConnector(cfg: Record<string, unknown>) {
    const r = await upsertConnector(cfg);
    if (r.ok) await pollConnectorsAndChannels();
    return r;
  },
  async deleteConnector(id: string) {
    const r = await removeConnector(id);
    if (r.ok) await pollConnectorsAndChannels();
    return r;
  },
  async connectMessagingChannel(channel: string, body: Record<string, unknown>) {
    const r = await connectChannel(channel, body);
    if (r.ok) await pollConnectorsAndChannels();
    return r;
  },
  async disconnectMessagingChannel(channel: string) {
    const r = await disconnectChannel(channel);
    if (r.ok) await pollConnectorsAndChannels();
    return r;
  },
  async addCronJob(spec: Record<string, unknown>) {
    const r = await createCronJob(spec);
    if (r.ok) await pollSchedules();
    return r;
  },
  async toggleCronJob(id: string, enabled: boolean) {
    const r = await updateCronJob({ id, enabled });
    if (r.ok) await pollSchedules();
    return r;
  },
  async deleteCronJob(id: string) {
    const r = await removeCronJob(id);
    if (r.ok) await pollSchedules();
    return r;
  },
  async triggerCronJob(id: string) {
    const r = await runCronJobNow(id);
    void pollSchedules();
    return r;
  },
  async triggerNightShift() {
    const r = await triggerNightShiftBeat();
    void pollSchedules();
    return r;
  },
  async updateAutonomy(posture: AutonomyPosture) {
    const r = await saveAutonomyPosture(posture as unknown as Record<string, unknown>);
    if (r.ok) await pollSchedules();
    return r;
  },
  async answerTaskBrief(cardId: string, runId: string, optionText: string) {
    setState({ taskBriefs: state.taskBriefs.filter((c) => c.id !== cardId) });
    if (runId) {
      const ok = await steerAgentRun(runId, optionText);
      if (ok) {
        appendTranscript({ agentId: state.selectedAgentId, runId, role: 'user', text: `[Task Brief] ${optionText}` });
        return;
      }
    }
    await commandActions.sendPrompt(optionText);
  },
  dismissElicitation(formId: string) {
    setState({ elicitationForms: state.elicitationForms.filter((f) => f.formId !== formId) });
  },
  async submitElicitation(payload: {
    formId: string;
    orchestrationPattern: 'supervisor' | 'parallel' | 'sequential';
    roomLayout: WorkspacePresetId;
    approvalMode: 'ask' | 'auto' | 'full';
    agents: Array<{
      callsign: string;
      role: string;
      persona?: string;
      avatarId?: string;
      avatarColor?: string;
      provider?: string;
      model?: string;
      approvalMode?: 'ask' | 'auto' | 'full';
      capabilities?: string[];
      cacheEnabled?: boolean;
    }>;
  }) {
    const res = await submitElicitationForm({
      ...payload,
      theme: state.environmentTheme,
    });
    if (res.ok) {
      // Hydrate roster, 3D cubicles/layout, and active project summary immediately with zero manual refresh
      if (Array.isArray(res.roster) && res.roster.length > 0) {
        applyRosterSnapshot(res.roster, true, res.projectId || state.activeProjectId);
      } else if (Array.isArray(res.provisioned) && res.provisioned.length > 0) {
        applyRosterSnapshot(res.provisioned, false, res.projectId || state.activeProjectId);
      }
      if (res.layout && typeof res.layout === 'object') {
        applyWorkspaceLayoutSnapshot(res.layout);
      }
      if (res.project && typeof res.project === 'object') {
        applyProjectSummaryPatch(res.project);
      }
      setState({
        elicitationForms: state.elicitationForms.filter((f) => f.formId !== payload.formId),
        cameraPreset: 'overview',
      });
      const names = payload.agents.map((a) => a.callsign).join(', ');
      appendTranscript({
        agentId: 'agent',
        runId: '',
        role: 'system',
        text: `Deployed ${payload.agents.length} specialists (${names}) into new 3D cubicles [${payload.orchestrationPattern.toUpperCase()} · ${payload.roomLayout}].`,
      });
      playRunEndChime();
      // Background fallback sync to ensure full state parity
      void refreshWorkspaceState();
    }
    return res;
  },
  refreshWorkspaceState() {
    return refreshWorkspaceState();
  },
  refreshOutbox() {
    void pollOutbox();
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
  async setProjectDefaultProvider(
    provider: string,
    model: string,
    reasoningEffort?: AgentNode['reasoningEffort'],
    fallbackProvider?: string,
    fallbackModel?: string
  ) {
    const normProv = provider.trim().toLowerCase() === 'google' ? 'gemini' : provider.trim().toLowerCase();
    const res = await saveProjectDefaultProvider({
      provider: normProv,
      model: model.trim(),
      reasoningEffort: reasoningEffort ?? '',
      ...(fallbackProvider !== undefined ? { fallbackProvider: fallbackProvider.trim() } : {}),
      ...(fallbackModel !== undefined ? { fallbackModel: fallbackModel.trim() } : {}),
      projectId: state.activeProjectId,
      syncOverseer: true,
    });
    if (res.ok) {
      setState({
        defaultProvider: res.defaultProvider || normProv,
        defaultModel: res.defaultModel || model.trim(),
        defaultReasoningEffort: (res.defaultReasoningEffort || reasoningEffort || '') as AgentNode['reasoningEffort'],
        ...(res.defaultFallbackProvider !== undefined ? { defaultFallbackProvider: res.defaultFallbackProvider } : {}),
        ...(res.defaultFallbackModel !== undefined ? { defaultFallbackModel: res.defaultFallbackModel } : {}),
      });
      await Promise.all([pollProviders(false), pollProjects(), pollRoster()]);
    }
    return res;
  },
  async openProjectFolder(scope: 'project' | 'workspace' | 'outbox' = 'project') {
    return openProjectFolderApi(scope, state.activeProjectId || undefined);
  },
  async setProjectPermissionMode(mode: PermissionMode) {
    const nextAgents: Record<string, AgentNode> = {};
    for (const [id, agent] of Object.entries(state.agents)) {
      nextAgents[id] = { ...agent, approvalMode: mode };
    }
    setState({ permissionMode: mode, agents: nextAgents });
    const res = await saveProjectPermissionMode({
      permissionMode: mode,
      projectId: state.activeProjectId || undefined,
    });
    if (res.ok) {
      await pollProjects();
    }
    return res;
  },
  toggleAudio() {
    const next = setAudioEnabled(!state.audioEnabled);
    setState({ audioEnabled: next });
  },
  toggleAgentBadges() {
    setState({ showAgentBadges: !state.showAgentBadges });
  },
  setCameraPreset(preset: CameraPreset) {
    setState({ cameraPreset: preset });
  },
  selectAgent(agentId: string, focusCamera = false) {
    setState({
      selectedAgentId: agentId,
      inspectorOpen: true,
      inspectorTab: 'transcript',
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
  toggleDevLogs() {
    setState({ devLogsEnabled: !state.devLogsEnabled });
  },
  openDecisionStage(tab: 'summary' | 'deliverables' = 'summary') {
    setState({ decisionStageOpen: true, decisionStageMinimized: false, decisionStageTab: tab });
    void pollOutbox();
  },
  minimizeDecisionStage() {
    setState({ decisionStageOpen: false, decisionStageMinimized: true });
  },
  closeDecisionStage() {
    setState({ decisionStageOpen: false, decisionStageMinimized: false });
  },
  setDecisionStageTab(tab: 'summary' | 'deliverables') {
    setState({ decisionStageTab: tab });
    if (tab === 'deliverables') void pollOutbox();
  },
  setMissionHomeOpen(open: boolean) {
    setState({ missionHomeOpen: open });
    if (open) {
      void pollSnapshots();
      void pollSchedules();
      void pollRuns();
      void pollOutbox();
      void pollCacheStats();
      void pollProjects();
    }
  },
  setNewProjectWizardOpen(open: boolean) {
    setState({ newProjectWizardOpen: open });
    if (open) {
      void pollProjects();
      void pollProviders(false);
    }
  },
  openContextHandoff(agentId: string | null) {
    setState({ contextHandoffAgentId: agentId });
  },
  async createProject(input: {
    name: string;
    goal?: string;
    blueprintId: string;
    theme?: string;
    provider?: string;
    model?: string;
  }) {
    const res = await createProjectApi(input);
    if (res.ok) {
      const rawAgents = Array.isArray(res.agents) ? (res.agents as Array<Record<string, unknown>>) : [];
      const cleanedRaw = rawAgents.filter((a) => !String(a.agentId || '').startsWith('sub-'));
      deletedAgentIds.clear();
      const nextAgents = cleanedRaw.length ? mapRawRosterAgents(cleanedRaw, true) : (rawAgents.length ? mapRawRosterAgents(rawAgents, true) : state.agents);
      const layout = (res.layout || {}) as { theme?: EnvironmentThemeId; preset?: WorkspacePresetId; items?: FurnitureItem[] | null };
      const preset = layout.preset || 'department-cubicles';
      const items = Array.isArray(layout.items)
        ? layout.items
        : (WORKSPACE_PRESETS[preset]?.items.map((it) => ({ ...it })) || []);
      const session = (res.session || {}) as { id?: string; transcript?: TranscriptEntry[] };
      const starterNames = Array.isArray(res.starterFiles) ? res.starterFiles.map(String) : [];
      setState({
        newProjectWizardOpen: false,
        projects: Array.isArray(res.projects) ? (res.projects as ProjectSummary[]) : state.projects,
        activeProjectId: String(res.activeProjectId || ''),
        sessions: Array.isArray(res.sessions) ? (res.sessions as SessionSummary[]) : [],
        activeSessionId: String(res.activeSessionId || session.id || ''),
        agents: nextAgents,
        selectedAgentId: 'agent',
        environmentTheme: layout.theme || 'midnight-slate',
        workspacePreset: preset,
        furnitureItems: items,
        agentContexts: (res.agentContexts as Record<string, AgentContextMeter>) || {},
        cacheStats: (res.cacheStats as CacheStatsSnapshot) || state.cacheStats,
        cameraPreset: 'overview',
        transcript: [
          {
            id: nextId('tx'),
            ts: Date.now(),
            agentId: 'agent',
            runId: '',
            role: 'system',
            text: `Provisioned isolated project "${input.name}" (${Object.keys(nextAgents).length} stationed crew${starterNames.length ? ` · starter files: ${starterNames.join(', ')}` : ''}).`,
          },
        ],
      });
      playRunEndChime();
    }
    return { ok: Boolean(res.ok), error: res.error ? String(res.error) : undefined };
  },
  async activateProject(projectId: string) {
    const res = await activateProjectApi(projectId);
    if (res.ok) {
      const rawAgents = Array.isArray(res.agents) ? (res.agents as Array<Record<string, unknown>>) : [];
      const cleanedRaw = rawAgents.filter((a) => !String(a.agentId || '').startsWith('sub-'));
      deletedAgentIds.clear();
      const nextAgents = cleanedRaw.length ? mapRawRosterAgents(cleanedRaw, true) : (rawAgents.length ? mapRawRosterAgents(rawAgents, true) : state.agents);
      const layout = (res.layout || {}) as { theme?: EnvironmentThemeId; preset?: WorkspacePresetId; items?: FurnitureItem[] | null };
      const preset = layout.preset || 'department-cubicles';
      const items = Array.isArray(layout.items)
        ? layout.items
        : (WORKSPACE_PRESETS[preset]?.items.map((it) => ({ ...it })) || []);
      const activeSession = (res.activeSession || {}) as { transcript?: TranscriptEntry[] };
      setState({
        projects: Array.isArray(res.projects) ? (res.projects as ProjectSummary[]) : state.projects,
        activeProjectId: String(res.activeProjectId || projectId),
        sessions: Array.isArray(res.sessions) ? (res.sessions as SessionSummary[]) : [],
        activeSessionId: String(res.activeSessionId || ''),
        agents: nextAgents,
        selectedAgentId: 'agent',
        environmentTheme: layout.theme || 'midnight-slate',
        workspacePreset: preset,
        furnitureItems: items,
        agentContexts: (res.agentContexts as Record<string, AgentContextMeter>) || {},
        cacheStats: (res.cacheStats as CacheStatsSnapshot) || state.cacheStats,
        transcript: Array.isArray(activeSession.transcript) ? activeSession.transcript : [],
        approvals: [],
        elicitationForms: [],
        decisionStageOpen: false,
        decisionStageMinimized: false,
        cameraPreset: 'overview',
      });
      void pollOutbox();
    }
    return { ok: Boolean(res.ok), error: res.error ? String(res.error) : undefined };
  },
  async createSession(title?: string) {
    const pid = state.activeProjectId || 'default';
    const res = await createSessionApi(pid, title);
    if (res.ok) {
      const session = (res.session || {}) as { id?: string; title?: string; transcript?: TranscriptEntry[] };
      setState({
        sessions: Array.isArray(res.sessions) ? (res.sessions as SessionSummary[]) : state.sessions,
        activeSessionId: String(res.activeSessionId || session.id || ''),
        agentContexts: (res.agentContexts as Record<string, AgentContextMeter>) || {},
        transcript: [
          {
            id: nextId('tx'),
            ts: Date.now(),
            agentId: state.selectedAgentId || 'agent',
            runId: '',
            role: 'system',
            text: `Started new session thread: ${session.title || 'New Session'}.`,
          },
        ],
      });
    }
    return { ok: Boolean(res.ok), error: res.error ? String(res.error) : undefined };
  },
  async activateSession(sessionId: string) {
    const pid = state.activeProjectId || 'default';
    const res = await activateSessionApi(pid, sessionId);
    if (res.ok) {
      const session = (res.session || {}) as { transcript?: TranscriptEntry[] };
      setState({
        sessions: Array.isArray(res.sessions) ? (res.sessions as SessionSummary[]) : state.sessions,
        activeSessionId: String(res.activeSessionId || sessionId),
        agentContexts: (res.agentContexts as Record<string, AgentContextMeter>) || {},
        transcript: Array.isArray(session.transcript) ? session.transcript : [],
      });
    }
    return { ok: Boolean(res.ok), error: res.error ? String(res.error) : undefined };
  },
  async deleteProject(projectId: string) {
    const res = await deleteProjectApi(projectId);
    if (res.ok) {
      const switched = Boolean(res.switched);
      const rawAgents = Array.isArray(res.agents) ? (res.agents as Array<Record<string, unknown>>) : [];
      const layout = (res.layout || {}) as { theme?: EnvironmentThemeId; preset?: WorkspacePresetId; items?: FurnitureItem[] | null };
      const preset = layout.preset || state.workspacePreset;
      const items = Array.isArray(layout.items)
        ? layout.items
        : (WORKSPACE_PRESETS[preset]?.items.map((it) => ({ ...it })) || state.furnitureItems);
      const activeSession = (res.activeSession || {}) as { transcript?: TranscriptEntry[] };
      setState({
        projects: Array.isArray(res.projects) ? (res.projects as ProjectSummary[]) : state.projects.filter((p) => p.id !== projectId),
        ...(switched
          ? {
              activeProjectId: String(res.activeProjectId || ''),
              sessions: Array.isArray(res.sessions) ? (res.sessions as SessionSummary[]) : [],
              activeSessionId: String(res.activeSessionId || ''),
              agents: rawAgents.length ? mapRawRosterAgents(rawAgents, true) : state.agents,
              selectedAgentId: 'agent',
              environmentTheme: layout.theme || 'midnight-slate',
              workspacePreset: preset,
              furnitureItems: items,
              agentContexts: (res.agentContexts as Record<string, AgentContextMeter>) || {},
              cacheStats: (res.cacheStats as CacheStatsSnapshot) || state.cacheStats,
              transcript: Array.isArray(activeSession.transcript) ? activeSession.transcript : [],
              approvals: [],
              elicitationForms: [],
              decisionStageOpen: false,
              decisionStageMinimized: false,
              cameraPreset: 'overview',
            }
          : {}),
      });
      if (switched) void pollOutbox();
    }
    return { ok: Boolean(res.ok), error: res.error ? String(res.error) : undefined };
  },
  async deleteSession(sessionId: string) {
    const pid = state.activeProjectId || 'default';
    const res = await deleteSessionApi(pid, sessionId);
    if (res.ok) {
      const activeSession = (res.activeSession || {}) as { transcript?: TranscriptEntry[] };
      setState({
        sessions: Array.isArray(res.sessions) ? (res.sessions as SessionSummary[]) : state.sessions.filter((s) => s.id !== sessionId),
        activeSessionId: String(res.activeSessionId || ''),
        agentContexts: (res.agentContexts as Record<string, AgentContextMeter>) || {},
        transcript: Array.isArray(activeSession.transcript) ? activeSession.transcript : [],
      });
    }
    return { ok: Boolean(res.ok), error: res.error ? String(res.error) : undefined };
  },
  async resetAgentContext(agentId: string, mode: 'handoff' | 'blank', handoffDirective?: string) {
    const res = await resetAgentContextApi(agentId, { mode, handoffDirective });
    if (res.ok && res.context) {
      const meter = res.context as AgentContextMeter;
      const existing = state.agents[agentId];
      const nextTranscript =
        mode === 'blank'
          ? state.transcript.filter((t) => t.agentId !== agentId)
          : [
              ...state.transcript.filter((t) => t.agentId !== agentId),
              {
                id: nextId('tx'),
                ts: Date.now(),
                agentId,
                runId: '',
                role: 'system' as const,
                text: `[Pinned Handoff Directive — Context compacted to ${meter.utilizationPct}%]\n${String(res.handoffDirective || '')}`,
              },
            ];
      setState({
        contextHandoffAgentId: null,
        agentContexts: { ...state.agentContexts, [agentId]: meter },
        ...(existing
          ? {
              agents: {
                ...state.agents,
                [agentId]: {
                  ...existing,
                  contextTokensUsed: meter.contextTokensUsed,
                  modelMaxContext: meter.modelMaxContext,
                  recommendedContextLimit: meter.recommendedContextLimit,
                  utilizationPct: meter.utilizationPct,
                  resetRecommended: meter.resetRecommended,
                  handoffDirective: meter.handoffDirective,
                },
              },
            }
          : {}),
        transcript: nextTranscript,
        inspectorOpen: true,
        inspectorTab: 'transcript',
      });
      playRunEndChime();
    }
    return { ok: Boolean(res.ok), error: res.error ? String(res.error) : undefined };
  },
  refresh() {
    void pollSnapshots();
  },
  reconnect() {
    reconnectSse();
  },
  async importStarNetWorkspace(sourcePath?: string) {
    const res = await importStarNetWorkspace(sourcePath);
    if (res.ok) {
      await Promise.all([pollRoster(), pollWorkspaceStatus(), pollSnapshots(), pollOutbox()]);
    }
    return res;
  },
  async approveDecisionCard() {
    const reqCard = state.activeApprovalRequest;
    const pending =
      (reqCard?.promptId && state.approvals.find((a) => a.promptId === reqCard.promptId)) ||
      state.approvals.find((a) => a.kind === 'permission');
    if (pending) {
      await commandActions.decideApproval(pending.promptId, pending.runId, 'once');
      setState({ decisionStageOpen: false, decisionStageMinimized: false, activeApprovalRequest: null });
      return;
    }
    const filesNote =
      reqCard && reqCard.targetFiles.length > 0
        ? ` (${reqCard.targetFiles.join(', ')})`
        : '';
    setState({ decisionStageOpen: false, decisionStageMinimized: false, activeApprovalRequest: null });
    await commandActions.sendPrompt(
      reqCard
        ? `Approved. Please proceed and commit the staged deliverables${filesNote} to OUTBOX/ now.`
        : 'Approved. Please proceed and execute the approved actions now.'
    );
  },
  async requestChangesDecisionCard(note?: string) {
    const reqCard = state.activeApprovalRequest;
    const pending =
      (reqCard?.promptId && state.approvals.find((a) => a.promptId === reqCard.promptId)) ||
      state.approvals.find((a) => a.kind === 'permission');
    if (pending) {
      await commandActions.decideApproval(pending.promptId, pending.runId, 'deny');
    }
    setState({ decisionStageOpen: false, decisionStageMinimized: false, activeApprovalRequest: null });
    const msg = note?.trim()
      ? `Request changes before proceeding: ${note.trim()}`
      : 'Hold — request changes before committing. Please review the flagged items and propose adjustments.';
    await commandActions.sendPrompt(msg);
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
  async sendPrompt(prompt: string, opts?: { forceFresh?: boolean; agentId?: string }) {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    const agentId = opts?.agentId || state.selectedAgentId || 'agent';
    lastPromptByAgent.set(agentId, trimmed);
    appendTranscript({ agentId, runId: '', role: 'user', text: opts?.forceFresh ? `[Fresh Re-run] ${trimmed}` : trimmed });
    setState({ inspectorOpen: true, inspectorTab: 'transcript', activeRunAbort: true });

    if (runAbortController) runAbortController.abort();
    runAbortController = new AbortController();

    try {
      const selected = state.agents[agentId];
      const configuredProv = state.providers.find((p) => p.configured);
      const rawSelectedProv = selected?.provider ? (selected.provider === 'google' ? 'gemini' : selected.provider) : '';
      const resolvedProvider =
        rawSelectedProv ||
        state.defaultProvider ||
        window.__CERBERUS_DEV__?.prov ||
        configuredProv?.id ||
        undefined;
      const activeProvInfo = state.providers.find((p) => p.id === resolvedProvider) || configuredProv;
      const resolvedModel =
        selected?.model ||
        (resolvedProvider && resolvedProvider === state.defaultProvider && state.defaultModel ? state.defaultModel : '') ||
        window.__CERBERUS_DEV__?.model ||
        activeProvInfo?.model ||
        (resolvedProvider === 'vertex'
          ? 'gemini-helium'
          : resolvedProvider === 'gemini'
            ? 'gemini-4-hydrogen'
            : resolvedProvider === 'openrouter'
              ? 'google/gemini-4-hydrogen'
              : undefined);
      const resolvedEffort =
        selected?.reasoningEffort ||
        (resolvedProvider === state.defaultProvider ? state.defaultReasoningEffort : '') ||
        activeProvInfo?.reasoningEffort ||
        undefined;

      const isPrimary = agentId === 'agent' || /^(overseer|gemini)$/i.test(agentId) || /^(overseer|gemini)$/i.test(selected?.label || '');
      const placed = placedFromCapabilities(selected?.capabilities, isPrimary);

      await streamAgentRun(
        {
          agentId,
          prompt: trimmed,
          model: resolvedModel,
          provider: resolvedProvider,
          reasoningEffort: resolvedEffort,
          placed,
          isTask: true,
          forceFresh: Boolean(opts?.forceFresh),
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
      void pollCacheStats();
    }
  },
  async steerActiveRun(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return { ok: false };
    const agentId = state.selectedAgentId || 'agent';
    const noteId = nextId('steer');
    const activeRunId = state.agents[agentId]?.runId || state.agents.agent?.runId || '';
    appendTranscript({
      agentId,
      runId: activeRunId,
      role: 'user',
      text: trimmed,
      steerNoteId: noteId,
      steerStatus: 'queued',
    });
    const res = await steerProjectRun(state.activeProjectId || 'default', {
      text: trimmed,
      runId: activeRunId || undefined,
      agentId,
      noteId,
    });
    if (!res.ok && (res.statusCode === 404 || res.statusCode === 409)) {
      // Run already finished before steer landed — fall back cleanly to a normal prompt
      await commandActions.sendPrompt(trimmed, { agentId });
      return { ok: true, fallback: true };
    }
    return { ok: res.ok, error: res.error };
  },
  async rerunFresh(prompt: string, agentId?: string) {
    await commandActions.sendPrompt(prompt, { forceFresh: true, agentId });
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

if ((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV && typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__CERBERUS_SCENE_DEBUG__ = {
    setAgentState(agentId: string, visualState: AgentVisualState) {
      const status = visualState === 'streaming' ? 'streaming' : visualState === 'error' ? 'error' : 'idle';
      upsertAgent(agentId, { status, visualState });
    },
    ensureDemoCrew() {
      const specs: Array<{ agentId: string; label: string; role: string; avatarId: string; baySlot: number }> = [
        { agentId: 'auditor_1', label: 'AUDIT-01', role: 'AP Reconciliation Specialist', avatarId: 'auditor', baySlot: 1 },
        { agentId: 'engineer_2', label: 'ENG-02', role: 'Systems & SQL Engineer', avatarId: 'engineer', baySlot: 2 },
        { agentId: 'analyst_3', label: 'RES-03', role: 'Contract & Compliance Auditor', avatarId: 'analyst', baySlot: 3 },
      ];
      const nextAgents = { ...state.agents };
      for (const s of specs) {
        if (!nextAgents[s.agentId]) {
          nextAgents[s.agentId] = {
            ...DEFAULT_OVERSEER,
            agentId: s.agentId,
            label: s.label,
            role: s.role,
            avatarId: s.avatarId,
            baySlot: s.baySlot,
            status: 'idle',
            visualState: 'idle',
            updatedAt: Date.now(),
          };
        }
      }
      setState({ agents: nextAgents });
    },
    triggerHandoff(fromId: string, toId: string) {
      const isOutbox = toId === 'outbox:handoff';
      pushPulse(fromId, toId, isOutbox ? 'workitem' : 'crew', isOutbox ? '#10b981' : '#22d3ee');
    },
  };
}
