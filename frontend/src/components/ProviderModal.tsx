import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, ExternalLink, KeyRound, RefreshCw, Server, ShieldCheck, X } from 'lucide-react';
import {
  probeProvider,
  saveProviderEngineKey,
  startGoogleConnectorOAuth,
  validateProviderKey,
} from '../lib/api';
import { commandActions, useCommandStore } from '../store/commandStore';
import type { ReasoningEffort } from '../types/cerberus';
import { ModelCatalogPicker } from './ModelCatalogPicker';

type ProviderTab = 'openrouter' | 'anthropic' | 'openai' | 'gemini' | 'vertex' | 'ollama';

const TABS: Array<{ id: ProviderTab; label: string; placeholder: string; hint: string; defaultModel: string }> = [
  {
    id: 'openrouter',
    label: 'OpenRouter',
    placeholder: 'sk-or-v1-...',
    hint: 'Multi-model BYOK gateway. Stored exclusively in sidecar / OS keychain.',
    defaultModel: 'google/gemini-4-hydrogen',
  },
  {
    id: 'anthropic',
    label: 'Anthropic',
    placeholder: 'sk-ant-api03-...',
    hint: 'Direct Claude API key. Never stored in browser localStorage.',
    defaultModel: 'claude-sonnet-4-20250514',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    placeholder: 'sk-proj-...',
    hint: 'Direct OpenAI API key. Validated live before persisting.',
    defaultModel: 'gpt-4.1',
  },
  {
    id: 'gemini',
    label: 'Google (Gemini Direct)',
    placeholder: 'AIza...',
    hint: 'Direct Google AI Studio / Gemini API key or Google Workspace OAuth connector.',
    defaultModel: 'gemini-4-hydrogen',
  },
  {
    id: 'vertex',
    label: 'Vertex AI (ADC)',
    placeholder: 'Application Default Credentials',
    hint: 'Global Vertex AI (aiplatform.googleapis.com) authenticated via local Application Default Credentials (no API key needed).',
    defaultModel: 'gemini-helium',
  },
  {
    id: 'ollama',
    label: 'Local Ollama',
    placeholder: 'http://127.0.0.1:11434',
    hint: 'Zero-cloud local inference via Ollama running on loopback.',
    defaultModel: '',
  },
];

export function ProviderModal() {
  const store = useCommandStore();
  const [tab, setTab] = useState<ProviderTab>('openrouter');
  const [apiKey, setApiKey] = useState('');
  const [selectedModel, setSelectedModel] = useState('google/gemini-4-hydrogen');
  const [fallbackProvider, setFallbackProvider] = useState('');
  const [fallbackModel, setFallbackModel] = useState('');
  const [reasoningEffort, setReasoningEffort] = useState<ReasoningEffort>('medium');
  const [ollamaUrl, setOllamaUrl] = useState('http://127.0.0.1:11434');
  const [catalogRefresh, setCatalogRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const currentInfo = store.providers.find((p) => p.id === tab);
  const activeTabMeta = TABS.find((t) => t.id === tab) || TABS[0];

  useEffect(() => {
    setApiKey('');
    setFeedback(null);
    let nextModel = currentInfo?.model || activeTabMeta.defaultModel;
    if (tab === 'vertex') {
      const verifiedVertex = ['gemini-helium', 'gemini-4-neon', 'gemini-4-hydrogen', 'gemini-4-carbon'];
      if (nextModel === 'gemini-4-helium' || !verifiedVertex.includes(nextModel)) {
        nextModel = 'gemini-helium';
      }
    }
    setSelectedModel(nextModel);
    setReasoningEffort(currentInfo?.reasoningEffort || 'medium');
  }, [tab, currentInfo?.model, currentInfo?.reasoningEffort, activeTabMeta.defaultModel]);

  const handleSaveProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = apiKey.trim();
    const chosenModel = selectedModel.trim() || activeTabMeta.defaultModel;
    if (tab !== 'ollama' && !cleaned && !currentInfo?.configured) return;
    setBusy(true);
    setFeedback(null);
    try {
      if (tab === 'ollama') {
        await probeProvider('ollama', ollamaUrl);
        const saved = await saveProviderEngineKey('ollama', '', ollamaUrl, chosenModel, reasoningEffort);
        if (!saved.ok) {
          setFeedback({ ok: false, text: saved.error || 'Could not save Ollama configuration.' });
          return;
        }
        setCatalogRefresh((n) => n + 1);
        setFeedback({
          ok: true,
          text: chosenModel
            ? `Saved local Ollama endpoint · Default model: ${saved.model || chosenModel}`
            : `Saved local Ollama endpoint (${ollamaUrl}).`,
        });
        commandActions.refreshProviders();
        return;
      }

      if (cleaned) {
        const check = await validateProviderKey(tab, cleaned);
        if (!check.ok) {
          setFeedback({ ok: false, text: check.error || 'Provider rejected key.' });
          return;
        }
      }
      const saved = await saveProviderEngineKey(tab, cleaned, undefined, chosenModel, reasoningEffort);
      if (!saved.ok) {
        setFeedback({ ok: false, text: saved.error || 'Could not save provider configuration.' });
        return;
      }
      setApiKey('');
      setCatalogRefresh((n) => n + 1);
      setFeedback({
        ok: true,
        text: chosenModel
          ? `Saved in ${store.keychainMode ? 'OS Keychain' : 'sidecar store'} · Default model: ${saved.model || chosenModel}${saved.reasoningEffort ? ` (${saved.reasoningEffort})` : ''}`
          : `Verified & stored in ${store.keychainMode ? 'OS Keychain' : 'sidecar credential store'}.`,
      });
      commandActions.refreshProviders();
    } finally {
      setBusy(false);
    }
  };

  const handleScanOllama = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await probeProvider('ollama', ollamaUrl);
      setCatalogRefresh((n) => n + 1);
      setFeedback({ ok: true, text: `Probed local Ollama at ${ollamaUrl}.` });
      commandActions.refreshProviders();
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleOAuth = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const r = await startGoogleConnectorOAuth();
      if (r.ok && r.authUrl) {
        window.open(r.authUrl, '_blank', 'noopener,noreferrer');
        setFeedback({ ok: true, text: 'Opened Google OAuth authorization window.' });
      } else {
        setFeedback({ ok: false, text: r.error || 'Google OAuth client is not configured on this station.' });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSetAsProjectDefault = async () => {
    const chosenModel = selectedModel.trim() || activeTabMeta.defaultModel;
    if (!chosenModel) {
      setFeedback({ ok: false, text: `Select a default model for ${activeTabMeta.label} first.` });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const r = await commandActions.setProjectDefaultProvider(
      tab,
      chosenModel,
      reasoningEffort,
      fallbackProvider,
      fallbackModel
    );
      if (r.ok) {
        setFeedback({
          ok: true,
          text: `Active project default set to ${activeTabMeta.label} · ${r.defaultModel || chosenModel}. OVERSEER & unpinned agents now follow this default.`,
        });
      } else {
        setFeedback({ ok: false, text: r.error || 'Could not update project default provider.' });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {store.providersModalOpen && (
        <motion.div
          key="provider-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          onClick={() => commandActions.setProvidersModalOpen(false)}
        >
          <motion.div
            key="provider-dialog"
            initial={{ scale: 0.96, y: 12, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 12, opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700/70 bg-[#0b1019]/95 shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <Server className="h-4 w-4 text-cyan-400" />
                <div>
                  <h2 className="font-mono text-xs font-semibold tracking-wider text-slate-100">
                    ENGINES & LIVE MODEL CATALOG
                  </h2>
                  <p className="font-mono text-[10px] text-slate-400">
                    Credentials stay in {store.keychainMode ? 'OS Keychain' : 'Sidecar Store'} — never browser storage
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => commandActions.setProvidersModalOpen(false)}
                aria-label="Close provider setup"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Project Default Engine Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-cyan-950/20 px-5 py-2 font-mono text-[10.5px]">
              <div className="flex min-w-0 items-center gap-2 text-slate-300">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                <span className="text-slate-400">PROJECT DEFAULT:</span>
                <strong className="truncate text-cyan-200">
                  {store.defaultProvider ? (store.defaultProvider === 'gemini' ? 'google (gemini direct)' : store.defaultProvider) : 'unconfigured'}
                  {store.defaultModel ? ` · ${store.defaultModel}` : ''}
                </strong>
              </div>
              <button
                type="button"
                disabled={busy || (!selectedModel.trim() && !activeTabMeta.defaultModel)}
                onClick={() => void handleSetAsProjectDefault()}
                className="shrink-0 rounded-lg border border-cyan-400/55 bg-cyan-500/20 px-2.5 py-1 text-[10px] font-semibold text-cyan-100 transition hover:bg-cyan-500/30 disabled:opacity-45"
              >
                {store.defaultProvider === tab && (store.defaultModel || '') === (selectedModel.trim() || activeTabMeta.defaultModel)
                  ? '✓ Active Default'
                  : `Set ${activeTabMeta.label.split(' ')[0]} as Project Default`}
              </button>
            </div>

            {/* Provider Tabs */}
            <div className="flex gap-1 overflow-x-auto border-b border-slate-800/80 bg-slate-950/50 px-4 py-2">
              {TABS.map((t) => {
                const info = store.providers.find((p) => p.id === t.id);
                const configured = Boolean(info?.configured) || (t.id === 'ollama' && store.ollamaModels.length > 0);
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-[11px] transition ${
                      active
                        ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/50'
                        : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        configured ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-slate-600'
                      }`}
                    />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* Body */}
            <form onSubmit={(e) => void handleSaveProvider(e)} className="flex-1 space-y-3.5 overflow-y-auto p-5">
              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2 font-mono text-[11px]">
                <div className="flex items-center gap-2 text-slate-300">
                  {currentInfo?.configured ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <KeyRound className="h-4 w-4 text-slate-500" />
                  )}
                  <span>
                    Status:{' '}
                    <strong className={currentInfo?.configured ? 'text-emerald-300' : 'text-amber-300'}>
                      {currentInfo?.configured ? 'CONFIGURED' : 'NOT CONFIGURED'}
                    </strong>
                  </span>
                </div>
                <span className="text-[10px] text-slate-500">
                  {currentInfo?.credentialSource || (tab === 'ollama' ? 'loopback' : 'none')}
                </span>
              </div>

              <p className="text-xs text-slate-400">{activeTabMeta.hint}</p>

              {/* Optional Project Fallback Provider/Model */}
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800/90 bg-slate-950/50 p-2.5 font-mono text-[10px]">
                <label className="space-y-1 text-slate-300">
                  <span>Fallback Provider (Optional)</span>
                  <select
                    value={fallbackProvider || store.defaultFallbackProvider || ''}
                    onChange={(e) => setFallbackProvider(e.target.value)}
                    className="w-full rounded-lg border border-slate-700/80 bg-slate-950 px-2 py-1 text-[11px] text-slate-100"
                  >
                    <option value="">None</option>
                    <option value="openrouter">OpenRouter</option>
                    <option value="gemini">Google (Gemini Direct)</option>
                    <option value="vertex">Vertex AI (ADC)</option>
                    <option value="openai">OpenAI</option>
                    <option value="anthropic">Anthropic</option>
                  </select>
                </label>
                <label className="space-y-1 text-slate-300">
                  <span>Fallback Model (Optional)</span>
                  <input
                    type="text"
                    value={fallbackModel || store.defaultFallbackModel || ''}
                    onChange={(e) => setFallbackModel(e.target.value)}
                    placeholder="e.g. google/gemini-4-neon"
                    className="w-full rounded-lg border border-slate-700/80 bg-slate-950 px-2 py-1 font-mono text-[11px] text-slate-100 outline-none focus:border-cyan-400/70"
                  />
                </label>
              </div>

              {/* Key or Ollama Endpoint Bar */}
              {tab === 'vertex' ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/25 px-3.5 py-2.5 font-mono text-[11px] text-emerald-100">
                  <div>
                    <div className="font-semibold">Application Default Credentials (ADC)</div>
                    <div className="mt-0.5 text-[10px] text-emerald-200/80">
                      Endpoint: <span className="text-emerald-100">global (aiplatform.googleapis.com)</span> · Project: <span className="text-emerald-100">GOOGLE_CLOUD_PROJECT / quota_project_id</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSetAsProjectDefault()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3 py-1.5 font-mono text-[11px] font-medium text-emerald-100 transition hover:bg-emerald-500/30 disabled:opacity-40"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Use Vertex Default
                  </button>
                </div>
              ) : tab === 'ollama' ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={ollamaUrl}
                    onChange={(e) => setOllamaUrl(e.target.value)}
                    placeholder="http://127.0.0.1:11434"
                    className="flex-1 rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleScanOllama()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900 px-3 py-2 font-mono text-xs text-slate-200 transition hover:border-cyan-400/60 hover:text-cyan-100 disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
                    Scan Local
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/20 px-4 py-2 font-mono text-xs font-medium text-cyan-100 transition hover:bg-cyan-500/30 disabled:opacity-40"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Save Default
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="password"
                    autoComplete="off"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={
                      currentInfo?.configured
                        ? 'Key already saved (leave blank to update model / effort only)'
                        : activeTabMeta.placeholder
                    }
                    className="flex-1 rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                  />
                  <button
                    type="submit"
                    disabled={busy || (!apiKey.trim() && !currentInfo?.configured)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/20 px-4 py-2 font-mono text-xs font-medium text-cyan-100 transition hover:bg-cyan-500/30 disabled:opacity-40"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {busy ? 'Saving…' : apiKey.trim() ? 'Verify & Save' : 'Save Model'}
                  </button>
                </div>
              )}

              {/* Searchable Live Model Catalog Picker */}
              <ModelCatalogPicker
                provider={tab === 'gemini' ? 'google' : tab}
                selectedModel={selectedModel}
                onSelectModel={(modelId) => setSelectedModel(modelId)}
                reasoningEffort={reasoningEffort}
                onChangeReasoningEffort={setReasoningEffort}
                baseUrl={tab === 'ollama' ? ollamaUrl : undefined}
                refreshTrigger={catalogRefresh}
              />

              {tab === 'gemini' && (
                <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/40 px-3.5 py-2.5">
                  <span className="font-mono text-[11px] text-slate-300">
                    Google Workspace OAuth Connector
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleGoogleOAuth()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 font-mono text-[11px] text-slate-200 hover:border-cyan-400/50 hover:text-cyan-200"
                  >
                    Connect Google OAuth
                    <ExternalLink className="h-3 w-3" />
                  </button>
                </div>
              )}

              {feedback && (
                <div
                  className={`rounded-xl border px-3.5 py-2 font-mono text-[11px] ${
                    feedback.ok
                      ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                      : 'border-rose-500/40 bg-rose-950/30 text-rose-200'
                  }`}
                >
                  {feedback.text}
                </div>
              )}
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
