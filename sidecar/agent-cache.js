/* sidecar/agent-cache.js — Persistent per-agent smart response & read-tool cache
 * with automatic workspace file-fingerprint invalidation and cumulative savings telemetry.
 *
 * Persisted to <workspaces>/.cerberus/agent-cache.json.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const SCHEMA_VERSION = 'cerberus-agent-cache/v1';
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_ENTRIES_PER_AGENT = 100;

function sha256Short(input) {
  return crypto.createHash('sha256').update(String(input || '')).digest('hex').slice(0, 16);
}

function normalizePrompt(prompt, mode) {
  const raw = String(prompt || '').trim();
  if (mode === 'strict') return raw;
  return raw
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[.?!]+$/, '')
    .trim();
}

function estimateTokens(text) {
  const len = String(text || '').length;
  return len > 0 ? Math.max(1, Math.ceil(len / 4)) : 0;
}

function computeFileFingerprint(touchedFiles, workspacesRoot) {
  const unique = [...new Set((Array.isArray(touchedFiles) ? touchedFiles : []).map((p) => String(p || '').trim()).filter(Boolean))].sort();
  if (!unique.length) return 'no-files';
  const parts = [];
  for (const relOrAbs of unique) {
    const abs = path.isAbsolute(relOrAbs)
      ? relOrAbs
      : path.resolve(workspacesRoot || process.cwd(), relOrAbs);
    try {
      const st = fs.statSync(abs);
      parts.push(`${relOrAbs}:${st.size}:${Math.floor(st.mtimeMs)}`);
    } catch (_) {
      parts.push(`${relOrAbs}:MISSING`);
    }
  }
  return sha256Short(parts.join('|'));
}

function extractFilePathsFromArgs(toolName, argsSummary) {
  const n = String(toolName || '').toLowerCase();
  if (!/^(fs|file|notebook|erp)[._]|read|write|edit|list|glob|grep/.test(n)) return [];
  const raw = String(argsSummary || '').trim();
  if (!raw) return [];
  const found = [];
  if (raw.startsWith('{')) {
    try {
      const obj = JSON.parse(raw);
      for (const k of ['path', 'file', 'filePath', 'filename', 'target', 'dir', 'directory']) {
        if (typeof obj[k] === 'string' && obj[k].trim()) found.push(obj[k].trim());
      }
      if (Array.isArray(obj.paths)) {
        for (const p of obj.paths) if (typeof p === 'string' && p.trim()) found.push(p.trim());
      }
    } catch (_) {}
  } else {
    const m = raw.match(/(?:path|file|filePath)\s*[:=]\s*["']?([^\s"',}]+)/i);
    if (m && m[1]) found.push(m[1]);
    else if (/^[A-Za-z0-9_./\\-]+\.[A-Za-z0-9]{1,8}$/.test(raw)) found.push(raw);
  }
  return found;
}

function makeEmptyStore() {
  return {
    schema: SCHEMA_VERSION,
    stats: {
      totalHits: 0,
      totalMisses: 0,
      totalTokensSaved: 0,
      totalUsdSaved: 0,
      totalTimeSavedMs: 0,
    },
    agents: {},
  };
}

function makeAgentCache(opts) {
  const workspaces = String((opts && opts.workspaces) || process.cwd());
  const cacheFile = (opts && opts.cacheFile)
    ? String(opts.cacheFile)
    : path.join(workspaces, '.cerberus', 'agent-cache.json');
  const cacheDir = path.dirname(cacheFile);

  let data = makeEmptyStore();

  function load() {
    try {
      if (fs.existsSync(cacheFile)) {
        const parsed = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
        if (parsed && typeof parsed === 'object') {
          data = Object.assign(makeEmptyStore(), parsed);
          data.stats = Object.assign(makeEmptyStore().stats, parsed.stats || {});
          data.agents = parsed.agents && typeof parsed.agents === 'object' ? parsed.agents : {};
        }
      }
    } catch (_) {
      data = makeEmptyStore();
    }
  }

  function save() {
    try {
      fs.mkdirSync(cacheDir, { recursive: true });
      const tmp = cacheFile + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
      try {
        fs.renameSync(tmp, cacheFile);
      } catch (_) {
        fs.writeFileSync(cacheFile, JSON.stringify(data, null, 2) + '\n', 'utf8');
        try { fs.unlinkSync(tmp); } catch (_2) {}
      }
    } catch (_) {
      // non-fatal persistence failure
    }
  }

  function ensureAgent(agentId) {
    const id = String(agentId || 'agent');
    if (!data.agents[id] || typeof data.agents[id] !== 'object') {
      data.agents[id] = {
        hits: 0,
        misses: 0,
        tokensSaved: 0,
        usdSaved: 0,
        timeSavedMs: 0,
        entries: {},
      };
    }
    const bucket = data.agents[id];
    if (!bucket.entries || typeof bucket.entries !== 'object') bucket.entries = {};
    return bucket;
  }

  function buildKey({ agentId, model, system, prompt, cacheMode }) {
    const mode = cacheMode === 'strict' ? 'strict' : 'exact_and_normalized';
    const personaHash = sha256Short(system || '');
    const normPrompt = normalizePrompt(prompt, mode);
    const key = sha256Short(`${agentId}|${model || ''}|${personaHash}|${mode}|${normPrompt}`);
    return { key, personaHash, normPrompt, mode };
  }

  function lookup({ agentId, model, system, prompt, cacheMode, cacheTtlMs }) {
    const bucket = ensureAgent(agentId);
    const { key } = buildKey({ agentId, model, system, prompt, cacheMode });
    const entry = bucket.entries[key];
    if (!entry) return { hit: false, reason: 'miss' };

    const ttl = Number.isFinite(Number(cacheTtlMs)) ? Number(cacheTtlMs) : DEFAULT_TTL_MS;
    if (ttl > 0 && Date.now() - Number(entry.createdAt || 0) > ttl) {
      delete bucket.entries[key];
      save();
      return { hit: false, reason: 'expired' };
    }

    // Live workspace file-fingerprint invalidation
    const currentFp = computeFileFingerprint(entry.touchedFiles || [], workspaces);
    if (currentFp !== String(entry.fileFingerprint || 'no-files')) {
      delete bucket.entries[key];
      save();
      return { hit: false, reason: 'file_changed' };
    }

    const tokensSaved = Math.max(
      1,
      Number(entry.promptTokens || 0) + Number(entry.completionTokens || 0) ||
        estimateTokens(prompt) + estimateTokens(entry.response)
    );
    const usdSaved = Number(entry.costUsd || 0);
    const timeSavedMs = Math.max(0, Number(entry.latencyMs || 0));

    entry.hitCount = Number(entry.hitCount || 0) + 1;
    entry.lastHitAt = Date.now();

    bucket.hits = Number(bucket.hits || 0) + 1;
    bucket.tokensSaved = Number(bucket.tokensSaved || 0) + tokensSaved;
    bucket.usdSaved = Number((Number(bucket.usdSaved || 0) + usdSaved).toFixed(6));
    bucket.timeSavedMs = Number(bucket.timeSavedMs || 0) + timeSavedMs;

    data.stats.totalHits = Number(data.stats.totalHits || 0) + 1;
    data.stats.totalTokensSaved = Number(data.stats.totalTokensSaved || 0) + tokensSaved;
    data.stats.totalUsdSaved = Number((Number(data.stats.totalUsdSaved || 0) + usdSaved).toFixed(6));
    data.stats.totalTimeSavedMs = Number(data.stats.totalTimeSavedMs || 0) + timeSavedMs;

    save();

    return {
      hit: true,
      entry,
      tokensSaved,
      usdSaved,
      timeSavedMs,
      hitCount: entry.hitCount,
      cacheKey: key,
    };
  }

  function recordMiss(agentId) {
    const bucket = ensureAgent(agentId);
    bucket.misses = Number(bucket.misses || 0) + 1;
    data.stats.totalMisses = Number(data.stats.totalMisses || 0) + 1;
    save();
  }

  function store({
    agentId,
    model,
    system,
    prompt,
    cacheMode,
    response,
    touchedFiles,
    promptTokens,
    completionTokens,
    costUsd,
    latencyMs,
  }) {
    const cleanResp = String(response || '').trim();
    if (!cleanResp) return null;
    const bucket = ensureAgent(agentId);
    const { key, personaHash, normPrompt } = buildKey({ agentId, model, system, prompt, cacheMode });
    const uniqueFiles = [...new Set((Array.isArray(touchedFiles) ? touchedFiles : []).map((f) => String(f || '').trim()).filter(Boolean))];
    const fileFingerprint = computeFileFingerprint(uniqueFiles, workspaces);

    const pTok = Number(promptTokens || 0) || estimateTokens((system || '') + '\n' + (prompt || ''));
    const cTok = Number(completionTokens || 0) || estimateTokens(cleanResp);
    const usd = Number.isFinite(Number(costUsd)) ? Math.max(0, Number(costUsd)) : 0;
    const lat = Number.isFinite(Number(latencyMs)) ? Math.max(1, Math.round(Number(latencyMs))) : 1;

    bucket.entries[key] = {
      key,
      agentId: String(agentId || 'agent'),
      model: String(model || ''),
      personaHash,
      normalizedPrompt: normPrompt.slice(0, 300),
      response: cleanResp,
      touchedFiles: uniqueFiles,
      fileFingerprint,
      promptTokens: pTok,
      completionTokens: cTok,
      costUsd: usd,
      latencyMs: lat,
      hitCount: 0,
      createdAt: Date.now(),
      lastHitAt: 0,
    };

    // Prune oldest entries if exceeding cap
    const keys = Object.keys(bucket.entries);
    if (keys.length > MAX_ENTRIES_PER_AGENT) {
      keys
        .sort((a, b) => Number(bucket.entries[a].createdAt || 0) - Number(bucket.entries[b].createdAt || 0))
        .slice(0, keys.length - MAX_ENTRIES_PER_AGENT)
        .forEach((k) => { delete bucket.entries[k]; });
    }

    save();
    return bucket.entries[key];
  }

  function clear(agentId) {
    let clearedEntries = 0;
    if (agentId) {
      const id = String(agentId);
      const bucket = data.agents[id];
      if (bucket && bucket.entries) {
        clearedEntries = Object.keys(bucket.entries).length;
        bucket.entries = {};
      }
    } else {
      for (const id of Object.keys(data.agents)) {
        const bucket = data.agents[id];
        if (bucket && bucket.entries) {
          clearedEntries += Object.keys(bucket.entries).length;
          bucket.entries = {};
        }
      }
    }
    save();
    return { ok: true, agentId: agentId || '*', clearedEntries };
  }

  function getStats() {
    let totalEntries = 0;
    const agents = {};
    for (const [id, b] of Object.entries(data.agents)) {
      const entriesCount = b && b.entries ? Object.keys(b.entries).length : 0;
      totalEntries += entriesCount;
      const hits = Number((b && b.hits) || 0);
      const misses = Number((b && b.misses) || 0);
      const denom = hits + misses;
      agents[id] = {
        hits,
        misses,
        hitRatePct: denom > 0 ? Number(((hits / denom) * 100).toFixed(1)) : 0,
        tokensSaved: Number((b && b.tokensSaved) || 0),
        usdSaved: Number((b && b.usdSaved) || 0),
        timeSavedMs: Number((b && b.timeSavedMs) || 0),
        entriesCount,
      };
    }
    const totalHits = Number(data.stats.totalHits || 0);
    const totalMisses = Number(data.stats.totalMisses || 0);
    const totalDenom = totalHits + totalMisses;
    return {
      ok: true,
      global: {
        totalHits,
        totalMisses,
        hitRatePct: totalDenom > 0 ? Number(((totalHits / totalDenom) * 100).toFixed(1)) : 0,
        totalTokensSaved: Number(data.stats.totalTokensSaved || 0),
        totalUsdSaved: Number(data.stats.totalUsdSaved || 0),
        totalTimeSavedMs: Number(data.stats.totalTimeSavedMs || 0),
        totalEntries,
      },
      agents,
    };
  }

  load();

  return {
    cacheFile,
    lookup,
    recordMiss,
    store,
    clear,
    getStats,
    extractFilePathsFromArgs,
  };
}

module.exports = {
  makeAgentCache,
  DEFAULT_TTL_MS,
  normalizePrompt,
  computeFileFingerprint,
  extractFilePathsFromArgs,
};
