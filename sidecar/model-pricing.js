/* sidecar/model-pricing.js — Centralized model pricing table & fallback cost calculator.

   Provides USD-per-1M-token rates (`in`, `out`, `cachedIn`) keyed by provider + model ID
   (including direct Google Gemini 4 models and OpenRouter fallbacks). Used by `cost.js`
   whenever a provider omits `usage.cost` or reports `0` for a non-zero token call. */
'use strict';

const MODEL_PRICING = {
  // Google Gemini 4 family (direct AI Studio / Gemini API & OpenRouter aliases)
  'gemini-4-neon':     { in: 0.15, out: 0.60, cachedIn: 0.0375 },
  'gemini-4-helium':   { in: 0.30, out: 1.20, cachedIn: 0.075 },
  'gemini-helium':     { in: 0.30, out: 1.20, cachedIn: 0.075 },
  'gemini-4-hydrogen': { in: 1.25, out: 5.00, cachedIn: 0.3125 },
  'gemini-4-carbon':   { in: 2.50, out: 10.00, cachedIn: 0.625 },

  // Google Gemini 3.x / 2.5 / 2.0
  'gemini-3.7-flash':      { in: 0.75, out: 3.75, cachedIn: 0.1875 },
  'gemini-3.6-flash':      { in: 0.75, out: 3.75, cachedIn: 0.1875 },
  'gemini-3.5-flash-lite': { in: 0.30, out: 2.50, cachedIn: 0.075 },
  'gemini-3.5-flash':      { in: 1.50, out: 9.00, cachedIn: 0.375 },
  'gemini-3.1-flash-lite': { in: 0.25, out: 1.50, cachedIn: 0.0625 },
  'gemini-3.1-pro':        { in: 2.00, out: 12.00, cachedIn: 0.50 },
  'gemini-3-flash':        { in: 0.50, out: 3.00, cachedIn: 0.125 },
  'gemini-3-pro':          { in: 2.00, out: 12.00, cachedIn: 0.50 },
  'gemini-2.5-pro':        { in: 1.25, out: 10.00, cachedIn: 0.3125 },
  'gemini-2.5-flash':      { in: 0.30, out: 2.50, cachedIn: 0.075 },
  'gemini-2.5-flash-lite': { in: 0.10, out: 0.40, cachedIn: 0.025 },
  'gemini-2.0-flash':      { in: 0.10, out: 0.40, cachedIn: 0.025 },
  'gemini-2.0-flash-lite': { in: 0.075, out: 0.30, cachedIn: 0.01875 },
};

const PATTERN_FALLBACKS = [
  // Direct Gemini 4 patterns
  [/gemini-4-neon/i,     MODEL_PRICING['gemini-4-neon']],
  [/gemini-4-helium/i,   MODEL_PRICING['gemini-4-helium']],
  [/gemini-helium/i,     MODEL_PRICING['gemini-helium']],
  [/gemini-4-hydrogen/i, MODEL_PRICING['gemini-4-hydrogen']],
  [/gemini-4-carbon/i,   MODEL_PRICING['gemini-4-carbon']],

  // Gemini 3.x / 2.5 / 2.0 patterns
  [/gemini-3\.7-flash/i,      MODEL_PRICING['gemini-3.7-flash']],
  [/gemini-3\.6-flash/i,      MODEL_PRICING['gemini-3.6-flash']],
  [/gemini-3\.5-flash-lite/i, MODEL_PRICING['gemini-3.5-flash-lite']],
  [/gemini-3\.5-flash/i,      MODEL_PRICING['gemini-3.5-flash']],
  [/gemini-3\.1-flash-lite/i, MODEL_PRICING['gemini-3.1-flash-lite']],
  [/gemini-3\.1-pro/i,        MODEL_PRICING['gemini-3.1-pro']],
  [/gemini-3-flash/i,         MODEL_PRICING['gemini-3-flash']],
  [/gemini-3-pro/i,           MODEL_PRICING['gemini-3-pro']],
  [/gemini-2\.5-pro/i,        MODEL_PRICING['gemini-2.5-pro']],
  [/gemini-2\.5-flash-lite/i, MODEL_PRICING['gemini-2.5-flash-lite']],
  [/gemini-2\.5-flash/i,      MODEL_PRICING['gemini-2.5-flash']],
  [/gemini-2\.0-flash-lite/i, MODEL_PRICING['gemini-2.0-flash-lite']],
  [/gemini-2\.0-flash/i,      MODEL_PRICING['gemini-2.0-flash']],

  // OpenRouter / cross-provider family fallbacks
  [/anthropic\/claude-.*opus/i,   { in: 15.00, out: 75.00, cachedIn: 1.50 }],
  [/anthropic\/claude-.*sonnet/i, { in: 3.00, out: 15.00, cachedIn: 0.30 }],
  [/anthropic\/claude-.*haiku/i,  { in: 1.00, out: 5.00, cachedIn: 0.10 }],
  [/openai\/gpt-5-mini/i,         { in: 0.25, out: 2.00, cachedIn: 0.025 }],
  [/openai\/gpt-5-nano/i,         { in: 0.05, out: 0.40, cachedIn: 0.005 }],
  [/openai\/gpt-5/i,              { in: 1.25, out: 10.00, cachedIn: 0.125 }],
  [/openai\/gpt-4o-mini/i,        { in: 0.15, out: 0.60, cachedIn: 0.075 }],
  [/openai\/gpt-4o/i,             { in: 2.50, out: 10.00, cachedIn: 1.25 }],
  [/google\/gemini.*flash-lite/i, MODEL_PRICING['gemini-2.5-flash-lite']],
  [/google\/gemini.*flash/i,      MODEL_PRICING['gemini-2.5-flash']],
  [/google\/gemini.*pro/i,        MODEL_PRICING['gemini-2.5-pro']],
];

function num(v) {
  const n = Number(v);
  return isFinite(n) && n > 0 ? n : 0;
}

function normalizeModelKey(model) {
  const raw = String(model || '').trim().toLowerCase();
  if (!raw) return '';
  return raw.replace(/^models\//, '').replace(/^google\//, '');
}

function resolveModelPricing(provider, model) {
  const raw = String(model || '').trim().toLowerCase();
  if (!raw) return null;
  const bare = normalizeModelKey(raw);
  if (Object.prototype.hasOwnProperty.call(MODEL_PRICING, bare)) {
    return MODEL_PRICING[bare];
  }
  for (const [rx, rate] of PATTERN_FALLBACKS) {
    if (rx.test(raw) || rx.test(bare)) return rate;
  }
  const prov = String(provider || '').trim().toLowerCase();
  if (prov === 'openrouter') {
    return { in: 1.00, out: 4.00, cachedIn: 0.25 };
  }
  return null;
}

function calculateCostBreakdown(provider, model, usage) {
  const rate = resolveModelPricing(provider, model);
  if (!rate) return null;
  const tokensIn = num(usage && (usage.prompt_tokens != null ? usage.prompt_tokens : usage.tokensIn));
  const tokensOut = num(usage && (usage.completion_tokens != null ? usage.completion_tokens : usage.tokensOut));
  const d = (usage && usage.prompt_tokens_details) || {};
  const cachedTokens = Math.min(tokensIn, num(usage && usage.cachedTokens != null ? usage.cachedTokens : d.cached_tokens));
  const nonCachedIn = Math.max(0, tokensIn - cachedTokens);
  const cachedRate = rate.cachedIn != null ? rate.cachedIn : rate.in;
  const inputUsd = (nonCachedIn / 1_000_000) * rate.in + (cachedTokens / 1_000_000) * cachedRate;
  const outputUsd = (tokensOut / 1_000_000) * rate.out;
  return {
    inputUsd,
    outputUsd,
    usd: inputUsd + outputUsd,
    tokensIn,
    tokensOut,
    cachedTokens,
    rate,
  };
}

module.exports = {
  MODEL_PRICING,
  resolveModelPricing,
  calculateCostBreakdown,
};
