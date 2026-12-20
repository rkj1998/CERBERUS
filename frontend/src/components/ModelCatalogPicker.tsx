import { useCallback, useEffect, useMemo, useState } from 'react';
import { Brain, Check, Cpu, Loader2, RefreshCw, Search, Sparkles, Wrench } from 'lucide-react';
import { fetchProviderCatalogModels } from '../lib/api';
import type { CatalogModel, ReasoningEffort } from '../types/cerberus';

type FilterChip = 'all' | 'tools' | 'reasoning' | 'free';

const EFFORT_LEVELS: Array<{ id: Exclude<ReasoningEffort, ''>; label: string }> = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
  { id: 'max', label: 'Max' },
];

function formatContext(ctx: number | null | undefined): string {
  if (!ctx || ctx <= 0) return '';
  if (ctx >= 1_000_000) {
    const m = ctx / 1_000_000;
    return `${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)}M ctx`;
  }
  return `${Math.round(ctx / 1000)}k ctx`;
}

function formatPrice(val: number | null | undefined): string {
  if (val == null || !Number.isFinite(val)) return '—';
  if (val === 0) return '$0';
  if (val < 0.01) return `$${val.toFixed(3)}`;
  if (val < 10) return `$${val.toFixed(2)}`;
  return `$${val.toFixed(0)}`;
}

function looksReasoningCapable(id: string, meta?: CatalogModel): boolean {
  if (meta?.supportsReasoning) return true;
  return /(r1|o1|o3|o4|thinking|reason|qwq|gemini-4|gemini-2\.5|claude-(?:sonnet|opus)-4|3\.7|gpt-5)/i.test(id);
}

interface ModelCatalogPickerProps {
  provider: string;
  selectedModel: string;
  onSelectModel: (modelId: string, meta?: CatalogModel) => void;
  reasoningEffort?: ReasoningEffort;
  onChangeReasoningEffort?: (effort: ReasoningEffort) => void;
  baseUrl?: string;
  compact?: boolean;
  refreshTrigger?: number;
}

export function ModelCatalogPicker({
  provider,
  selectedModel,
  onSelectModel,
  reasoningEffort = '',
  onChangeReasoningEffort,
  baseUrl,
  compact = false,
  refreshTrigger = 0,
}: ModelCatalogPickerProps) {
  const [models, setModels] = useState<CatalogModel[]>([]);
  const [loading, setLoading] = useState(false);
  const [requiresKey, setRequiresKey] = useState(false);
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [chip, setChip] = useState<FilterChip>('all');

  const loadModels = useCallback(
    async (refresh = false) => {
      if (!provider) {
        setModels([]);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await fetchProviderCatalogModels(provider, { refresh, baseUrl });
        const normalized: CatalogModel[] = res.models.map((m) => ({
          id: String(m.id || ''),
          name: String(m.name || m.id || ''),
          provider: String(m.provider || provider),
          context_length:
            typeof m.context_length === 'number' && Number.isFinite(m.context_length)
              ? m.context_length
              : null,
          pricing:
            m.pricing && typeof m.pricing === 'object'
              ? {
                  promptPer1M:
                    typeof (m.pricing as Record<string, unknown>).promptPer1M === 'number'
                      ? Number((m.pricing as Record<string, unknown>).promptPer1M)
                      : null,
                  completionPer1M:
                    typeof (m.pricing as Record<string, unknown>).completionPer1M === 'number'
                      ? Number((m.pricing as Record<string, unknown>).completionPer1M)
                      : null,
                }
              : undefined,
          free: Boolean(m.free),
          local: Boolean(m.local),
          supportsTools: Boolean(m.supportsTools),
          supportsReasoning: Boolean(m.supportsReasoning),
          parameterSize: m.parameterSize ? String(m.parameterSize) : undefined,
          quantization: m.quantization ? String(m.quantization) : undefined,
          tags: Array.isArray(m.tags) ? m.tags.map(String) : [],
        }));
        setModels(normalized);
        setRequiresKey(Boolean(res.requiresKey));
        setLive(Boolean(res.live));
        if (res.error && !res.requiresKey) {
          setError(res.error);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to load model catalog');
      } finally {
        setLoading(false);
      }
    },
    [provider, baseUrl]
  );

  useEffect(() => {
    setQuery('');
    setChip('all');
    void loadModels(refreshTrigger > 0);
  }, [loadModels, refreshTrigger]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return models.filter((m) => {
      if (chip === 'tools' && !m.supportsTools) return false;
      if (chip === 'reasoning' && !m.supportsReasoning) return false;
      if (chip === 'free' && !m.free && !m.local) return false;
      if (!q) return true;
      const hay = `${m.name} ${m.id} ${m.provider} ${(m.tags || []).join(' ')} ${m.parameterSize || ''}`.toLowerCase();
      return q.split(/\s+/).every((part) => hay.includes(part));
    });
  }, [models, query, chip]);

  const selectedMeta = useMemo(
    () => models.find((m) => m.id === selectedModel),
    [models, selectedModel]
  );

  const showReasoningControl = Boolean(
    onChangeReasoningEffort && selectedModel && looksReasoningCapable(selectedModel, selectedMeta)
  );

  const trimmedQuery = query.trim();
  const hasExactMatch = models.some((m) => m.id.toLowerCase() === trimmedQuery.toLowerCase());

  return (
    <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/55 p-3">
      {/* Header + Search + Refresh */}
      <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
        <div className="flex items-center gap-1.5 text-slate-300">
          <Sparkles className="h-3 w-3 text-cyan-400" />
          <span className="uppercase tracking-wider">Model Catalog</span>
          <span
            className={`rounded px-1.5 py-0.5 text-[9px] ${
              live
                ? 'bg-emerald-500/20 text-emerald-300'
                : requiresKey
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-slate-800 text-slate-400'
            }`}
          >
            {loading ? 'Loading…' : live ? `${models.length} live` : requiresKey ? 'Preview' : `${models.length}`}
          </span>
        </div>
        {selectedModel && (
          <span className="max-w-[55%] truncate text-[10px] text-cyan-300" title={selectedModel}>
            {selectedModel}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by model name, vendor, or slug…"
            className="w-full rounded-lg border border-slate-700/80 bg-slate-950 py-1.5 pl-8 pr-2.5 font-mono text-[11px] text-slate-100 outline-none focus:border-cyan-400/70"
          />
        </div>
        <button
          type="button"
          onClick={() => void loadModels(true)}
          disabled={loading}
          title="Refresh live catalog"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-slate-300 transition hover:border-cyan-400/60 hover:text-cyan-200 disabled:opacity-45"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Filter Chips */}
      <div className="flex flex-wrap items-center gap-1 font-mono text-[10px]">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'tools', label: 'Tool-Ready' },
            { id: 'reasoning', label: 'Reasoning' },
            { id: 'free', label: 'Free / Local' },
          ] as Array<{ id: FilterChip; label: string }>
        ).map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setChip(c.id)}
            className={`rounded-md border px-2 py-0.5 transition ${
              chip === c.id
                ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {requiresKey && (
        <div className="rounded-lg border border-amber-500/35 bg-amber-950/25 px-2.5 py-1.5 font-mono text-[10px] text-amber-200/90">
          Showing curated preview — save an API key above to load your live {provider} catalog.
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-500/35 bg-rose-950/25 px-2.5 py-1.5 font-mono text-[10px] text-rose-200/90">
          {error}
        </div>
      )}

      {/* Scrollable Model Cards */}
      <div
        className={`space-y-1.5 overflow-y-auto pr-0.5 ${
          compact ? 'max-h-40' : 'max-h-56'
        }`}
      >
        {loading && models.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-6 font-mono text-[11px] text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
            Fetching live {provider} models…
          </div>
        ) : filtered.length === 0 ? (
          <div className="space-y-2 py-4 text-center font-mono text-[11px] text-slate-500">
            <div>
              {provider === 'ollama' && models.length === 0
                ? 'No local Ollama models found. Start Ollama (127.0.0.1:11434) and click Refresh.'
                : 'No models match your search & filter.'}
            </div>
            {trimmedQuery && !hasExactMatch && (
              <button
                type="button"
                onClick={() => onSelectModel(trimmedQuery)}
                className="rounded-lg border border-cyan-400/50 bg-cyan-500/15 px-2.5 py-1 text-[10px] text-cyan-200 hover:bg-cyan-500/25"
              >
                Use custom model ID: {trimmedQuery}
              </button>
            )}
          </div>
        ) : (
          filtered.slice(0, 120).map((m) => {
            const active = m.id === selectedModel;
            const ctxLabel = formatContext(m.context_length);
            const hasPricing =
              !m.free &&
              !m.local &&
              m.pricing &&
              (m.pricing.promptPer1M != null || m.pricing.completionPer1M != null);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectModel(m.id, m)}
                className={`flex w-full items-start justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                  active
                    ? 'border-cyan-400/70 bg-cyan-950/35 ring-1 ring-cyan-400/25'
                    : 'border-slate-800/90 bg-slate-900/55 hover:border-slate-600 hover:bg-slate-900/85'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {active ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                    ) : (
                      <Cpu className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    )}
                    <span className="truncate font-mono text-[11px] font-semibold text-slate-100">
                      {m.name}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate pl-5 font-mono text-[10px] text-slate-400">
                    {m.id}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1 pl-5 font-mono text-[9px]">
                    {ctxLabel && (
                      <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-slate-300">
                        {ctxLabel}
                      </span>
                    )}
                    {m.local ? (
                      <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 font-semibold text-cyan-200">
                        LOCAL
                      </span>
                    ) : m.free ? (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-semibold text-emerald-200">
                        FREE
                      </span>
                    ) : hasPricing ? (
                      <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-amber-200/90">
                        {formatPrice(m.pricing?.promptPer1M)} / {formatPrice(m.pricing?.completionPer1M)} / 1M
                      </span>
                    ) : (
                      <span className={`rounded px-1.5 py-0.5 font-semibold ${
                        m.provider === 'vertex' || provider === 'vertex'
                          ? 'bg-emerald-500/15 text-emerald-200'
                          : 'bg-sky-500/15 text-sky-200'
                      }`}>
                        {m.provider === 'vertex' || provider === 'vertex' ? 'Vertex AI' : 'Direct API'}
                      </span>
                    )}
                    {m.parameterSize && (
                      <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-slate-300">
                        {m.parameterSize}
                      </span>
                    )}
                    {m.quantization && (
                      <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-slate-400">
                        {m.quantization}
                      </span>
                    )}
                    {m.supportsTools && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-sky-500/15 px-1.5 py-0.5 text-sky-300">
                        <Wrench className="h-2.5 w-2.5" />
                        Tools
                      </span>
                    )}
                    {m.supportsReasoning && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-violet-500/20 px-1.5 py-0.5 text-violet-200">
                        <Brain className="h-2.5 w-2.5" />
                        Reasoning
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Reasoning Effort Segmented Control */}
      {showReasoningControl && onChangeReasoningEffort && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2 font-mono text-[10px]">
          <span className="inline-flex items-center gap-1 text-violet-200">
            <Brain className="h-3 w-3 text-violet-400" />
            Reasoning Effort
          </span>
          <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-0.5">
            {EFFORT_LEVELS.map((lvl) => {
              const isSelected = (reasoningEffort || 'medium') === lvl.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => onChangeReasoningEffort(lvl.id)}
                  className={`rounded-md px-2.5 py-1 text-[10px] transition ${
                    isSelected
                      ? 'bg-violet-500/25 font-semibold text-violet-100 ring-1 ring-violet-400/50'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {lvl.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
