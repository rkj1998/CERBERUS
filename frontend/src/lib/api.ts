import { getApiBase, getApiToken } from './tickets';

export interface NdjsonEvent {
  name: string;
  payload: Record<string, unknown>;
}

export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers || {});
  const token = getApiToken();
  if (token) headers.set('X-Cerberus-Token', token);
  if (init?.body && typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(`${getApiBase()}${path}`, { ...init, headers });
}

export async function fetchHealth(): Promise<{ ok: boolean; text: string }> {
  try {
    const res = await fetch(`${getApiBase()}/api/health`);
    const text = (await res.text()).trim();
    return { ok: res.ok, text: text || String(res.status) };
  } catch {
    return { ok: false, text: 'UNREACHABLE' };
  }
}

export async function postConsent(
  promptId: string,
  runId: string,
  decision: 'once' | 'session' | 'always' | 'deny'
): Promise<boolean> {
  const res = await apiFetch('/api/consent', {
    method: 'POST',
    body: JSON.stringify({ promptId, runId, decision }),
  });
  return res.ok;
}

export async function ackConsent(promptId: string, runId: string): Promise<void> {
  await apiFetch('/api/consent/ack', {
    method: 'POST',
    body: JSON.stringify({ promptId, runId }),
  }).catch(() => {});
}

export async function cancelRun(runId: string): Promise<void> {
  if (!runId) return;
  await apiFetch('/api/cancel', {
    method: 'POST',
    body: JSON.stringify({ runId }),
  }).catch(() => {});
}

export async function streamAgentRun(
  params: {
    agentId: string;
    prompt: string;
    model?: string;
    provider?: string;
    reasoningEffort?: string;
    placed?: string[];
    isTask?: boolean;
    forceFresh?: boolean;
    signal?: AbortSignal;
  },
  onEvent: (ev: NdjsonEvent) => void
): Promise<void> {
  const body = {
    agentId: params.agentId || 'agent',
    isTask: params.isTask !== false,
    messages: [{ role: 'user', content: params.prompt }],
    ...(params.model ? { model: params.model } : {}),
    ...(params.provider ? { provider: params.provider } : {}),
    ...(params.reasoningEffort ? { reasoningEffort: params.reasoningEffort } : {}),
    ...(Array.isArray(params.placed) && params.placed.length ? { placed: params.placed } : {}),
    ...(params.forceFresh ? { forceFresh: true } : {}),
  };

  const res = await apiFetch('/api/run', {
    method: 'POST',
    headers: { Accept: 'application/x-ndjson' },
    body: JSON.stringify(body),
    signal: params.signal,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => `HTTP ${res.status}`);
    throw new Error(errText || `Run failed (${res.status})`);
  }

  if (!res.body) return;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx = buffer.indexOf('\n');
    while (idx >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (line) {
        try {
          const parsed = JSON.parse(line) as { name?: string; event?: string; payload?: Record<string, unknown> };
          const name = parsed.name || parsed.event;
          if (name) onEvent({ name, payload: parsed.payload || parsed });
        } catch {
          // ignore heartbeat or non-JSON line
        }
      }
      idx = buffer.indexOf('\n');
    }
  }
}

export async function transcribeAudioBlob(blob: Blob): Promise<string> {
  const res = await apiFetch('/api/stt', {
    method: 'POST',
    headers: { 'Content-Type': blob.type || 'audio/webm' },
    body: blob,
  });
  if (!res.ok) throw new Error(`STT HTTP ${res.status}`);
  const data = (await res.json()) as { text?: string; transcript?: string };
  return String(data.text || data.transcript || '').trim();
}

export async function fetchProviders(): Promise<{
  providers: Array<Record<string, unknown>>;
  keychainMode: boolean;
  defaultProvider?: string;
  defaultModel?: string;
  defaultReasoningEffort?: string;
}> {
  const res = await apiFetch('/api/providers');
  if (!res.ok) throw new Error(`Providers HTTP ${res.status}`);
  const data = (await res.json()) as {
    providers?: Array<Record<string, unknown>>;
    keychainMode?: boolean;
    defaultProvider?: string;
    defaultModel?: string;
    defaultReasoningEffort?: string;
  };
  return {
    providers: Array.isArray(data.providers) ? data.providers : [],
    keychainMode: Boolean(data.keychainMode),
    defaultProvider: typeof data.defaultProvider === 'string' ? data.defaultProvider : undefined,
    defaultModel: typeof data.defaultModel === 'string' ? data.defaultModel : undefined,
    defaultReasoningEffort: typeof data.defaultReasoningEffort === 'string' ? data.defaultReasoningEffort : undefined,
  };
}

export async function validateProviderKey(
  provider: string,
  key: string,
  baseUrl?: string
): Promise<{ ok: boolean; error?: string }> {
  const res = await apiFetch('/api/providers/validate', {
    method: 'POST',
    body: JSON.stringify({ provider, key, ...(baseUrl ? { baseUrl } : {}) }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok && data.ok !== false), error: data.error };
}

export async function saveProviderEngineKey(
  provider: string,
  key: string,
  baseUrl?: string,
  model?: string,
  reasoningEffort?: string,
  setAsDefault?: boolean
): Promise<{
  ok: boolean;
  model?: string;
  reasoningEffort?: string;
  defaultProvider?: string;
  defaultModel?: string;
  error?: string;
}> {
  const res = await apiFetch('/api/providers/save', {
    method: 'POST',
    body: JSON.stringify({
      provider,
      ...(key ? { key } : {}),
      ...(baseUrl ? { baseUrl } : {}),
      ...(model ? { model } : {}),
      ...(reasoningEffort !== undefined ? { reasoningEffort } : {}),
      ...(setAsDefault === true ? { setAsDefault: true } : {}),
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    model?: string;
    reasoningEffort?: string;
    defaultProvider?: string;
    defaultModel?: string;
    error?: string;
  };
  return {
    ok: Boolean(res.ok && data.ok !== false),
    model: data.model,
    reasoningEffort: data.reasoningEffort,
    defaultProvider: data.defaultProvider,
    defaultModel: data.defaultModel,
    error: data.error,
  };
}

export async function saveProjectDefaultProvider(payload: {
  provider: string;
  model: string;
  reasoningEffort?: string;
  fallbackProvider?: string;
  fallbackModel?: string;
  projectId?: string;
  syncOverseer?: boolean;
}): Promise<{
  ok: boolean;
  defaultProvider?: string;
  defaultModel?: string;
  defaultReasoningEffort?: string;
  defaultFallbackProvider?: string;
  defaultFallbackModel?: string;
  error?: string;
}> {
  const res = await apiFetch('/api/projects/default-provider', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    defaultProvider?: string;
    defaultModel?: string;
    defaultReasoningEffort?: string;
    defaultFallbackProvider?: string;
    defaultFallbackModel?: string;
    error?: string;
  };
  return {
    ok: Boolean(res.ok && data.ok !== false),
    defaultProvider: data.defaultProvider,
    defaultModel: data.defaultModel,
    defaultReasoningEffort: data.defaultReasoningEffort,
    defaultFallbackProvider: data.defaultFallbackProvider,
    defaultFallbackModel: data.defaultFallbackModel,
    error: data.error,
  };
}

export async function saveProjectPermissionMode(payload: {
  permissionMode: 'ask' | 'auto_edit' | 'full';
  projectId?: string;
}): Promise<{
  ok: boolean;
  permissionMode?: 'ask' | 'auto_edit' | 'full';
  updatedAgentIds?: string[];
  error?: string;
}> {
  const res = await apiFetch('/api/projects/permission-mode', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    permissionMode?: 'ask' | 'auto_edit' | 'full';
    updatedAgentIds?: string[];
    error?: string;
  };
  return {
    ok: Boolean(res.ok && data.ok !== false),
    permissionMode: data.permissionMode,
    updatedAgentIds: data.updatedAgentIds,
    error: data.error,
  };
}

export async function fetchProviderCatalogModels(
  provider: string,
  opts?: { refresh?: boolean; baseUrl?: string }
): Promise<{
  ok: boolean;
  provider: string;
  models: Array<Record<string, unknown>>;
  requiresKey?: boolean;
  live?: boolean;
  cached?: boolean;
  fallback?: boolean;
  unreachable?: boolean;
  error?: string;
}> {
  const params = new URLSearchParams();
  if (opts?.refresh) params.set('refresh', '1');
  if (opts?.baseUrl) params.set('baseUrl', opts.baseUrl);
  const qs = params.toString() ? `?${params.toString()}` : '';
  const apiProv = provider === 'gemini' ? 'google' : provider;
  const res = await apiFetch(`/api/providers/${encodeURIComponent(apiProv)}/models${qs}`);
  if (!res.ok) {
    return { ok: false, provider: apiProv, models: [], error: `HTTP ${res.status}` };
  }
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    provider?: string;
    models?: Array<Record<string, unknown>>;
    requiresKey?: boolean;
    live?: boolean;
    cached?: boolean;
    fallback?: boolean;
    unreachable?: boolean;
    error?: string;
  };
  return {
    ok: Boolean(data.ok !== false),
    provider: String(data.provider || apiProv),
    models: Array.isArray(data.models) ? data.models : [],
    requiresKey: Boolean(data.requiresKey),
    live: Boolean(data.live),
    cached: Boolean(data.cached),
    fallback: Boolean(data.fallback),
    unreachable: Boolean(data.unreachable),
    error: data.error,
  };
}

export async function probeProvider(
  provider: string,
  baseUrl?: string
): Promise<{ ok: boolean; error?: string }> {
  const res = await apiFetch('/api/providers/probe', {
    method: 'POST',
    body: JSON.stringify({ provider, ...(baseUrl ? { baseUrl } : {}) }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok && data.ok !== false), error: data.error };
}

export async function fetchProviderModels(
  provider: string,
  baseUrl?: string
): Promise<{ models: Array<{ id: string; name?: string; context_length?: number }>; error?: string }> {
  const qs = baseUrl ? `?baseUrl=${encodeURIComponent(baseUrl)}` : '';
  const res = await apiFetch(`/api/models/${encodeURIComponent(provider)}${qs}`);
  if (!res.ok) return { models: [], error: `HTTP ${res.status}` };
  const data = (await res.json().catch(() => ({}))) as {
    models?: Array<{ id: string; name?: string; context_length?: number }>;
    error?: string;
  };
  return { models: Array.isArray(data.models) ? data.models : [], error: data.error };
}

export async function startGoogleConnectorOAuth(): Promise<{ ok: boolean; authUrl?: string; error?: string }> {
  const res = await apiFetch('/api/connectors/oauth/start', {
    method: 'POST',
    body: JSON.stringify({ connectorId: 'google' }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; authUrl?: string; url?: string; error?: string };
  return { ok: res.ok && data.ok !== false, authUrl: data.authUrl || data.url, error: data.error };
}

export async function fetchRunHistory(limit = 80): Promise<Array<Record<string, unknown>>> {
  const res = await apiFetch(`/api/runs?agent=*&limit=${limit}`);
  if (!res.ok) return [];
  const data = (await res.json().catch(() => ({}))) as { runs?: Array<Record<string, unknown>> };
  return Array.isArray(data.runs) ? data.runs : [];
}

export async function fetchErpSkills(): Promise<{
  skills: Array<Record<string, unknown>>;
  recentRuns: Array<Record<string, unknown>>;
}> {
  const res = await apiFetch('/api/erp/skills');
  if (!res.ok) return { skills: [], recentRuns: [] };
  const data = (await res.json().catch(() => ({}))) as {
    skills?: Array<Record<string, unknown>>;
    recentRuns?: Array<Record<string, unknown>>;
  };
  return {
    skills: Array.isArray(data.skills) ? data.skills : [],
    recentRuns: Array.isArray(data.recentRuns) ? data.recentRuns : [],
  };
}

export async function runErpWorkflow(
  skill: string,
  agentId = 'agent'
): Promise<Record<string, unknown>> {
  const res = await apiFetch('/api/erp/run', {
    method: 'POST',
    body: JSON.stringify({ skill, agentId }),
  });
  const data = (await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }))) as Record<string, unknown>;
  return data;
}

export async function createCustomErpSkill(input: {
  name: string;
  description: string;
  systems: string[];
  governanceTier: string;
  instructions: string;
}): Promise<{ ok: boolean; error?: string }> {
  const res = await apiFetch('/api/erp/skills', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  const data = (await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }))) as {
    ok?: boolean;
    error?: string;
  };
  return { ok: Boolean(res.ok && data.ok !== false), error: data.error };
}

export async function fetchErpPolicies(): Promise<Record<string, unknown> | null> {
  const res = await apiFetch('/api/erp/policies');
  if (!res.ok) return null;
  const data = (await res.json().catch(() => null)) as { policies?: Record<string, unknown> } | null;
  return data?.policies || null;
}

export async function saveErpPolicies(
  patch: Record<string, unknown>
): Promise<{ ok: boolean; policies?: Record<string, unknown>; error?: string }> {
  const res = await apiFetch('/api/erp/policies', {
    method: 'POST',
    body: JSON.stringify(patch),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    policies?: Record<string, unknown>;
    error?: string;
  };
  return { ok: Boolean(res.ok && data.ok !== false), policies: data.policies, error: data.error };
}

export async function downloadComplianceExport(
  format: 'json' | 'csv'
): Promise<{ ok: boolean; digest: string; filename: string; error?: string }> {
  const res = await apiFetch(`/api/audit/export?format=${format}`);
  if (!res.ok) {
    return { ok: false, digest: '', filename: '', error: `Export HTTP ${res.status}` };
  }
  const digest = res.headers.get('X-Cerberus-Digest') || '';
  const blob = await res.blob();
  const filename = `cerberus-compliance-audit-${new Date().toISOString().slice(0, 10)}.${format}`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { ok: true, digest, filename };
}

// ---- Phase 6: Crew / Roster ----
export async function fetchWorkspaceStatus(): Promise<{
  workspace: string;
  agentsCount: number;
  legacyStarNetFound: boolean;
  legacyCandidates: Array<{ path: string; hasRoster: boolean; hasSave: boolean; entryCount: number }>;
} | null> {
  const res = await apiFetch('/api/workspace/status');
  if (!res.ok) return null;
  const data = (await res.json().catch(() => null)) as {
    ok?: boolean;
    workspace?: string;
    agentsCount?: number;
    legacyStarNetFound?: boolean;
    legacyCandidates?: Array<{ path: string; hasRoster: boolean; hasSave: boolean; entryCount: number }>;
  } | null;
  if (!data || !data.workspace) return null;
  return {
    workspace: data.workspace,
    agentsCount: Number(data.agentsCount || 0),
    legacyStarNetFound: Boolean(data.legacyStarNetFound),
    legacyCandidates: Array.isArray(data.legacyCandidates) ? data.legacyCandidates : [],
  };
}

export async function importStarNetWorkspace(
  sourcePath?: string
): Promise<{ ok: boolean; importedFrom?: string; copiedFiles?: number; agentsCount?: number; error?: string }> {
  const res = await apiFetch('/api/workspace/import-starnet', {
    method: 'POST',
    body: JSON.stringify(sourcePath ? { sourcePath } : {}),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    importedFrom?: string;
    copiedFiles?: number;
    agentsCount?: number;
    error?: string;
  };
  return {
    ok: Boolean(res.ok && data.ok !== false),
    importedFrom: data.importedFrom,
    copiedFiles: data.copiedFiles,
    agentsCount: data.agentsCount,
    error: data.error,
  };
}

export async function fetchWorkspaceLayout(): Promise<{
  theme: string;
  preset: string;
  items: Array<Record<string, unknown>> | null;
} | null> {
  const res = await apiFetch('/api/workspace/layout');
  if (!res.ok) return null;
  const data = (await res.json().catch(() => null)) as {
    ok?: boolean;
    theme?: string;
    preset?: string;
    items?: Array<Record<string, unknown>> | null;
  } | null;
  if (!data || data.ok === false) return null;
  return {
    theme: String(data.theme || 'midnight-slate'),
    preset: String(data.preset || 'executive-suite'),
    items: Array.isArray(data.items) ? data.items : null,
  };
}

export async function saveWorkspaceLayout(payload: {
  theme?: string;
  preset?: string;
  items?: Array<Record<string, unknown>>;
}): Promise<{ ok: boolean; error?: string }> {
  const res = await apiFetch('/api/workspace/layout', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok && data.ok !== false), error: data.error };
}

export async function fetchRoster(): Promise<Array<Record<string, unknown>>> {
  const res = await apiFetch('/api/roster');
  if (!res.ok) return [];
  const data = (await res.json().catch(() => ({}))) as { agents?: Array<Record<string, unknown>> };
  return Array.isArray(data.agents) ? data.agents : [];
}

export async function pushRoster(agents: Array<Record<string, unknown>>): Promise<{ ok: boolean; error?: string }> {
  const res = await apiFetch('/api/roster', {
    method: 'POST',
    body: JSON.stringify({ agents, updatedAt: Date.now() }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok && data.ok !== false), error: data.error };
}

export async function patchRosterAgent(
  agentId: string,
  patch: Record<string, unknown>
): Promise<{ ok: boolean; agent?: Record<string, unknown>; tools?: string[]; error?: string }> {
  const res = await apiFetch(`/api/roster/${encodeURIComponent(agentId)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    agent?: Record<string, unknown>;
    tools?: string[];
    error?: string;
  };
  return {
    ok: Boolean(res.ok && data.ok !== false),
    agent: data.agent,
    tools: Array.isArray(data.tools) ? data.tools : undefined,
    error: data.error,
  };
}

export async function deleteRosterAgent(agentId: string): Promise<{ ok: boolean; error?: string }> {
  const res = await apiFetch('/api/agent/delete', {
    method: 'POST',
    body: JSON.stringify({ agentId }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok && data.ok !== false), error: data.error };
}

// ---- Phase 6: MCP Connectors & Messaging Channels ----
export async function fetchConnectors(): Promise<Array<Record<string, unknown>>> {
  const res = await apiFetch('/api/connectors');
  if (!res.ok) return [];
  const data = (await res.json().catch(() => ({}))) as { connectors?: Array<Record<string, unknown>> };
  return Array.isArray(data.connectors) ? data.connectors : [];
}

export async function upsertConnector(cfg: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  const res = await apiFetch('/api/connectors', {
    method: 'POST',
    body: JSON.stringify(cfg),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok && data.ok !== false), error: data.error };
}

export async function removeConnector(id: string): Promise<{ ok: boolean; error?: string }> {
  const res = await apiFetch('/api/connectors/remove', {
    method: 'POST',
    body: JSON.stringify({ id }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok && data.ok !== false), error: data.error };
}

export async function fetchChannelsStatus(): Promise<Record<string, unknown>> {
  const res = await apiFetch('/api/channels/status');
  if (!res.ok) return {};
  return (await res.json().catch(() => ({}))) as Record<string, unknown>;
}

export async function connectChannel(channel: string, body: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  const res = await apiFetch(`/api/channels/${encodeURIComponent(channel)}/connect`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok && data.ok !== false), error: data.error };
}

export async function disconnectChannel(channel: string): Promise<{ ok: boolean; error?: string }> {
  const res = await apiFetch(`/api/channels/${encodeURIComponent(channel)}/disconnect`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok && data.ok !== false), error: data.error };
}

// ---- Phase 6: Cron Schedules & Night Shift ----
export async function fetchCronJobs(): Promise<{ jobs: Array<Record<string, unknown>>; armed: boolean }> {
  const res = await apiFetch('/api/cron');
  if (!res.ok) return { jobs: [], armed: false };
  const data = (await res.json().catch(() => ({}))) as {
    jobs?: Array<Record<string, unknown>>;
    armed?: boolean;
    scheduler?: { armed?: boolean };
  };
  return {
    jobs: Array.isArray(data.jobs) ? data.jobs : [],
    armed: Boolean(data.armed ?? data.scheduler?.armed),
  };
}

export async function createCronJob(spec: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  const res = await apiFetch('/api/cron', {
    method: 'POST',
    body: JSON.stringify(Object.assign({ arm: true }, spec)),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok && data.ok !== false), error: data.error };
}

export async function updateCronJob(patch: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  const res = await apiFetch('/api/cron/update', {
    method: 'POST',
    body: JSON.stringify(patch),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok && data.ok !== false), error: data.error };
}

export async function removeCronJob(id: string): Promise<{ ok: boolean; error?: string }> {
  const res = await apiFetch('/api/cron/remove', {
    method: 'POST',
    body: JSON.stringify({ id }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok && data.ok !== false), error: data.error };
}

export async function runCronJobNow(id: string): Promise<{ ok: boolean; error?: string }> {
  const res = await apiFetch('/api/cron/run', {
    method: 'POST',
    body: JSON.stringify({ id }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok && data.ok !== false), error: data.error };
}

export async function fetchNightShiftStatus(): Promise<Record<string, unknown>> {
  const res = await apiFetch('/api/nightshift/status');
  if (!res.ok) return {};
  return (await res.json().catch(() => ({}))) as Record<string, unknown>;
}

export async function triggerNightShiftBeat(): Promise<{ ok: boolean; error?: string }> {
  const res = await apiFetch('/api/nightshift/beat', { method: 'POST', body: '{}' });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok && data.ok !== false), error: data.error };
}

export async function fetchAutonomyPosture(): Promise<Record<string, unknown>> {
  const res = await apiFetch('/api/autonomy/posture');
  if (!res.ok) return {};
  return (await res.json().catch(() => ({}))) as Record<string, unknown>;
}

export async function saveAutonomyPosture(posture: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  const res = await apiFetch('/api/autonomy/posture', {
    method: 'POST',
    body: JSON.stringify({ posture }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok && data.ok !== false), error: data.error };
}

// ---- Phase 6: Task Brief Steer / Clarify Answer ----
export async function steerAgentRun(
  runId: string,
  text: string,
  noteId?: string
): Promise<boolean> {
  const res = await apiFetch('/api/run/steer', {
    method: 'POST',
    body: JSON.stringify({ runId, text, ...(noteId ? { noteId } : {}) }),
  });
  return res.ok;
}

export async function steerProjectRun(
  projectId: string,
  payload: { text: string; runId?: string; agentId?: string; noteId?: string }
): Promise<{
  ok: boolean;
  statusCode: number;
  runId?: string;
  noteId?: string;
  pending?: number;
  status?: string;
  error?: string;
}> {
  const pid = encodeURIComponent(projectId || 'default');
  const res = await apiFetch(`/api/projects/${pid}/steer`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    runId?: string;
    noteId?: string;
    pending?: number;
    status?: string;
    error?: string;
  };
  return {
    ok: Boolean(res.ok && data.ok !== false),
    statusCode: res.status,
    runId: data.runId,
    noteId: data.noteId,
    pending: data.pending,
    status: data.status,
    error: data.error,
  };
}

export async function clearFinishedSubagents(
  projectId?: string
): Promise<{ ok: boolean; cleared: number; error?: string }> {
  const res = await apiFetch('/api/subagents/clear', {
    method: 'POST',
    body: JSON.stringify(projectId ? { projectId } : {}),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    cleared?: number;
    error?: string;
  };
  return {
    ok: Boolean(res.ok && data.ok !== false),
    cleared: Number(data.cleared || 0),
    error: data.error,
  };
}

// ---- Milestone C.3: Overseer Squad & Workspace Provisioning Elicitation ----
export async function submitElicitationForm(payload: {
  formId: string;
  orchestrationPattern: 'supervisor' | 'parallel' | 'sequential';
  roomLayout: string;
  approvalMode: 'ask' | 'auto' | 'full';
  theme?: string;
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
}): Promise<{
  ok: boolean;
  formId?: string;
  projectId?: string;
  project?: Record<string, unknown>;
  orchestrationPattern?: string;
  roster?: Array<Record<string, unknown>>;
  provisioned?: Array<Record<string, unknown>>;
  layout?: Record<string, unknown>;
  error?: string;
}> {
  const res = await apiFetch('/api/elicitation/submit', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    formId?: string;
    projectId?: string;
    project?: Record<string, unknown>;
    orchestrationPattern?: string;
    roster?: Array<Record<string, unknown>>;
    provisioned?: Array<Record<string, unknown>>;
    layout?: Record<string, unknown>;
    error?: string;
  };
  return {
    ok: Boolean(res.ok && data.ok !== false),
    formId: data.formId,
    projectId: data.projectId,
    project: data.project && typeof data.project === 'object' ? data.project : undefined,
    orchestrationPattern: data.orchestrationPattern,
    roster: Array.isArray(data.roster) ? data.roster : undefined,
    provisioned: Array.isArray(data.provisioned) ? data.provisioned : undefined,
    layout: data.layout,
    error: data.error,
  };
}

// ---- Milestone E: Per-Agent Smart Token Cache ----
export async function fetchCacheStats(): Promise<{
  ok: boolean;
  global: {
    totalHits: number;
    totalMisses: number;
    hitRatePct: number;
    totalTokensSaved: number;
    totalUsdSaved: number;
    totalTimeSavedMs: number;
    totalEntries: number;
  };
  agents: Record<
    string,
    {
      hits: number;
      misses: number;
      hitRatePct: number;
      tokensSaved: number;
      usdSaved: number;
      timeSavedMs: number;
      entriesCount: number;
    }
  >;
} | null> {
  const res = await apiFetch('/api/cache/stats');
  if (!res.ok) return null;
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!data || !data.global) return null;
  return data as ReturnType<typeof fetchCacheStats> extends Promise<infer T> ? Exclude<T, null> : never;
}

export async function clearAgentCache(agentId?: string): Promise<{
  ok: boolean;
  clearedEntries?: number;
  error?: string;
}> {
  const res = await apiFetch('/api/cache/clear', {
    method: 'POST',
    body: JSON.stringify(agentId ? { agentId } : {}),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    clearedEntries?: number;
    error?: string;
  };
  return {
    ok: Boolean(res.ok && data.ok !== false),
    clearedEntries: typeof data.clearedEntries === 'number' ? data.clearedEntries : 0,
    error: data.error,
  };
}

// ---- Milestone F: Multi-Project Workspaces, Sessions & Per-Agent Context Handoffs ----
export async function fetchProjects(): Promise<Record<string, unknown> | null> {
  const res = await apiFetch('/api/projects');
  if (!res.ok) return null;
  return (await res.json().catch(() => null)) as Record<string, unknown> | null;
}

export async function createProjectApi(input: {
  name: string;
  goal?: string;
  blueprintId: string;
  theme?: string;
  provider?: string;
  model?: string;
}): Promise<Record<string, unknown>> {
  const res = await apiFetch('/api/projects', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return (await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }))) as Record<string, unknown>;
}

export async function activateProjectApi(projectId: string): Promise<Record<string, unknown>> {
  const res = await apiFetch(`/api/projects/${encodeURIComponent(projectId)}/activate`, {
    method: 'POST',
    body: '{}',
  });
  return (await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }))) as Record<string, unknown>;
}

export async function createSessionApi(projectId: string, title?: string): Promise<Record<string, unknown>> {
  const res = await apiFetch(`/api/projects/${encodeURIComponent(projectId)}/sessions`, {
    method: 'POST',
    body: JSON.stringify(title ? { title } : {}),
  });
  return (await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }))) as Record<string, unknown>;
}

export async function activateSessionApi(projectId: string, sessionId: string): Promise<Record<string, unknown>> {
  const res = await apiFetch(
    `/api/projects/${encodeURIComponent(projectId)}/sessions/${encodeURIComponent(sessionId)}/activate`,
    { method: 'POST', body: '{}' }
  );
  return (await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }))) as Record<string, unknown>;
}

export async function deleteProjectApi(projectId: string): Promise<Record<string, unknown>> {
  const res = await apiFetch(`/api/projects/${encodeURIComponent(projectId)}`, {
    method: 'DELETE',
  });
  return (await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }))) as Record<string, unknown>;
}

export async function deleteSessionApi(projectId: string, sessionId: string): Promise<Record<string, unknown>> {
  const res = await apiFetch(
    `/api/projects/${encodeURIComponent(projectId)}/sessions/${encodeURIComponent(sessionId)}`,
    { method: 'DELETE' }
  );
  return (await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }))) as Record<string, unknown>;
}

export async function fetchAgentContextPreview(agentId: string): Promise<Record<string, unknown> | null> {
  const res = await apiFetch(`/api/agents/${encodeURIComponent(agentId)}/context`);
  if (!res.ok) return null;
  return (await res.json().catch(() => null)) as Record<string, unknown> | null;
}

export async function resetAgentContextApi(
  agentId: string,
  payload: { mode: 'handoff' | 'blank' | 'preview'; handoffDirective?: string }
): Promise<Record<string, unknown>> {
  const res = await apiFetch(`/api/agents/${encodeURIComponent(agentId)}/context/reset`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return (await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }))) as Record<string, unknown>;
}

// ---- Milestone G: Built-In Screen Recorder & HD Screenshot Capture ----
export async function fetchCaptures(): Promise<{
  ok: boolean;
  folderPath: string;
  ffmpegAvailable: boolean;
  captures: Array<Record<string, unknown>>;
}> {
  const res = await apiFetch('/api/captures');
  if (!res.ok) return { ok: false, folderPath: '', ffmpegAvailable: false, captures: [] };
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    folderPath?: string;
    ffmpegAvailable?: boolean;
    captures?: Array<Record<string, unknown>>;
  };
  return {
    ok: Boolean(data.ok !== false),
    folderPath: String(data.folderPath || ''),
    ffmpegAvailable: Boolean(data.ffmpegAvailable),
    captures: Array.isArray(data.captures) ? data.captures : [],
  };
}

export async function uploadCaptureBlob(
  blob: Blob,
  meta: {
    kind: 'screenshot' | 'video';
    mode: 'workspace' | 'stage';
    filename?: string;
    durationMs?: number;
    width?: number;
    height?: number;
  }
): Promise<{
  ok: boolean;
  capture?: Record<string, unknown>;
  folderPath?: string;
  captures?: Array<Record<string, unknown>>;
  error?: string;
}> {
  const ext = meta.kind === 'video' ? '.webm' : '.png';
  const defaultFilename =
    meta.filename ||
    `cereberus-${meta.kind}-${meta.mode}-${Date.now()}${ext}`;
  const params = new URLSearchParams({
    kind: meta.kind,
    mode: meta.mode,
    durationMs: String(Math.round(meta.durationMs || 0)),
    width: String(Math.round(meta.width || 0)),
    height: String(Math.round(meta.height || 0)),
  });
  const res = await apiFetch(`/api/captures?${params.toString()}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-Filename': defaultFilename,
      'X-Capture-Kind': meta.kind,
      'X-Capture-Mode': meta.mode,
      'X-Capture-Duration-Ms': String(Math.round(meta.durationMs || 0)),
      'X-Capture-Width': String(Math.round(meta.width || 0)),
      'X-Capture-Height': String(Math.round(meta.height || 0)),
    },
    body: blob,
  });
  const data = (await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }))) as {
    ok?: boolean;
    capture?: Record<string, unknown>;
    folderPath?: string;
    captures?: Array<Record<string, unknown>>;
    error?: string;
  };
  return {
    ok: Boolean(res.ok && data.ok !== false),
    capture: data.capture,
    folderPath: data.folderPath,
    captures: Array.isArray(data.captures) ? data.captures : undefined,
    error: data.error,
  };
}

export async function uploadCaptureChunk(
  chunk: Blob | ArrayBuffer,
  meta: {
    uploadId: string;
    filename: string;
    isFinal?: boolean;
    mode: 'workspace' | 'stage';
    durationMs?: number;
    width?: number;
    height?: number;
  }
): Promise<{
  ok: boolean;
  finalized?: boolean;
  uploadId?: string;
  filename?: string;
  chunkBytes?: number;
  totalBytes?: number;
  chunks?: number;
  capture?: Record<string, unknown>;
  folderPath?: string;
  ffmpegAvailable?: boolean;
  captures?: Array<Record<string, unknown>>;
  error?: string;
}> {
  const payload = chunk instanceof ArrayBuffer ? chunk : await chunk.arrayBuffer();
  const headers: Record<string, string> = {
    'Content-Type': 'application/octet-stream',
    'X-Upload-Id': meta.uploadId,
    'X-Filename': meta.filename,
    'X-Final': meta.isFinal ? '1' : '0',
    'X-Capture-Mode': meta.mode,
    'X-Capture-Duration-Ms': String(Math.round(meta.durationMs || 0)),
    'X-Capture-Width': String(Math.round(meta.width || 0)),
    'X-Capture-Height': String(Math.round(meta.height || 0)),
  };

  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await apiFetch('/api/captures/chunk', {
        method: 'POST',
        headers,
        body: payload,
      });
      const data = (await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }))) as {
        ok?: boolean;
        finalized?: boolean;
        uploadId?: string;
        filename?: string;
        chunkBytes?: number;
        totalBytes?: number;
        chunks?: number;
        capture?: Record<string, unknown>;
        folderPath?: string;
        ffmpegAvailable?: boolean;
        captures?: Array<Record<string, unknown>>;
        error?: string;
      };
      return {
        ok: Boolean(res.ok && data.ok !== false),
        finalized: data.finalized,
        uploadId: data.uploadId,
        filename: data.filename,
        chunkBytes: data.chunkBytes,
        totalBytes: data.totalBytes,
        chunks: data.chunks,
        capture: data.capture,
        folderPath: data.folderPath,
        ffmpegAvailable: data.ffmpegAvailable,
        captures: Array.isArray(data.captures) ? data.captures : undefined,
        error: data.error,
      };
    } catch (err) {
      lastErr = err;
      if (attempt === 0) {
        await new Promise((r) => window.setTimeout(r, 250));
      }
    }
  }
  return {
    ok: false,
    error: lastErr instanceof Error ? lastErr.message : String(lastErr || 'Chunk upload failed'),
  };
}

export async function fetchCaptureObjectUrl(filename: string): Promise<string | null> {
  const res = await apiFetch(`/api/captures/${encodeURIComponent(filename)}`);
  if (!res.ok) return null;
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export async function downloadCaptureFile(filename: string): Promise<void> {
  const res = await apiFetch(`/api/captures/${encodeURIComponent(filename)}?download=1`);
  if (!res.ok) return;
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function openCapturesFolder(): Promise<{ ok: boolean; folderPath?: string; error?: string }> {
  const res = await apiFetch('/api/captures/open-folder', { method: 'POST', body: '{}' });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; folderPath?: string; error?: string };
  return { ok: Boolean(res.ok && data.ok !== false), folderPath: data.folderPath, error: data.error };
}

// ---- Milestone I: Live Agent Web Browser & Search Stream ----
export async function fetchBrowserSession(): Promise<{
  ok: boolean;
  projectId: string;
  liveCaptureEnabled: boolean;
  playwrightAvailable: boolean;
  entries: Array<Record<string, unknown>>;
}> {
  const res = await apiFetch('/api/browser/session');
  if (!res.ok) {
    return { ok: false, projectId: '', liveCaptureEnabled: false, playwrightAvailable: false, entries: [] };
  }
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    projectId?: string;
    liveCaptureEnabled?: boolean;
    playwrightAvailable?: boolean;
    entries?: Array<Record<string, unknown>>;
  };
  return {
    ok: Boolean(data.ok),
    projectId: String(data.projectId || ''),
    liveCaptureEnabled: Boolean(data.liveCaptureEnabled),
    playwrightAvailable: Boolean(data.playwrightAvailable),
    entries: Array.isArray(data.entries) ? data.entries : [],
  };
}

export async function setBrowserLiveCapture(enabled: boolean): Promise<{
  ok: boolean;
  liveCaptureEnabled: boolean;
  playwrightAvailable: boolean;
}> {
  const res = await apiFetch('/api/browser/live-capture', {
    method: 'POST',
    body: JSON.stringify({ enabled }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    liveCaptureEnabled?: boolean;
    playwrightAvailable?: boolean;
  };
  return {
    ok: Boolean(res.ok && data.ok !== false),
    liveCaptureEnabled: Boolean(data.liveCaptureEnabled),
    playwrightAvailable: Boolean(data.playwrightAvailable),
  };
}

export async function clearBrowserSession(): Promise<boolean> {
  const res = await apiFetch('/api/browser/session/clear', { method: 'POST', body: '{}' });
  return res.ok;
}

// ---- Phase 6 / Milestone G.1: Project-Scoped Outbox & Workspace Files ----
export async function fetchOutbox(): Promise<Array<Record<string, unknown>>> {
  const res = await apiFetch('/api/outbox');
  if (!res.ok) return [];
  const data = (await res.json().catch(() => ({}))) as { items?: Array<Record<string, unknown>> };
  return Array.isArray(data.items) ? data.items : [];
}

export async function fetchOutboxPreview(name: string): Promise<{ ok: boolean; content: string; ext: string; error?: string }> {
  const res = await apiFetch(`/api/outbox/${encodeURIComponent(name)}`);
  if (!res.ok) return { ok: false, content: '', ext: '', error: `HTTP ${res.status}` };
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; content?: string; ext?: string; error?: string };
  return { ok: Boolean(data.ok), content: String(data.content || ''), ext: String(data.ext || ''), error: data.error };
}

export async function downloadOutboxFile(name: string): Promise<void> {
  const res = await apiFetch(`/api/outbox/${encodeURIComponent(name)}?download=1`);
  if (!res.ok) return;
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name.split('/').pop() || name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function openProjectFolder(
  scope: 'project' | 'workspace' | 'outbox' = 'project',
  projectId?: string
): Promise<{ ok: boolean; folderPath?: string; error?: string }> {
  const res = await apiFetch('/api/projects/open-folder', {
    method: 'POST',
    body: JSON.stringify({ scope, ...(projectId ? { projectId } : {}) }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    folderPath?: string;
    error?: string;
  };
  return {
    ok: Boolean(res.ok && data.ok !== false),
    folderPath: data.folderPath,
    error: data.error,
  };
}

export async function fetchProjectFiles(): Promise<{
  ok: boolean;
  projectId: string;
  projectRoot: string;
  workspaceDir: string;
  outboxDir: string;
  files: Array<{
    name: string;
    relPath: string;
    scope: 'workspace' | 'outbox';
    ext: string;
    bytes: number;
    mtimeMs: number;
  }>;
}> {
  const res = await apiFetch('/api/files');
  if (!res.ok) {
    return { ok: false, projectId: '', projectRoot: '', workspaceDir: '', outboxDir: '', files: [] };
  }
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    projectId?: string;
    projectRoot?: string;
    workspaceDir?: string;
    outboxDir?: string;
    files?: Array<{
      name: string;
      relPath: string;
      scope: 'workspace' | 'outbox';
      ext: string;
      bytes: number;
      mtimeMs: number;
    }>;
  };
  return {
    ok: Boolean(data.ok),
    projectId: String(data.projectId || ''),
    projectRoot: String(data.projectRoot || ''),
    workspaceDir: String(data.workspaceDir || ''),
    outboxDir: String(data.outboxDir || ''),
    files: Array.isArray(data.files) ? data.files : [],
  };
}

export async function openProjectFileInTab(scope: 'workspace' | 'outbox', relPath: string): Promise<void> {
  const res = await apiFetch(`/api/files/raw?scope=${encodeURIComponent(scope)}&path=${encodeURIComponent(relPath)}`);
  if (!res.ok) return;
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener,noreferrer');
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// ---- Milestone H: Transcript Export to Project Outbox ----
export async function exportTranscriptToOutbox(payload: {
  format: 'md' | 'json';
  filename?: string;
  content: string;
}): Promise<{ ok: boolean; filename?: string; relPath?: string; folderPath?: string; bytes?: number; error?: string }> {
  const res = await apiFetch('/api/transcripts/export', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    filename?: string;
    relPath?: string;
    folderPath?: string;
    bytes?: number;
    error?: string;
  };
  return {
    ok: Boolean(res.ok && data.ok !== false),
    filename: data.filename,
    relPath: data.relPath,
    folderPath: data.folderPath,
    bytes: data.bytes,
    error: data.error,
  };
}

// ---- Phase 6: Station Voice Output (TTS) ----
export async function speakStationText(text: string): Promise<void> {
  const clean = String(text || '').trim().slice(0, 600);
  if (!clean) return;
  try {
    const res = await apiFetch('/api/tts', {
      method: 'POST',
      body: JSON.stringify({ text: clean }),
    });
    if (res.ok) {
      const ct = res.headers.get('content-type') || '';
      if (ct.startsWith('audio/')) {
        const blob = await res.blob();
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          audio.onended = () => URL.revokeObjectURL(url);
          await audio.play().catch(() => URL.revokeObjectURL(url));
          return;
        }
      }
    }
  } catch {
    // fall through to browser speechSynthesis
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(clean);
      utt.rate = 1.02;
      window.speechSynthesis.speak(utt);
    } catch {
      // ignore
    }
  }
}
