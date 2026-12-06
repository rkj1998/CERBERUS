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
