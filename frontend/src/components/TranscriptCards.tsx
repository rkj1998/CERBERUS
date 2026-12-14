import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Cpu,
  FileCode2,
  Globe,
  Loader2,
  MessageSquareWarning,
  ShieldAlert,
  Terminal,
  Wrench,
  XCircle,
} from 'lucide-react';
import type { TranscriptEntry } from '../types/cerberus';

function formatDuration(ms?: number): string {
  if (!ms || ms <= 0) return '';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function parseToolArgs(raw?: string): { primaryBadge: string; badgeKind: string; formatted: string } {
  const s = String(raw || '').trim();
  if (!s) return { primaryBadge: '', badgeKind: '', formatted: '' };
  if (s.startsWith('{') || s.startsWith('[')) {
    try {
      const obj = JSON.parse(s) as Record<string, unknown>;
      const filePath = obj.path || obj.file || obj.filePath || obj.filename || obj.dir || obj.directory;
      const cmd = obj.command || obj.cmd;
      const query = obj.query || obj.q || obj.url;
      const pretty = JSON.stringify(obj, null, 2);
      if (filePath) return { primaryBadge: String(filePath), badgeKind: 'FILE', formatted: pretty };
      if (cmd) return { primaryBadge: String(cmd).slice(0, 64), badgeKind: 'CMD', formatted: pretty };
      if (query) return { primaryBadge: String(query).slice(0, 64), badgeKind: 'QUERY', formatted: pretty };
      return { primaryBadge: Object.keys(obj).slice(0, 3).join(', '), badgeKind: 'ARGS', formatted: pretty };
    } catch {
      // fall through
    }
  }
  const pathMatch = s.match(/(?:path|file|dir)\s*[:=]\s*["']?([^\s"',}]+)/i);
  if (pathMatch) return { primaryBadge: pathMatch[1], badgeKind: 'FILE', formatted: s };
  return { primaryBadge: s.length > 48 ? `${s.slice(0, 48)}…` : s, badgeKind: 'ARG', formatted: s };
}

function toolDisplayMeta(name: string): { label: string; Icon: typeof Wrench; tone: string } {
  const n = name.toLowerCase();
  if (n.startsWith('fs.') || n.startsWith('fs_') || n.includes('file') || n.startsWith('notebook.')) {
    return { label: name.replace(/[._]/g, ' ').toUpperCase(), Icon: FileCode2, tone: 'text-cyan-300 border-cyan-500/35 bg-cyan-950/30' };
  }
  if (n.startsWith('shell.') || n.includes('exec') || n.includes('terminal')) {
    return { label: name.replace(/[._]/g, ' ').toUpperCase(), Icon: Terminal, tone: 'text-amber-300 border-amber-500/35 bg-amber-950/25' };
  }
  if (n.startsWith('web') || n.startsWith('browser')) {
    return { label: name.replace(/[._]/g, ' ').toUpperCase(), Icon: Globe, tone: 'text-sky-300 border-sky-500/35 bg-sky-950/25' };
  }
  return { label: name.replace(/[._]/g, ' ').toUpperCase(), Icon: Wrench, tone: 'text-slate-300 border-slate-700/70 bg-slate-900/70' };
}

export function ToolCallCard({ item }: { item: TranscriptEntry }) {
  const [expanded, setExpanded] = useState(false);
  const toolName = item.toolName || item.text.replace(/^→\s*/, '');
  const { label, Icon, tone } = toolDisplayMeta(toolName);
  const parsed = useMemo(() => parseToolArgs(item.argsSummary || item.meta), [item.argsSummary, item.meta]);
  const status = item.status || 'done';
  const dur = formatDuration(item.durationMs);

  return (
    <div className={`overflow-hidden rounded-xl border font-mono text-[11px] transition ${tone}`}>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left hover:bg-white/[0.03]"
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {expanded ? <ChevronDown className="h-3 w-3 shrink-0 opacity-70" /> : <ChevronRight className="h-3 w-3 shrink-0 opacity-70" />}
          <Icon className="h-3.5 w-3.5 shrink-0" />
          <span className="shrink-0 text-[10px] font-semibold tracking-wide">{label}</span>
          {parsed.primaryBadge && (
            <span className="truncate rounded-md border border-white/10 bg-slate-950/70 px-1.5 py-0.5 text-[10px] text-slate-200">
              {parsed.primaryBadge}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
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
        <div className="space-y-2 border-t border-white/10 bg-slate-950/70 px-3 py-2 text-[10px] text-slate-300">
          {parsed.formatted && (
            <div>
              <div className="mb-1 text-[9px] uppercase tracking-wider text-slate-500">Parameters</div>
              <pre className="max-h-36 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-slate-800 bg-slate-950 p-2 text-[10px] text-slate-200">
                {parsed.formatted}
              </pre>
            </div>
          )}
          {item.resultPreview && (
            <div>
              <div className="mb-1 text-[9px] uppercase tracking-wider text-slate-500">Output Preview</div>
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

export function AgentHandoffCard({ item }: { item: TranscriptEntry }) {
  const [expanded, setExpanded] = useState(false);
  const handoff = item.handoff;
  if (!handoff) return <ToolCallCard item={item} />;

  const status = item.status || 'done';
  const dur = formatDuration(item.durationMs);

  return (
    <div className="overflow-hidden rounded-xl border border-amber-400/45 bg-gradient-to-br from-[#131726]/95 via-[#111522]/95 to-[#1a140a]/90 font-mono text-[11px] shadow-lg">
      {/* Header: LEAD -> WORKER */}
      <div className="flex items-center justify-between gap-2 border-b border-amber-500/20 bg-amber-500/[0.06] px-3 py-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-cyan-200">
            {handoff.fromLabel}
          </span>
          <ArrowRight className="h-3 w-3 shrink-0 text-amber-400" />
          <span className="inline-flex items-center gap-1 rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
            <Bot className="h-3 w-3" />
            {handoff.toLabel}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {dur && (
            <span className="rounded bg-slate-950/70 px-1.5 py-0.5 text-[9px] text-slate-400">
              {dur}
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
            {status === 'running' ? 'Dispatching' : status === 'error' ? 'Failed' : 'Verified'}
          </span>
        </div>
      </div>

      {/* Model + Context Summary */}
      <div className="space-y-1.5 px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[9px] text-slate-400">
          <span className="uppercase tracking-wider text-amber-300/80">Sub-Agent Handoff</span>
          {handoff.model && (
            <span className="inline-flex items-center gap-1 rounded border border-slate-700/70 bg-slate-950/70 px-1.5 py-0.5 text-slate-300">
              <Cpu className="h-2.5 w-2.5 text-cyan-400" />
              {handoff.model}
            </span>
          )}
        </div>
        <div className="line-clamp-3 text-[11px] leading-relaxed text-slate-200">
          {handoff.taskSummary}
        </div>
      </div>

      {/* Collapsible Verification Output */}
      {(handoff.output || item.resultPreview || item.argsSummary) && (
        <div className="border-t border-slate-800/80">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="flex w-full items-center justify-between px-3 py-1.5 text-[10px] text-slate-400 hover:bg-white/[0.03] hover:text-slate-200"
          >
            <span className="inline-flex items-center gap-1">
              {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
              {handoff.output || item.resultPreview ? 'Verification Output' : 'Dispatched Payload'}
            </span>
            <span className="text-[9px] text-slate-500">{expanded ? 'Hide' : 'Inspect'}</span>
          </button>
          {expanded && (
            <pre className="max-h-44 overflow-auto whitespace-pre-wrap break-words border-t border-slate-800/70 bg-slate-950/80 px-3 py-2 text-[10px] text-slate-200">
              {handoff.output || item.resultPreview || item.argsSummary}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

interface KpiPill {
  label: string;
  value: string;
  tone: 'emerald' | 'amber' | 'cyan' | 'rose';
}

function extractKpis(text: string): KpiPill[] {
  const pills: KpiPill[] = [];
  const seen = new Set<string>();
  const add = (label: string, value: string, tone: KpiPill['tone']) => {
    const key = `${label}:${value}`;
    if (seen.has(key) || pills.length >= 4) return;
    seen.add(key);
    pills.push({ label, value, tone });
  };

  const patterns: Array<{ re: RegExp; label: string; tone: KpiPill['tone'] }> = [
    { re: /\b(?:approved|matched|cleared|verified)[^$\n]{0,36}(\$[0-9][0-9,]*(?:\.[0-9]{2})?)/gi, label: 'Approved', tone: 'emerald' },
    { re: /\b(?:held\s*back|flagged|blocked|variance|discrepancy|overbilled|pending)[^$\n]{0,36}(\$[0-9][0-9,]*(?:\.[0-9]{2})?)/gi, label: 'Held Back', tone: 'amber' },
    { re: /\b(?:total|net\s+payable|grand\s+total)[^$\n]{0,28}(\$[0-9][0-9,]*(?:\.[0-9]{2})?)/gi, label: 'Total', tone: 'cyan' },
    { re: /\b(\d+)\s+(?:invoices?|lines?|items?)\s+(?:approved|matched|cleared)\b/gi, label: 'Matched', tone: 'emerald' },
    { re: /\b(\d+)\s+(?:invoices?|lines?|items?|variances?)\s+(?:held|flagged|blocked|mismatched)\b/gi, label: 'Flagged', tone: 'amber' },
  ];

  for (const p of patterns) {
    const m = p.re.exec(text);
    if (m && m[1]) add(p.label, m[1], p.tone);
  }
  return pills;
}

function isDecisionOrSummaryCard(text: string, hasPendingApproval: boolean): boolean {
  if (hasPendingApproval) return true;
  return /\b(approve\s*(?:&|and)?\s*continue|awaiting\s+(?:your\s+)?(?:approval|confirmation)|confirm\s+(?:to|before)|shall\s+i\s+(?:proceed|post|commit)|ready\s+to\s+(?:post|commit|stage)|held\s+back|approval\s+gate|request\s+changes)\b/i.test(
    text
  );
}

function renderInlineMarkdown(line: string): React.ReactNode {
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

type MdBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'table'; headers: string[]; rows: string[][] }
  | { kind: 'list'; items: string[] }
  | { kind: 'paragraph'; text: string };

function parseMarkdownBlocks(raw: string): MdBlock[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: MdBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    // Markdown table: header | row + separator |---|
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
}: {
  item: TranscriptEntry;
  isLatestAssistant: boolean;
  hasPendingApproval: boolean;
  busy: boolean;
  onApproveContinue: () => void;
  onRequestChanges: () => void;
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
        showDecisionActions
          ? 'border-cyan-400/40 bg-gradient-to-b from-[#0e1625]/92 to-[#0a101b]/95 shadow-[0_10px_28px_rgba(8,145,178,0.14)]'
          : 'border-slate-800/80 bg-slate-900/55'
      }`}
    >
      {/* KPI Summary Strip */}
      {kpis.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800/80 bg-slate-950/60 px-3 py-2">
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
      )}

      {/* Rich Markdown Body */}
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
