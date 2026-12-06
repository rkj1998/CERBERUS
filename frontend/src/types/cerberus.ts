export type AgentVisualState = 'idle' | 'streaming' | 'approval' | 'error';

export type CameraPreset = 'overview' | 'focus' | 'topdown';

export interface WorkspaceFileRef {
  path: string;
  agentId: string;
}

export interface AgentNode {
  agentId: string;
  label: string;
  runId: string;
  status: string;
  visualState: AgentVisualState;
  model: string;
  trigger: string;
  turns: number;
  usd: number;
  tokensIn: number;
  tokensOut: number;
  reasoning: boolean;
  waiting: string;
  lastError: string;
  files: WorkspaceFileRef[];
  updatedAt: number;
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

export interface TranscriptEntry {
  id: string;
  ts: number;
  agentId: string;
  runId: string;
  role: 'user' | 'assistant' | 'tool' | 'system' | 'error';
  text: string;
  meta?: string;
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
