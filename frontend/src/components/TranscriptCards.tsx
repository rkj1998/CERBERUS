import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Brain,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Cpu,
  Database,
  FileCode2,
  FilePenLine,
  FileText,
  FolderOpen,
  Globe,
  ListChecks,
  Loader2,
  Maximize2,
  MessageSquareWarning,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Wrench,
  XCircle,
  Zap,
} from 'lucide-react';
import type { TranscriptEntry } from '../types/cerberus';

export function formatDuration(ms?: number): string {
  if (!ms || ms <= 0) return '';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function tryParseJson(raw?: string): Record<string, unknown> | null {
  const s = String(raw || '').trim();
  if (!s || (!s.startsWith('{') && !s.startsWith('['))) return null;
  try {
    const parsed = JSON.parse(s);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function stripJsonNoise(raw?: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.startsWith('{') || s.startsWith('[')) return '';
  return s.replace(/\s+/g, ' ').slice(0, 72);
}

export function humanizeToolCall(
  toolName: string,
  rawArgs?: string
): {
  humanLabel: string;
  Icon: typeof Wrench;
  tone: string;
  formattedJson: string;
  rawSlug: string;
} {
  const n = String(toolName || 'tool').toLowerCase();
  const rawSlug = String(toolName || 'tool').replace(/[._]/g, ' ').toUpperCase();
  const obj = tryParseJson(rawArgs);
  const formattedJson = obj ? JSON.stringify(obj, null, 2) : String(rawArgs || '').trim();
  const plainArg = stripJsonNoise(rawArgs);

  const filePath =
    (obj && (obj.path || obj.file || obj.filePath || obj.filename || obj.target))
      ? String(obj.path || obj.file || obj.filePath || obj.filename || obj.target)
      : (rawArgs?.match(/(?:path|file|filePath)\s*[:=]\s*["']?([^\s"',}]+)/i)?.[1] ?? '');

  // Task checklist / Todo updates
  if (n === 'todo' || n.includes('todo') || n.includes('checklist')) {
    const todos = obj && Array.isArray(obj.todos) ? obj.todos : obj && Array.isArray(obj.items) ? obj.items : null;
    const count = todos ? todos.length : 0;
    return {
      humanLabel: count > 0 ? `Updated task checklist (${count} item${count === 1 ? '' : 's'})` : 'Updated task checklist',
      Icon: ListChecks,
      tone: 'text-sky-200 border-sky-500/30 bg-sky-950/20',
      formattedJson,
      rawSlug,
    };
  }

  // File reads
  if (n.startsWith('fs.read') || n.startsWith('fs_read') || n.includes('read_inbox') || n === 'read_file') {
    const target = filePath || plainArg || 'workspace file';
    return {
      humanLabel: `Read ${target}`,
      Icon: FileText,
      tone: 'text-cyan-200 border-cyan-500/30 bg-cyan-950/20',
      formattedJson,
      rawSlug,
    };
  }

  // File writes / edits
  if (n.startsWith('fs.write') || n.startsWith('fs_write') || n.startsWith('fs.edit') || n.includes('write_outbox') || n.includes('outbox')) {
    const target = filePath || plainArg || 'workspace deliverable';
    return {
      humanLabel: `Wrote ${target}`,
      Icon: FilePenLine,
      tone: 'text-emerald-200 border-emerald-500/30 bg-emerald-950/20',
      formattedJson,
      rawSlug,
    };
  }

  // Directory listing / glob / grep
  if (n.startsWith('fs.list') || n.startsWith('fs_list') || n.startsWith('fs.glob') || n.startsWith('fs.grep') || n.startsWith('fs.')) {
    const target = filePath || plainArg || 'workspace';
    return {
      humanLabel: `Inspected ${target}`,
      Icon: FolderOpen,
      tone: 'text-cyan-200 border-cyan-500/30 bg-cyan-950/20',
      formattedJson,
      rawSlug,
    };
  }

  // ERP SQL / Ledger queries
  if (n.includes('erp_sql') || n.includes('sql') || n.includes('query')) {
    const sqlText = (obj && String(obj.sql || obj.query || '')) || plainArg;
    const poMatch = sqlText.match(/\b(PO-\d+|INV-[A-Z0-9-]+|SO-\d+)\b/i);
    const tblMatch = sqlText.match(/FROM\s+([a-zA-Z0-9_]+)/i);
    const label = poMatch
      ? `Queried ERP ${tblMatch ? tblMatch[1].replace(/_/g, ' ') : 'ledger'} (${poMatch[1]})`
      : tblMatch
        ? `Queried ERP ${tblMatch[1].replace(/_/g, ' ')}`
        : 'Queried ERP database (read-only)';
    return {
      humanLabel: label,
      Icon: Database,
      tone: 'text-indigo-200 border-indigo-500/35 bg-indigo-950/25',
      formattedJson,
      rawSlug,
    };
  }

  // ERP Ledger Commit
  if (n.includes('erp.ledger') || n.includes('commit')) {
    return {
      humanLabel: plainArg ? `Staged ledger commit — ${plainArg}` : 'Staged ERP ledger commit',
      Icon: ShieldCheck,
      tone: 'text-amber-200 border-amber-500/35 bg-amber-950/25',
      formattedJson,
      rawSlug,
    };
  }

  // Overseer provisioning & build tools
  if (n === 'propose_crew_setup') {
    return {
      humanLabel: 'Prepared specialist squad blueprint',
      Icon: Sparkles,
      tone: 'text-cyan-200 border-cyan-500/35 bg-cyan-950/25',
      formattedJson,
      rawSlug,
    };
  }
  if (n === 'provision_crew_and_rooms' || n === 'modify_workspace_build') {
    return {
      humanLabel: n === 'provision_crew_and_rooms' ? 'Provisioned specialists & 3D cubicles' : 'Updated 3D workspace build',
      Icon: Building2,
      tone: 'text-emerald-200 border-emerald-500/35 bg-emerald-950/25',
      formattedJson,
      rawSlug,
    };
  }

  // Sub-agent delegation
  if (n.includes('team') || n.includes('dispatch') || n.includes('spawn')) {
    const names: string[] = [];
    if (obj) {
      if (Array.isArray(obj.workers) && obj.workers.length) {
        for (const w of obj.workers) {
          const candidate =
            typeof w === 'string'
              ? w
              : String((w as Record<string, unknown>)?.agentId || (w as Record<string, unknown>)?.agent || (w as Record<string, unknown>)?.name || '').trim();
          if (candidate) names.push(candidate.toUpperCase());
        }
      } else {
        const single = obj.agentId || obj.agent || obj.worker || obj.to || obj.target;
        if (single) names.push(String(single).trim().toUpperCase());
      }
    }
    if (!names.length && rawArgs) {
      const re = /(?:["']?(?:agentId|agent|worker|to|target)["']?\s*[:=]\s*["']?)([A-Za-z0-9_-]{2,40})/gi;
      let m: RegExpExecArray | null;
      while ((m = re.exec(rawArgs)) !== null) {
        const up = m[1].trim().toUpperCase();
        if (up && !names.includes(up)) names.push(up);
      }
    }
    const uniqueNames = Array.from(new Set(names));
    const targetName = uniqueNames.length ? uniqueNames.join(', ') : 'specialist';
    return {
      humanLabel: `Delegated to ${targetName}`,
      Icon: Bot,
      tone: 'text-amber-200 border-amber-500/35 bg-amber-950/25',
      formattedJson,
      rawSlug,
    };
  }

  // Shell execution
  if (n.startsWith('shell.') || n.includes('exec') || n.includes('terminal') || n.includes('bash')) {
    const cmd = (obj && String(obj.command || obj.cmd || '')) || plainArg;
    return {
      humanLabel: cmd ? `Executed ${cmd.slice(0, 52)}` : 'Executed shell command',
      Icon: Terminal,
      tone: 'text-amber-200 border-amber-500/30 bg-amber-950/20',
      formattedJson,
      rawSlug,
    };
  }

  // Web / Browser
  if (n.startsWith('web') || n.startsWith('browser')) {
    const q = (obj && String(obj.query || obj.q || obj.url || '')) || plainArg;
    return {
      humanLabel: q ? `Checked web: ${q.slice(0, 50)}` : 'Checked external web source',
      Icon: Globe,
      tone: 'text-sky-200 border-sky-500/30 bg-sky-950/20',
      formattedJson,
      rawSlug,
    };
  }

  // Clean fallback (never dump raw JSON)
  const cleanTitle = toolName
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return {
    humanLabel: plainArg ? `${cleanTitle}: ${plainArg}` : cleanTitle,
    Icon: FileCode2,
    tone: 'text-slate-200 border-slate-700/70 bg-slate-900/65',
    formattedJson,
    rawSlug,
  };
}

export function ToolCallCard({
  item,
  devLogsEnabled = false,
}: {
  item: TranscriptEntry;
  devLogsEnabled?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const toolName = item.toolName || item.text.replace(/^→\s*/, '');
  const meta = useMemo(
    () => humanizeToolCall(toolName, item.argsSummary || item.meta),
    [toolName, item.argsSummary, item.meta]
  );
  const status = item.status || 'done';
  const dur = formatDuration(item.durationMs);
  const Icon = meta.Icon;

  // Clean human-readable row when Dev Logs is OFF
  if (!devLogsEnabled) {
    return (
      <div className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-[11px] transition ${meta.tone}`}>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Icon className="h-3.5 w-3.5 shrink-0 opacity-90" />
          <span className="truncate font-medium text-slate-100" title={meta.humanLabel}>
            {meta.humanLabel}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 font-mono">
          {dur && (
            <span className="inline-flex items-center gap-0.5 rounded bg-slate-950/70 px-1.5 py-0.5 text-[9px] text-slate-400">
              <Clock className="h-2.5 w-2.5" />
              {dur}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
              status === 'running'
                ? 'bg-cyan-500/20 text-cyan-200'
                : status === 'error'
                  ? 'bg-rose-500/20 text-rose-200'
                  : 'bg-emerald-500/15 text-emerald-300'
            }`}
          >
            {status === 'running' ? (
              <Loader2 className="h-2.5 w-2.5 animate-spin" />
            ) : status === 'error' ? (
              <XCircle className="h-2.5 w-2.5" />
            ) : (
              <CheckCircle2 className="h-2.5 w-2.5" />
            )}
            {status === 'running' ? 'Live' : status === 'error' ? 'Error' : 'Done'}
          </span>
        </div>
      </div>
    );
  }

  // Developer Logs view: raw tool slug, callId, and expandable JSON parameters/output
  return (
    <div className={`overflow-hidden rounded-xl border font-mono text-[11px] transition ${meta.tone}`}>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left hover:bg-white/[0.03]"
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {expanded ? <ChevronDown className="h-3 w-3 shrink-0 opacity-70" /> : <ChevronRight className="h-3 w-3 shrink-0 opacity-70" />}
          <Icon className="h-3.5 w-3.5 shrink-0" />
          <span className="shrink-0 text-[10px] font-semibold tracking-wide">{meta.rawSlug}</span>
          <span className="truncate text-[10px] text-slate-300">{meta.humanLabel}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {item.callId && (
            <span className="rounded bg-slate-950/80 px-1 py-0.5 text-[8.5px] text-slate-500">
              {item.callId.slice(0, 10)}
            </span>
          )}
          {dur && (
            <span className="inline-flex items-center gap-0.5 rounded bg-slate-950/70 px-1.5 py-0.5 text-[9px] text-slate-400">
              <Clock className="h-2.5 w-2.5" />
              {dur}
            </span>
          )}
          {status === 'running' ? (
            <Loader2 className="h-3 w-3 animate-spin text-cyan-300" />
          ) : status === 'error' ? (
            <XCircle className="h-3.5 w-3.5 text-rose-400" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          )}
        </div>
      </button>

      {expanded && (
        <div className="space-y-2 border-t border-white/10 bg-slate-950/75 px-3 py-2 text-[10px] text-slate-300">
          {meta.formattedJson && (
            <div>
              <div className="mb-1 text-[9px] uppercase tracking-wider text-slate-500">Raw Tool Payload</div>
              <pre className="max-h-36 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-slate-800 bg-slate-950 p-2 text-[10px] text-slate-200">
                {meta.formattedJson}
              </pre>
            </div>
          )}
          {item.resultPreview && (
            <div>
              <div className="mb-1 text-[9px] uppercase tracking-wider text-slate-500">Raw Output Preview</div>
              <pre className="max-h-36 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-800 bg-slate-950 p-2 text-[10px] text-emerald-200/90">
                {item.resultPreview}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ThinkingAccordion({
  trace,
  streaming = false,
  label = 'Thinking Process',
}: {
  trace?: string;
  streaming?: boolean;
  label?: string;
}) {
  const [open, setOpen] = useState(Boolean(streaming));
  const clean = String(trace || '').trim();

  useEffect(() => {
    if (streaming) setOpen(true);
  }, [streaming]);

  if (!clean && !streaming) return null;

  const charCount = clean.length;
  return (
    <div className="border-b border-violet-500/20 bg-violet-950/15">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left font-mono text-[10px] text-violet-200 transition hover:bg-violet-500/10"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {open ? <ChevronDown className="h-3 w-3 shrink-0 text-violet-300" /> : <ChevronRight className="h-3 w-3 shrink-0 text-violet-300" />}
          <Brain className="h-3 w-3 shrink-0 text-violet-400" />
          <span className="truncate font-semibold tracking-wide">{label}</span>
          {streaming && (
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/25 px-1.5 py-0.5 text-[8.5px] font-semibold uppercase text-violet-200">
              <Loader2 className="h-2.5 w-2.5 animate-spin" />
              Streaming
            </span>
          )}
        </span>
        <span className="shrink-0 text-[9px] text-violet-300/75">
          {charCount > 0 ? `${charCount.toLocaleString()} chars` : 'Thinking…'} · {open ? 'Collapse' : 'Expand'}
        </span>
      </button>
      {open && (
        <div className="max-h-52 overflow-y-auto border-t border-violet-500/15 bg-slate-950/75 px-3 py-2 font-mono text-[10.5px] leading-relaxed whitespace-pre-wrap break-words text-violet-100/85">
          {clean || 'Reasoning stream active…'}
        </div>
      )}
    </div>
  );
}

function CompactMarkdownPreview({ text }: { text: string }) {
  const blocks = useMemo(() => parseMarkdownBlocks(text), [text]);
  return (
    <div className="space-y-1.5 text-[11.5px] leading-relaxed text-slate-200">
      {blocks.map((b, idx) => {
        if (b.kind === 'heading') {
          return (
            <div key={idx} className="pt-0.5 font-mono text-[10.5px] font-semibold tracking-wide text-cyan-200">
              {renderInlineMarkdown(b.text)}
            </div>
          );
        }
        if (b.kind === 'list') {
          return (
            <ul key={idx} className="list-disc space-y-0.5 pl-4 text-[11px] text-slate-200">
              {b.items.map((li, j) => (
                <li key={j}>{renderInlineMarkdown(li)}</li>
              ))}
            </ul>
          );
        }
        if (b.kind === 'table') {
          return (
            <div key={idx} className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/75">
              <table className="w-full border-collapse font-mono text-[9.5px]">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/90 text-left text-slate-300">
                    {b.headers.map((h, hi) => (
                      <th key={hi} className="px-2 py-1 font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.rows.map((row, ri) => (
                    <tr key={ri} className="border-b border-slate-800/60 last:border-b-0">
                      {row.map((cell, ci) => (
                        <td key={ci} className="px-2 py-1 text-slate-200">
                          {renderInlineMarkdown(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return (
          <p key={idx} className="whitespace-pre-wrap break-words text-[11.5px] text-slate-200">
            {renderInlineMarkdown(b.text)}
          </p>
        );
      })}
    </div>
  );
}

export function AgentHandoffCard({
  item,
  devLogsEnabled = false,
}: {
  item: TranscriptEntry;
  devLogsEnabled?: boolean;
}) {
  const [findingsOpen, setFindingsOpen] = useState(false);
  const [rawOpen, setRawOpen] = useState(false);
  const handoff = item.handoff;
  if (!handoff) return <ToolCallCard item={item} devLogsEnabled={devLogsEnabled} />;

  const status = item.status || 'done';
  const dur = formatDuration(handoff.durationMs || item.durationMs);
  const assignedDirective = useMemo(() => {
    const direct = String(handoff.assignedTask || '').trim();
    if (direct) return direct;
    const raw = String(handoff.taskSummary || '').trim();
    if (!raw.startsWith('{') && !raw.startsWith('[')) return raw;
    const obj = tryParseJson(raw);
    if (obj) {
      if (Array.isArray(obj.workers) && obj.workers.length) {
        const first = obj.workers[0] as Record<string, unknown>;
        const txt = first?.task || first?.prompt || first?.objective || first?.instruction;
        if (txt) return String(txt);
      }
      const txt = obj.task || obj.prompt || obj.objective || obj.instruction || obj.message;
      if (txt) return String(txt);
    }
    const promptMatch = raw.match(/["']?(?:prompt|task|objective|instruction)["']?\s*[:=]\s*["']([^"']{4,240})/i)?.[1];
    if (promptMatch) return promptMatch;
    return `Delegated task to ${handoff.toLabel}`;
  }, [handoff.assignedTask, handoff.taskSummary, handoff.toLabel]);

  const findingsText = String(handoff.findings || handoff.output || item.resultPreview || '').trim();
  const toolsUsed = Array.isArray(handoff.toolCallsSummary) ? handoff.toolCallsSummary : [];

  return (
    <div className="overflow-hidden rounded-xl border border-amber-400/40 bg-gradient-to-br from-[#131726]/95 via-[#101420]/95 to-[#19130a]/90 text-[11px] shadow-lg">
      {/* Header: OVERSEER -> TARGET_AGENT + Metrics */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/20 bg-amber-500/[0.07] px-3 py-2 font-mono">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-cyan-200">
            {handoff.fromLabel}
          </span>
          <ArrowRight className="h-3 w-3 shrink-0 text-amber-400" />
          <span className="inline-flex items-center gap-1 rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-semibold text-amber-100">
            <Bot className="h-3 w-3 shrink-0" />
            <span className="truncate">{handoff.toLabel}</span>
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {dur && (
            <span className="inline-flex items-center gap-0.5 rounded bg-slate-950/70 px-1.5 py-0.5 text-[9px] text-slate-300">
              <Clock className="h-2.5 w-2.5 text-slate-400" />
              {dur}
            </span>
          )}
          {typeof handoff.timeoutSec === 'number' && handoff.timeoutSec > 0 && (
            <span className="rounded bg-slate-950/70 px-1.5 py-0.5 text-[9px] text-amber-200/90" title={`Dispatch timeout budget: ${handoff.timeoutSec}s`}>
              budget {handoff.timeoutSec >= 60 ? `${Math.round(handoff.timeoutSec / 60)}m` : `${handoff.timeoutSec}s`}
            </span>
          )}
          {typeof handoff.tokens === 'number' && handoff.tokens > 0 && (
            <span className="rounded bg-slate-950/70 px-1.5 py-0.5 text-[9px] text-cyan-300">
              {handoff.tokens.toLocaleString()} tok
            </span>
          )}
          {typeof handoff.costUsd === 'number' && handoff.costUsd > 0 && (
            <span className="rounded bg-slate-950/70 px-1.5 py-0.5 text-[9px] text-emerald-300">
              ${handoff.costUsd.toFixed(4)}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase ${
              status === 'running'
                ? 'bg-cyan-500/20 text-cyan-200'
                : status === 'error'
                  ? 'bg-rose-500/20 text-rose-200'
                  : 'bg-emerald-500/20 text-emerald-200'
            }`}
          >
            {status === 'running' && <Loader2 className="h-2.5 w-2.5 animate-spin" />}
            {status === 'running' ? 'Active' : status === 'error' ? 'Failed' : 'Verified'}
          </span>
        </div>
      </div>

      {/* Assigned Directive + Model Pill */}
      <div className="space-y-1.5 border-b border-slate-800/70 px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[9px]">
          <span className="font-semibold uppercase tracking-wider text-amber-300/85">
            Assigned Directive
          </span>
          {handoff.model && (
            <span className="inline-flex items-center gap-1 rounded border border-slate-700/70 bg-slate-950/70 px-1.5 py-0.5 text-slate-300">
              <Cpu className="h-2.5 w-2.5 text-cyan-400" />
              {handoff.model}
            </span>
          )}
        </div>
        <div className="whitespace-pre-wrap break-words rounded-lg border border-slate-800/80 bg-slate-950/55 px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-200">
          {assignedDirective}
        </div>
        {toolsUsed.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 pt-0.5 font-mono text-[9px]">
            <span className="uppercase tracking-wider text-slate-500">Tools:</span>
            {toolsUsed.slice(0, 6).map((t, idx) => (
              <span
                key={idx}
                className="max-w-[14rem] truncate rounded border border-slate-700/70 bg-slate-900/80 px-1.5 py-0.5 text-cyan-200/90"
                title={t}
              >
                {t}
              </span>
            ))}
            {toolsUsed.length > 6 && (
              <span className="text-slate-500">+{toolsUsed.length - 6} more</span>
            )}
          </div>
        )}
      </div>

      {/* Collapsible Thinking Process Accordion (Live + Post-Completion) */}
      <ThinkingAccordion
        trace={handoff.thinkingTrace}
        streaming={handoff.thinkingStreaming}
        label={`${handoff.toLabel} Thinking Process`}
      />

      {/* Expandable Sub-Agent Findings & Output */}
      {findingsText && (
        <div className="border-t border-slate-800/70">
          <button
            type="button"
            onClick={() => setFindingsOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-2 px-3 py-1.5 font-mono text-[10px] text-emerald-200 transition hover:bg-emerald-500/10"
          >
            <span className="inline-flex items-center gap-1.5 font-semibold">
              {findingsOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
              Sub-Agent Findings & Output
            </span>
            <span className="text-[9px] text-slate-400">
              {findingsText.length.toLocaleString()} chars · {findingsOpen ? 'Collapse' : 'Read Full Output'}
            </span>
          </button>
          {findingsOpen && (
            <div className="max-h-72 overflow-y-auto border-t border-slate-800/70 bg-slate-950/75 px-3 py-2.5">
              <CompactMarkdownPreview text={findingsText} />
            </div>
          )}
        </div>
      )}

      {/* Optional Dev Logs Raw Payload */}
      {devLogsEnabled && (item.argsSummary || item.callId) && (
        <div className="border-t border-slate-800/80">
          <button
            type="button"
            onClick={() => setRawOpen((v) => !v)}
            className="flex w-full items-center justify-between px-3 py-1 font-mono text-[9.5px] text-slate-400 hover:bg-white/[0.03] hover:text-slate-200"
          >
            <span className="inline-flex items-center gap-1">
              {rawOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
              Raw Dispatch Metadata {item.callId ? `(${item.callId.slice(0, 10)})` : ''}
            </span>
            <span>{rawOpen ? 'Hide' : 'Inspect'}</span>
          </button>
          {rawOpen && (
            <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words border-t border-slate-800/70 bg-slate-950/90 px-3 py-2 font-mono text-[9.5px] text-slate-300">
              {JSON.stringify(
                {
                  dispatchId: handoff.dispatchId || item.callId,
                  targetAgent: handoff.toAgentId,
                  model: handoff.model,
                  tokens: handoff.tokens,
                  costUsd: handoff.costUsd,
                  durationMs: handoff.durationMs || item.durationMs,
                  argsSummary: item.argsSummary,
                },
                null,
                2
              )}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

export interface KpiPill {
  label: string;
  value: string;
  tone: 'emerald' | 'amber' | 'cyan' | 'rose';
}

export function extractKpis(text: string): KpiPill[] {
  const pills: KpiPill[] = [];
  const seen = new Set<string>();
  const add = (label: string, value: string, tone: KpiPill['tone']) => {
    const key = `${label}:${value}`;
    if (seen.has(key) || pills.length >= 4) return;
    seen.add(key);
    pills.push({ label, value, tone });
  };

  const patterns: Array<{ re: RegExp; label: string; tone: KpiPill['tone'] }> = [
    { re: /\b(?:total\s+billed|grand\s+total|net\s+payable|invoiced\s+total)[^$\n]{0,28}(\$[0-9][0-9,]*(?:\.[0-9]{2})?)/gi, label: 'Total Billed', tone: 'cyan' },
    { re: /\b(?:approved|matched|cleared|verified|expected\s+po)[^$\n]{0,36}(\$[0-9][0-9,]*(?:\.[0-9]{2})?)/gi, label: 'Approved', tone: 'emerald' },
    { re: /\b(?:held\s*back|flagged|blocked|variance|discrepancy|overbilled|pending)[^$\n]{0,36}(\$[0-9][0-9,]*(?:\.[0-9]{2})?)/gi, label: 'Held Back', tone: 'amber' },
    { re: /\b(\d+)\s+(?:invoices?|lines?|items?|variances?)\s+(?:held|flagged|blocked|mismatched)\b/gi, label: 'Flagged', tone: 'amber' },
    { re: /\b(\d+)\s+(?:invoices?|lines?|items?)\s+(?:approved|matched|cleared)\b/gi, label: 'Matched', tone: 'emerald' },
  ];

  for (const p of patterns) {
    const m = p.re.exec(text);
    if (m && m[1]) add(p.label, m[1], p.tone);
  }
  return pills;
}

export function isDecisionOrSummaryCard(text: string, hasPendingApproval: boolean): boolean {
  if (hasPendingApproval) return true;
  return /\b(approve\s*(?:&|and)?\s*continue|awaiting\s+(?:your\s+)?(?:approval|confirmation)|confirm\s+(?:to|before)|shall\s+i\s+(?:proceed|post|commit)|ready\s+to\s+(?:post|commit|stage)|held\s+back|approval\s+gate|request\s+changes|reconciliation\s+summary)\b/i.test(
    text
  );
}

export function renderInlineMarkdown(line: string): React.ReactNode {
  const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return (
        <strong key={i} className="font-semibold text-slate-50">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      return (
        <code key={i} className="rounded bg-slate-950/90 px-1 py-0.5 font-mono text-[10px] text-cyan-200">
          {tok.slice(1, -1)}
        </code>
      );
    }
    return <span key={i}>{tok}</span>;
  });
}

export type MdBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'table'; headers: string[]; rows: string[][] }
  | { kind: 'list'; items: string[] }
  | { kind: 'paragraph'; text: string };

export function parseMarkdownBlocks(raw: string): MdBlock[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: MdBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    if (trimmed.includes('|') && i + 1 < lines.length && /^\|?[\s:-]+\|[\s|:-]+$/.test(lines[i + 1].trim())) {
      const splitRow = (r: string) =>
        r
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const headers = splitRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|')) {
        rows.push(splitRow(lines[i]));
        i++;
      }
      blocks.push({ kind: 'table', headers, rows });
      continue;
    }

    if (/^#{1,4}\s+/.test(trimmed)) {
      blocks.push({ kind: 'heading', text: trimmed.replace(/^#{1,4}\s+/, '') });
      i++;
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && (/^[-*•]\s+/.test(lines[i].trim()) || /^\d+\.\s+/.test(lines[i].trim()))) {
        items.push(lines[i].trim().replace(/^([-*•]|\d+\.)\s+/, ''));
        i++;
      }
      blocks.push({ kind: 'list', items });
      continue;
    }

    const paraLines: string[] = [trimmed];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^#{1,4}\s+/.test(lines[i].trim()) &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !(lines[i].trim().includes('|') && i + 1 < lines.length && /^\|?[\s:-]+\|[\s|:-]+$/.test(lines[i + 1].trim()))
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push({ kind: 'paragraph', text: paraLines.join('\n') });
  }

  return blocks;
}

export function AssistantDecisionCard({
  item,
  isLatestAssistant,
  hasPendingApproval,
  busy,
  onApproveContinue,
  onRequestChanges,
  onOpenStage,
  onRerunFresh,
}: {
  item: TranscriptEntry;
  isLatestAssistant: boolean;
  hasPendingApproval: boolean;
  busy: boolean;
  onApproveContinue: () => void;
  onRequestChanges: () => void;
  onOpenStage?: () => void;
  onRerunFresh?: (prompt: string) => void;
}) {
  const kpis = useMemo(() => extractKpis(item.text), [item.text]);
  const blocks = useMemo(() => parseMarkdownBlocks(item.text), [item.text]);
  const showDecisionActions =
    isLatestAssistant && (kpis.length > 0 || isDecisionOrSummaryCard(item.text, hasPendingApproval));

  const pillToneClass: Record<KpiPill['tone'], string> = {
    emerald: 'border-emerald-500/45 bg-emerald-950/45 text-emerald-200',
    amber: 'border-amber-500/45 bg-amber-950/45 text-amber-200',
    cyan: 'border-cyan-500/45 bg-cyan-950/45 text-cyan-200',
    rose: 'border-rose-500/45 bg-rose-950/45 text-rose-200',
  };

  return (
    <div
      className={`overflow-hidden rounded-2xl border transition ${
        item.cached
          ? 'border-emerald-400/45 bg-gradient-to-b from-[#0b1c19]/92 to-[#09121a]/95 shadow-[0_8px_24px_rgba(16,185,129,0.12)]'
          : showDecisionActions
            ? 'border-cyan-400/40 bg-gradient-to-b from-[#0e1625]/92 to-[#0a101b]/95 shadow-[0_10px_28px_rgba(8,145,178,0.14)]'
            : 'border-slate-800/80 bg-slate-900/55'
      }`}
    >
      {/* Smart Cache Hit Banner */}
      {item.cached && item.cacheMeta && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-500/30 bg-emerald-950/40 px-3 py-1.5 font-mono text-[10px]">
          <div className="flex items-center gap-1.5 text-emerald-200">
            <Zap className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span className="font-bold tracking-wide text-emerald-100">CACHE HIT</span>
            <span className="text-emerald-300/90">
              — Saved ${item.cacheMeta.usdSaved.toFixed(4)} ({item.cacheMeta.tokensSaved.toLocaleString()} tokens)
            </span>
          </div>
          {onRerunFresh && item.cacheMeta.prompt && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onRerunFresh(item.cacheMeta!.prompt!)}
              title="Bypass cache and execute a fresh LLM turn"
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/45 bg-slate-950/75 px-2 py-0.5 text-[9.5px] font-medium text-cyan-200 transition hover:bg-cyan-500/20 disabled:opacity-45"
            >
              <RefreshCw className="h-2.5 w-2.5" />
              Re-run Fresh
            </button>
          )}
        </div>
      )}

      {/* KPI Summary Strip */}
      {kpis.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-800/80 bg-slate-950/60 px-3 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {kpis.map((k) => (
              <div
                key={`${k.label}-${k.value}`}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 font-mono text-[10px] ${pillToneClass[k.tone]}`}
              >
                <span className="text-[9px] uppercase opacity-75">{k.label}</span>
                <span className="font-semibold">{k.value}</span>
              </div>
            ))}
          </div>
          {onOpenStage && (
            <button
              type="button"
              onClick={onOpenStage}
              title="Open full-width Center Decision Stage"
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2 py-1 font-mono text-[9.5px] text-cyan-200 transition hover:bg-cyan-500/25"
            >
              <Maximize2 className="h-2.5 w-2.5" />
              Expand Stage
            </button>
          )}
        </div>
      )}

      {/* Lead Agent Collapsible Thinking Process Accordion */}
      <ThinkingAccordion
        trace={item.thinkingTrace}
        streaming={item.thinkingStreaming}
        label="Overseer Thinking Process"
      />

      {/* Rich Markdown Body */}
      {item.text && (
        <div className="space-y-2 px-3 py-2.5 text-xs leading-relaxed text-slate-100">
        {blocks.map((b, idx) => {
          if (b.kind === 'heading') {
            return (
              <div
                key={idx}
                className="pt-0.5 font-mono text-[11px] font-semibold tracking-wide text-cyan-200"
              >
                {renderInlineMarkdown(b.text)}
              </div>
            );
          }
          if (b.kind === 'list') {
            return (
              <ul key={idx} className="list-disc space-y-1 pl-4 text-[11.5px] text-slate-200">
                {b.items.map((li, j) => (
                  <li key={j}>{renderInlineMarkdown(li)}</li>
                ))}
              </ul>
            );
          }
          if (b.kind === 'table') {
            return (
              <div key={idx} className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/75">
                <table className="w-full border-collapse font-mono text-[10px]">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/90 text-left text-slate-300">
                      {b.headers.map((h, hi) => (
                        <th key={hi} className="px-2 py-1.5 font-semibold">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((row, ri) => (
                      <tr key={ri} className="border-b border-slate-800/60 last:border-b-0">
                        {row.map((cell, ci) => {
                          const isFlagged = /\b(hold|held|flag|mismatch|variance|error|reject)/i.test(cell);
                          const isOk = /\b(approv|match|ok|clear|pass|verif)/i.test(cell);
                          return (
                            <td
                              key={ci}
                              className={`px-2 py-1.5 ${
                                isFlagged
                                  ? 'text-amber-300'
                                  : isOk
                                    ? 'text-emerald-300'
                                    : 'text-slate-200'
                              }`}
                            >
                              {renderInlineMarkdown(cell)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
          return (
            <p key={idx} className="whitespace-pre-wrap break-words text-[12px] text-slate-100">
              {renderInlineMarkdown(b.text)}
            </p>
          );
        })}
        </div>
      )}

      {/* Decision Action Footer */}
      {showDecisionActions && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 bg-slate-950/65 px-3 py-2 font-mono">
          <span className="inline-flex items-center gap-1 text-[9px] uppercase tracking-wider text-slate-400">
            <ShieldAlert className="h-3 w-3 text-amber-400" />
            {hasPendingApproval ? 'Consent Gate Active' : 'Operator Decision'}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={onApproveContinue}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-1 text-[10px] font-semibold text-emerald-100 transition hover:bg-emerald-500/30 disabled:opacity-45"
            >
              <Check className="h-3 w-3" />
              Approve & Continue
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onRequestChanges}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2.5 py-1 text-[10px] font-medium text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-45"
            >
              <MessageSquareWarning className="h-3 w-3" />
              Request Changes
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
