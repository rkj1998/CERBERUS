/* sidecar/provider-catalog.js — Live Provider Model Catalog fetcher, normalizer, and 5-minute TTL cache.
   Supports OpenRouter, Ollama (local loopback), Google Gemini, OpenAI, and Anthropic. */
'use strict';

const crypto = require('node:crypto');

const CACHE_TTL_MS = 5 * 60 * 1000;
const FETCH_TIMEOUT_MS = 12000;

const CURATED_FALLBACKS = Object.freeze({
  openrouter: [
    {
      id: 'google/gemini-4-hydrogen',
      name: 'Google: Gemini 4 Hydrogen',
      provider: 'openrouter',
      context_length: 1048576,
      pricing: { promptPer1M: 0.3, completionPer1M: 2.5 },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: true,
      tags: ['flagship', 'tools', 'reasoning'],
    },
    {
      id: 'anthropic/claude-sonnet-4',
      name: 'Anthropic: Claude Sonnet 4',
      provider: 'openrouter',
      context_length: 200000,
      pricing: { promptPer1M: 3, completionPer1M: 15 },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: true,
      tags: ['tools', 'reasoning'],
    },
    {
      id: 'openai/gpt-4.1',
      name: 'OpenAI: GPT-4.1',
      provider: 'openrouter',
      context_length: 1047576,
      pricing: { promptPer1M: 2, completionPer1M: 8 },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: false,
      tags: ['tools'],
    },
    {
      id: 'deepseek/deepseek-r1',
      name: 'DeepSeek: R1',
      provider: 'openrouter',
      context_length: 163840,
      pricing: { promptPer1M: 0.55, completionPer1M: 2.19 },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: true,
      tags: ['reasoning', 'tools'],
    },
  ],
  vertex: [
    {
      id: 'gemini-helium',
      name: 'Gemini Helium (Vertex AI)',
      provider: 'vertex',
      context_length: 1048576,
      pricing: { promptPer1M: 0.30, completionPer1M: 1.20 },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: true,
      tags: ['flagship', 'tools', 'reasoning', 'vertex'],
    },
    {
      id: 'gemini-4-neon',
      name: 'Gemini 4 Neon (Vertex AI)',
      provider: 'vertex',
      context_length: 1048576,
      pricing: { promptPer1M: 0.15, completionPer1M: 0.60 },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: true,
      tags: ['flagship', 'tools', 'reasoning', 'vertex'],
    },
    {
      id: 'gemini-4-hydrogen',
      name: 'Gemini 4 Hydrogen (Vertex AI)',
      provider: 'vertex',
      context_length: 1048576,
      pricing: { promptPer1M: 1.25, completionPer1M: 5.00 },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: true,
      tags: ['flagship', 'tools', 'reasoning', 'vertex'],
    },
    {
      id: 'gemini-4-carbon',
      name: 'Gemini 4 Carbon (Vertex AI)',
      provider: 'vertex',
      context_length: 1048576,
      pricing: { promptPer1M: 2.50, completionPer1M: 10.00 },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: true,
      tags: ['flagship', 'tools', 'reasoning', 'vertex'],
    },
  ],
  google: [
    {
      id: 'gemini-4-neon',
      name: 'Gemini 4 Neon',
      provider: 'google',
      context_length: 1048576,
      pricing: { promptPer1M: null, completionPer1M: null },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: true,
      tags: ['flagship', 'tools', 'reasoning'],
    },
    {
      id: 'gemini-helium',
      name: 'Gemini Helium',
      provider: 'google',
      context_length: 1048576,
      pricing: { promptPer1M: null, completionPer1M: null },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: true,
      tags: ['flagship', 'tools', 'reasoning'],
    },
    {
      id: 'gemini-4-hydrogen',
      name: 'Gemini 4 Hydrogen',
      provider: 'google',
      context_length: 1048576,
      pricing: { promptPer1M: null, completionPer1M: null },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: true,
      tags: ['flagship', 'tools', 'reasoning'],
    },
    {
      id: 'gemini-2.5-pro',
      name: 'Gemini 2.5 Pro',
      provider: 'google',
      context_length: 1048576,
      pricing: { promptPer1M: null, completionPer1M: null },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: true,
      tags: ['tools', 'reasoning'],
    },
    {
      id: 'gemini-2.5-flash',
      name: 'Gemini 2.5 Flash',
      provider: 'google',
      context_length: 1048576,
      pricing: { promptPer1M: null, completionPer1M: null },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: true,
      tags: ['fast', 'tools', 'reasoning'],
    },
    {
      id: 'gemini-2.0-flash',
      name: 'Gemini 2.0 Flash',
      provider: 'google',
      context_length: 1048576,
      pricing: { promptPer1M: null, completionPer1M: null },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: false,
      tags: ['fast', 'tools'],
    },
  ],
  openai: [
    {
      id: 'gpt-4.1',
      name: 'GPT-4.1',
      provider: 'openai',
      context_length: 1047576,
      pricing: { promptPer1M: 2, completionPer1M: 8 },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: false,
      tags: ['flagship', 'tools'],
    },
    {
      id: 'o3',
      name: 'o3',
      provider: 'openai',
      context_length: 200000,
      pricing: { promptPer1M: 2, completionPer1M: 8 },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: true,
      tags: ['reasoning', 'tools'],
    },
    {
      id: 'o4-mini',
      name: 'o4-mini',
      provider: 'openai',
      context_length: 200000,
      pricing: { promptPer1M: 1.1, completionPer1M: 4.4 },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: true,
      tags: ['reasoning', 'fast', 'tools'],
    },
    {
      id: 'gpt-4o',
      name: 'GPT-4o',
      provider: 'openai',
      context_length: 128000,
      pricing: { promptPer1M: 2.5, completionPer1M: 10 },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: false,
      tags: ['tools'],
    },
  ],
  anthropic: [
    {
      id: 'claude-sonnet-4-20250514',
      name: 'Claude Sonnet 4',
      provider: 'anthropic',
      context_length: 200000,
      pricing: { promptPer1M: 3, completionPer1M: 15 },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: true,
      tags: ['flagship', 'tools', 'reasoning'],
    },
    {
      id: 'claude-opus-4-20250514',
      name: 'Claude Opus 4',
      provider: 'anthropic',
      context_length: 200000,
      pricing: { promptPer1M: 15, completionPer1M: 75 },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: true,
      tags: ['flagship', 'tools', 'reasoning'],
    },
    {
      id: 'claude-3-7-sonnet-20250219',
      name: 'Claude 3.7 Sonnet',
      provider: 'anthropic',
      context_length: 200000,
      pricing: { promptPer1M: 3, completionPer1M: 15 },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: true,
      tags: ['tools', 'reasoning'],
    },
    {
      id: 'claude-3-5-haiku-20241022',
      name: 'Claude 3.5 Haiku',
      provider: 'anthropic',
      context_length: 200000,
      pricing: { promptPer1M: 0.8, completionPer1M: 4 },
      free: false,
      local: false,
      supportsTools: true,
      supportsReasoning: false,
      tags: ['fast', 'tools'],
    },
  ],
  ollama: [],
});

function canonicalCatalogProvider(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'gemini' || s === 'google') return 'google';
  if (s === 'vertex' || s === 'vertexai' || s === 'vertex-ai' || s === 'google-vertex') return 'vertex';
  if (s === 'openrouter' || s === 'ollama' || s === 'openai' || s === 'anthropic') return s;
  return '';
}

function roundPrice(perTokenStr) {
  if (perTokenStr == null || perTokenStr === '') return null;
  const n = Number(perTokenStr);
  if (!Number.isFinite(n) || n < 0) return null;
  const per1M = n * 1_000_000;
  return per1M === 0 ? 0 : Math.round(per1M * 1000) / 1000;
}

function fetchWithTimeout(fetchImpl, url, init) {
  const opts = Object.assign({}, init);
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' && !opts.signal) {
    opts.signal = AbortSignal.timeout(FETCH_TIMEOUT_MS);
  }
  return fetchImpl(url, opts);
}

function normalizeOpenRouter(data) {
  const rows = Array.isArray(data && data.data) ? data.data : (Array.isArray(data) ? data : []);
  const models = [];
  for (const m of rows) {
    if (!m || !m.id) continue;
    const id = String(m.id);
    const params = Array.isArray(m.supported_parameters) ? m.supported_parameters.map(String) : [];
    const promptPer1M = roundPrice(m.pricing && m.pricing.prompt);
    const completionPer1M = roundPrice(m.pricing && m.pricing.completion);
    const isFree =
      id.endsWith(':free') ||
      (promptPer1M === 0 && (completionPer1M === 0 || completionPer1M === null));
    const supportsTools = params.includes('tools');
    const supportsReasoning = params.includes('reasoning') || params.includes('include_reasoning');
    const tags = [];
    if (isFree) tags.push('free');
    if (supportsTools) tags.push('tools');
    if (supportsReasoning) tags.push('reasoning');
    models.push({
      id,
      name: String(m.name || id),
      provider: 'openrouter',
      context_length: Number.isFinite(Number(m.context_length)) ? Number(m.context_length) : null,
      pricing: { promptPer1M, completionPer1M },
      free: isFree,
      local: false,
      supportsTools,
      supportsReasoning,
      tags,
      _created: Number(m.created || 0),
    });
  }
  // Keep newest/flagship near top while preserving full catalog
  const flagshipRx = /^(google\/gemini-(?:4|3|2\.5)|anthropic\/claude-(?:sonnet-4|opus-4|3\.7)|openai\/(?:gpt-5|gpt-4\.1|o4|o3)|deepseek\/deepseek-r1)/i;
  models.sort((a, b) => {
    const af = flagshipRx.test(a.id) ? 1 : 0;
    const bf = flagshipRx.test(b.id) ? 1 : 0;
    if (af !== bf) return bf - af;
    if (a._created !== b._created) return b._created - a._created;
    return a.id.localeCompare(b.id);
  });
  return models.map(({ _created, ...rest }) => rest);
}

function normalizeOllama(data) {
  const rows = Array.isArray(data && data.models) ? data.models : [];
  return rows
    .filter((m) => m && (m.name || m.model))
    .map((m) => {
      const id = String(m.name || m.model);
      const details = (m.details && typeof m.details === 'object') ? m.details : {};
      const paramSize = details.parameter_size ? String(details.parameter_size) : undefined;
      const quant = details.quantization_level ? String(details.quantization_level) : undefined;
      const lower = id.toLowerCase();
      const supportsReasoning = /(r1|qwq|thinking|deepseek-r1|gpt-oss|o1|o3)/i.test(lower);
      const supportsTools = /(qwen|llama3|llama-3|mistral|mixtral|gemma|deepseek|command-r|devstral|granite|gpt-oss|phi4)/i.test(lower);
      const tags = ['local'];
      if (paramSize) tags.push(paramSize);
      if (quant) tags.push(quant);
      if (supportsTools) tags.push('tools');
      if (supportsReasoning) tags.push('reasoning');
      return {
        id,
        name: id,
        provider: 'ollama',
        context_length: null,
        pricing: { promptPer1M: 0, completionPer1M: 0 },
        free: true,
        local: true,
        supportsTools,
        supportsReasoning,
        parameterSize: paramSize,
        quantization: quant,
        sizeBytes: Number.isFinite(Number(m.size)) ? Number(m.size) : undefined,
        tags,
      };
    });
}

function normalizeGoogle(data) {
  const rows = Array.isArray(data && data.models) ? data.models : [];
  const models = [];
  for (const m of rows) {
    if (!m || !m.name) continue;
    const methods = Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
    if (!methods.includes('generateContent')) continue;
    const id = String(m.name).replace(/^models\//, '');
    const lower = id.toLowerCase();
    const supportsReasoning = /(thinking|gemini-2\.5|gemini-3|gemini-4)/i.test(lower);
    const supportsTools = !/(embedding|aqa|imagen|veo)/i.test(lower);
    const tags = [];
    if (supportsTools) tags.push('tools');
    if (supportsReasoning) tags.push('reasoning');
    models.push({
      id,
      name: String(m.displayName || id),
      provider: 'google',
      context_length: Number.isFinite(Number(m.inputTokenLimit)) ? Number(m.inputTokenLimit) : null,
      pricing: { promptPer1M: null, completionPer1M: null },
      free: false,
      local: false,
      supportsTools,
      supportsReasoning,
      tags,
    });
  }
  models.sort((a, b) => {
    const score = (id) => {
      if (/gemini-4/i.test(id)) return 60;
      if (/gemini-3/i.test(id)) return 50;
      if (/gemini-2\.5-pro/i.test(id)) return 45;
      if (/gemini-2\.5-flash/i.test(id)) return 40;
      if (/gemini-2\.0/i.test(id)) return 30;
      if (/gemini-1\.5/i.test(id)) return 20;
      return 10;
    };
    const diff = score(b.id) - score(a.id);
    return diff !== 0 ? diff : a.id.localeCompare(b.id);
  });
  return models;
}

function normalizeOpenAI(data) {
  const rows = Array.isArray(data && data.data) ? data.data : [];
  const keepRx = /^(gpt-|o1|o3|o4|chatgpt-)/i;
  const excludeRx = /(audio|realtime|transcribe|tts|whisper|embedding|moderation|instruct|image|dall-e|search-preview)/i;
  const models = [];
  for (const m of rows) {
    if (!m || !m.id) continue;
    const id = String(m.id);
    if (!keepRx.test(id) || excludeRx.test(id)) continue;
    const supportsReasoning = /^(o1|o3|o4|gpt-5)/i.test(id);
    const supportsTools = !/^o1-mini|^o1-preview/i.test(id);
    const tags = [];
    if (supportsTools) tags.push('tools');
    if (supportsReasoning) tags.push('reasoning');
    models.push({
      id,
      name: id,
      provider: 'openai',
      context_length: /^gpt-4\.1/i.test(id) ? 1047576 : /^(o3|o4|gpt-5)/i.test(id) ? 200000 : 128000,
      pricing: { promptPer1M: null, completionPer1M: null },
      free: false,
      local: false,
      supportsTools,
      supportsReasoning,
      tags,
      _created: Number(m.created || 0),
    });
  }
  const rank = (id) => {
    if (/^gpt-5/i.test(id)) return 70;
    if (/^o4/i.test(id)) return 60;
    if (/^o3/i.test(id)) return 55;
    if (/^gpt-4\.1/i.test(id)) return 50;
    if (/^gpt-4o/i.test(id)) return 40;
    if (/^o1/i.test(id)) return 30;
    if (/^chatgpt-/i.test(id)) return 25;
    return 10;
  };
  models.sort((a, b) => {
    const rd = rank(b.id) - rank(a.id);
    if (rd !== 0) return rd;
    if (a._created !== b._created) return b._created - a._created;
    return a.id.localeCompare(b.id);
  });
  return models.map(({ _created, ...rest }) => rest);
}

function normalizeAnthropic(data) {
  const rows = Array.isArray(data && data.data) ? data.data : [];
  return rows
    .filter((m) => m && m.id)
    .map((m) => {
      const id = String(m.id);
      const supportsReasoning = /(claude-(?:opus-4|sonnet-4|haiku-4|3-7|3\.7)|claude-4)/i.test(id);
      const supportsTools = true;
      const tags = ['tools'];
      if (supportsReasoning) tags.push('reasoning');
      return {
        id,
        name: String(m.display_name || id),
        provider: 'anthropic',
        context_length: Number.isFinite(Number(m.max_input_tokens)) ? Number(m.max_input_tokens) : 200000,
        pricing: { promptPer1M: null, completionPer1M: null },
        free: false,
        local: false,
        supportsTools,
        supportsReasoning,
        tags,
      };
    });
}

function makeProviderCatalog(deps) {
  const d = deps || {};
  const fetchImpl = d.fetch || (typeof fetch !== 'undefined' ? fetch : null);
  const nowFn = typeof d.now === 'function' ? d.now : () => Date.now();
  const cache = new Map();

  function keyFingerprint(key) {
    if (!key) return 'nokey';
    return crypto.createHash('sha256').update(String(key)).digest('hex').slice(0, 12);
  }

  async function fetchLiveModels(opts) {
    const provider = canonicalCatalogProvider(opts && opts.provider);
    if (!provider) {
      return { ok: false, provider: String((opts && opts.provider) || ''), models: [], error: 'unsupported provider' };
    }
    const apiKey = String((opts && opts.apiKey) || '').trim();
    const rawBase = String((opts && opts.baseUrl) || '').trim();
    const refresh = !!(opts && opts.refresh);
    const cacheKey = `${provider}:${keyFingerprint(apiKey)}:${rawBase}`;
    const cached = cache.get(cacheKey);
    if (!refresh && cached && (nowFn() - cached.ts) < CACHE_TTL_MS) {
      return Object.assign({}, cached.value, { cached: true });
    }

    if (!fetchImpl) {
      return {
        ok: true,
        provider,
        models: CURATED_FALLBACKS[provider] || [],
        fallback: true,
        error: 'fetch unavailable',
      };
    }

    try {
      let result;
      if (provider === 'openrouter') {
        const base = (rawBase || 'https://openrouter.ai/api/v1').replace(/\/+$/, '');
        const headers = { Accept: 'application/json' };
        if (apiKey) headers.Authorization = 'Bearer ' + apiKey;
        const resp = await fetchWithTimeout(fetchImpl, base + '/models', { headers });
        if (!resp.ok) throw new Error('OpenRouter HTTP ' + resp.status);
        const data = await resp.json();
        const models = normalizeOpenRouter(data);
        result = { ok: true, provider, models, live: true, cached: false, ...(apiKey ? {} : { requiresKey: false }) };
      } else if (provider === 'ollama') {
        const base = (rawBase || 'http://127.0.0.1:11434').replace(/\/v1\/?$/, '').replace(/\/+$/, '');
        const resp = await fetchWithTimeout(fetchImpl, base + '/api/tags', { headers: { Accept: 'application/json' } });
        if (!resp.ok) throw new Error('Ollama HTTP ' + resp.status);
        const data = await resp.json();
        const models = normalizeOllama(data);
        result = { ok: true, provider, models, live: true, cached: false, baseUrl: base };
      } else if (provider === 'google') {
        if (!apiKey) {
          return { ok: true, provider, requiresKey: true, models: CURATED_FALLBACKS.google.slice(), live: false, cached: false };
        }
        const url = 'https://generativelanguage.googleapis.com/v1beta/models?key=' + encodeURIComponent(apiKey);
        const resp = await fetchWithTimeout(fetchImpl, url, { headers: { Accept: 'application/json' } });
        if (!resp.ok) throw new Error('Google Gemini HTTP ' + resp.status);
        const data = await resp.json();
        const liveModels = normalizeGoogle(data);
        const seen = new Set(liveModels.map((m) => m.id));
        const merged = liveModels.slice();
        for (const fallbackModel of CURATED_FALLBACKS.google) {
          if (!seen.has(fallbackModel.id)) {
            seen.add(fallbackModel.id);
            merged.push(fallbackModel);
          }
        }
        merged.sort((a, b) => {
          const score = (id) => {
            if (/gemini-4/i.test(id)) return 60;
            if (/gemini-3/i.test(id)) return 50;
            if (/gemini-2\.5-pro/i.test(id)) return 45;
            if (/gemini-2\.5-flash/i.test(id)) return 40;
            if (/gemini-2\.0/i.test(id)) return 30;
            if (/gemini-1\.5/i.test(id)) return 20;
            return 10;
          };
          const diff = score(b.id) - score(a.id);
          return diff !== 0 ? diff : a.id.localeCompare(b.id);
        });
        result = { ok: true, provider, models: merged.length ? merged : CURATED_FALLBACKS.google.slice(), live: true, cached: false };
      } else if (provider === 'openai') {
        if (!apiKey) {
          return { ok: true, provider, requiresKey: true, models: CURATED_FALLBACKS.openai.slice(), live: false, cached: false };
        }
        const base = (rawBase || 'https://api.openai.com/v1').replace(/\/+$/, '');
        const resp = await fetchWithTimeout(fetchImpl, base + '/models', {
          headers: { Accept: 'application/json', Authorization: 'Bearer ' + apiKey },
        });
        if (!resp.ok) throw new Error('OpenAI HTTP ' + resp.status);
        const data = await resp.json();
        const models = normalizeOpenAI(data);
        result = { ok: true, provider, models: models.length ? models : CURATED_FALLBACKS.openai.slice(), live: true, cached: false };
      } else if (provider === 'anthropic') {
        if (!apiKey) {
          return { ok: true, provider, requiresKey: true, models: CURATED_FALLBACKS.anthropic.slice(), live: false, cached: false };
        }
        const base = (rawBase || 'https://api.anthropic.com').replace(/\/v1\/?$/, '').replace(/\/+$/, '');
        let resp = await fetchWithTimeout(fetchImpl, base + '/v1/models', {
          headers: {
            Accept: 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2026-10-21',
          },
        });
        if (resp.status === 400) {
          resp = await fetchWithTimeout(fetchImpl, base + '/v1/models', {
            headers: {
              Accept: 'application/json',
              'x-api-key': apiKey,
              'anthropic-version': '2023-06-01',
            },
          });
        }
        if (!resp.ok) throw new Error('Anthropic HTTP ' + resp.status);
        const data = await resp.json();
        const models = normalizeAnthropic(data);
        result = { ok: true, provider, models: models.length ? models : CURATED_FALLBACKS.anthropic.slice(), live: true, cached: false };
      } else if (provider === 'vertex') {
        let adc = { available: false, projectId: '', location: 'us-central1' };
        try {
          adc = require('./providers/gemini.js').inspectAdc();
        } catch (_) {}
        const gKey = String((opts && opts.googleApiKey) || apiKey || '').trim();
        let liveModels = [];
        let live = false;
        if (gKey) {
          try {
            const gBase = String((opts && opts.googleBaseUrl) || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
            const resp = await fetchWithTimeout(fetchImpl, gBase + '/models?pageSize=200', {
              headers: { Accept: 'application/json', 'x-goog-api-key': gKey },
            });
            if (resp.ok) {
              const data = await resp.json();
              liveModels = normalizeGoogle(data).map((m) => Object.assign({}, m, { provider: 'vertex' }));
              live = liveModels.length > 0;
            }
          } catch (_) {
            liveModels = [];
          }
        }
        result = {
          ok: true,
          provider: 'vertex',
          models: live ? liveModels : CURATED_FALLBACKS.vertex.slice(),
          live,
          fallback: !live,
          cached: false,
          project: adc.projectId || '',
          location: adc.location || 'us-central1',
          adcAvailable: Boolean(adc.available),
        };
      }

      cache.set(cacheKey, { ts: nowFn(), value: result });
      return result;
    } catch (err) {
      const msg = String((err && err.message) || err);
      const fallbackModels = (CURATED_FALLBACKS[provider] || []).slice();
      return {
        ok: true,
        provider,
        models: fallbackModels,
        live: false,
        fallback: true,
        unreachable: provider === 'ollama',
        error: msg,
      };
    }
  }

  return {
    fetchLiveModels,
    clearCache: () => cache.clear(),
  };
}

module.exports = {
  CACHE_TTL_MS,
  CURATED_FALLBACKS,
  canonicalCatalogProvider,
  normalizeOpenRouter,
  normalizeOllama,
  normalizeGoogle,
  normalizeOpenAI,
  normalizeAnthropic,
  makeProviderCatalog,
};
