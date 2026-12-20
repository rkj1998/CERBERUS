import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FileJson,
  FileText,
  FolderOpen,
  Inbox,
  Maximize2,
  Minimize2,
  ShieldAlert,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { exportTranscriptToOutbox, openProjectFileInTab } from '../lib/api';
import { buildFileUrl } from '../lib/tickets';
import { commandActions, useCommandStore } from '../store/commandStore';
import {
  AgentHandoffCard,
  AssistantDecisionCard,
  ToolCallCard,
} from './TranscriptCards';
import { SquadSetupCard } from './SquadSetupCard';

const INSPECTOR_WIDTH_KEY = 'cereberus.inspectorWidthPx';
const MIN_WIDTH = 340;
const COMPACT_WIDTH = 400;

function clampDrawerWidth(px: number): number {
  const maxPx = typeof window !== 'undefined' ? Math.max(MIN_WIDTH, Math.round(window.innerWidth * 0.65)) : 920;
  return Math.max(MIN_WIDTH, Math.min(maxPx, Math.round(px)));
}

function readInitialDrawerWidth(): number {
  try {
    const raw = window.localStorage.getItem(INSPECTOR_WIDTH_KEY);
    if (raw) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= MIN_WIDTH) return clampDrawerWidth(parsed);
    }
  } catch {
    // ignore
  }
  return COMPACT_WIDTH;
}

function triggerBrowserDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function InspectorDrawer() {
  const store = useCommandStore();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [drawerWidth, setDrawerWidth] = useState<number>(readInitialDrawerWidth);
  const [resizing, setResizing] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [copiedPath, setCopiedPath] = useState(false);
  const dragRef = useRef<{ startX: number; startW: number } | null>(null);

  const selectedAgent = store.agents[store.selectedAgentId] || Object.values(store.agents)[0];
  const transcript = store.transcript.filter(
    (t) => !store.selectedAgentId || t.agentId === store.selectedAgentId
  );

  let lastAssistantId = '';
  for (let i = transcript.length - 1; i >= 0; i--) {
    if (transcript[i].role === 'assistant') {
      lastAssistantId = transcript[i].id;
      break;
    }
  }

  useEffect(() => {
    if (scrollRef.current && store.inspectorTab === 'transcript') {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcript.length, store.inspectorTab]);

  useEffect(() => {
    const onResize = () => setDrawerWidth((w) => clampDrawerWidth(w));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const persistWidth = useCallback((w: number) => {
    try {
      window.localStorage.setItem(INSPECTOR_WIDTH_KEY, String(Math.round(w)));
    } catch {
      // ignore
    }
  }, []);

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragRef.current = { startX: e.clientX, startW: drawerWidth };
    setResizing(true);
    const onMove = (ev: PointerEvent) => {
      if (!dragRef.current) return;
      const delta = dragRef.current.startX - ev.clientX;
      const next = clampDrawerWidth(dragRef.current.startW + delta);
      setDrawerWidth(next);
    };
    const onUp = (ev: PointerEvent) => {
      if (dragRef.current) {
        const delta = dragRef.current.startX - ev.clientX;
        const finalW = clampDrawerWidth(dragRef.current.startW + delta);
        setDrawerWidth(finalW);
        persistWidth(finalW);
      }
      dragRef.current = null;
      setResizing(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const wideTargetPx = typeof window !== 'undefined' ? clampDrawerWidth(Math.min(Math.round(window.innerWidth * 0.56), 780)) : 740;
  const isWide = drawerWidth >= 520;
  const toggleWideCompact = () => {
    const next = isWide ? COMPACT_WIDTH : wideTargetPx;
    setDrawerWidth(next);
    persistWidth(next);
  };

  const activeProject = store.projects.find((p) => p.id === store.activeProjectId);
  const activeSession = store.sessions.find((s) => s.id === store.activeSessionId);

  const buildMarkdownTranscript = (): string => {
    const nowIso = new Date().toISOString();
    const totalUsd = Object.values(store.agents).reduce((acc, a) => acc + (a.usd || 0), 0);
    const totalTok = Object.values(store.agents).reduce((acc, a) => acc + (a.tokensIn || 0) + (a.tokensOut || 0), 0);
    const lines: string[] = [
      `# CEREBERUS Session Transcript`,
      ``,
      `- **Project:** ${activeProject?.name || store.activeProjectId || 'Default Command Workspace'} (\`${store.activeProjectId || 'default'}\`)`,
      `- **Session:** ${activeSession?.title || store.activeSessionId || 'Session #1'}`,
      `- **Agent Focus:** ${selectedAgent?.label || 'OVERSEER'}`,
      `- **Exported:** ${nowIso}`,
      `- **Cumulative Spend:** $${totalUsd.toFixed(4)} · **Total Tokens:** ${totalTok.toLocaleString()} · **Cache Saved:** $${store.cacheStats.global.totalUsdSaved.toFixed(4)}`,
      ``,
      `---`,
      ``,
    ];

    for (const entry of transcript) {
      const stamp = new Date(entry.ts).toLocaleTimeString();
      if (entry.role === 'user') {
        lines.push(`## Operator Directive (${stamp})`, ``, entry.text, ``);
      } else if (entry.role === 'assistant') {
        lines.push(`## ${selectedAgent?.label || 'OVERSEER'} Response (${stamp})`, ``);
        if (entry.thinkingTrace) {
          lines.push(
            `<details>`,
            `<summary>Overseer Thinking Summary (${entry.thinkingTrace.length.toLocaleString()} chars)</summary>`,
            ``,
            entry.thinkingTrace,
            ``,
            `</details>`,
            ``
          );
        }
        if (entry.text) lines.push(entry.text, ``);
      } else if (entry.role === 'tool' && entry.handoff) {
        const h = entry.handoff;
        const metrics = [
          h.model ? `Model: \`${h.model}\`` : '',
          h.durationMs || entry.durationMs ? `Duration: ${Math.round((h.durationMs || entry.durationMs || 0) / 100) / 10}s` : '',
          typeof h.tokens === 'number' ? `Tokens: ${h.tokens.toLocaleString()}` : '',
          typeof h.costUsd === 'number' ? `Cost: $${h.costUsd.toFixed(4)}` : '',
        ].filter(Boolean).join(' · ');
        lines.push(`### Sub-Agent Delegation: ${h.fromLabel} → ${h.toLabel} (${stamp})`);
        if (metrics) lines.push(`> ${metrics}`);
        lines.push(``, `**Assigned Directive:**`, ``, h.assignedTask || h.taskSummary, ``);
        if (h.thinkingTrace) {
          lines.push(
            `<details>`,
            `<summary>${h.toLabel} Thinking Summary (${h.thinkingTrace.length.toLocaleString()} chars)</summary>`,
            ``,
            h.thinkingTrace,
            ``,
            `</details>`,
            ``
          );
        }
        if (h.toolCallsSummary && h.toolCallsSummary.length) {
          lines.push(`**Tools Invoked:** ${h.toolCallsSummary.map((t) => `\`${t}\``).join(', ')}`, ``);
        }
        if (h.findings || h.output) {
          lines.push(`**Sub-Agent Findings:**`, ``, h.findings || h.output || '', ``);
        }
      } else if (entry.role === 'tool') {
        lines.push(`- **Tool:** \`${entry.toolName || entry.text}\` (${entry.status || 'done'}${entry.durationMs ? `, ${entry.durationMs}ms` : ''})`);
      } else if (entry.role === 'error') {
        lines.push(`> **Error (${stamp}):** ${entry.text}`, ``);
      } else if (entry.role === 'system') {
        lines.push(`*${stamp} — ${entry.text}*`, ``);
      }
    }

    if (store.approvals.length > 0) {
      lines.push(`---`, ``, `## Pending Approval Gates`, ``);
      for (const ap of store.approvals) {
        lines.push(`- **${ap.tool}** (\`${ap.scope}\`): ${ap.argsSummary}`);
      }
      lines.push(``);
    }

    return lines.join('\n');
  };

  const handleExport = async (format: 'md' | 'json') => {
    setExportMenuOpen(false);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const slug = (activeProject?.name || 'cereberus')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'cereberus';
    const filename = `${slug}-transcript-${stamp}.${format}`;
    let content = '';
    if (format === 'md') {
      content = buildMarkdownTranscript();
      triggerBrowserDownload(filename, content, 'text/markdown;charset=utf-8');
    } else {
      const payload = {
        exportedAt: new Date().toISOString(),
        project: activeProject || { id: store.activeProjectId || 'default', name: 'Default Command Workspace' },
        session: activeSession || { id: store.activeSessionId || '', title: 'Session #1' },
        selectedAgentId: store.selectedAgentId,
        agents: store.agents,
        cacheStats: store.cacheStats.global,
        approvals: store.approvals,
        transcript,
      };
      content = JSON.stringify(payload, null, 2);
      triggerBrowserDownload(filename, content, 'application/json;charset=utf-8');
    }

    try {
      const saved = await exportTranscriptToOutbox({ format, filename, content });
      if (saved.ok) {
        setExportStatus(`Saved OUTBOX/${saved.relPath || `transcripts/${filename}`}`);
        commandActions.refreshOutbox();
      } else {
        setExportStatus(`Downloaded ${filename}`);
      }
    } catch {
      setExportStatus(`Downloaded ${filename}`);
    }
    window.setTimeout(() => setExportStatus(null), 3500);
  };

  const approvalCount = store.approvals.length;

  const handleImportLegacyWorkspace = async () => {
    setImportBusy(true);
    setImportMsg(null);
    try {
      const r = await commandActions.importStarNetWorkspace();
      if (r.ok) {
        setImportMsg(`Imported ${r.copiedFiles || 0} files (${r.agentsCount || 0} agents) from legacy workspace.`);
      } else {
        setImportMsg(r.error || 'Import failed');
      }
    } finally {
      setImportBusy(false);
    }
  };

  return (
    <div className="pointer-events-none fixed right-4 top-18 bottom-24 z-20 flex items-start gap-2">
      {!store.inspectorOpen && (
        <button
          type="button"
          onClick={() => commandActions.toggleInspector()}
          aria-label="Open inspector"
          className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-slate-700/50 bg-[#0b0f17]/78 px-2.5 py-2 font-mono text-[11px] text-slate-300 shadow-lg backdrop-blur-xl hover:border-cyan-400/50 hover:text-cyan-200"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <Terminal className="h-3.5 w-3.5 text-cyan-400" />
          {approvalCount > 0 && (
            <span className="rounded-full bg-amber-500/25 px-1.5 text-[10px] text-amber-300">
              {approvalCount}
            </span>
          )}
        </button>
      )}

      <AnimatePresence initial={false}>
        {store.inspectorOpen && (
          <motion.aside
            key="inspector-drawer"
            initial={{ x: 24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 24, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            style={{ width: `${drawerWidth}px` }}
            className={`pointer-events-auto relative flex h-full max-w-[65vw] min-w-[340px] flex-col overflow-hidden rounded-2xl border bg-[#0b0f17]/86 shadow-2xl backdrop-blur-xl ${
              resizing ? 'border-cyan-400/70 select-none' : 'border-slate-700/50'
            }`}
          >
            {/* Left-edge drag-to-resize handle */}
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize transcript drawer"
              onPointerDown={handleResizePointerDown}
              title="Drag to resize drawer (340px – 65vw)"
              className={`group absolute inset-y-0 left-0 z-30 w-2.5 cursor-ew-resize transition ${
                resizing ? 'bg-cyan-400/35' : 'hover:bg-cyan-400/20'
              }`}
            >
              <div
                className={`mx-auto mt-1/2 h-14 w-0.5 translate-y-[32vh] rounded-full transition ${
                  resizing ? 'bg-cyan-300' : 'bg-slate-600/50 group-hover:bg-cyan-300/90'
                }`}
              />
            </div>

            {/* Header + Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-800/80 px-3 py-2 pl-4">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => commandActions.setInspectorTab('transcript')}
                  className={`flex items-center gap-1.5 rounded-lg px-2 py-1 font-mono text-[11px] transition ${
                    store.inspectorTab === 'transcript'
                      ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40'
                      : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                  }`}
                >
                  <Terminal className="h-3 w-3" />
                  Transcript
                </button>
                <button
                  type="button"
                  onClick={() => commandActions.setInspectorTab('files')}
                  className={`flex items-center gap-1.5 rounded-lg px-2 py-1 font-mono text-[11px] transition ${
                    store.inspectorTab === 'files'
                      ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40'
                      : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                  }`}
                >
                  <FileCode2 className="h-3 w-3" />
                  Files
                </button>
                <button
                  type="button"
                  onClick={() => commandActions.setInspectorTab('approvals')}
                  className={`flex items-center gap-1.5 rounded-lg px-2 py-1 font-mono text-[11px] transition ${
                    store.inspectorTab === 'approvals'
                      ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40'
                      : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                  }`}
                >
                  <ShieldAlert className="h-3 w-3" />
                  Approvals
                  {approvalCount > 0 && (
                    <span className="rounded-full bg-amber-500/30 px-1.5 text-[9px] text-amber-200">
                      {approvalCount}
                    </span>
                  )}
                </button>
              </div>
              <div className="relative flex items-center gap-1">
                {/* Export Transcript Dropdown */}
                <button
                  type="button"
                  onClick={() => setExportMenuOpen((v) => !v)}
                  title="Export session transcript (Markdown or Full JSON)"
                  aria-label="Export transcript"
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] transition ${
                    exportMenuOpen
                      ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                      : 'border-slate-700/70 bg-slate-900/70 text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200'
                  }`}
                >
                  <Download className="h-3 w-3" />
                  <span>Export</span>
                </button>
                {exportMenuOpen && (
                  <div className="absolute right-0 top-full z-40 mt-1.5 w-56 overflow-hidden rounded-xl border border-slate-700/80 bg-[#0b1019]/98 p-1 font-mono text-[10.5px] shadow-2xl backdrop-blur-xl">
                    <button
                      type="button"
                      onClick={() => void handleExport('md')}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-slate-200 transition hover:bg-cyan-500/15 hover:text-cyan-100"
                    >
                      <FileText className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                      <div>
                        <div className="font-semibold">Export Markdown (.md)</div>
                        <div className="text-[9px] text-slate-400">Download + save to OUTBOX/transcripts/</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExport('json')}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-slate-200 transition hover:bg-amber-500/15 hover:text-amber-100"
                    >
                      <FileJson className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <div>
                        <div className="font-semibold">Export Full JSON (.json)</div>
                        <div className="text-[9px] text-slate-400">Raw tool payloads & full thinking traces</div>
                      </div>
                    </button>
                  </div>
                )}

                {/* Wide / Compact Width Toggle */}
                <button
                  type="button"
                  onClick={toggleWideCompact}
                  title={isWide ? 'Switch to Compact width (400px)' : 'Switch to Wide reading mode'}
                  aria-label={isWide ? 'Compact drawer width' : 'Wide drawer width'}
                  className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-1 font-mono text-[10px] transition ${
                    isWide
                      ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-700/70 bg-slate-900/70 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                  }`}
                >
                  {isWide ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
                  <span className="hidden sm:inline">{isWide ? 'Compact' : 'Wide'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => commandActions.toggleDevLogs()}
                  title={store.devLogsEnabled ? 'Hide raw JSON tool payloads & internal IDs' : 'Show raw JSON tool payloads & internal IDs'}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] transition ${
                    store.devLogsEnabled
                      ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700/70 bg-slate-900/70 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                  }`}
                >
                  <Code2 className="h-3 w-3" />
                  <span className="hidden sm:inline">Dev Logs</span>
                </button>
                <button
                  type="button"
                  onClick={() => commandActions.toggleInspector()}
                  aria-label="Collapse inspector"
                  className="rounded p-1 text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {exportStatus && (
              <div className="border-b border-emerald-500/30 bg-emerald-950/35 px-3.5 py-1 font-mono text-[10px] text-emerald-200">
                ✓ {exportStatus}
              </div>
            )}

            {/* Selected agent context bar */}
            <div className="flex items-center justify-between border-b border-slate-800/70 bg-slate-950/40 px-3.5 py-1.5 font-mono text-[10px] text-slate-400">
              <span>AGENT: {selectedAgent?.label || 'OVERSEER'}</span>
              <span>
                {store.devLogsEnabled
                  ? (selectedAgent?.runId ? `RUN ${selectedAgent.runId.slice(0, 12)}` : 'DEV LOGS ON')
                  : (selectedAgent?.status && selectedAgent.status !== 'idle' ? selectedAgent.status.toUpperCase() : 'STANDBY')}
              </span>
            </div>

            {/* Tab content */}
            <div ref={scrollRef} className="flex-1 space-y-2.5 overflow-y-auto p-3">
              {store.inspectorTab === 'transcript' && (
                <>
                  {/* Interactive Overseer Squad & Workspace Provisioning Cards (elicitation_form) */}
                  {store.elicitationForms.map((form) => (
                    <SquadSetupCard key={form.formId} form={form} />
                  ))}

                  {/* Interactive Task Brief multiple-choice cards */}
                  {store.taskBriefs.map((tb) => (
                    <div
                      key={tb.id}
                      className="rounded-xl border border-cyan-500/45 bg-cyan-950/25 p-3 font-mono text-xs"
                    >
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                        <Sparkles className="h-3 w-3" />
                        Task Brief Clarification
                      </div>
                      <div className="mt-1 text-slate-100">{tb.objective}</div>
                      {tb.assumptions.length > 0 && (
                        <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[10px] text-slate-400">
                          {tb.assumptions.slice(0, 3).map((a, i) => (
                            <li key={i}>{a}</li>
                          ))}
                        </ul>
                      )}
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {tb.options.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => void commandActions.answerTaskBrief(tb.id, tb.runId, opt)}
                            className="rounded-lg border border-cyan-400/45 bg-slate-950/80 px-2.5 py-1 text-[10px] text-cyan-100 transition hover:bg-cyan-500/25"
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}

                  {transcript.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center font-mono text-xs text-slate-500">
                      No transcript events yet. Dispatch a directive below or observe live SSE runs.
                    </div>
                  ) : (
                    transcript.map((item) => {
                      if (item.role === 'tool') {
                        return item.handoff ? (
                          <AgentHandoffCard key={item.id} item={item} devLogsEnabled={store.devLogsEnabled} />
                        ) : (
                          <ToolCallCard key={item.id} item={item} devLogsEnabled={store.devLogsEnabled} />
                        );
                      }
                      if (item.role === 'assistant') {
                        return (
                          <AssistantDecisionCard
                            key={item.id}
                            item={item}
                            isLatestAssistant={item.id === lastAssistantId}
                            hasPendingApproval={store.approvals.length > 0}
                            busy={store.activeRunAbort}
                            onApproveContinue={() => void commandActions.approveDecisionCard()}
                            onRequestChanges={() => void commandActions.requestChangesDecisionCard()}
                            onOpenStage={() => commandActions.openDecisionStage('summary')}
                            onRerunFresh={(promptText) => void commandActions.rerunFresh(promptText, item.agentId)}
                          />
                        );
                      }
                      return (
                        <div
                          key={item.id}
                          className={`rounded-xl border px-3 py-2 text-xs ${
                            item.role === 'user'
                              ? 'border-cyan-500/35 bg-cyan-950/25 text-cyan-50'
                              : item.role === 'error'
                                ? 'border-rose-500/40 bg-rose-950/30 text-rose-200'
                                : 'border-slate-800/80 bg-slate-950/50 font-mono text-[10px] text-slate-400'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="whitespace-pre-wrap break-words">{item.text}</div>
                            {item.role === 'user' && item.steerStatus && (
                              <span
                                className={`shrink-0 rounded-full border px-1.5 py-0.5 font-mono text-[8.5px] font-semibold uppercase tracking-wide ${
                                  item.steerStatus === 'applied'
                                    ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-300'
                                    : 'animate-pulse border-amber-500/45 bg-amber-950/50 text-amber-200'
                                }`}
                              >
                                {item.steerStatus}
                              </span>
                            )}
                            {item.fallbackBadge && (
                              <span className="shrink-0 rounded-full border border-amber-500/45 bg-amber-950/45 px-1.5 py-0.5 font-mono text-[8.5px] font-semibold text-amber-200">
                                fallback: {item.fallbackBadge}
                              </span>
                            )}
                          </div>
                          {store.devLogsEnabled && item.meta && (
                            <div className="mt-1 truncate font-mono text-[10px] text-slate-500">
                              {item.meta}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </>
              )}

              {store.inspectorTab === 'files' && (
                <>
                  <button
                    type="button"
                    onClick={() => commandActions.setOutboxModalOpen(true)}
                    className="flex w-full items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-950/25 px-3 py-2 font-mono text-[11px] text-emerald-200 transition hover:bg-emerald-900/35"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Inbox className="h-3.5 w-3.5" />
                      Open Outbox & Deliverables Front Door
                    </span>
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px]">
                      {store.outboxItems.length}
                    </span>
                  </button>

                  {(store.projectRootPath || store.projectWorkspacePath || store.workspaceStatus?.workspace) && (() => {
                    const resolvedPath =
                      store.projectRootPath ||
                      store.projectWorkspacePath ||
                      store.workspaceStatus?.workspace ||
                      '';
                    return (
                    <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-2.5 font-mono text-[10px]">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-[9px] uppercase tracking-wider text-slate-500">
                          Project Workspace Path
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(resolvedPath);
                              setCopiedPath(true);
                              window.setTimeout(() => setCopiedPath(false), 1800);
                            }}
                            className="inline-flex items-center gap-1 rounded border border-slate-700/80 bg-slate-900/80 px-1.5 py-0.5 text-[8.5px] text-slate-300 transition hover:border-cyan-400/50 hover:text-cyan-200"
                          >
                            {copiedPath ? <Check className="h-2.5 w-2.5 text-emerald-400" /> : <Copy className="h-2.5 w-2.5" />}
                            {copiedPath ? 'Copied' : 'Copy Path'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void commandActions.openProjectFolder('workspace')}
                            className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-950/35 px-1.5 py-0.5 text-[8.5px] text-cyan-200 transition hover:bg-cyan-900/45"
                          >
                            <FolderOpen className="h-2.5 w-2.5" />
                            Open in Explorer
                          </button>
                        </div>
                      </div>
                      <div className="mt-1 truncate text-slate-300" title={resolvedPath}>
                        {resolvedPath}
                      </div>
                      {store.workspaceStatus?.legacyStarNetFound && (
                        <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
                          <span className="text-[9px] text-amber-300/90">Legacy workspace detected</span>
                          <button
                            type="button"
                            disabled={importBusy}
                            onClick={() => void handleImportLegacyWorkspace()}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2 py-1 text-[9px] text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-45"
                          >
                            <Download className="h-3 w-3" />
                            {importBusy ? 'Importing…' : 'Import Legacy Workspace'}
                          </button>
                        </div>
                      )}
                      {importMsg && (
                        <div className="mt-1.5 text-[10px] text-emerald-300">{importMsg}</div>
                      )}
                    </div>
                    );
                  })()}

                  {/* Active Project Files (OUTBOX/ + workspace/) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between px-0.5 font-mono text-[9px] uppercase tracking-wider text-slate-400">
                      <span>Active Project Files ({store.projectFiles.length})</span>
                      <button
                        type="button"
                        onClick={() => commandActions.refreshOutbox()}
                        className="text-cyan-400 hover:text-cyan-200"
                      >
                        Refresh
                      </button>
                    </div>
                    {store.projectFiles.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-800 p-3 text-center font-mono text-[11px] text-slate-500">
                        No project workspace or OUTBOX files yet.
                      </div>
                    ) : (
                      store.projectFiles.map((pf) => (
                        <button
                          key={`${pf.scope}:${pf.relPath}`}
                          type="button"
                          onClick={() => void openProjectFileInTab(pf.scope, pf.relPath)}
                          className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/50 px-3 py-2 text-left font-mono text-[11px] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
                        >
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span
                              className={`shrink-0 rounded px-1 py-0.5 text-[8.5px] font-semibold uppercase ${
                                pf.scope === 'outbox'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-cyan-500/15 text-cyan-300'
                              }`}
                            >
                              {pf.scope}
                            </span>
                            <span className="truncate" title={pf.name}>
                              {pf.relPath}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5 text-[9px] text-slate-500">
                            <span>{pf.bytes >= 1024 ? `${(pf.bytes / 1024).toFixed(1)} KB` : `${pf.bytes} B`}</span>
                            <ExternalLink className="h-3 w-3" />
                          </div>
                        </button>
                      ))
                    )}
                  </div>

                  {selectedAgent?.files && selectedAgent.files.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <div className="px-0.5 font-mono text-[9px] uppercase tracking-wider text-slate-500">
                        Run Deliverables ({selectedAgent.files.length})
                      </div>
                      {selectedAgent.files.map((f) => (
                        <a
                          key={`${f.agentId}:${f.path}`}
                          href={buildFileUrl(f.agentId, f.path)}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/50 px-3 py-2 font-mono text-[11px] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
                        >
                          <span className="truncate">{f.path}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                        </a>
                      ))}
                    </div>
                  )}
                </>
              )}

              {store.inspectorTab === 'approvals' && (
                <>
                  {store.approvals.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center font-mono text-xs text-slate-500">
                      No pending approvals. Consent prompts will appear here automatically.
                    </div>
                  ) : (
                    store.approvals.map((p) => (
                      <div
                        key={p.promptId}
                        className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-3 font-mono text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-amber-200">{p.tool}</span>
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] uppercase text-amber-300">
                            {p.scope}
                          </span>
                        </div>
                        <div className="mt-1 break-words text-[11px] text-slate-300">
                          agent={p.agentId} · {p.argsSummary || p.promptId}
                        </div>
                        {p.kind === 'permission' && (
                          <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => void commandActions.decideApproval(p.promptId, p.runId, 'once')}
                              className="rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-2 py-1.5 text-[11px] text-emerald-300 transition hover:bg-emerald-900/50"
                            >
                              Allow Once
                            </button>
                            <button
                              type="button"
                              onClick={() => void commandActions.decideApproval(p.promptId, p.runId, 'session')}
                              className="rounded-lg border border-cyan-500/40 bg-cyan-950/40 px-2 py-1.5 text-[11px] text-cyan-200 transition hover:bg-cyan-900/50"
                            >
                              Session
                            </button>
                            <button
                              type="button"
                              onClick={() => void commandActions.decideApproval(p.promptId, p.runId, 'always')}
                              className="rounded-lg border border-sky-500/40 bg-sky-950/40 px-2 py-1.5 text-[11px] text-sky-200 transition hover:bg-sky-900/50"
                            >
                              Always
                            </button>
                            <button
                              type="button"
                              onClick={() => void commandActions.decideApproval(p.promptId, p.runId, 'deny')}
                              className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-2 py-1.5 text-[11px] text-rose-300 transition hover:bg-rose-900/50"
                            >
                              Deny
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </>
              )}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}
