import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Building2, Play, ShieldAlert, ShieldCheck, FileSpreadsheet, X } from 'lucide-react';
import { runErpWorkflow } from '../lib/api';
import { commandActions, useCommandStore } from '../store/commandStore';
import type { ErpGovernanceTier } from '../types/cerberus';

const TIER_STYLE: Record<ErpGovernanceTier, { label: string; cls: string }> = {
  read_only: {
    label: 'READ-ONLY',
    cls: 'border-emerald-500/40 bg-emerald-950/35 text-emerald-300',
  },
  stage_draft: {
    label: 'STAGE DRAFT → OUTBOX',
    cls: 'border-cyan-500/40 bg-cyan-950/35 text-cyan-200',
  },
  commit_write_requires_approval: {
    label: 'COMMIT (APPROVAL REQUIRED)',
    cls: 'border-amber-500/45 bg-amber-950/35 text-amber-200',
  },
};

export function ErpWorkflowsModal() {
  const store = useCommandStore();
  const [runningSlug, setRunningSlug] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<{ ok: boolean; text: string } | null>(null);

  const handleRun = async (slug: string) => {
    setRunningSlug(slug);
    setLastResult(null);
    try {
      const res = await runErpWorkflow(slug, store.selectedAgentId || 'agent');
      if (res.ok) {
        if (slug === 'invoice-po-reconcile') {
          const vCount = Array.isArray(res.variances) ? res.variances.length : 0;
          setLastResult({
            ok: true,
            text: `Staged ${String(res.invoiceFile || 'invoice')} (${vCount} variance(s), +$${Number(res.totalVarianceUsd || 0).toFixed(2)}) — approval card live in 3D HUD Inspector.`,
          });
          // Close modal so operator sees the amber beacon & approval card immediately
          window.setTimeout(() => commandActions.setErpModalOpen(false), 900);
        } else {
          setLastResult({
            ok: true,
            text: `Night Shift guard scanned ${Number(res.lowStockCount || 0)} low-stock SKU(s) & ${Number(res.stalledOrdersCount || 0)} stalled order(s) → drafted ${String(res.outboxDraft || 'PO')} in OUTBOX.`,
          });
        }
        commandActions.refresh();
      } else {
        setLastResult({ ok: false, text: String(res.error || 'ERP workflow failed') });
      }
    } finally {
      setRunningSlug(null);
    }
  };

  return (
    <AnimatePresence>
      {store.erpModalOpen && (
        <motion.div
          key="erp-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          onClick={() => commandActions.setErpModalOpen(false)}
        >
          <motion.div
            key="erp-dialog"
            initial={{ scale: 0.96, y: 12, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 12, opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-700/70 bg-[#0b1019]/95 shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <Building2 className="h-4 w-4 text-cyan-400" />
                <div>
                  <h2 className="font-mono text-xs font-semibold tracking-wider text-slate-100">
                    ENTERPRISE ERP WORKFLOWS & SKILL PACKS
                  </h2>
                  <p className="font-mono text-[10px] text-slate-400">
                    Governance-tiered connectors for Odoo, NetSuite, SAP, QuickBooks & PostgreSQL ledgers
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => commandActions.setErpModalOpen(false)}
                aria-label="Close ERP workflows"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Skill list */}
            <div className="max-h-[65vh] space-y-3 overflow-y-auto p-5">
              {store.erpSkills.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center font-mono text-xs text-slate-500">
                  No ERP skills loaded from erp-skills/catalog.json.
                </div>
              ) : (
                store.erpSkills.map((skill) => {
                  const tier = TIER_STYLE[skill.governanceTier] || TIER_STYLE.read_only;
                  const isRunning = runningSlug === skill.slug;
                  return (
                    <div
                      key={skill.slug}
                      className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-4 transition hover:border-slate-700"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <FileSpreadsheet className="h-4 w-4 text-cyan-400" />
                            <h3 className="font-mono text-xs font-semibold text-slate-100">
                              {skill.name}
                            </h3>
                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[9px] font-semibold ${tier.cls}`}
                            >
                              {skill.governanceTier === 'commit_write_requires_approval' ? (
                                <ShieldAlert className="h-3 w-3" />
                              ) : (
                                <ShieldCheck className="h-3 w-3" />
                              )}
                              {tier.label}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400">{skill.summary}</p>
                        </div>

                        {skill.runnable && (
                          <button
                            type="button"
                            disabled={runningSlug !== null}
                            onClick={() => void handleRun(skill.slug)}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-cyan-500/45 bg-cyan-500/20 px-3 py-1.5 font-mono text-[11px] font-medium text-cyan-100 transition hover:bg-cyan-500/30 disabled:opacity-45"
                          >
                            <Play className="h-3 w-3 fill-current" />
                            {isRunning ? 'Running…' : 'Run Demo'}
                          </button>
                        )}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                        <span className="text-slate-500">SYSTEMS:</span>
                        {skill.systems.map((sys) => (
                          <span
                            key={sys}
                            className="rounded border border-slate-800 bg-slate-900/80 px-1.5 py-0.5 text-slate-300"
                          >
                            {sys}
                          </span>
                        ))}
                        <span className="ml-auto text-slate-500">
                          slug: {skill.slug} · v{skill.version}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}

              {lastResult && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 font-mono text-[11px] ${
                    lastResult.ok
                      ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                      : 'border-rose-500/40 bg-rose-950/30 text-rose-200'
                  }`}
                >
                  {lastResult.text}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
