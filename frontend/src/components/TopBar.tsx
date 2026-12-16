import { useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  Box,
  Building2,
  CalendarClock,
  Camera,
  GitBranch,
  Hammer,
  Inbox,
  LayoutDashboard,
  Palette,
  Plug,
  Radio,
  RefreshCw,
  Server,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { commandActions, useCommandStore } from '../store/commandStore';
import { ENVIRONMENT_THEMES, THEME_LIST } from '../scene/themes';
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
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const currentTheme = ENVIRONMENT_THEMES[store.environmentTheme] || ENVIRONMENT_THEMES['midnight-slate'];

  const sseColor =
    store.sseStatus === 'live'
      ? 'text-emerald-400 border-emerald-500/35 bg-emerald-950/30'
      : store.sseStatus === 'connecting' || store.sseStatus === 'reconnecting'
        ? 'text-amber-300 border-amber-500/35 bg-amber-950/30'
        : 'text-rose-400 border-rose-500/35 bg-rose-950/30';

  const anyProviderReady =
    store.providers.some((p) => p.configured) || store.ollamaModels.length > 0;

  const brandAccent =
    store.policies.themePreset === 'emerald-ops'
      ? 'from-emerald-300 via-cyan-200 to-teal-300'
      : store.policies.themePreset === 'titanium-amber'
        ? 'from-amber-200 via-amber-300 to-orange-300'
        : 'from-cyan-300 via-sky-200 to-violet-400';

  const displayTitle =
    !store.policies.workspaceTitle || store.policies.workspaceTitle.toUpperCase() === 'CERBERUS'
      ? 'CEREBERUS'
      : store.policies.workspaceTitle;

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-wrap items-center justify-between gap-2 px-4 py-3">
      {/* Brand + live telemetry */}
      <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-slate-700/50 bg-[#0b0f17]/82 px-3 py-1.5 shadow-lg backdrop-blur-xl">
        <div className="flex items-center gap-2">
          <img
            src="/brand/cereberus-mark.png"
            alt="CEREBERUS"
            className="h-6 w-6 shrink-0 object-contain drop-shadow-[0_0_8px_rgba(56,189,248,0.65)]"
          />
          <span
            className={`bg-gradient-to-r ${brandAccent} bg-clip-text font-mono text-xs font-extrabold tracking-[0.22em] text-transparent`}
          >
            {displayTitle}
          </span>
        </div>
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
        {(store.cacheStats.global.totalTokensSaved > 0 || store.cacheStats.global.totalHits > 0) && (
          <span
            title={`Smart Cache Efficiency: ${store.cacheStats.global.totalHits} hit(s), ${store.cacheStats.global.hitRatePct}% hit rate`}
            className="hidden items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-950/40 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-200 xl:inline-flex"
          >
            <Zap className="h-3 w-3 text-emerald-400" />
            Saved: ${store.cacheStats.global.totalUsdSaved.toFixed(4)} ·{' '}
            {store.cacheStats.global.totalTokensSaved >= 1000
              ? `${(store.cacheStats.global.totalTokensSaved / 1000).toFixed(1)}k tok`
              : `${store.cacheStats.global.totalTokensSaved} tok`}
          </span>
        )}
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

      {/* Right: Operations Modals + Placement + Audio + Refresh */}
      <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-700/50 bg-[#0b0f17]/80 px-2.5 py-1.5 shadow-lg backdrop-blur-xl">
        <button
          type="button"
          onClick={() => commandActions.setMissionHomeOpen(true)}
          title="Open Executive Mission Control Overview"
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] transition ${
            store.missionHomeOpen
              ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100'
              : 'border-slate-700/70 bg-slate-900/70 text-slate-200 hover:border-cyan-400/50 hover:text-cyan-100'
          }`}
        >
          <LayoutDashboard className="h-3 w-3 text-cyan-400" />
          <span>Overview</span>
        </button>

        <button
          type="button"
          onClick={() => commandActions.setCrewModalOpen(true)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/70 px-2 py-1 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-100"
        >
          <Users className="h-3 w-3 text-cyan-400" />
          <span>Crew</span>
        </button>

        <button
          type="button"
          onClick={() => commandActions.setErpModalOpen(true)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/70 px-2 py-1 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-100"
        >
          <Building2 className="h-3 w-3 text-amber-400" />
          <span>ERP</span>
        </button>

        <button
          type="button"
          onClick={() => commandActions.setConnectorsModalOpen(true)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/70 px-2 py-1 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-100"
        >
          <Plug className="h-3 w-3 text-indigo-400" />
          <span className="hidden sm:inline">MCP</span>
        </button>

        <button
          type="button"
          onClick={() => commandActions.setSchedulesModalOpen(true)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/70 px-2 py-1 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-100"
        >
          <CalendarClock className="h-3 w-3 text-sky-400" />
          <span className="hidden sm:inline">Cron</span>
        </button>

        <button
          type="button"
          onClick={() => commandActions.setOutboxModalOpen(true)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/70 px-2 py-1 font-mono text-[10px] text-slate-200 transition hover:border-emerald-400/50 hover:text-emerald-100"
        >
          <Inbox className="h-3 w-3 text-emerald-400" />
          <span className="hidden sm:inline">Outbox</span>
          {store.outboxItems.length > 0 && (
            <span className="rounded bg-emerald-500/20 px-1 text-[9px] text-emerald-300">
              {store.outboxItems.length}
            </span>
          )}
        </button>

        {store.viewMode === '3d' && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setThemeMenuOpen((v) => !v)}
              title="Switch 3D Environment Studio Theme"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-900/70 px-2 py-1 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-100"
            >
              <span
                className="h-2 w-2 rounded-full border border-white/30"
                style={{ backgroundColor: currentTheme.swatch }}
              />
              <Palette className="h-3 w-3 text-cyan-400" />
              <span className="hidden xl:inline">{currentTheme.shortLabel}</span>
            </button>

            {themeMenuOpen && (
              <div className="absolute right-0 top-9 z-50 w-48 overflow-hidden rounded-xl border border-slate-700/80 bg-[#0b1019]/95 p-1.5 shadow-2xl backdrop-blur-xl">
                <div className="px-2 py-1 font-mono text-[9px] uppercase tracking-wider text-slate-500">
                  Environment Theme
                </div>
                {THEME_LIST.map((t) => {
                  const active = t.id === store.environmentTheme;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        commandActions.setEnvironmentTheme(t.id);
                        setThemeMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left font-mono text-[10.5px] transition ${
                        active
                          ? 'bg-cyan-500/20 text-cyan-100 ring-1 ring-cyan-400/40'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-slate-100'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/30"
                        style={{ backgroundColor: t.swatch }}
                      />
                      <span className="truncate">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {store.viewMode === '3d' && (
          <button
            type="button"
            onClick={() => commandActions.togglePlacementMode()}
            title="Open Snap-to-Grid Build Mode & 1-Click Workspace Presets"
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] transition ${
              store.placementMode
                ? 'border-amber-400/70 bg-amber-950/50 text-amber-200'
                : 'border-slate-700/70 bg-slate-900/70 text-slate-300 hover:border-cyan-400/50'
            }`}
          >
            <Hammer className="h-3 w-3" />
            <span className="hidden xl:inline">{store.placementMode ? 'Building…' : 'Build'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => commandActions.setProvidersModalOpen(true)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/70 px-2 py-1 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-100"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              anyProviderReady
                ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]'
                : 'bg-amber-400 shadow-[0_0_6px_#f59e0b]'
            }`}
          />
          <Server className="h-3 w-3 text-slate-400" />
          <span className="hidden md:inline">Engines</span>
        </button>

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
