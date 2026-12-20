import { useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  Box,
  Building2,
  CalendarClock,
  Camera,
  Check,
  ChevronDown,
  FolderKanban,
  FolderOpen,
  FolderPlus,
  GitBranch,
  Globe,
  Hammer,
  Inbox,
  LayoutDashboard,
  MessageSquarePlus,
  Palette,
  Plug,
  Radio,
  RefreshCw,
  RotateCcw,
  Server,
  Tag,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { commandActions, useCommandStore } from '../store/commandStore';
import { ENVIRONMENT_THEMES, THEME_LIST } from '../scene/themes';
import type { CameraPreset, ViewMode } from '../types/cerberus';
import { CaptureControls } from './CaptureControls';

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
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ kind: 'project' | 'session'; id: string } | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const currentTheme = ENVIRONMENT_THEMES[store.environmentTheme] || ENVIRONMENT_THEMES['midnight-slate'];
  const activeProject = store.projects.find((p) => p.id === store.activeProjectId) || store.projects[0];
  const activeSession = store.sessions.find((s) => s.id === store.activeSessionId) || store.sessions[0];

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
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-nowrap items-center justify-between gap-2 px-3 py-2.5">
      {/* Brand + Project/Session Switcher + live telemetry */}
      <div className="pointer-events-auto relative z-40 flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-700/50 bg-[#0b0f17]/84 px-2 py-1.5 shadow-lg backdrop-blur-xl">
        <div className="flex shrink-0 items-center gap-1.5">
          <img
            src="/brand/cereberus-mark.png"
            alt="CEREBERUS"
            className="h-5 w-5 shrink-0 object-contain drop-shadow-[0_0_8px_rgba(56,189,248,0.65)]"
          />
          <span
            className={`bg-gradient-to-r ${brandAccent} bg-clip-text font-mono text-[11px] font-extrabold tracking-[0.2em] text-transparent`}
          >
            {displayTitle}
          </span>
        </div>
        <span className="h-3.5 w-px shrink-0 bg-slate-700/70" />

        {/* Project & Session Switcher Dropdown */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setProjectMenuOpen((v) => !v);
              setConfirmDelete(null);
            }}
            title="Switch isolated project workspace or session thread"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2 py-0.5 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/60 hover:text-cyan-100"
          >
            <FolderKanban className="h-3 w-3 shrink-0 text-cyan-400" />
            <span className="max-w-[6.5rem] truncate font-semibold 2xl:max-w-[9rem]">
              {activeProject?.name || 'Default Workspace'}
            </span>
            {activeSession && (
              <span className="hidden rounded bg-slate-800 px-1 py-0.2 text-[9px] text-slate-400 2xl:inline">
                {activeSession.title}
              </span>
            )}
            <ChevronDown className="h-3 w-3 shrink-0 text-slate-400" />
          </button>

          {projectMenuOpen && (
            <div className="absolute left-0 top-9 z-[60] w-80 overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0b1019]/98 p-2 font-mono shadow-2xl backdrop-blur-2xl">
              <div className="flex items-center justify-between px-2 py-1 text-[9px] uppercase tracking-wider text-slate-500">
                <span>Projects ({store.projects.length || 1})</span>
                <button
                  type="button"
                  onClick={() => {
                    setProjectMenuOpen(false);
                    setConfirmDelete(null);
                    commandActions.setNewProjectWizardOpen(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-cyan-400/45 bg-cyan-500/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
                >
                  <FolderPlus className="h-2.5 w-2.5" />
                  + New Project
                </button>
              </div>

              <div className="mt-1 max-h-44 space-y-1 overflow-y-auto">
                {(store.projects.length
                  ? store.projects
                  : [{ id: 'default', name: 'Default Command Workspace', agentsCount: Object.keys(store.agents).length }]
                ).map((proj) => {
                  const isActive = proj.id === store.activeProjectId;
                  const canDelete = store.projects.length > 1;
                  const isConfirming = confirmDelete?.kind === 'project' && confirmDelete.id === proj.id;
                  const isDeleting = deletingKey === `project:${proj.id}`;
                  return (
                    <div
                      key={proj.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        if (isConfirming) return;
                        setProjectMenuOpen(false);
                        setConfirmDelete(null);
                        if (!isActive) void commandActions.activateProject(proj.id);
                      }}
                      onKeyDown={(e) => {
                        if ((e.key === 'Enter' || e.key === ' ') && !isConfirming) {
                          e.preventDefault();
                          setProjectMenuOpen(false);
                          setConfirmDelete(null);
                          if (!isActive) void commandActions.activateProject(proj.id);
                        }
                      }}
                      className={`group flex w-full cursor-pointer items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5 text-left text-[10.5px] transition ${
                        isActive
                          ? 'bg-cyan-500/20 text-cyan-100 ring-1 ring-cyan-400/40'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-slate-100'
                      }`}
                    >
                      <span className="min-w-0 flex-1 truncate font-semibold">{proj.name}</span>

                      {isConfirming ? (
                        <div
                          className="flex shrink-0 items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="text-[9px] text-rose-300">Delete?</span>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={async (e) => {
                              e.stopPropagation();
                              setDeletingKey(`project:${proj.id}`);
                              try {
                                await commandActions.deleteProject(proj.id);
                              } finally {
                                setDeletingKey(null);
                                setConfirmDelete(null);
                              }
                            }}
                            className="rounded border border-rose-400/60 bg-rose-500/25 px-1.5 py-0.5 text-[9px] font-semibold text-rose-100 hover:bg-rose-500/40 disabled:opacity-50"
                          >
                            {isDeleting ? '…' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            aria-label="Cancel project deletion"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDelete(null);
                            }}
                            className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex shrink-0 items-center gap-1 text-[9px] text-slate-400">
                          {proj.agentsCount ? <span>{proj.agentsCount} crew</span> : null}
                          {isActive && <Check className="h-3 w-3 text-cyan-300" />}
                          {canDelete && (
                            <button
                              type="button"
                              aria-label={`Delete project ${proj.name}`}
                              title={`Delete project ${proj.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDelete({ kind: 'project', id: proj.id });
                              }}
                              className="rounded p-1 text-slate-500 transition hover:bg-rose-950/60 hover:text-rose-300"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-2 border-t border-slate-800 pt-2">
                <div className="flex items-center justify-between px-2 py-1 text-[9px] uppercase tracking-wider text-slate-500">
                  <span>Sessions ({store.sessions.length || 1})</span>
                  <button
                    type="button"
                    onClick={() => {
                      setProjectMenuOpen(false);
                      setConfirmDelete(null);
                      void commandActions.createSession();
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-500/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-emerald-200 hover:bg-emerald-500/25"
                  >
                    <MessageSquarePlus className="h-2.5 w-2.5" />
                    + New Session
                  </button>
                </div>
                <div className="mt-1 max-h-36 space-y-1 overflow-y-auto">
                  {store.sessions.map((sess) => {
                    const isActive = sess.id === store.activeSessionId;
                    const isConfirming = confirmDelete?.kind === 'session' && confirmDelete.id === sess.id;
                    const isDeleting = deletingKey === `session:${sess.id}`;
                    return (
                      <div
                        key={sess.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          if (isConfirming) return;
                          setProjectMenuOpen(false);
                          setConfirmDelete(null);
                          if (!isActive) void commandActions.activateSession(sess.id);
                        }}
                        onKeyDown={(e) => {
                          if ((e.key === 'Enter' || e.key === ' ') && !isConfirming) {
                            e.preventDefault();
                            setProjectMenuOpen(false);
                            setConfirmDelete(null);
                            if (!isActive) void commandActions.activateSession(sess.id);
                          }
                        }}
                        className={`group flex w-full cursor-pointer items-center justify-between gap-1.5 rounded-lg px-2.5 py-1 text-left text-[10px] transition ${
                          isActive
                            ? 'bg-emerald-500/15 text-emerald-200'
                            : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                        }`}
                      >
                        <span className="min-w-0 flex-1 truncate">{sess.title}</span>

                        {isConfirming ? (
                          <div
                            className="flex shrink-0 items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <span className="text-[8.5px] text-rose-300">Delete?</span>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={async (e) => {
                                e.stopPropagation();
                                setDeletingKey(`session:${sess.id}`);
                                try {
                                  await commandActions.deleteSession(sess.id);
                                } finally {
                                  setDeletingKey(null);
                                  setConfirmDelete(null);
                                }
                              }}
                              className="rounded border border-rose-400/60 bg-rose-500/25 px-1.5 py-0.5 text-[8.5px] font-semibold text-rose-100 hover:bg-rose-500/40 disabled:opacity-50"
                            >
                              {isDeleting ? '…' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              aria-label="Cancel session deletion"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDelete(null);
                              }}
                              className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex shrink-0 items-center gap-1 text-[9px] opacity-85">
                            <span>{sess.messageCount || 0} msg</span>
                            <button
                              type="button"
                              aria-label={`Delete session ${sess.title}`}
                              title={`Delete session ${sess.title}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDelete({ kind: 'session', id: sess.id });
                              }}
                              className="rounded p-0.5 text-slate-500 transition hover:bg-rose-950/60 hover:text-rose-300"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
        <span className="h-3.5 w-px bg-slate-700/70" />
        <span
          className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 font-mono text-[10px] ${sseColor}`}
        >
          <Radio className="h-3 w-3 shrink-0" />
          <span className="hidden min-[1760px]:inline">SSE</span>
          {store.sseStatus.toUpperCase()}
        </span>
        <span
          className={`hidden shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 font-mono text-[10px] min-[1760px]:inline-flex ${
            store.healthOk
              ? 'border-slate-700/70 bg-slate-900/60 text-slate-300'
              : 'border-rose-500/40 bg-rose-950/40 text-rose-300'
          }`}
        >
          <Activity className="h-3 w-3 shrink-0" />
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
      <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
        <div className="relative flex shrink-0 items-center rounded-xl border border-slate-700/50 bg-[#0b0f17]/80 p-1 shadow-lg backdrop-blur-xl">
          {VIEW_MODES.map((m) => {
            const active = store.viewMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => commandActions.setViewMode(m.id)}
                className={`relative z-10 flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1 font-mono text-[10.5px] transition ${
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
          <div className="hidden items-center gap-1 rounded-xl border border-slate-700/50 bg-[#0b0f17]/80 p-1 shadow-lg backdrop-blur-xl xl:flex">
            <Camera className="mx-1 h-3.5 w-3.5 text-slate-400" />
            {PRESETS.map((p) => {
              const active = store.cameraPreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => commandActions.setCameraPreset(p.id)}
                  className={`flex items-center gap-1 rounded-lg px-2 py-1 font-mono text-[10.5px] transition ${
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
            {store.cameraPreset === 'focus' && (
              <button
                type="button"
                onClick={() => commandActions.setCameraPreset('overview')}
                title="Exit Focus view and return to Overview"
                className="ml-0.5 flex items-center gap-1 rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-2 py-1 font-mono text-[10px] font-semibold text-cyan-100 transition hover:bg-cyan-500/30"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Right: Operations Modals + Placement + Audio + Refresh */}
      <div className="pointer-events-auto flex shrink-0 flex-nowrap items-center gap-1 rounded-xl border border-slate-700/50 bg-[#0b0f17]/84 px-2 py-1.5 shadow-lg backdrop-blur-xl">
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
          <span className="hidden min-[1760px]:inline">Overview</span>
        </button>

        <button
          type="button"
          onClick={() => commandActions.setCrewModalOpen(true)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/70 px-2 py-1 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-100"
        >
          <Users className="h-3 w-3 text-cyan-400" />
          <span className="hidden xl:inline">Crew</span>
        </button>

        <button
          type="button"
          onClick={() => commandActions.setErpModalOpen(true)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/70 px-2 py-1 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-100"
        >
          <Building2 className="h-3 w-3 text-amber-400" />
          <span className="hidden min-[1760px]:inline">ERP</span>
        </button>

        <button
          type="button"
          onClick={() => commandActions.setConnectorsModalOpen(true)}
          title="MCP Connectors & Messaging Channels"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/70 px-2 py-1 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-100"
        >
          <Plug className="h-3 w-3 text-indigo-400" />
          <span className="hidden 2xl:inline">MCP</span>
        </button>

        <button
          type="button"
          onClick={() => commandActions.setSchedulesModalOpen(true)}
          title="Cron Schedules & Night Shift"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/70 px-2 py-1 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-100"
        >
          <CalendarClock className="h-3 w-3 text-sky-400" />
          <span className="hidden 2xl:inline">Cron</span>
        </button>

        <button
          type="button"
          onClick={() => commandActions.setBrowserModalOpen(true)}
          title="Live Agent Web Browser — Watch real-time searches, visited URLs & page previews"
          aria-label="Live Agent Web View"
          className={`relative inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] transition ${
            store.browserActivities.some((b) => b.status === 'loading')
              ? 'border-cyan-400/75 bg-cyan-500/20 text-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.35)]'
              : store.browserModalOpen || store.browserPipMode
                ? 'border-cyan-400/60 bg-cyan-950/50 text-cyan-100'
                : 'border-slate-700/70 bg-slate-900/70 text-slate-200 hover:border-cyan-400/50 hover:text-cyan-100'
          }`}
        >
          {store.browserActivities.some((b) => b.status === 'loading') && (
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-300 shadow-[0_0_8px_#22d3ee]" />
          )}
          <Globe className="h-3 w-3 text-cyan-400" />
          <span className="hidden min-[1760px]:inline">Web View</span>
          {store.browserActivities.length > 0 && (
            <span className="rounded bg-cyan-500/20 px-1 text-[9px] text-cyan-200">
              {store.browserActivities.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => commandActions.setOutboxModalOpen(true)}
          title="Outbox & Deliverables"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/70 px-2 py-1 font-mono text-[10px] text-slate-200 transition hover:border-emerald-400/50 hover:text-emerald-100"
        >
          <Inbox className="h-3 w-3 text-emerald-400" />
          <span className="hidden 2xl:inline">Outbox</span>
          {store.outboxItems.length > 0 && (
            <span className="rounded bg-emerald-500/20 px-1 text-[9px] text-emerald-300">
              {store.outboxItems.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => void commandActions.openProjectFolder('project')}
          title="Open active project folder in Explorer"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/70 px-2 py-1 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-100"
        >
          <FolderOpen className="h-3 w-3 text-cyan-400" />
          <span className="hidden 2xl:inline">Open Folder</span>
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
            onClick={() => commandActions.toggleAgentBadges()}
            title={store.showAgentBadges ? 'Hide floating 3D agent status badges' : 'Show floating 3D agent status badges'}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] transition ${
              store.showAgentBadges
                ? 'border-cyan-400/55 bg-cyan-950/45 text-cyan-100'
                : 'border-slate-700/70 bg-slate-900/70 text-slate-400 hover:border-cyan-400/40 hover:text-slate-200'
            }`}
          >
            <Tag className="h-3 w-3" />
            <span className="hidden min-[1760px]:inline">Badges</span>
          </button>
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

        <CaptureControls />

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
