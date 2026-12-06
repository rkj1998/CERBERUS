/* sidecar/audit-export.js — Signed Enterprise Compliance Export (JSON & CSV).
   Builds a canonical compliance bundle of recorded runs, tool invocations, human approval decisions,
   and USD spend, accompanied by a deterministic SHA-256 integrity digest. */
'use strict';

const crypto = require('node:crypto');

function csvEscape(v) {
  const s = String(v == null ? '' : v);
  if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function normalizeRun(r) {
  const row = r || {};
  const toolCalls = Array.isArray(row.toolCalls) ? row.toolCalls : [];
  const approvals = Array.isArray(row.approvals) ? row.approvals : [];
  const startedAt = Number(row.startedAt || row.ts || 0) || 0;
  const endedAt = Number(row.endedAt || 0) || 0;
  const durationMs = Number(row.durationMs != null ? row.durationMs : (endedAt && startedAt ? Math.max(0, endedAt - startedAt) : 0));
  return {
    runId: String(row.runId || row.id || ''),
    agentId: String(row.agentId || 'agent'),
    model: String(row.model || ''),
    trigger: String(row.trigger || 'directive'),
    outcome: String(row.outcome || row.reason || 'done'),
    failureCode: String(row.failureCode || ''),
    turns: Number(row.turns || 0),
    usd: Number(row.usd || 0),
    tokensIn: Number(row.tokensIn || 0),
    tokensOut: Number(row.tokensOut || 0),
    startedAt,
    endedAt,
    durationMs,
    prompt: String(row.prompt || row.directive || '').slice(0, 500),
    toolCalls: toolCalls.map((t) => ({
      callId: String((t && t.callId) || ''),
      name: String((t && t.name) || ''),
      ok: Boolean(t && t.ok !== false),
      ms: Number((t && t.ms) || 0),
      argsSummary: String((t && t.argsSummary) || '').slice(0, 240),
    })),
    approvals: approvals.map((a) => ({
      promptId: String((a && a.promptId) || ''),
      tool: String((a && a.tool) || ''),
      decision: String((a && a.decision) || ''),
    })),
  };
}

function buildComplianceExport(opts) {
  const o = opts || {};
  const generatedAt = o.generatedAt || new Date().toISOString();
  const runs = (Array.isArray(o.runs) ? o.runs : []).map(normalizeRun);
  const totalUsd = Number(runs.reduce((s, r) => s + (r.usd || 0), 0).toFixed(6));
  const totalToolCalls = runs.reduce((s, r) => s + r.toolCalls.length, 0);
  const totalApprovals = runs.reduce((s, r) => s + r.approvals.length, 0);

  const payload = {
    schema: 'cerberus-compliance-export/v1',
    generatedAt,
    station: {
      product: 'Cerberus',
      version: String(o.version || '0.15.5'),
    },
    summary: {
      runCount: runs.length,
      totalToolCalls,
      totalApprovals,
      totalUsd,
    },
    runs,
  };

  const canonical = JSON.stringify(payload);
  const digest = crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');

  return {
    digest,
    json: JSON.stringify(
      Object.assign({}, payload, {
        integrity: {
          algorithm: 'sha256',
          digest,
          canonicalBytes: Buffer.byteLength(canonical, 'utf8'),
        },
      }),
      null,
      2
    ),
    csv: buildCsv(runs, digest, generatedAt),
  };
}

function buildCsv(runs, digest, generatedAt) {
  const header = [
    'run_id',
    'agent_id',
    'model',
    'trigger',
    'outcome',
    'failure_code',
    'turns',
    'usd',
    'tokens_in',
    'tokens_out',
    'started_at',
    'duration_ms',
    'tool_calls',
    'approvals',
    'prompt',
  ];
  const lines = [
    `# cerberus-compliance-export/v1 generated_at=${generatedAt} sha256=${digest}`,
    header.join(','),
  ];
  for (const r of runs) {
    const toolsStr = r.toolCalls.map((t) => `${t.name}(${t.ok ? 'ok' : 'err'}:${t.ms}ms)`).join('; ');
    const apprStr = r.approvals.map((a) => `${a.tool}=${a.decision}`).join('; ');
    lines.push(
      [
        r.runId,
        r.agentId,
        r.model,
        r.trigger,
        r.outcome,
        r.failureCode,
        r.turns,
        r.usd.toFixed(6),
        r.tokensIn,
        r.tokensOut,
        r.startedAt ? new Date(r.startedAt).toISOString() : '',
        r.durationMs,
        toolsStr,
        apprStr,
        r.prompt,
      ]
        .map(csvEscape)
        .join(',')
    );
  }
  return lines.join('\n') + '\n';
}

module.exports = { buildComplianceExport };
