import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Download,
  FileText,
  Inbox,
  Loader2,
  Maximize2,
  MessageSquareWarning,
  Minimize2,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { downloadOutboxFile, fetchOutboxPreview } from '../lib/api';
import { commandActions, useCommandStore } from '../store/commandStore';
import {
  extractKpis,
  parseMarkdownBlocks,
  renderInlineMarkdown,
  type KpiPill,
} from './TranscriptCards';

function formatGateDescription(tool: string, argsSummary: string): string {
  const s = String(argsSummary || '').trim();
  if (!s) return `Authorizing gated operation (${tool})`;
  if (!s.startsWith('{') && !s.startsWith('[')) return s;
  try {
    const obj = JSON.parse(s) as Record<string, unknown>;
    if (obj.summary) return String(obj.summary);
    if (obj.path || obj.file) return `Write to ${String(obj.path || obj.file)}`;
    if (obj.command || obj.cmd) return `Execute command: ${String(obj.command || obj.cmd)}`;
  } catch {
    // ignore
  }
  return `Authorizing gated operation (${tool})`;
}

export function DecisionStageModal() {
  const store = useCommandStore();
  const [steeringNote, setSteeringNote] = useState('');
  const [selectedFile, setSelectedFile] = useState<string>('');
  const [previewText, setPreviewText] = useState<string>('');
  const [previewBusy, setPreviewBusy] = useState(false);

  const approvalRequest = store.activeApprovalRequest;
  const pendingApproval =
    (approvalRequest?.promptId && store.approvals.find((a) => a.promptId === approvalRequest.promptId)) ||
    store.approvals.find((a) => a.kind === 'permission') ||
    store.approvals[0] ||
    null;

  const latestAssistant = useMemo(() => {
    for (let i = store.transcript.length - 1; i >= 0; i--) {
      const entry = store.transcript[i];
      if (entry.role === 'assistant' && entry.text.trim()) return entry;
    }
    return null;
  }, [store.transcript]);

  const activeSummaryMarkdown = useMemo(() => {
    if (approvalRequest && approvalRequest.markdown.trim()) return approvalRequest.markdown;
    return latestAssistant ? latestAssistant.text : '';
  }, [approvalRequest, latestAssistant]);

  const activeAgent =
    (pendingApproval && store.agents[pendingApproval.agentId]) ||
    (approvalRequest && store.agents[approvalRequest.agentId]) ||
    (latestAssistant && store.agents[latestAssistant.agentId]) ||
    store.agents[store.selectedAgentId] ||
    Object.values(store.agents)[0];

  const kpis = useMemo(
    () => (activeSummaryMarkdown ? extractKpis(activeSummaryMarkdown) : []),
    [activeSummaryMarkdown]
  );

  const blocks = useMemo(
    () => (activeSummaryMarkdown ? parseMarkdownBlocks(activeSummaryMarkdown) : []),
    [activeSummaryMarkdown]
  );

  const isOutboxApproval = Boolean(
    approvalRequest ||
      (pendingApproval &&
        (/render[_.]pdf/i.test(pendingApproval.tool) || /outbox/i.test(pendingApproval.argsSummary)))
  );
  const primaryApproveLabel = approvalRequest?.actionLabel
    || (isOutboxApproval ? 'Approve & Commit to Outbox' : 'Approve & Continue');

  // Auto-select the newest outbox item when switching to Deliverables tab
  useEffect(() => {
    if (!store.decisionStageOpen || store.decisionStageTab !== 'deliverables') return;
    if (!store.outboxItems.length) {
      setSelectedFile('');
      setPreviewText('');
      return;
    }
    const target =
      selectedFile && store.outboxItems.some((i) => i.name === selectedFile)
        ? selectedFile
        : store.outboxItems[0].name;
    setSelectedFile(target);
  }, [store.decisionStageOpen, store.decisionStageTab, store.outboxItems, selectedFile]);

  useEffect(() => {
    if (!store.decisionStageOpen || store.decisionStageTab !== 'deliverables' || !selectedFile) return;
    let cancelled = false;
    setPreviewBusy(true);
    void fetchOutboxPreview(selectedFile)
      .then((res) => {
        if (!cancelled) {
          setPreviewText(res.ok ? res.content : (res.error || 'Preview unavailable'));
        }
      })
      .finally(() => {
        if (!cancelled) setPreviewBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [store.decisionStageOpen, store.decisionStageTab, selectedFile]);

  const handleApprove = async () => {
    await commandActions.approveDecisionCard();
    setSteeringNote('');
  };

  const handleRequestChanges = async () => {
    const note = steeringNote.trim();
    setSteeringNote('');
    await commandActions.requestChangesDecisionCard(note);
  };

  const kpiCardTone: Record<KpiPill['tone'], string> = {
    emerald: 'border-emerald-400/40 bg-emerald-950/35 text-emerald-100',
    amber: 'border-amber-400/45 bg-amber-950/35 text-amber-100',
    cyan: 'border-cyan-400/40 bg-cyan-950/35 text-cyan-100',
    rose: 'border-rose-400/45 bg-rose-950/35 text-rose-100',
  };

  const showFloatingReopenPill =
    !store.decisionStageOpen &&
    store.decisionStageMinimized &&
    (Boolean(pendingApproval) || Boolean(approvalRequest) || Boolean(latestAssistant));

  return (
    <>
      {/* Minimized floating pill to jump back into Center Decision Stage */}
      <AnimatePresence>
        {showFloatingReopenPill && (
          <motion.div
            key="decision-stage-pill"
            initial={{ y: -16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -16, opacity: 0 }}
            className="pointer-events-auto fixed left-1/2 top-16 z-40 -translate-x-1/2"
          >
            <button
              type="button"
              onClick={() => commandActions.openDecisionStage('summary')}
              className={`flex items-center gap-2 rounded-full border px-4 py-1.5 font-mono text-[11px] font-semibold shadow-xl backdrop-blur-xl transition ${
                pendingApproval
                  ? 'border-amber-400/65 bg-[#181106]/92 text-amber-100 hover:bg-[#231808]'
                  : 'border-cyan-400/55 bg-[#091423]/92 text-cyan-100 hover:bg-[#0e1f36]'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  pendingApproval ? 'animate-pulse bg-amber-400' : 'bg-cyan-400'
                }`}
              />
              <span>
                {pendingApproval ? 'Approval Gate Paused — Reopen Decision Stage' : 'Decision Summary Ready — Open Stage'}
              </span>
              <Maximize2 className="h-3.5 w-3.5 opacity-80" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Center Decision & Deliverable Review Stage Modal */}
      <AnimatePresence>
        {store.decisionStageOpen && (
          <motion.div
            key="decision-stage-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/72 p-4 backdrop-blur-md"
          >
            <motion.section
              key="decision-stage-modal"
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className={`flex max-h-[86vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border bg-[#0a101b]/96 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-2xl ${
                pendingApproval ? 'border-amber-400/50' : 'border-cyan-400/45'
              }`}
            >
              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 bg-slate-950/60 px-6 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border ${
                      pendingApproval
                        ? 'border-amber-400/50 bg-amber-500/20 text-amber-300'
                        : 'border-cyan-400/45 bg-cyan-500/20 text-cyan-300'
                    }`}
                  >
                    {pendingApproval ? (
                      <ShieldAlert className="h-5 w-5 animate-pulse" />
                    ) : (
                      <Sparkles className="h-5 w-5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em]">
                      <span className={pendingApproval ? 'text-amber-300' : 'text-cyan-300'}>
                        {pendingApproval ? 'Approval Gate — Operator Review Required' : 'Center Decision & Deliverable Stage'}
                      </span>
                      {activeAgent && (
                        <span className="rounded bg-slate-800/90 px-2 py-0.5 text-slate-300">
                          {activeAgent.label}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-0.5 truncate text-base font-semibold text-slate-100">
                      {approvalRequest?.title ||
                        (pendingApproval
                          ? formatGateDescription(pendingApproval.tool, pendingApproval.argsSummary)
                          : 'Executive Summary & Audit Review')}
                    </h2>
                  </div>
                </div>

                {/* Tabs + Minimize/Close */}
                <div className="flex items-center gap-2">
                  <div className="flex items-center rounded-xl border border-slate-800 bg-slate-950/80 p-1 font-mono text-[11px]">
                    <button
                      type="button"
                      onClick={() => commandActions.setDecisionStageTab('summary')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 transition ${
                        store.decisionStageTab === 'summary'
                          ? 'bg-cyan-500/20 font-semibold text-cyan-100 ring-1 ring-cyan-400/40'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Summary & Tables
                    </button>
                    <button
                      type="button"
                      onClick={() => commandActions.setDecisionStageTab('deliverables')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 transition ${
                        store.decisionStageTab === 'deliverables'
                          ? 'bg-emerald-500/20 font-semibold text-emerald-100 ring-1 ring-emerald-400/40'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Inbox className="h-3.5 w-3.5" />
                      Staged Deliverables
                      {store.outboxItems.length > 0 && (
                        <span className="rounded-full bg-emerald-500/25 px-1.5 text-[9.5px] text-emerald-200">
                          {store.outboxItems.length}
                        </span>
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => commandActions.minimizeDecisionStage()}
                    title="Minimize to 3D View"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/80 px-2.5 py-1.5 font-mono text-[11px] text-slate-300 transition hover:border-cyan-400/50 hover:text-cyan-100"
                  >
                    <Minimize2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">3D View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => commandActions.closeDecisionStage()}
                    aria-label="Close Decision Stage"
                    className="rounded-xl border border-slate-800 bg-slate-900/70 p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-6 py-5">
                {store.decisionStageTab === 'summary' ? (
                  <div className="space-y-5">
                    {/* KPI Metric Cards */}
                    {kpis.length > 0 && (
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {kpis.map((k) => (
                          <div
                            key={`${k.label}-${k.value}`}
                            className={`rounded-2xl border px-4 py-3 font-mono shadow-inner ${kpiCardTone[k.tone]}`}
                          >
                            <div className="text-[10px] uppercase tracking-wider opacity-75">
                              {k.label}
                            </div>
                            <div className="mt-1 text-xl font-bold tracking-tight">
                              {k.value}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Active Approval Gate Policy Strip */}
                    {(pendingApproval || approvalRequest) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-amber-950/20 px-4 py-3 font-mono text-xs">
                        <div className="flex flex-wrap items-center gap-2 text-amber-100">
                          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
                          <span>
                            {approvalRequest?.summary || (
                              <>
                                Zero-Trust Governance Gate paused before executing{' '}
                                <strong className="text-amber-200">{pendingApproval?.tool}</strong>
                              </>
                            )}
                          </span>
                          {approvalRequest && approvalRequest.targetFiles.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {approvalRequest.targetFiles.map((f) => (
                                <span
                                  key={f}
                                  className="rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200"
                                >
                                  {f}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <span className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] uppercase text-amber-200">
                          {pendingApproval?.scope || approvalRequest?.scope || 'write'}
                        </span>
                      </div>
                    )}

                    {/* Full-Width Markdown Summary & Multi-Column Tables */}
                    {blocks.length > 0 ? (
                      <div className="space-y-4 rounded-2xl border border-slate-800/90 bg-slate-950/65 p-5 text-sm leading-relaxed text-slate-100">
                        {blocks.map((b, idx) => {
                          if (b.kind === 'heading') {
                            return (
                              <h3
                                key={idx}
                                className="font-mono text-sm font-bold tracking-wide text-cyan-200"
                              >
                                {renderInlineMarkdown(b.text)}
                              </h3>
                            );
                          }
                          if (b.kind === 'list') {
                            return (
                              <ul key={idx} className="list-disc space-y-1.5 pl-5 text-[13.5px] text-slate-200">
                                {b.items.map((li, j) => (
                                  <li key={j}>{renderInlineMarkdown(li)}</li>
                                ))}
                              </ul>
                            );
                          }
                          if (b.kind === 'table') {
                            return (
                              <div key={idx} className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#070b12]">
                                <table className="w-full border-collapse font-mono text-xs">
                                  <thead>
                                    <tr className="border-b border-slate-800 bg-slate-900/90 text-left text-[11px] uppercase tracking-wider text-slate-300">
                                      {b.headers.map((h, hi) => (
                                        <th key={hi} className="px-4 py-2.5 font-semibold">
                                          {h}
                                        </th>
                                      ))}
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {b.rows.map((row, ri) => (
                                      <tr
                                        key={ri}
                                        className="border-b border-slate-800/60 transition hover:bg-white/[0.02] last:border-b-0"
                                      >
                                        {row.map((cell, ci) => {
                                          const isFlagged = /\b(hold|held|flag|mismatch|variance|error|reject)/i.test(cell);
                                          const isOk = /\b(approv|match|ok|clear|pass|verif)/i.test(cell);
                                          return (
                                            <td
                                              key={ci}
                                              className={`px-4 py-2.5 ${
                                                isFlagged
                                                  ? 'font-semibold text-amber-300'
                                                  : isOk
                                                    ? 'font-semibold text-emerald-300'
                                                    : 'text-slate-200'
                                              }`}
                                            >
                                              {renderInlineMarkdown(cell)}
                                            </td>
                                          );
                                        })}
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            );
                          }
                          return (
                            <p key={idx} className="whitespace-pre-wrap text-[13.5px] text-slate-200">
                              {renderInlineMarkdown(b.text)}
                            </p>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center font-mono text-xs text-slate-400">
                        {pendingApproval
                          ? `Awaiting approval to execute ${pendingApproval.tool}: ${formatGateDescription(pendingApproval.tool, pendingApproval.argsSummary)}`
                          : 'No active audit summary to review yet.'}
                      </div>
                    )}
                  </div>
                ) : (
                  /* Staged Deliverables / Outbox Preview Tab */
                  <div className="grid min-h-[22rem] grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="space-y-1.5 rounded-2xl border border-slate-800/90 bg-slate-950/65 p-3">
                      <div className="px-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        Outbox Deliverables ({store.outboxItems.length})
                      </div>
                      {store.outboxItems.length === 0 ? (
                        <div className="p-4 text-center font-mono text-xs text-slate-500">
                          No staged files in Outbox yet.
                        </div>
                      ) : (
                        store.outboxItems.map((item) => (
                          <button
                            key={item.name}
                            type="button"
                            onClick={() => setSelectedFile(item.name)}
                            className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left font-mono text-[11px] transition ${
                              selectedFile === item.name
                                ? 'border-emerald-400/55 bg-emerald-950/35 text-emerald-100'
                                : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700'
                            }`}
                          >
                            <span className="truncate">{item.name}</span>
                            <span className="shrink-0 text-[9px] text-slate-400">
                              {Math.max(1, Math.round(item.bytes / 1024))}KB
                            </span>
                          </button>
                        ))
                      )}
                    </div>

                    <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-800/90 bg-[#070b12] md:col-span-2">
                      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5 font-mono text-xs">
                        <span className="truncate font-semibold text-slate-200">
                          {selectedFile || 'Select a deliverable'}
                        </span>
                        {selectedFile && (
                          <button
                            type="button"
                            onClick={() => void downloadOutboxFile(selectedFile)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[10px] text-emerald-200 transition hover:bg-emerald-500/25"
                          >
                            <Download className="h-3 w-3" />
                            Download
                          </button>
                        )}
                      </div>
                      <div className="flex-1 overflow-auto p-4">
                        {previewBusy ? (
                          <div className="flex items-center gap-2 font-mono text-xs text-slate-400">
                            <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                            Loading deliverable preview…
                          </div>
                        ) : (
                          <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-slate-200">
                            {previewText || 'Select a staged file on the left to inspect its contents.'}
                          </pre>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/90 bg-slate-950/75 px-6 py-4">
                {/* Inline Steering Input for Request Changes */}
                <div className="flex min-w-[16rem] flex-1 items-center gap-2">
                  <input
                    type="text"
                    value={steeringNote}
                    onChange={(e) => setSteeringNote(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && steeringNote.trim()) {
                        e.preventDefault();
                        void handleRequestChanges();
                      }
                    }}
                    placeholder="Optional steering note before requesting changes…"
                    className="w-full rounded-xl border border-slate-700/80 bg-[#070b12] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-amber-400/60"
                  />
                  <button
                    type="button"
                    disabled={store.activeRunAbort}
                    onClick={() => void handleRequestChanges()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/15 px-3.5 py-2 font-mono text-xs font-semibold text-amber-100 transition hover:bg-amber-500/25 disabled:opacity-45"
                  >
                    <MessageSquareWarning className="h-3.5 w-3.5" />
                    Request Changes
                  </button>
                </div>

                {/* Primary Approve & Minimize Controls */}
                <div className="flex items-center gap-2 font-mono">
                  <button
                    type="button"
                    onClick={() => commandActions.minimizeDecisionStage()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3.5 py-2 text-xs text-slate-300 transition hover:border-cyan-400/50 hover:text-cyan-100"
                  >
                    <Minimize2 className="h-3.5 w-3.5" />
                    Minimize to 3D View
                  </button>
                  <button
                    type="button"
                    disabled={store.activeRunAbort && !pendingApproval}
                    onClick={() => void handleApprove()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/65 bg-emerald-500/25 px-4 py-2 text-xs font-bold text-emerald-50 shadow-lg shadow-emerald-950/40 transition hover:bg-emerald-500/35 disabled:opacity-45"
                  >
                    <Check className="h-4 w-4" />
                    {primaryApproveLabel}
                  </button>
                </div>
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
