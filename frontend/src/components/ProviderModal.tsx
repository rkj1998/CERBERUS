import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Cpu, ExternalLink, KeyRound, RefreshCw, Server, ShieldCheck, X } from 'lucide-react';
import {
  fetchProviderModels,
  probeProvider,
  saveProviderEngineKey,
  startGoogleConnectorOAuth,
  validateProviderKey,
} from '../lib/api';
import { commandActions, useCommandStore } from '../store/commandStore';
import type { ModelInfo } from '../types/cerberus';

type ProviderTab = 'openrouter' | 'anthropic' | 'openai' | 'gemini' | 'ollama';

const TABS: Array<{ id: ProviderTab; label: string; placeholder: string; hint: string }> = [
  {
    id: 'openrouter',
    label: 'OpenRouter',
    placeholder: 'sk-or-v1-...',
    hint: 'Multi-model BYOK gateway. Stored exclusively in sidecar / OS keychain.',
  },
  {
    id: 'anthropic',
    label: 'Anthropic',
    placeholder: 'sk-ant-api03-...',
    hint: 'Direct Claude API key. Never stored in browser localStorage.',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    placeholder: 'sk-proj-...',
    hint: 'Direct OpenAI API key. Validated live before persisting.',
  },
  {
    id: 'gemini',
    label: 'Google',
    placeholder: 'AIza...',
    hint: 'Gemini API key or Google Workspace OAuth connector.',
  },
  {
    id: 'ollama',
    label: 'Local Ollama',
    placeholder: 'http://127.0.0.1:11434',
    hint: 'Zero-cloud local inference via Ollama running on loopback.',
  },
];

const OPENROUTER_DEFAULT_MODEL = 'google/gemini-4-hydrogen';
const OPENROUTER_MODEL_PRESETS = [
  'google/gemini-4-hydrogen',
  'anthropic/claude-sonnet-4',
  'openai/gpt-4.1',
  'deepseek/deepseek-r1',
];

export function ProviderModal() {
  const store = useCommandStore();
  const [tab, setTab] = useState<ProviderTab>('openrouter');
  const [apiKey, setApiKey] = useState('');
  const [openRouterModel, setOpenRouterModel] = useState(OPENROUTER_DEFAULT_MODEL);
  const [ollamaUrl, setOllamaUrl] = useState('http://127.0.0.1:11434');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [ollamaModels, setOllamaModels] = useState<ModelInfo[]>(store.ollamaModels);

  useEffect(() => {
    setOllamaModels(store.ollamaModels);
  }, [store.ollamaModels]);

  useEffect(() => {
    const orProv = store.providers.find((p) => p.id === 'openrouter');
    if (orProv?.model) setOpenRouterModel(orProv.model);
  }, [store.providers]);

  useEffect(() => {
    setApiKey('');
    setFeedback(null);
  }, [tab]);

  const currentInfo = store.providers.find((p) => p.id === tab);
  const activeTabMeta = TABS.find((t) => t.id === tab) || TABS[0];

  const handleSaveKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = apiKey.trim();
    const chosenModel =
      tab === 'openrouter' ? (openRouterModel.trim() || OPENROUTER_DEFAULT_MODEL) : undefined;
    if (!cleaned && !(tab === 'openrouter' && currentInfo?.configured && chosenModel)) return;
    setBusy(true);
    setFeedback(null);
    try {
      if (cleaned) {
        const check = await validateProviderKey(tab, cleaned);
        if (!check.ok) {
          setFeedback({ ok: false, text: check.error || 'Provider rejected key.' });
          return;
        }
      }
      const saved = await saveProviderEngineKey(tab, cleaned, undefined, chosenModel);
      if (!saved.ok) {
        setFeedback({ ok: false, text: saved.error || 'Could not save provider configuration.' });
        return;
      }
      setApiKey('');
      setFeedback({
        ok: true,
        text: chosenModel
          ? `Saved in ${store.keychainMode ? 'OS Keychain' : 'sidecar store'} · Default model: ${saved.model || chosenModel}`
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
      const res = await fetchProviderModels('ollama', ollamaUrl);
      setOllamaModels(res.models);
      if (res.models.length > 0) {
        setFeedback({ ok: true, text: `Discovered ${res.models.length} local Ollama model(s).` });
      } else {
        setFeedback({
          ok: false,
          text: res.error || `No models found at ${ollamaUrl}. Ensure Ollama is running.`,
        });
      }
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
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-700/70 bg-[#0b1019]/95 shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <Server className="h-4 w-4 text-cyan-400" />
                <div>
                  <h2 className="font-mono text-xs font-semibold tracking-wider text-slate-100">
                    ENGINES & PROVIDERS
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

            {/* Provider Tabs */}
            <div className="flex gap-1 overflow-x-auto border-b border-slate-800/80 bg-slate-950/50 px-4 py-2">
              {TABS.map((t) => {
                const info = store.providers.find((p) => p.id === t.id);
                const configured = Boolean(info?.configured) || (t.id === 'ollama' && ollamaModels.length > 0);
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
            <div className="space-y-4 p-5">
              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 font-mono text-[11px]">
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

              {tab === 'ollama' ? (
                <div className="space-y-3">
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
                      className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/20 px-3.5 py-2 font-mono text-xs text-cyan-100 transition hover:bg-cyan-500/30 disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
                      Scan Local
                    </button>
                  </div>

                  <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/50 p-2.5">
                    {ollamaModels.length === 0 ? (
                      <div className="py-4 text-center font-mono text-[11px] text-slate-500">
                        No local Ollama models detected yet. Click Scan Local to query 127.0.0.1:11434.
                      </div>
                    ) : (
                      ollamaModels.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-slate-900/60 px-3 py-1.5 font-mono text-[11px]"
                        >
                          <span className="inline-flex items-center gap-1.5 text-slate-200">
                            <Cpu className="h-3.5 w-3.5 text-cyan-400" />
                            {m.id}
                          </span>
                          {m.context_length ? (
                            <span className="text-[10px] text-slate-500">
                              {Math.round(m.context_length / 1000)}k ctx
                            </span>
                          ) : null}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : (
                <form onSubmit={(e) => void handleSaveKey(e)} className="space-y-3">
                  {tab === 'openrouter' && (
                    <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/50 p-3">
                      <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                        <span>DEFAULT OPENROUTER MODEL</span>
                        <span className="text-cyan-300">{openRouterModel || OPENROUTER_DEFAULT_MODEL}</span>
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <select
                          aria-label="Select OpenRouter preset model"
                          value={OPENROUTER_MODEL_PRESETS.includes(openRouterModel) ? openRouterModel : '__custom__'}
                          onChange={(e) => {
                            if (e.target.value !== '__custom__') setOpenRouterModel(e.target.value);
                          }}
                          className="rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                        >
                          {OPENROUTER_MODEL_PRESETS.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                          <option value="__custom__">Custom model ID…</option>
                        </select>
                        <input
                          type="text"
                          value={openRouterModel}
                          onChange={(e) => setOpenRouterModel(e.target.value)}
                          placeholder={OPENROUTER_DEFAULT_MODEL}
                          className="flex-1 rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      type="password"
                      autoComplete="off"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder={
                        tab === 'openrouter' && currentInfo?.configured
                          ? 'Key already saved (leave blank to update model only)'
                          : activeTabMeta.placeholder
                      }
                      className="flex-1 rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                    />
                    <button
                      type="submit"
                      disabled={busy || (!apiKey.trim() && !(tab === 'openrouter' && currentInfo?.configured))}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/20 px-4 py-2 font-mono text-xs font-medium text-cyan-100 transition hover:bg-cyan-500/30 disabled:opacity-40"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {busy ? 'Saving…' : apiKey.trim() ? 'Verify & Save' : 'Save Model'}
                    </button>
                  </div>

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
                </form>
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
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
