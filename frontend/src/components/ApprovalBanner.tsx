import { AnimatePresence, motion } from 'motion/react';
import { Check, CheckCheck, ShieldAlert, X, Eye } from 'lucide-react';
import { commandActions, useCommandStore } from '../store/commandStore';

function formatArgsPreview(raw: string): { label: string; detail: string } {
  const text = String(raw || '').trim();
  if (!text) return { label: 'Approval Gate', detail: 'Awaiting operator authorization' };
  if (text.startsWith('{')) {
    try {
      const obj = JSON.parse(text) as Record<string, unknown>;
      const pathVal = obj.path || obj.file || obj.filePath || obj.target;
      const cmdVal = obj.command || obj.cmd;
      const agentVal = obj.agentId || obj.agent || obj.worker;
      if (pathVal) return { label: 'PATH', detail: String(pathVal) };
      if (cmdVal) return { label: 'CMD', detail: String(cmdVal) };
      if (agentVal) {
        return {
          label: 'DISPATCH',
          detail: `${String(agentVal).toUpperCase()}${obj.task ? ` — ${String(obj.task).slice(0, 90)}` : ''}`,
        };
      }
    } catch {
      // fall through to plain text
    }
  }
  return { label: 'SCOPE', detail: text.slice(0, 140) };
}

export function ApprovalBanner() {
  const store = useCommandStore();
  const top = (store.decisionStageOpen || store.decisionStageMinimized) ? null : store.approvals[0];

  return (
    <AnimatePresence>
      {top && (
        <motion.div
          key={top.promptId}
          initial={{ y: -20, opacity: 0, scale: 0.98 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: -20, opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="pointer-events-none fixed left-1/2 top-16 z-40 w-[min(92vw,44rem)] -translate-x-1/2"
        >
          <div className="pointer-events-auto overflow-hidden rounded-2xl border border-amber-400/55 bg-[#120e07]/90 shadow-[0_12px_40px_rgba(245,158,11,0.22)] backdrop-blur-xl">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-amber-400/50 bg-amber-500/20 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.35)]">
                  <ShieldAlert className="h-4 w-4 animate-pulse" />
                </span>
                <div className="min-w-0 flex-1 font-mono">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-semibold tracking-wider text-amber-200">
                      APPROVAL REQUIRED
                    </span>
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                      {top.tool}
                    </span>
                    <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] text-slate-300">
                      {top.agentId.toUpperCase()}
                    </span>
                    {store.approvals.length > 1 && (
                      <span className="rounded-full bg-amber-500/30 px-1.5 py-0.5 text-[9px] text-amber-100">
                        +{store.approvals.length - 1} more
                      </span>
                    )}
                  </div>
                  <div className="mt-1 truncate text-[11px] text-slate-200">
                    {(() => {
                      const p = formatArgsPreview(top.argsSummary);
                      return (
                        <>
                          <span className="mr-1.5 text-[9px] uppercase text-amber-400/80">{p.label}:</span>
                          {p.detail}
                        </>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {top.kind === 'permission' ? (
                <div className="flex shrink-0 flex-wrap items-center gap-1.5 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => void commandActions.decideApproval(top.promptId, top.runId, 'once')}
                    className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/55 bg-emerald-500/25 px-3 py-1.5 font-medium text-emerald-100 transition hover:bg-emerald-500/35"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve & Continue
                  </button>
                  <button
                    type="button"
                    onClick={() => void commandActions.decideApproval(top.promptId, top.runId, 'session')}
                    className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/45 bg-cyan-500/20 px-2.5 py-1.5 text-cyan-100 transition hover:bg-cyan-500/30"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Session
                  </button>
                  <button
                    type="button"
                    onClick={() => void commandActions.decideApproval(top.promptId, top.runId, 'deny')}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-500/50 bg-rose-950/50 px-2.5 py-1.5 text-rose-200 transition hover:bg-rose-900/60"
                  >
                    <X className="h-3.5 w-3.5" />
                    Deny
                  </button>
                  <button
                    type="button"
                    onClick={() => commandActions.openDecisionStage('summary')}
                    title="Open Center Decision Stage"
                    className="rounded-xl border border-slate-700/70 bg-slate-900/80 p-1.5 text-slate-300 transition hover:border-amber-400/50 hover:text-amber-200"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => commandActions.setConnectorsModalOpen(true)}
                  className="rounded-xl border border-amber-400/50 bg-amber-500/20 px-3 py-1.5 font-mono text-[11px] text-amber-100 hover:bg-amber-500/30"
                >
                  Open Connectors
                </button>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
