import { useState } from 'react';
import { ChevronDown, ChevronUp, Cpu, FolderOpen, FolderPlus, Sparkles, Users } from 'lucide-react';
import { commandActions, useCommandStore } from '../store/commandStore';

export function QuickStartBar() {
  const store = useCommandStore();
  const [collapsed, setCollapsed] = useState(false);

  const agents = Object.values(store.agents);
  const activeAgent = agents.find((a) => a.visualState === 'streaming');
  const errorAgent = agents.find((a) => a.visualState === 'error');
  const pendingApproval = store.approvals[0];

  const statusText = pendingApproval
    ? `Action needed: approve or deny ${pendingApproval.tool} in the right inspector`
    : activeAgent
      ? `${activeAgent.label} is running — watching live tool conduits`
      : errorAgent
        ? `${errorAgent.label} reported an error — inspect transcript`
        : 'System ready — configure crew or issue a directive below';

  const statusDot = pendingApproval
    ? 'bg-amber-400 shadow-[0_0_8px_#f59e0b]'
    : activeAgent
      ? 'bg-cyan-400 shadow-[0_0_8px_#22d3ee]'
      : errorAgent
        ? 'bg-rose-500 shadow-[0_0_8px_#ef4444]'
        : 'bg-emerald-400 shadow-[0_0_6px_#34d399]';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-20 flex justify-center px-4">
      <div className="pointer-events-auto flex w-full max-w-2xl flex-col gap-1.5 rounded-xl border border-slate-700/50 bg-[#0b0f17]/78 px-3 py-1.5 shadow-lg backdrop-blur-xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 font-mono text-[10px] text-slate-300">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDot}`} />
            <span className="truncate">{statusText}</span>
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
          >
            <Sparkles className="h-3 w-3 text-cyan-400" />
            <span>Quick Actions</span>
            {collapsed ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        </div>

        {!collapsed && (
          <div className="flex flex-wrap items-center gap-1.5 pb-0.5">
            <button
              type="button"
              onClick={() => commandActions.setNewProjectWizardOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/75 px-2.5 py-1 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/60 hover:bg-cyan-950/35 hover:text-cyan-100"
            >
              <FolderPlus className="h-3 w-3 text-cyan-400" />
              New Workspace
            </button>
            <button
              type="button"
              onClick={() => commandActions.setCrewModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/75 px-2.5 py-1 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/60 hover:bg-cyan-950/35 hover:text-cyan-100"
            >
              <Users className="h-3 w-3 text-emerald-400" />
              Crew
            </button>
            <button
              type="button"
              onClick={() => commandActions.setProvidersModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/75 px-2.5 py-1 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/60 hover:bg-cyan-950/35 hover:text-cyan-100"
            >
              <Cpu className="h-3 w-3 text-violet-400" />
              Engines
            </button>
            <button
              type="button"
              onClick={() => void commandActions.openProjectFolder('project')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/75 px-2.5 py-1 font-mono text-[10px] text-slate-200 transition hover:border-cyan-400/60 hover:bg-cyan-950/35 hover:text-cyan-100"
            >
              <FolderOpen className="h-3 w-3 text-amber-400" />
              Open Folder
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
