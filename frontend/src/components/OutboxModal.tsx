import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Download, FileCode2, Inbox, RefreshCw, X } from 'lucide-react';
import { downloadOutboxFile, fetchOutboxPreview } from '../lib/api';
import { commandActions, useCommandStore } from '../store/commandStore';

export function OutboxModal() {
  const store = useCommandStore();
  const [selectedName, setSelectedName] = useState('');
  const [preview, setPreview] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!store.outboxModalOpen) return;
    const first = store.outboxItems[0]?.name || '';
    const target = store.outboxItems.some((i) => i.name === selectedName) ? selectedName : first;
    if (!target) {
      setSelectedName('');
      setPreview('');
      return;
    }
    setSelectedName(target);
    setLoading(true);
    void fetchOutboxPreview(target).then((res) => {
      setPreview(res.ok ? res.content : (res.error || 'Preview unavailable'));
      setLoading(false);
    });
  }, [store.outboxModalOpen, store.outboxItems, selectedName]);

  return (
    <AnimatePresence>
      {store.outboxModalOpen && (
        <motion.div
          key="outbox-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          onClick={() => commandActions.setOutboxModalOpen(false)}
        >
          <motion.div
            key="outbox-dialog"
            initial={{ scale: 0.96, y: 12, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 12, opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-[76vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700/70 bg-[#0b1019]/95 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <Inbox className="h-4 w-4 text-emerald-400" />
                <div>
                  <h2 className="font-mono text-xs font-semibold tracking-wider text-slate-100">
                    OUTBOX & DELIVERABLES FRONT DOOR
                  </h2>
                  <p className="font-mono text-[10px] text-slate-400">
                    Staged PO drafts, AR collection notices, vendor KYC packets, and CSV/JSON/Markdown deliverables
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => commandActions.refreshOutbox()}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-cyan-200"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => commandActions.setOutboxModalOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-3">
              {/* File List */}
              <div className="space-y-1.5 overflow-y-auto border-b border-slate-800 p-3 md:border-b-0 md:border-r">
                {store.outboxItems.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center font-mono text-xs text-slate-500">
                    OUTBOX is empty. Run Night Shift Stock Scan or AR Collections Guard to stage drafts.
                  </div>
                ) : (
                  store.outboxItems.map((item) => {
                    const active = item.name === selectedName;
                    return (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() => setSelectedName(item.name)}
                        className={`w-full rounded-xl border p-2.5 text-left font-mono transition ${
                          active
                            ? 'border-emerald-400/55 bg-emerald-950/25 text-emerald-100'
                            : 'border-slate-800/80 bg-slate-950/50 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                          <FileCode2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span className="truncate">{item.name}</span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[9px] text-slate-500">
                          <span>{(item.bytes / 1024).toFixed(1)} KB</span>
                          <span>{new Date(item.mtimeMs).toLocaleTimeString()}</span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Preview Pane */}
              <div className="flex min-h-0 flex-col md:col-span-2">
                <div className="flex items-center justify-between border-b border-slate-800/80 bg-slate-950/50 px-4 py-2 font-mono text-[11px]">
                  <span className="truncate text-slate-300">{selectedName || 'No file selected'}</span>
                  {selectedName && (
                    <button
                      type="button"
                      onClick={() => void downloadOutboxFile(selectedName)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-2.5 py-1 text-[10px] text-emerald-200 hover:bg-emerald-900/40"
                    >
                      <Download className="h-3 w-3" />
                      Download
                    </button>
                  )}
                </div>
                <pre className="flex-1 overflow-auto bg-[#070a10] p-4 font-mono text-[11px] leading-relaxed text-slate-200">
                  {loading ? 'Loading preview…' : preview || 'Select a staged OUTBOX file to inspect its payload.'}
                </pre>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
