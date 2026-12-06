import { motion } from 'motion/react';
import {
  Activity,
  Box,
  Building2,
  Camera,
  GitBranch,
  Radio,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { commandActions, useCommandStore } from '../store/commandStore';
import type { CameraPreset, ViewMode } from '../types/cerberus';

const PRESETS: Array<{ id: CameraPreset; key: string; label: string }> = [
  { id: 'overview', key: '1', label: 'Overview' },
  { id: 'focus', key: '2', label: 'Focus' },
  { id: 'topdown', key: '3', label: 'Top-Down' },
];

const VIEW_MODES: Array<{ id: ViewMode; label: string; icon: '3d' | 'graph' }> = [
  { id: '3d', label: '3D Floor', icon: '3d' },
  { id: 'graph', label: 'Graph & Ledger', icon: 'graph' },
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
  const anyProviderReady =
    store.providers.some((p) => p.configured) || store.ollamaModels.length > 0;

  const brandAccent =
    store.policies.themePreset === 'emerald-ops'
      ? 'text-emerald-300'
      : store.policies.themePreset === 'titanium-amber'
        ? 'text-amber-300'
        : 'text-slate-100';

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-wrap items-center justify-between gap-2 px-4 py-3">
      {/* Brand + live telemetry */}
      <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-slate-700/50 bg-[#0b0f17]/80 px-3 py-1.5 shadow-lg backdrop-blur-xl">
        <span className={`font-mono text-xs font-bold tracking-[0.22em] ${brandAccent}`}>
          {store.policies.workspaceTitle || 'CERBERUS'}
        </span>
        <span className="h-3.5 w-px bg-slate-700/70" />
        <span
          className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] ${sseColor}`}
        >
          <Radio className="h-3 w-3" />
          SSE {store.sseStatus.toUpperCase()}
        </span>
        <span
          className={`hidden items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] sm:inline-flex ${
            store.healthOk
              ? 'border-slate-700/70 bg-slate-900/60 text-slate-300'
              : 'border-rose-500/40 bg-rose-950/40 text-rose-300'
          }`}
        >
          <Activity className="h-3 w-3" />
          {store.healthText}
        </span>
      </div>

      {/* Center: View Mode Switcher (motion layoutId) + Camera Presets */}
      <div className="pointer-events-auto flex items-center gap-2">
        <div className="relative flex items-center rounded-xl border border-slate-700/50 bg-[#0b0f17]/80 p-1 shadow-lg backdrop-blur-xl">
          {VIEW_MODES.map((m) => {
            const active = store.viewMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => commandActions.setViewMode(m.id)}
                className={`relative z-10 flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono text-[11px] transition ${
                  active ? 'text-cyan-100' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="cerberus-view-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 -z-10 rounded-lg bg-cyan-500/20 ring-1 ring-cyan-400/50"
                  />
                )}
                {m.icon === '3d' ? (
                  <Box className="h-3.5 w-3.5" />
                ) : (
                  <GitBranch className="h-3.5 w-3.5" />
                )}
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        {store.viewMode === '3d' && (
          <div className="hidden items-center gap-1 rounded-xl border border-slate-700/50 bg-[#0b0f17]/80 p-1 shadow-lg backdrop-blur-xl lg:flex">
            <Camera className="mx-1.5 h-3.5 w-3.5 text-slate-400" />
            {PRESETS.map((p) => {
              const active = store.cameraPreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => commandActions.setCameraPreset(p.id)}
                  className={`flex items-center gap-1 rounded-lg px-2 py-1 font-mono text-[11px] transition ${
                    active
                      ? 'bg-slate-800/90 text-cyan-200 ring-1 ring-cyan-400/40'
                      : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                  }`}
                >
                  <kbd className="rounded bg-slate-900/80 px-1 text-[9px] text-slate-400">
                    {p.key}
                  </kbd>
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Engines/Providers + Spend + Policy + Audio + Refresh */}
      <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-slate-700/50 bg-[#0b0f17]/80 px-2.5 py-1.5 shadow-lg backdrop-blur-xl">
        <button
          type="button"
          onClick={() => commandActions.setErpModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-900/70 px-2.5 py-1 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-100"
        >
          <Building2 className="h-3 w-3 text-cyan-400" />
          <span>ERP</span>
        </button>

        <button
          type="button"
          onClick={() => commandActions.setProvidersModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-900/70 px-2.5 py-1 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-100"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              anyProviderReady
                ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]'
                : 'bg-amber-400 shadow-[0_0_6px_#f59e0b]'
            }`}
          />
          <Server className="h-3 w-3 text-slate-400" />
          <span>Engines</span>
        </button>

        <span className="hidden font-mono text-[11px] text-slate-300 md:inline">
          ${store.budget.spentTodayUsd.toFixed(4)}
        </span>

        <span
          className={`hidden items-center gap-1 font-mono text-[10px] xl:inline-flex ${
            policyBypass ? 'text-amber-300' : 'text-slate-300'
          }`}
        >
          {policyBypass ? (
            <ShieldAlert className="h-3.5 w-3.5" />
          ) : (
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          )}
          {policyBypass ? 'BYPASS' : `${store.permissions.grantsCount}`}
        </span>

        <button
          type="button"
          onClick={() => commandActions.toggleAudio()}
          title={store.audioEnabled ? 'Mute UI telemetry chimes' : 'Enable subtle UI telemetry chimes'}
          className={`rounded-md border p-1 transition ${
            store.audioEnabled
              ? 'border-cyan-500/40 bg-cyan-950/40 text-cyan-200'
              : 'border-slate-700/60 bg-slate-900/70 text-slate-400 hover:text-slate-200'
          }`}
        >
          {store.audioEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
        </button>

        <button
          type="button"
          onClick={() => {
            commandActions.refresh();
            if (store.sseStatus !== 'live') commandActions.reconnect();
          }}
          title="Refresh telemetry"
          className="rounded-md border border-slate-700/60 bg-slate-900/70 p-1 text-slate-400 transition hover:border-cyan-400/50 hover:text-cyan-200"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
