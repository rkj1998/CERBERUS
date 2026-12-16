import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  Box,
  Building2,
  Hammer,
  LayoutGrid,
  Minus,
  Monitor,
  RotateCw,
  Server,
  ShieldCheck,
  Sparkles,
  SquareSplitHorizontal,
  Trash2,
  Trees,
  Users,
  X,
} from 'lucide-react';
import { commandActions, useCommandStore } from '../store/commandStore';
import { WORKSPACE_PRESET_LIST } from '../scene/workspacePresets';
import type { FurnitureKind } from '../types/cerberus';

const FURNITURE_PALETTE: Array<{
  kind: FurnitureKind;
  label: string;
  desc: string;
  Icon: typeof Monitor;
}> = [
  { kind: 'cubicle_bay', label: 'Cubicle Bay', desc: '3-sided glass pod + desk', Icon: Building2 },
  { kind: 'kpi_wallboard', label: 'KPI Wallboard', desc: 'Live crew & spend display', Icon: Activity },
  { kind: 'approval_podium', label: 'Approval Podium', desc: 'Zero-trust governance lectern', Icon: ShieldCheck },
  { kind: 'conference_table', label: 'Conference Table', desc: '6-seat boardroom table', Icon: LayoutGrid },
  { kind: 'floor_accent', label: 'Floor Accent', desc: 'Recessed glowing floor strip', Icon: Minus },
  { kind: 'desk', label: 'Dual-Monitor Desk', desc: 'Ergonomic workstation + chair', Icon: Monitor },
  { kind: 'divider', label: 'Glass Divider', desc: 'Architectural room partition', Icon: SquareSplitHorizontal },
  { kind: 'server_rack', label: 'Server Rack', desc: 'Data vault telemetry cabinet', Icon: Server },
  { kind: 'planter', label: 'Indoor Planter', desc: 'Sculpted greenery accent', Icon: Trees },
  { kind: 'holo_table', label: 'Holo Map Table', desc: 'Tactical hologram display', Icon: Box },
];

export function BuildModeDrawer() {
  const store = useCommandStore();

  return (
    <AnimatePresence>
      {store.placementMode && store.viewMode === '3d' && (
        <motion.aside
          key="build-mode-drawer"
          initial={{ x: -24, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -24, opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="pointer-events-auto fixed bottom-24 left-4 top-18 z-30 flex w-72 flex-col overflow-hidden rounded-2xl border border-amber-400/50 bg-[#0b1019]/92 shadow-2xl backdrop-blur-xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <Hammer className="h-4 w-4 text-amber-400" />
              <div>
                <div className="font-mono text-[11px] font-semibold tracking-wider text-amber-200">
                  BUILD MODE (GRID SNAP)
                </div>
                <div className="font-mono text-[9.5px] text-slate-400">
                  Click floor to place · Press R to rotate
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => commandActions.togglePlacementMode()}
              aria-label="Exit Build Mode"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
            {/* Tool Mode Controls */}
            <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
              <button
                type="button"
                onClick={() => commandActions.setBuildToolMode('place')}
                className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 transition ${
                  store.buildToolMode === 'place'
                    ? 'border-cyan-400/70 bg-cyan-500/20 font-semibold text-cyan-100'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Hammer className="h-3 w-3" />
                Place
              </button>
              <button
                type="button"
                onClick={() => commandActions.rotateBuildSelection()}
                title="Rotate item 90 degrees (Shortcut: R)"
                className="flex items-center justify-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2 py-1.5 text-slate-200 transition hover:border-cyan-400/60 hover:text-cyan-100"
              >
                <RotateCw className="h-3 w-3 text-cyan-400" />
                {store.buildRotation * 90}°
              </button>
              <button
                type="button"
                onClick={() => commandActions.setBuildToolMode('remove')}
                className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 transition ${
                  store.buildToolMode === 'remove'
                    ? 'border-rose-400/70 bg-rose-500/25 font-semibold text-rose-100'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-rose-200'
                }`}
              >
                <Trash2 className="h-3 w-3" />
                Remove
              </button>
            </div>

            {/* 1-Click Workspace Presets */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                <Sparkles className="h-3 w-3 text-amber-400" />
                1-Click Workspace Presets
              </div>
              <div className="space-y-1.5">
                {WORKSPACE_PRESET_LIST.map((preset) => {
                  const active = store.workspacePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => commandActions.applyWorkspacePreset(preset.id)}
                      className={`w-full rounded-xl border p-2.5 text-left font-mono transition ${
                        active
                          ? 'border-amber-400/65 bg-amber-950/30 text-amber-100'
                          : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600 hover:bg-slate-900/70'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-semibold">
                        <span className="inline-flex items-center gap-1.5">
                          {preset.label}
                          {preset.featured && (
                            <span className="rounded bg-cyan-500/20 px-1 py-0.5 text-[8px] font-semibold text-cyan-200">
                              FEATURED
                            </span>
                          )}
                        </span>
                        <span className="rounded bg-slate-900/80 px-1.5 py-0.5 text-[9px] text-slate-400">
                          {preset.items.length} pcs
                        </span>
                      </div>
                      <div className="mt-0.5 text-[9.5px] leading-snug text-slate-400">
                        {preset.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Furniture & Architecture Palette */}
            <div className="space-y-1.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Architectural Palette ({store.furnitureItems.length} placed)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {FURNITURE_PALETTE.map((item) => {
                  const active = store.buildToolMode === 'place' && store.buildSelectedKind === item.kind;
                  return (
                    <button
                      key={item.kind}
                      type="button"
                      onClick={() => commandActions.setBuildSelectedKind(item.kind)}
                      className={`flex flex-col items-start rounded-xl border p-2 text-left font-mono transition ${
                        active
                          ? 'border-cyan-400/70 bg-cyan-950/40 text-cyan-100'
                          : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <item.Icon className={`h-3.5 w-3.5 ${active ? 'text-cyan-300' : 'text-slate-400'}`} />
                      <div className="mt-1 text-[10px] font-semibold">{item.label}</div>
                      <div className="text-[8.5px] leading-tight text-slate-500">{item.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Deploy Specialist Bay shortcut */}
            <button
              type="button"
              onClick={() => {
                commandActions.togglePlacementMode();
                commandActions.setCrewModalOpen(true);
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-cyan-500/45 bg-cyan-500/15 px-3 py-2 font-mono text-[11px] font-medium text-cyan-100 transition hover:bg-cyan-500/25"
            >
              <Users className="h-3.5 w-3.5" />
              Deploy New Crew Specialist
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
