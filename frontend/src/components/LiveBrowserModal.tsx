import { useMemo } from 'react';
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  Link2,
  Loader2,
  Maximize2,
  Minimize2,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
  AlertCircle,
} from 'lucide-react';
import { commandActions, useCommandStore } from '../store/commandStore';
import type { BrowserActivityEntry } from '../types/cerberus';

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return '';
  }
}

function actionBadge(action: BrowserActivityEntry['action']) {
  if (action === 'search') {
    return {
      label: 'SEARCH',
      icon: Search,
      cls: 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200',
    };
  }
  if (action === 'extract') {
    return {
      label: 'EXTRACT',
      icon: FileText,
      cls: 'border-violet-400/40 bg-violet-500/15 text-violet-200',
    };
  }
  return {
    label: 'VISIT',
    icon: Globe,
    cls: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
  };
}

function ReaderPreview({ text }: { text: string }) {
  const lines = useMemo(() => String(text || '').split(/\r?\n/), [text]);
  if (!text.trim()) {
    return (
      <div className="flex h-full min-h-[180px] flex-col items-center justify-center text-center text-slate-500">
        <Globe className="mb-2 h-6 w-6 opacity-50" />
        <p className="text-xs">No page excerpt captured yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2 text-[12.5px] leading-relaxed text-slate-200">
      {lines.slice(0, 140).map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} className="h-1" />;
        if (line.startsWith('### ')) {
          return (
            <h4 key={idx} className="pt-2 font-mono text-xs font-bold uppercase tracking-wider text-cyan-300">
              {line.slice(4)}
            </h4>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h3 key={idx} className="pt-2.5 text-sm font-bold text-slate-100">
              {line.slice(3)}
            </h3>
          );
        }
        if (line.startsWith('# ')) {
          return (
            <h2 key={idx} className="border-b border-slate-800 pb-1 text-base font-bold text-white">
              {line.slice(2)}
            </h2>
          );
        }
        if (line.startsWith('- ') || line.startsWith('* ') || /^\d+\.\s/.test(line)) {
          return (
            <div key={idx} className="flex gap-2 pl-2 text-slate-200">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400/80" />
              <span className="break-words">{line.replace(/^[-*]\s+|\d+\.\s+/, '')}</span>
            </div>
          );
        }
        return (
          <p key={idx} className="break-words text-slate-300">
            {line}
          </p>
        );
      })}
    </div>
  );
}

export function LiveBrowserModal() {
  const store = useCommandStore();
  const isOpen = store.browserModalOpen || store.browserPipMode;
  const isPip = store.browserPipMode && !store.browserModalOpen;

  const entries = store.browserActivities;
  const activeEntry = useMemo(
    () =>
      entries.find((e) => e.id === store.selectedBrowserActivityId) ||
      entries[0] ||
      null,
    [entries, store.selectedBrowserActivityId]
  );

  const loadingCount = entries.filter((e) => e.status === 'loading').length;

  if (!isOpen) return null;

  // Compact Picture-in-Picture (PiP) Floating Viewport
  if (isPip) {
    const badge = activeEntry ? actionBadge(activeEntry.action) : null;
    const BadgeIcon = badge?.icon || Globe;
    return (
      <div
        role="region"
        aria-label="Live Agent Browser PiP"
        className="fixed bottom-24 left-4 z-40 flex w-[430px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-cyan-500/45 bg-[#090f1b]/95 font-mono shadow-[0_20px_60px_rgba(0,0,0,0.75)] backdrop-blur-2xl"
      >
        {/* PiP Header */}
        <div className="flex items-center justify-between border-b border-slate-800/90 bg-slate-950/85 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="relative flex h-2 w-2 shrink-0">
              {loadingCount > 0 && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-400 opacity-75" />
              )}
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${
                  loadingCount > 0 ? 'bg-cyan-400' : 'bg-emerald-400'
                }`}
              />
            </span>
            <span className="truncate text-[10.5px] font-bold uppercase tracking-wider text-slate-100">
              Live Agent Browser
            </span>
            {activeEntry && (
              <span className="rounded border border-cyan-500/35 bg-cyan-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-cyan-200">
                {activeEntry.agentLabel}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => commandActions.setBrowserModalOpen(true)}
              title="Expand to full Live Agent Browser"
              className="rounded p-1 text-slate-400 transition hover:bg-slate-800 hover:text-cyan-200"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => commandActions.setBrowserPipMode(false)}
              title="Close PiP"
              className="rounded p-1 text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Compact Address Bar */}
        {activeEntry ? (
          <div className="flex items-center gap-2 border-b border-slate-800/70 bg-slate-900/75 px-3 py-1.5 text-[10px]">
            <BadgeIcon className="h-3 w-3 shrink-0 text-cyan-400" />
            <span className="min-w-0 flex-1 truncate text-slate-200">
              {activeEntry.url || activeEntry.query || activeEntry.title}
            </span>
            {activeEntry.status === 'loading' ? (
              <Loader2 className="h-3 w-3 shrink-0 animate-spin text-cyan-400" />
            ) : (
              <span className="shrink-0 text-[9px] text-slate-400">{activeEntry.durationMs}ms</span>
            )}
          </div>
        ) : null}

        {/* Compact Content Preview */}
        <div className="max-h-[215px] overflow-y-auto p-3">
          {activeEntry?.screenshotDataUrl ? (
            <img
              src={activeEntry.screenshotDataUrl}
              alt={activeEntry.title}
              className="w-full rounded-lg border border-slate-700/70 object-cover"
            />
          ) : activeEntry ? (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-white">{activeEntry.title}</div>
              {activeEntry.status === 'loading' ? (
                <div className="flex items-center gap-2 py-4 text-[11px] text-cyan-300">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Agent is retrieving live web content…</span>
                </div>
              ) : (
                <p className="line-clamp-6 whitespace-pre-wrap font-sans text-[11.5px] leading-relaxed text-slate-300">
                  {activeEntry.extractedPreview || 'Completed web request.'}
                </p>
              )}
              {activeEntry.links.length > 0 && (
                <div className="pt-1 text-[9.5px] text-cyan-300">
                  {activeEntry.links.length} extracted source link{activeEntry.links.length === 1 ? '' : 's'}
                </div>
              )}
            </div>
          ) : (
            <div className="py-6 text-center text-[11px] text-slate-400">
              Waiting for agent web search or page visit…
            </div>
          )}
        </div>
      </div>
    );
  }

  const activeBadge = activeEntry ? actionBadge(activeEntry.action) : null;
  const ActiveActionIcon = activeBadge?.icon || Globe;

  return (
    <div
      role="dialog"
      aria-label="Live Agent Browser"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-md"
      onClick={() => commandActions.setBrowserModalOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[84vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#080d18]/97 shadow-[0_30px_90px_rgba(0,0,0,0.85)]"
      >
        {/* Top Browser Chrome Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/90 px-4 py-2.5 font-mono">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-500/35 bg-cyan-500/15">
              <Globe className="h-4 w-4 text-cyan-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-100">
                  Live Agent Web Browser
                </span>
                {loadingCount > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/50 bg-cyan-500/15 px-2 py-0.5 text-[9.5px] font-semibold text-cyan-200">
                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                    {loadingCount} ACTIVE
                  </span>
                ) : (
                  <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[9.5px] text-slate-400">
                    {entries.length} {entries.length === 1 ? 'EVENT' : 'EVENTS'}
                  </span>
                )}
              </div>
              <p className="text-[10px] text-slate-400">
                Real-time stream of agent web searches, visited URLs, reader previews & Chromium captures
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Auto-Pop PiP Toggle */}
            <button
              type="button"
              onClick={() => commandActions.setBrowserAutoPip(!store.browserAutoPip)}
              title="Automatically pop compact Picture-in-Picture viewport when an agent begins web research"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10px] transition ${
                store.browserAutoPip
                  ? 'border-cyan-400/55 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-700 bg-slate-900/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="h-3 w-3" />
              <span>Auto-Pop PiP: {store.browserAutoPip ? 'ON' : 'OFF'}</span>
            </button>

            {/* Optional Playwright Live Chromium Screenshots Toggle */}
            <button
              type="button"
              onClick={() => void commandActions.toggleBrowserLiveCapture(!store.browserLiveCaptureEnabled)}
              title={
                store.browserPlaywrightAvailable
                  ? 'Capture real headless Chromium page screenshots during web_fetch runs'
                  : 'Playwright not detected on host — toggle enables Chromium capture once Playwright is installed'
              }
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10px] transition ${
                store.browserLiveCaptureEnabled
                  ? 'border-emerald-400/55 bg-emerald-500/15 text-emerald-200'
                  : 'border-slate-700 bg-slate-900/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Camera className="h-3 w-3" />
              <span>
                Live Screenshots: {store.browserLiveCaptureEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => commandActions.setBrowserPipMode(true)}
              title="Switch to compact Picture-in-Picture mode"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/80 px-2 py-1 text-[10px] text-slate-300 transition hover:border-cyan-400/50 hover:text-cyan-100"
            >
              <Minimize2 className="h-3 w-3" />
              <span>PiP</span>
            </button>

            <button
              type="button"
              onClick={() => commandActions.refreshBrowserSession()}
              title="Refresh session history"
              className="rounded-lg border border-slate-700 bg-slate-900/80 p-1.5 text-slate-400 transition hover:border-cyan-400/50 hover:text-cyan-200"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>

            {entries.length > 0 && (
              <button
                type="button"
                onClick={() => void commandActions.clearBrowserActivities()}
                title="Clear browser session history"
                className="rounded-lg border border-slate-700 bg-slate-900/80 p-1.5 text-slate-400 transition hover:border-rose-400/50 hover:text-rose-200"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => commandActions.setBrowserModalOpen(false)}
              aria-label="Close Live Agent Browser"
              className="rounded-lg border border-slate-700 bg-slate-900/80 p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Browser Address Bar */}
        <div className="flex items-center gap-2.5 border-b border-slate-800/85 bg-[#0c1322] px-4 py-2 font-mono">
          {activeEntry ? (
            <>
              <span className="shrink-0 rounded-md border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold tracking-wider text-cyan-200">
                {activeEntry.agentLabel}
              </span>
              {activeBadge && (
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[9.5px] font-semibold ${activeBadge.cls}`}
                >
                  <ActiveActionIcon className="h-3 w-3" />
                  {activeBadge.label}
                </span>
              )}
              <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-700/80 bg-slate-950/90 px-3 py-1.5 text-[11px] text-slate-200">
                {activeEntry.status === 'loading' ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-cyan-400" />
                ) : activeEntry.status === 'error' ? (
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                )}
                <span className="min-w-0 flex-1 truncate">
                  {activeEntry.url || (activeEntry.query ? `search:// ${activeEntry.query}` : activeEntry.title)}
                </span>
                {activeEntry.durationMs > 0 && (
                  <span className="shrink-0 text-[10px] text-slate-500">{activeEntry.durationMs} ms</span>
                )}
              </div>
              {activeEntry.url && /^https?:\/\//i.test(activeEntry.url) && (
                <a
                  href={activeEntry.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[10px] text-slate-200 transition hover:border-cyan-400/60 hover:text-cyan-200"
                >
                  <ExternalLink className="h-3 w-3" />
                  <span>Open</span>
                </a>
              )}
            </>
          ) : (
            <div className="flex flex-1 items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-1.5 text-[11px] text-slate-500">
              <Globe className="h-3.5 w-3.5" />
              <span>about:cereberus-live-browser — waiting for agent web_search / web_fetch / browser_* activity</span>
            </div>
          )}
        </div>

        {/* Clickable Session History Strip */}
        {entries.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-800/80 bg-[#090f1c] px-4 py-2 font-mono">
            {entries.map((entry) => {
              const selected = activeEntry?.id === entry.id;
              const Icon = entry.action === 'search' ? Search : entry.action === 'extract' ? FileText : Globe;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => commandActions.selectBrowserActivity(entry.id)}
                  className={`flex max-w-[230px] shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-left text-[10px] transition ${
                    selected
                      ? 'border-cyan-400/75 bg-cyan-500/15 text-cyan-100'
                      : 'border-slate-800 bg-slate-900/75 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                  }`}
                >
                  {entry.status === 'loading' ? (
                    <Loader2 className="h-3 w-3 shrink-0 animate-spin text-cyan-400" />
                  ) : (
                    <Icon className="h-3 w-3 shrink-0 text-cyan-400/80" />
                  )}
                  <span className="rounded bg-slate-800 px-1 py-0.5 text-[8.5px] font-semibold text-slate-300">
                    {entry.agentLabel.slice(0, 10)}
                  </span>
                  <span className="truncate">{entry.query || entry.title || entry.url}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Main Viewport + Extracted Links/Highlights Side Strip */}
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
          {/* Primary Viewport (Screenshot or Clean Reader Preview) */}
          <div className="flex min-h-0 flex-col overflow-y-auto border-b border-slate-800/80 p-5 lg:col-span-8 lg:border-b-0 lg:border-r">
            {activeEntry ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800/70 pb-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-white">{activeEntry.title}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[10px] text-slate-400">
                      <span>Agent: {activeEntry.agentLabel}</span>
                      <span>·</span>
                      <span>Tool: {activeEntry.toolName || activeEntry.action}</span>
                      <span>·</span>
                      <span>{formatTime(activeEntry.ts)}</span>
                      {activeEntry.durationMs > 0 && (
                        <>
                          <span>·</span>
                          <span>{activeEntry.durationMs}ms</span>
                        </>
                      )}
                    </div>
                  </div>
                  {activeEntry.screenshotDataUrl && (
                    <span className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[9.5px] text-emerald-200">
                      LIVE CHROMIUM FRAME
                    </span>
                  )}
                </div>

                {activeEntry.screenshotDataUrl && (
                  <div className="overflow-hidden rounded-xl border border-slate-700/80 bg-black shadow-lg">
                    <img
                      src={activeEntry.screenshotDataUrl}
                      alt={`Captured viewport for ${activeEntry.title}`}
                      className="max-h-[420px] w-full object-contain"
                    />
                  </div>
                )}

                {activeEntry.status === 'loading' ? (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-cyan-500/25 bg-cyan-950/15 py-12 font-mono text-cyan-200">
                    <Loader2 className="mb-3 h-7 w-7 animate-spin text-cyan-400" />
                    <div className="text-xs font-semibold">
                      {activeEntry.action === 'search'
                        ? `Searching web for "${activeEntry.query}"…`
                        : `Fetching ${activeEntry.url || 'target page'}…`}
                    </div>
                    <p className="mt-1 text-[10.5px] text-slate-400">
                      Live reader preview and extracted links will stream in automatically.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-800/90 bg-slate-950/65 p-4">
                    <div className="mb-2.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-500">
                      <span>Live Reader Preview</span>
                      <span>{activeEntry.extractedPreview.length.toLocaleString()} chars</span>
                    </div>
                    <ReaderPreview text={activeEntry.extractedPreview} />
                  </div>
                )}
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-500/30 bg-cyan-500/10">
                  <Globe className="h-7 w-7 text-cyan-300" />
                </div>
                <h3 className="text-sm font-bold text-slate-100">Live Agent Browser Standing By</h3>
                <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
                  Whenever OVERSEER or a specialist sub-agent (such as WEB-RESEARCHER or COMPETITOR-ANALYST) runs{' '}
                  <code className="rounded bg-slate-800 px-1 py-0.5 text-cyan-300">web_search</code>,{' '}
                  <code className="rounded bg-slate-800 px-1 py-0.5 text-cyan-300">web_fetch</code>, or{' '}
                  <code className="rounded bg-slate-800 px-1 py-0.5 text-cyan-300">browser_*</code>, their live
                  queries, visited URLs, page excerpts, and Chromium screenshots stream here in real time.
                </p>
              </div>
            )}
          </div>

          {/* Right Side Strip: Extracted Links & Key Sources */}
          <div className="flex min-h-0 flex-col overflow-y-auto bg-[#070b14]/80 p-4 font-mono lg:col-span-4">
            <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-200">
                <Link2 className="h-3.5 w-3.5 text-cyan-400" />
                <span>Extracted Links & Sources</span>
              </div>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9.5px] text-slate-300">
                {activeEntry?.links.length || 0}
              </span>
            </div>

            {activeEntry && activeEntry.links.length > 0 ? (
              <div className="space-y-2">
                {activeEntry.links.map((lnk, idx) => (
                  <a
                    key={`${lnk.url}-${idx}`}
                    href={lnk.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block rounded-xl border border-slate-800/90 bg-slate-900/60 p-2.5 transition hover:border-cyan-400/50 hover:bg-slate-900"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="line-clamp-2 text-[11px] font-semibold text-slate-100 group-hover:text-cyan-200">
                        {lnk.title}
                      </span>
                      <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 text-slate-500 group-hover:text-cyan-300" />
                    </div>
                    <div className="mt-1 truncate text-[9.5px] text-cyan-400/80">{lnk.url}</div>
                    {lnk.snippet && (
                      <p className="mt-1 line-clamp-2 font-sans text-[10.5px] leading-snug text-slate-400">
                        {lnk.snippet}
                      </p>
                    )}
                  </a>
                ))}
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center py-8 text-center text-[11px] text-slate-500">
                <Link2 className="mb-2 h-5 w-5 opacity-40" />
                <span>Extracted URLs & citations from active searches appear here.</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
