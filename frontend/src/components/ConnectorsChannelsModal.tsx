import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MessageSquare, Plug, Plus, Trash2, Unplug, X } from 'lucide-react';
import { commandActions, useCommandStore } from '../store/commandStore';

export function ConnectorsChannelsModal() {
  const store = useCommandStore();
  const [tab, setTab] = useState<'mcp' | 'channels'>('mcp');
  const [connId, setConnId] = useState('');
  const [transport, setTransport] = useState<'http' | 'stdio'>('http');
  const [url, setUrl] = useState('');
  const [command, setCommand] = useState('');
  const [bearer, setBearer] = useState('');
  const [channelId, setChannelId] = useState('telegram');
  const [channelToken, setChannelToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSaveConnector = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!connId.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const cfg: Record<string, unknown> = {
        id: connId.trim(),
        transport,
        enabled: true,
        ...(transport === 'http'
          ? { url: url.trim(), ...(bearer.trim() ? { headers: { Authorization: `Bearer ${bearer.trim()}` } } : {}) }
          : { command: command.trim(), agentId: store.selectedAgentId || 'agent' }),
      };
      const r = await commandActions.saveConnector(cfg);
      if (r.ok) {
        setConnId('');
        setUrl('');
        setCommand('');
        setBearer('');
        setFeedback({ ok: true, text: 'MCP connector saved and verified by sidecar.' });
      } else {
        setFeedback({ ok: false, text: r.error || 'Connector rejected by sidecar' });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleConnectChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!channelToken.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const r = await commandActions.connectMessagingChannel(channelId, { token: channelToken.trim() });
      if (r.ok) {
        setChannelToken('');
        setFeedback({ ok: true, text: `${channelId.toUpperCase()} bridge connected.` });
      } else {
        setFeedback({ ok: false, text: r.error || `Could not connect ${channelId}` });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {store.connectorsModalOpen && (
        <motion.div
          key="conn-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          onClick={() => commandActions.setConnectorsModalOpen(false)}
        >
          <motion.div
            key="conn-dialog"
            initial={{ scale: 0.96, y: 12, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 12, opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700/70 bg-[#0b1019]/95 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <Plug className="h-4 w-4 text-cyan-400" />
                <div>
                  <h2 className="font-mono text-xs font-semibold tracking-wider text-slate-100">
                    MCP CONNECTORS & MESSAGING CHANNELS
                  </h2>
                  <p className="font-mono text-[10px] text-slate-400">
                    Attach HTTP/stdio MCP servers and Telegram, Discord, Slack, Signal, or Matrix bridges
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => commandActions.setConnectorsModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex gap-1 border-b border-slate-800/80 bg-slate-950/50 px-4 py-2 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => { setTab('mcp'); setFeedback(null); }}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  tab === 'mcp'
                    ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/50'
                    : 'text-slate-400 hover:bg-slate-800/60'
                }`}
              >
                <Plug className="h-3.5 w-3.5" />
                MCP Servers ({store.connectors.length})
              </button>
              <button
                type="button"
                onClick={() => { setTab('channels'); setFeedback(null); }}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  tab === 'channels'
                    ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/50'
                    : 'text-slate-400 hover:bg-slate-800/60'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Messaging Channels ({store.channels.filter((c) => c.connected).length}/5)
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {tab === 'mcp' ? (
                <>
                  <form onSubmit={(e) => void handleSaveConnector(e)} className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <input
                        type="text"
                        required
                        value={connId}
                        onChange={(e) => setConnId(e.target.value)}
                        placeholder="Connector ID (e.g. odoo-erp)"
                        className="rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                      />
                      <select
                        value={transport}
                        onChange={(e) => setTransport(e.target.value as 'http' | 'stdio')}
                        className="rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100"
                      >
                        <option value="http">HTTP / Streamable MCP</option>
                        <option value="stdio">Local stdio (Safe Cell)</option>
                      </select>
                      <button
                        type="submit"
                        disabled={busy || !connId.trim()}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-500/45 bg-cyan-500/20 px-3 py-1.5 font-mono text-xs text-cyan-100 hover:bg-cyan-500/30 disabled:opacity-45"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Attach Server
                      </button>
                    </div>
                    {transport === 'http' ? (
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <input
                          type="url"
                          required
                          value={url}
                          onChange={(e) => setUrl(e.target.value)}
                          placeholder="https://mcp.example.internal/sse"
                          className="rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                        />
                        <input
                          type="password"
                          value={bearer}
                          onChange={(e) => setBearer(e.target.value)}
                          placeholder="Optional Bearer API Key (stored in sidecar)"
                          className="rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                        />
                      </div>
                    ) : (
                      <input
                        type="text"
                        required
                        value={command}
                        onChange={(e) => setCommand(e.target.value)}
                        placeholder="Command (e.g. npx -y @modelcontextprotocol/server-postgres)"
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                      />
                    )}
                  </form>

                  <div className="space-y-2">
                    {store.connectors.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center font-mono text-xs text-slate-500">
                        No external MCP servers attached yet.
                      </div>
                    ) : (
                      store.connectors.map((c) => (
                        <div key={c.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 font-mono text-xs">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className={`h-2 w-2 rounded-full ${c.connected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                              <span className="font-semibold text-slate-100">{c.id}</span>
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] uppercase text-slate-400">
                                {c.transport}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[10px] text-slate-400">
                              {c.url || c.command} · {c.toolsCount || 0} tools
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void commandActions.deleteConnector(c.id)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-950/40 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {store.channels.map((ch) => (
                      <div key={ch.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 font-mono text-xs">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className={`h-2 w-2 rounded-full ${ch.connected ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-slate-600'}`} />
                            <span className="font-semibold text-slate-100">{ch.label}</span>
                          </div>
                          <div className="mt-0.5 text-[10px] text-slate-400">
                            {ch.state}{ch.detail ? ` · ${ch.detail}` : ''}
                          </div>
                        </div>
                        {ch.connected ? (
                          <button
                            type="button"
                            onClick={() => void commandActions.disconnectMessagingChannel(ch.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/30 px-2 py-1 text-[10px] text-rose-200 hover:bg-rose-900/40"
                          >
                            <Unplug className="h-3 w-3" />
                            Disconnect
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setChannelId(ch.id)}
                            className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200"
                          >
                            Configure
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <form onSubmit={(e) => void handleConnectChannel(e)} className="flex flex-wrap gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                    <select
                      value={channelId}
                      onChange={(e) => setChannelId(e.target.value)}
                      className="rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100"
                    >
                      <option value="telegram">Telegram Bot</option>
                      <option value="discord">Discord Bot</option>
                      <option value="slack">Slack Bot</option>
                      <option value="signal">Signal Bridge</option>
                      <option value="matrix">Matrix Homeserver</option>
                    </select>
                    <input
                      type="password"
                      required
                      value={channelToken}
                      onChange={(e) => setChannelToken(e.target.value)}
                      placeholder="Bot Token / Access Token (stored in OS Keychain / Sidecar)"
                      className="min-w-[200px] flex-1 rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                    />
                    <button
                      type="submit"
                      disabled={busy || !channelToken.trim()}
                      className="rounded-xl border border-cyan-500/45 bg-cyan-500/20 px-4 py-1.5 font-mono text-xs text-cyan-100 hover:bg-cyan-500/30 disabled:opacity-45"
                    >
                      Connect
                    </button>
                  </form>
                </>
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
