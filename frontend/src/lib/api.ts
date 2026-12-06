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
    signal?: AbortSignal;
  },
  onEvent: (ev: NdjsonEvent) => void
): Promise<void> {
  const body = {
    agentId: params.agentId || 'agent',
    messages: [{ role: 'user', content: params.prompt }],
    ...(params.model ? { model: params.model } : {}),
    ...(params.provider ? { provider: params.provider } : {}),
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
}> {
  const res = await apiFetch('/api/providers');
  if (!res.ok) throw new Error(`Providers HTTP ${res.status}`);
  const data = (await res.json()) as {
    providers?: Array<Record<string, unknown>>;
    keychainMode?: boolean;
  };
  return {
    providers: Array.isArray(data.providers) ? data.providers : [],
    keychainMode: Boolean(data.keychainMode),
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
  baseUrl?: string
): Promise<{ ok: boolean; error?: string }> {
  const res = await apiFetch('/api/providers/engine-key', {
    method: 'POST',
    body: JSON.stringify({ provider, key, ...(baseUrl ? { baseUrl } : {}) }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  return { ok: Boolean(res.ok && data.ok !== false), error: data.error };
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
