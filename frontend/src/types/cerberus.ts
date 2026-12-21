export type AgentVisualState = 'idle' | 'streaming' | 'approval' | 'error';

export type PermissionMode = 'ask' | 'auto_edit' | 'full';

export type CostSource = 'provider' | 'estimated' | 'unpriced';

export type CameraPreset = 'overview' | 'focus' | 'topdown';

export type ViewMode = '3d' | 'graph';

export type ErpGovernanceTier =
  | 'read_only'
  | 'stage_draft'
  | 'commit_write_requires_approval';

export type ThemePreset = 'obsidian-cyan' | 'emerald-ops' | 'titanium-amber';

export type EnvironmentThemeId =
  | 'daylight-studio'
  | 'midnight-slate'
  | 'warm-executive'
  | 'emerald-terminal';

export type WorkspacePresetId =
  | 'department-cubicles'
  | 'executive-suite'
  | 'high-density-ops'
  | 'minimalist-zen';

export type FurnitureKind =
  | 'desk'
  | 'divider'
  | 'strategy_table'
  | 'server_rack'
  | 'planter'
  | 'holo_table'
  | 'erp_gateway'
  | 'outbox_terminal'
  | 'cubicle_bay'
  | 'kpi_wallboard'
  | 'approval_podium'
  | 'conference_table'
  | 'floor_accent';

export interface FurnitureItem {
  id: string;
  kind: FurnitureKind;
  x: number;
  z: number;
  rotation: number; // 0..3 quarter turns (90 deg increments)
  label?: string;
}

export type BuildToolMode = 'place' | 'remove';

export interface ErpPolicies {
  autoApproveVarianceUsd: number;
  autoApproveVariancePct: number;
  dailySpendCapUsd: number;
  nightShiftEnabled: boolean;
  workspaceTitle: string;
  themePreset: ThemePreset;
  updatedAt?: string | null;
}

export interface ExecutionStepRecord {
  id: string;
  label: string;
  kind: 'read' | 'query' | 'analyze' | 'approval' | 'commit' | 'outbox' | string;
  status: 'ok' | 'running' | 'warn' | 'error' | 'neutral';
  startedAt: number;
  durationMs: number;
  businessSummary: string;
  inputJson?: unknown;
  outputJson?: unknown;
}

export interface BusinessDiffRow {
  item: string;
  field: string;
  expected: string;
  actual: string;
  variance: string;
  status: 'matched' | 'flagged';
}

export interface SseEventLogEntry {
  id: string;
  ts: number;
  name: string;
  payload: Record<string, unknown>;
}

export interface ErpSkillInfo {
  slug: string;
  name: string;
  version: string;
  governanceTier: ErpGovernanceTier;
  systems: string[];
  triggers: string[];
  runnable: boolean;
  custom?: boolean;
  summary: string;
  instructions?: string;
}

export type ReasoningEffort = 'low' | 'medium' | 'high' | 'max' | '';

export interface ProviderInfo {
  id: string;
  label: string;
  configured: boolean;
  model?: string;
  reasoningEffort?: ReasoningEffort;
  unattendedReady?: boolean;
  credentialStatus?: string;
  credentialSource?: string;
  currentBaseUrl?: string;
  reason?: string;
}

export interface ModelInfo {
  id: string;
  name?: string;
  context_length?: number;
}

export interface CatalogModel {
  id: string;
  name: string;
  provider: string;
  context_length: number | null;
  pricing?: {
    promptPer1M: number | null;
    completionPer1M: number | null;
  };
  free?: boolean;
  local?: boolean;
  supportsTools?: boolean;
  supportsReasoning?: boolean;
  parameterSize?: string;
  quantization?: string;
  tags?: string[];
}

export interface RunRecord {
  runId: string;
  agentId: string;
  model?: string;
  trigger?: string;
  reason?: string;
  outcome?: string;
  failureCode?: string;
  turns?: number;
  usd?: number;
  tokensIn?: number;
  tokensOut?: number;
  startedAt?: number;
  endedAt?: number;
  durationMs?: number;
  prompt?: string;
  summary?: string;
  toolCalls?: Array<{
    callId?: string;
    name?: string;
    ok?: boolean;
    ms?: number;
    argsSummary?: string;
  }>;
  approvals?: Array<{
    promptId?: string;
    tool?: string;
    decision?: string;
  }>;
  steps?: ExecutionStepRecord[];
  diffRows?: BusinessDiffRow[];
}

export interface WorkspaceFileRef {
  path: string;
  agentId: string;
}

export type AgentCacheMode = 'exact_and_normalized' | 'strict';

export interface AgentCacheStats {
  hits: number;
  misses: number;
  hitRatePct: number;
  tokensSaved: number;
  usdSaved: number;
  timeSavedMs: number;
  entriesCount: number;
}

export interface CacheStatsSnapshot {
  global: {
    totalHits: number;
    totalMisses: number;
    hitRatePct: number;
    totalTokensSaved: number;
    totalUsdSaved: number;
    totalTimeSavedMs: number;
    totalEntries: number;
  };
  agents: Record<string, AgentCacheStats>;
}

export interface AgentContextMeter {
  agentId: string;
  projectId: string;
  sessionId: string;
  contextTokensUsed: number;
  modelMaxContext: number;
  recommendedContextLimit: number;
  utilizationPct: number;
  resetRecommended: boolean;
  turnsCount: number;
  filesTouched: string[];
  handoffDirective: string;
  lastResetAt: number;
}

export interface ProjectBlueprint {
  id: string;
  name: string;
  tagline: string;
  theme: EnvironmentThemeId;
  preset: WorkspacePresetId;
  accent: string;
  crewPreview: Array<{ name: string; role: string; avatarId: string; avatarColor: string }>;
  starterFiles: string[];
}

export interface ProjectSummary {
  id: string;
  name: string;
  goal: string;
  blueprintId: string;
  theme: EnvironmentThemeId;
  preset: WorkspacePresetId;
  defaultProvider?: string;
  defaultModel?: string;
  defaultReasoningEffort?: ReasoningEffort;
  defaultFallbackProvider?: string;
  defaultFallbackModel?: string;
  permissionMode?: PermissionMode;
  activeSessionId: string;
  createdAt: number;
  updatedAt: number;
  sessionsCount?: number;
  agentsCount?: number;
}

export interface SessionSummary {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messageCount: number;
  spendUsd: number;
  tokensSaved: number;
}

export interface AgentNode {
  agentId: string;
  label: string;
  persona?: string;
  role?: string;
  provider?: string;
  fallbackProvider?: string;
  fallbackModel?: string;
  reasoningEffort?: ReasoningEffort;
  approvalMode?: 'ask' | 'auto' | 'auto_edit' | 'full';
  dispatchTimeoutSec?: number;
  maxRunUsd?: number;
  maxTurns?: number;
  executionProfile?: 'standard' | 'safe-cell' | 'full-access' | 'trusted-project' | 'this-computer' | 'station-gear';
  capabilities?: string[];
  avatarId?: string;
  avatarColor?: string;
  lastCompletedAt?: number;
  baySlot?: number;
  cacheEnabled?: boolean;
  cacheTtlMs?: number;
  cacheMode?: AgentCacheMode;
  contextTokensUsed?: number;
  modelMaxContext?: number;
  recommendedContextLimit?: number;
  utilizationPct?: number;
  resetRecommended?: boolean;
  handoffDirective?: string;
  runId: string;
  status: string;
  visualState: AgentVisualState;
  model: string;
  trigger: string;
  turns: number;
  usd: number;
  inputUsd?: number;
  outputUsd?: number;
  cachedTokens?: number;
  costSource?: CostSource;
  tokensIn: number;
  tokensOut: number;
  reasoning: boolean;
  waiting: string;
  lastError: string;
  files: WorkspaceFileRef[];
  updatedAt: number;
}

export interface TaskBriefCard {
  id: string;
  agentId: string;
  runId: string;
  objective: string;
  deliverable?: string;
  assumptions: string[];
  options: string[];
  createdAt: number;
}

export interface ElicitationAgentDraft {
  callsign: string;
  role: string;
  persona: string;
  suggestedAvatarId: string;
  suggestedColor: string;
  capabilities: string[];
  cacheEnabled?: boolean;
  provider: string;
  model: string;
}

export interface ElicitationProviderOption {
  id: string;
  label: string;
  configured: boolean;
  defaultModel: string;
  models: string[];
}

export interface ElicitationForm {
  formId: string;
  runId: string;
  agentId: string;
  kind: 'crew_setup' | string;
  title: string;
  summary: string;
  orchestrationPattern: 'supervisor' | 'parallel' | 'sequential';
  roomLayout: WorkspacePresetId;
  approvalMode: 'ask' | 'auto' | 'full';
  defaultProvider: string;
  defaultModel: string;
  availableProviders: ElicitationProviderOption[];
  agents: ElicitationAgentDraft[];
  createdAt: number;
}

export interface ConnectorRecord {
  id: string;
  label?: string;
  transport: 'http' | 'stdio';
  url?: string;
  command?: string;
  enabled?: boolean;
  connected?: boolean;
  status?: string;
  toolsCount?: number;
  error?: string;
}

export interface ChannelStatusRecord {
  id: string;
  label: string;
  connected: boolean;
  state: string;
  detail?: string;
}

export interface CronJobRecord {
  id: string;
  name: string;
  schedule: string;
  prompt: string;
  agentId: string;
  enabled: boolean;
  lastOutcome?: string;
  lastRunAt?: number;
  nextRunAt?: number;
}

export interface AutonomyPosture {
  initiative: string;
  reach: string;
  leashPerDay: number;
}

export interface NightShiftStatus {
  active: boolean;
  halted: boolean;
  beatsToday: number;
  lastBeatAt?: number;
}

export interface CaptureRecord {
  id: string;
  filename: string;
  mp4Filename?: string | null;
  kind: 'screenshot' | 'video';
  mode: 'workspace' | 'stage';
  mimeType: string;
  bytes: number;
  durationMs: number;
  width: number;
  height: number;
  projectId: string;
  projectName: string;
  sessionId: string;
  sessionTitle: string;
  createdAt: number;
}

export interface BrowserActivityLink {
  title: string;
  url: string;
  snippet?: string;
}

export interface BrowserActivityEntry {
  id: string;
  projectId: string;
  agentId: string;
  agentLabel: string;
  runId: string;
  toolName: string;
  action: 'search' | 'visit' | 'extract';
  query: string;
  url: string;
  title: string;
  status: 'loading' | 'done' | 'error';
  durationMs: number;
  extractedPreview: string;
  links: BrowserActivityLink[];
  screenshotDataUrl?: string;
  ts: number;
}

export interface OutboxItem {
  name: string;
  ext: string;
  bytes: number;
  mtimeMs: number;
  source: string;
  projectId?: string;
}

export interface ProjectFileRecord {
  name: string;
  relPath: string;
  scope: 'workspace' | 'outbox';
  ext: string;
  bytes: number;
  mtimeMs: number;
}

export interface PlacedCapabilityModule {
  slotId: number;
  kind: 'server_rack' | 'erp_gateway' | 'holo_table' | 'outbox_terminal';
  label: string;
}

export interface AgentTransit {
  id: string;
  agentId: string;
  targetNodeId: string;
  createdAt: number;
  durationMs: number;
}

export interface ToolCallRecord {
  callId: string;
  agentId: string;
  runId: string;
  name: string;
  targetNodeId: string;
  argsSummary: string;
  status: 'running' | 'done';
  ok?: boolean;
  isError?: boolean;
  ms?: number;
  startedAt: number;
}

export interface ConduitPulse {
  id: string;
  fromAgentId: string;
  toTargetId: string;
  color: string;
  kind: 'tool' | 'crew' | 'workitem';
  createdAt: number;
  durationMs: number;
}

export interface PendingApproval {
  promptId: string;
  runId: string;
  agentId: string;
  tool: string;
  scope: string;
  argsSummary: string;
  kind: 'permission' | 'connector';
  createdAt: number;
}

export interface ApprovalRequestedCard {
  id: string;
  projectId: string;
  agentId: string;
  agentLabel: string;
  runId: string;
  promptId?: string;
  tool?: string;
  scope?: string;
  title: string;
  summary: string;
  markdown: string;
  targetFiles: string[];
  actionLabel: string;
  ts: number;
}

export interface HandoffMeta {
  fromAgentId: string;
  fromLabel: string;
  toAgentId: string;
  toLabel: string;
  model?: string;
  taskSummary: string;
  output?: string;
  dispatchId?: string;
  assignedTask?: string;
  thinkingTrace?: string;
  thinkingStreaming?: boolean;
  toolCallsSummary?: string[];
  findings?: string;
  tokens?: number;
  costUsd?: number;
  durationMs?: number;
  timeoutSec?: number;
}

export interface WorkspaceStatus {
  workspace: string;
  agentsCount: number;
  legacyStarNetFound: boolean;
  legacyCandidates: Array<{
    path: string;
    hasRoster: boolean;
    hasSave: boolean;
    entryCount: number;
  }>;
}

export interface TranscriptCacheMeta {
  tokensSaved: number;
  usdSaved: number;
  timeSavedMs: number;
  hitCount: number;
  prompt?: string;
}

export interface TranscriptEntry {
  id: string;
  ts: number;
  agentId: string;
  runId: string;
  role: 'user' | 'assistant' | 'tool' | 'system' | 'error';
  text: string;
  steerNoteId?: string;
  steerStatus?: 'queued' | 'applied';
  fallbackBadge?: string;
  meta?: string;
  callId?: string;
  toolName?: string;
  argsSummary?: string;
  resultPreview?: string;
  status?: 'running' | 'done' | 'error';
  durationMs?: number;
  handoff?: HandoffMeta;
  cached?: boolean;
  cacheMeta?: TranscriptCacheMeta;
  thinkingTrace?: string;
  thinkingStreaming?: boolean;
}

export interface BudgetSnapshot {
  spentTodayUsd: number;
  dayCapUsd: number | null;
  globalSpentUsd: number;
  globalCapUsd: number | null;
}

export interface PermissionsSnapshot {
  grantsCount: number;
  masterBypass: boolean;
  envFullAccess: boolean;
}

export type SseStatus = 'connecting' | 'live' | 'reconnecting' | 'no-token' | 'error';

declare global {
  interface Window {
    __CERBERUS_API_TOKEN__?: string;
    __STARNET_API_TOKEN__?: string;
    __CERBERUS_API__?: string;
    __STARNET_API__?: string;
    __CERBERUS_DEV__?: { model?: string; prov?: string; hasKey?: boolean };
  }
}
