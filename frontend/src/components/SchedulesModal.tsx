import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarClock, Moon, Play, Plus, Power, Save, Trash2, X } from 'lucide-react';
import { commandActions, useCommandStore } from '../store/commandStore';

export function SchedulesModal() {
  const store = useCommandStore();
  const [tab, setTab] = useState<'cron' | 'nightshift'>('cron');
  const [name, setName] = useState('');
  const [schedule, setSchedule] = useState('0 2 * * *');
  const [prompt, setPrompt] = useState('');
  const [initiative, setInitiative] = useState(store.autonomyPosture.initiative);
  const [reach, setReach] = useState(store.autonomyPosture.reach);
  const [leash, setLeash] = useState(String(store.autonomyPosture.leashPerDay));
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setInitiative(store.autonomyPosture.initiative);
    setReach(store.autonomyPosture.reach);
    setLeash(String(store.autonomyPosture.leashPerDay));
  }, [store.autonomyPosture]);

  const handleCreateCron = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !prompt.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const r = await commandActions.addCronJob({
        name: name.trim(),
        schedule: schedule.trim(),
        prompt: prompt.trim(),
        agentId: store.selectedAgentId || 'agent',
        enabled: true,
      });
      if (r.ok) {
        setName('');
        setPrompt('');
        setFeedback({ ok: true, text: 'Recurring schedule created and armed.' });
      } else {
        setFeedback({ ok: false, text: r.error || 'Could not create schedule' });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSavePosture = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const r = await commandActions.updateAutonomy({
        initiative,
        reach,
        leashPerDay: Math.max(0.5, Number(leash) || 5),
      });
      setFeedback({
        ok: r.ok,
        text: r.ok ? 'Night Shift autonomy posture & spend leash saved.' : (r.error || 'Could not save posture'),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {store.schedulesModalOpen && (
        <motion.div
          key="sched-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          onClick={() => commandActions.setSchedulesModalOpen(false)}
        >
          <motion.div
            key="sched-dialog"
            initial={{ scale: 0.96, y: 12, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 12, opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700/70 bg-[#0b1019]/95 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <CalendarClock className="h-4 w-4 text-cyan-400" />
                <div>
                  <h2 className="font-mono text-xs font-semibold tracking-wider text-slate-100">
                    SCHEDULES (CRON) & NIGHT SHIFT CONTROL
                  </h2>
                  <p className="font-mono text-[10px] text-slate-400">
                    Autonomous cron routines · Scheduler {store.cronArmed ? 'ARMED' : 'STANDBY'} · Night Shift beats today: {store.nightShift.beatsToday}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => commandActions.setSchedulesModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex gap-1 border-b border-slate-800/80 bg-slate-950/50 px-4 py-2 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => { setTab('cron'); setFeedback(null); }}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  tab === 'cron'
                    ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/50'
                    : 'text-slate-400 hover:bg-slate-800/60'
                }`}
              >
                <CalendarClock className="h-3.5 w-3.5" />
                Cron Routines ({store.cronJobs.length})
              </button>
              <button
                type="button"
                onClick={() => { setTab('nightshift'); setFeedback(null); }}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  tab === 'nightshift'
                    ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/50'
                    : 'text-slate-400 hover:bg-slate-800/60'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                Night Shift & Leashes
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {tab === 'cron' ? (
                <>
                  <form onSubmit={(e) => void handleCreateCron(e)} className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Routine name (e.g. Nightly Stock Scan)"
                        className="rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-cyan-400/70 sm:col-span-2"
                      />
                      <input
                        type="text"
                        required
                        value={schedule}
                        onChange={(e) => setSchedule(e.target.value)}
                        placeholder="0 2 * * *"
                        className="rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder="Directive prompt to execute on schedule…"
                        className="flex-1 rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-cyan-400/70"
                      />
                      <button
                        type="submit"
                        disabled={busy || !name.trim() || !prompt.trim()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/45 bg-cyan-500/20 px-4 py-1.5 font-mono text-xs text-cyan-100 hover:bg-cyan-500/30 disabled:opacity-45"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Cron
                      </button>
                    </div>
                  </form>

                  <div className="space-y-2">
                    {store.cronJobs.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center font-mono text-xs text-slate-500">
                        No recurring cron jobs scheduled yet.
                      </div>
                    ) : (
                      store.cronJobs.map((job) => (
                        <div key={job.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 font-mono text-xs">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className={`h-2 w-2 rounded-full ${job.enabled ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                              <span className="font-semibold text-slate-100">{job.name}</span>
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-cyan-300">
                                {job.schedule}
                              </span>
                            </div>
                            <div className="mt-0.5 truncate text-[10px] text-slate-400">
                              agent={job.agentId} · {job.prompt}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void commandActions.triggerCronJob(job.id)}
                              title="Run Now"
                              className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-cyan-300 hover:border-cyan-400/50"
                            >
                              <Play className="h-3 w-3 fill-current" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void commandActions.toggleCronJob(job.id, !job.enabled)}
                              title={job.enabled ? 'Pause schedule' : 'Resume schedule'}
                              className={`rounded-lg border p-1.5 ${
                                job.enabled
                                  ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                                  : 'border-slate-700 bg-slate-900 text-slate-400'
                              }`}
                            >
                              <Power className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void commandActions.deleteCronJob(job.id)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-950/40 hover:text-rose-300"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              ) : (
                <form onSubmit={(e) => void handleSavePosture(e)} className="space-y-4">
                  <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 font-mono text-xs">
                    <div>
                      <div className="font-semibold text-slate-100">Night Shift Away-Mode Engine</div>
                      <div className="text-[10px] text-slate-400">
                        Status: {store.nightShift.halted ? 'E-STOP HALTED' : store.nightShift.active ? 'ACTIVE' : 'STANDBY'} · Beats today: {store.nightShift.beatsToday}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void commandActions.triggerNightShift()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-950/30 px-3 py-1.5 text-[11px] text-amber-200 hover:bg-amber-900/40"
                    >
                      <Moon className="h-3.5 w-3.5" />
                      Run Beat Now
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 font-mono text-[11px] text-slate-300">
                    <label className="space-y-1">
                      <span>Initiative Posture</span>
                      <select
                        value={initiative}
                        onChange={(e) => setInitiative(e.target.value)}
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                      >
                        <option value="wait">Wait (Passive)</option>
                        <option value="suggest">Suggest (Draft Only)</option>
                        <option value="check">Check With Me</option>
                        <option value="build">Small Jobs (Outbox)</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span>Execution Reach</span>
                      <select
                        value={reach}
                        onChange={(e) => setReach(e.target.value)}
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                      >
                        <option value="workspace">Workspace Jail Only</option>
                        <option value="project">Blessed Projects</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span>Daily Spend Leash ($)</span>
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        value={leash}
                        onChange={(e) => setLeash(e.target.value)}
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/45 bg-cyan-500/20 px-4 py-2 font-mono text-xs text-cyan-100 hover:bg-cyan-500/30 disabled:opacity-45"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save Night Shift Posture
                  </button>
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
