import { Activity, Camera, RefreshCw, Radio, ShieldAlert, ShieldCheck } from 'lucide-react';
import { commandActions, useCommandStore } from '../store/commandStore';
import type { CameraPreset } from '../types/cerberus';

const PRESETS: Array<{ id: CameraPreset; key: string; label: string }> = [
  { id: 'overview', key: '1', label: 'Overview' },
  { id: 'focus', key: '2', label: 'Focus Agent' },
  { id: 'topdown', key: '3', label: 'Top-Down' },
];

export function TopBar() {
  const store = useCommandStore();

  const sseColor =
    store.sseStatus === 'live'
      ? 'text-emerald-400 border-emerald-500/35 bg-emerald-950/30'
      : store.sseStatus === 'connecting' || store.sseStatus === 'reconnecting'
        ? 'text-amber-300 border-amber-500/35 bg-amber-950/30'
        : 'text-rose-400 border-rose-500/35 bg-rose-950/30';

  const policyBypass = store.permissions.masterBypass || store.permissions.envFullAccess;

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-3 px-4 py-3">
      {/* Brand + live telemetry */}
      <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-slate-700/50 bg-[#0b0f17]/75 px-3.5 py-2 shadow-lg backdrop-blur-xl">
        <span className="font-mono text-xs font-bold tracking-[0.22em] text-slate-100">CERBERUS</span>
        <span className="h-3.5 w-px bg-slate-700/70" />
        <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] ${sseColor}`}>
          <Radio className="h-3 w-3" />
          SSE {store.sseStatus.toUpperCase()}
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] ${
            store.healthOk
              ? 'border-slate-700/70 bg-slate-900/60 text-slate-300'
              : 'border-rose-500/40 bg-rose-950/40 text-rose-300'
          }`}
        >
          <Activity className="h-3 w-3" />
          {store.healthText}
        </span>
      </div>

      {/* Camera preset pills */}
      <div className="pointer-events-auto hidden items-center gap-1 rounded-xl border border-slate-700/50 bg-[#0b0f17]/75 p-1 shadow-lg backdrop-blur-xl md:flex">
        <Camera className="mx-1.5 h-3.5 w-3.5 text-slate-400" />
        {PRESETS.map((p) => {
          const active = store.cameraPreset === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => commandActions.setCameraPreset(p.id)}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono text-[11px] transition ${
                active
                  ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/50'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
              }`}
            >
              <kbd className="rounded bg-slate-900/80 px-1 text-[9px] text-slate-400">{p.key}</kbd>
              <span>{p.label}</span>
            </button>
          );
        })}
      </div>

      {/* Spend / policy / refresh */}
      <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-slate-700/50 bg-[#0b0f17]/75 px-3 py-2 shadow-lg backdrop-blur-xl">
        <span className="font-mono text-[11px] text-slate-300">
          ${store.budget.spentTodayUsd.toFixed(4)}
          {store.budget.dayCapUsd ? <span className="text-slate-500"> / ${store.budget.dayCapUsd}</span> : null}
        </span>
        <span className="h-3.5 w-px bg-slate-700/70" />
        <span
          className={`inline-flex items-center gap-1 font-mono text-[10px] ${
            policyBypass ? 'text-amber-300' : 'text-slate-300'
          }`}
        >
          {policyBypass ? <ShieldAlert className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />}
          {policyBypass ? 'BYPASS' : `${store.permissions.grantsCount} GRANTS`}
        </span>
        <button
          type="button"
          onClick={() => {
            commandActions.refresh();
            if (store.sseStatus !== 'live') commandActions.reconnect();
          }}
          title="Refresh telemetry"
          className="ml-1 rounded-md border border-slate-700/60 bg-slate-900/70 p-1 text-slate-400 transition hover:border-cyan-400/50 hover:text-cyan-200"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
