import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Loader2, Radio, ShieldCheck } from 'lucide-react';
import { useCommandStore } from '../store/commandStore';

export function StartupSplash() {
  const store = useCommandStore();
  const [dismissed, setDismissed] = useState(false);
  const [minDelayPassed, setMinDelayPassed] = useState(false);

  const isLive = store.sseStatus === 'live' && store.healthOk;
  const progressPct = isLive ? 100 : store.healthOk ? 68 : 34;

  // Brief brand reveal beat so splash transitions smoothly without jarring flicker
  useEffect(() => {
    const minTimer = window.setTimeout(() => setMinDelayPassed(true), 950);
    // Hard failsafe so splash never traps offline sessions
    const maxTimer = window.setTimeout(() => setDismissed(true), 3200);
    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, []);

  useEffect(() => {
    if (minDelayPassed && isLive) {
      const fadeTimer = window.setTimeout(() => setDismissed(true), 220);
      return () => window.clearTimeout(fadeTimer);
    }
  }, [minDelayPassed, isLive]);

  const statusText = isLive
    ? 'Sidecar telemetry live — entering 3D Command Floor'
    : store.healthOk
      ? 'Sidecar engine online — handshaking SSE stream…'
      : 'Connecting to local CEREBERUS sidecar engine…';

  return (
    <AnimatePresence>
      {!dismissed && (
        <motion.div
          key="cereberus-startup-splash"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.02 }}
          transition={{ duration: 0.42, ease: 'easeOut' }}
          onClick={() => setDismissed(true)}
          role="dialog"
          aria-label="CEREBERUS startup screen"
          className="fixed inset-0 z-[60] flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-[#05080f]/96 px-6 backdrop-blur-2xl"
        >
          {/* Ambient Cyan-to-Violet Radial Aura */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-[32rem] w-[32rem] rounded-full opacity-35 blur-3xl"
            style={{
              background:
                'radial-gradient(circle at 38% 45%, rgba(34,211,238,0.48), rgba(139,92,246,0.34) 55%, rgba(5,8,15,0) 75%)',
            }}
          />

          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="relative flex w-full max-w-md flex-col items-center text-center"
          >
            {/* Full Transparent CEREBERUS Lockup */}
            <img
              src="/brand/cereberus-full.png"
              alt="CEREBERUS"
              className="w-[21rem] max-w-[82vw] select-none object-contain drop-shadow-[0_0_28px_rgba(56,189,248,0.38)]"
            />

            <div className="mt-2 font-mono text-[10.5px] tracking-[0.26em] text-slate-400">
              ZERO-TRUST 3D MULTI-AGENT COMMAND CENTER
            </div>

            {/* Live Connection Progress Bar */}
            <div className="mt-6 w-full max-w-xs">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900/90 ring-1 ring-slate-800/90">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-300 to-violet-400 shadow-[0_0_12px_rgba(56,189,248,0.8)]"
                  initial={{ width: '16%' }}
                  animate={{ width: `${progressPct}%` }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                />
              </div>

              <div className="mt-3 flex items-center justify-center gap-2 font-mono text-[11px] text-slate-300">
                {isLive ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
                )}
                <span>{statusText}</span>
              </div>

              {/* Compact Telemetry Pills */}
              <div className="mt-3 flex items-center justify-center gap-2 font-mono text-[9.5px]">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 ${
                    store.healthOk
                      ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300'
                      : 'border-slate-700/70 bg-slate-900/70 text-slate-400'
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  ENGINE {store.healthOk ? 'OK' : 'BOOT'}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 ${
                    store.sseStatus === 'live'
                      ? 'border-cyan-400/45 bg-cyan-950/40 text-cyan-200'
                      : 'border-slate-700/70 bg-slate-900/70 text-slate-400'
                  }`}
                >
                  <Radio className="h-3 w-3" />
                  SSE {store.sseStatus.toUpperCase()}
                </span>
              </div>
            </div>

            <div className="mt-6 font-mono text-[9.5px] uppercase tracking-[0.2em] text-slate-500">
              Click anywhere to skip
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
