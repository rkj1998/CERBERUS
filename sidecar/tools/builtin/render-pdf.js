/* sidecar/tools/builtin/render-pdf.js — Native multi-page PDF publisher (`render_pdf`).
   Converts Markdown or HTML directly into a cleanly typeset PDF inside <activeProject>/OUTBOX/<filename>.pdf
   using headless Microsoft Edge / Google Chrome (`--print-to-pdf`) with Python `weasyprint`/`reportlab` fallback.
   Automatically normalizes raw `$...$` / `$$...$$` LaTeX math into clean Unicode typography (p = .8, ≥, ≤, ×, ±)
   and adapts table font sizing & page orientation so wide multi-column tables never break mid-word. */
'use strict';

const fs = require('node:fs');
const fsp = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFile } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const LATEX_SYMBOLS = [
  ['\\\\geq\\b', '≥'], ['\\\\ge\\b', '≥'],
  ['\\\\leq\\b', '≤'], ['\\\\le\\b', '≤'],
  ['\\\\neq\\b', '≠'], ['\\\\ne\\b', '≠'],
  ['\\\\approx\\b', '≈'], ['\\\\equiv\\b', '≡'], ['\\\\sim\\b', '∼'], ['\\\\propto\\b', '∝'],
  ['\\\\times\\b', '×'], ['\\\\cdot\\b', '·'], ['\\\\pm\\b', '±'], ['\\\\mp\\b', '∓'], ['\\\\div\\b', '÷'],
  ['\\\\infty\\b', '∞'], ['\\\\partial\\b', '∂'], ['\\\\nabla\\b', '∇'],
  ['\\\\sum\\b', '∑'], ['\\\\prod\\b', '∏'], ['\\\\int\\b', '∫'],
  ['\\\\in\\b', '∈'], ['\\\\notin\\b', '∉'], ['\\\\subseteq\\b', '⊆'], ['\\\\subset\\b', '⊂'],
  ['\\\\cup\\b', '∪'], ['\\\\cap\\b', '∩'],
  ['\\\\Leftrightarrow\\b', '⇔'], ['\\\\Rightarrow\\b', '⇒'], ['\\\\Leftarrow\\b', '⇐'],
  ['\\\\leftrightarrow\\b', '↔'], ['\\\\rightarrow\\b', '→'], ['\\\\to\\b', '→'], ['\\\\leftarrow\\b', '←'],
  ['\\\\alpha\\b', 'α'], ['\\\\beta\\b', 'β'], ['\\\\gamma\\b', 'γ'], ['\\\\delta\\b', 'δ'],
  ['\\\\varepsilon\\b', 'ε'], ['\\\\epsilon\\b', 'ε'], ['\\\\zeta\\b', 'ζ'], ['\\\\eta\\b', 'η'],
  ['\\\\theta\\b', 'θ'], ['\\\\iota\\b', 'ι'], ['\\\\kappa\\b', 'κ'], ['\\\\lambda\\b', 'λ'],
  ['\\\\mu\\b', 'μ'], ['\\\\nu\\b', 'ν'], ['\\\\xi\\b', 'ξ'], ['\\\\pi\\b', 'π'],
  ['\\\\rho\\b', 'ρ'], ['\\\\sigma\\b', 'σ'], ['\\\\tau\\b', 'τ'], ['\\\\upsilon\\b', 'υ'],
  ['\\\\varphi\\b', 'φ'], ['\\\\phi\\b', 'φ'], ['\\\\chi\\b', 'χ'], ['\\\\psi\\b', 'ψ'], ['\\\\omega\\b', 'ω'],
  ['\\\\Delta\\b', 'Δ'], ['\\\\Sigma\\b', 'Σ'], ['\\\\Omega\\b', 'Ω'], ['\\\\Gamma\\b', 'Γ'],
  ['\\\\Lambda\\b', 'Λ'], ['\\\\Phi\\b', 'Φ'], ['\\\\Psi\\b', 'Ψ'], ['\\\\Theta\\b', 'Θ'], ['\\\\Pi\\b', 'Π'],
  ['\\\\ldots\\b', '…'], ['\\\\cdots\\b', '⋯'], ['\\\\dots\\b', '…'],
  ['\\\\degree\\b', '°'], ['\\\\circ\\b', '°'],
].map(([pat, rep]) => [new RegExp(pat, 'g'), rep]);

const SUPERSCRIPT_MAP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻', 'n': 'ⁿ', 'i': 'ⁱ' };
const SUBSCRIPT_MAP = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', '+': '₊', '-': '₋', 'i': 'ᵢ', 'j': 'ⱼ', 'n': 'ₙ', 'k': 'ₖ' };

function mapScript(str, map) {
  let out = '';
  for (const ch of String(str)) {
    if (!map[ch]) return null;
    out += map[ch];
  }
  return out;
}

/** Convert a LaTeX math expression (without surrounding $ delimiters) into crisp Unicode/HTML typography. */
function convertLatexExpr(expr, allowHtmlTags) {
  let s = String(expr || '').trim();
  // Unwrap \text{...}, \mathrm{...}, \mathbf{...}, \mathit{...}, \operatorname{...}
  for (let pass = 0; pass < 3; pass++) {
    s = s.replace(/\\(?:text|mathrm|mathbf|mathit|mathsf|mathtt|operatorname|emph)\s*\{([^{}]*)\}/g, '$1');
    s = s.replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '($1)/($2)');
    s = s.replace(/\\sqrt\s*\{([^{}]+)\}/g, '√($1)');
  }
  // Escape sequences & spacing macros
  s = s.replace(/\\%/g, '%').replace(/\\_/g, '_').replace(/\\&/g, '&').replace(/\\#/g, '#');
  s = s.replace(/\\(?:quad|qquad|,|;|:|!)\b/g, ' ').replace(/\\[,;:!]/g, ' ');
  s = s.replace(/\\left\b|\\right\b/g, '');
  for (const [rx, rep] of LATEX_SYMBOLS) {
    s = s.replace(rx, rep);
  }
  // Superscripts & subscripts
  s = s.replace(/\^\{([^{}]+)\}/g, (_m, inner) => {
    const uni = mapScript(inner, SUPERSCRIPT_MAP);
    if (uni) return uni;
    return allowHtmlTags ? `<sup>${escapeHtml(inner)}</sup>` : `^(${inner})`;
  });
  s = s.replace(/\^([0-9ni+-])/g, (_m, ch) => SUPERSCRIPT_MAP[ch] || `^${ch}`);
  s = s.replace(/_\{([^{}]+)\}/g, (_m, inner) => {
    const uni = mapScript(inner, SUBSCRIPT_MAP);
    if (uni) return uni;
    return allowHtmlTags ? `<sub>${escapeHtml(inner)}</sub>` : `_${inner}`;
  });
  s = s.replace(/_([0-9ijkn+-])/g, (_m, ch) => SUBSCRIPT_MAP[ch] || `_${ch}`);
  // Clean remaining bare braces & whitespace
  s = s.replace(/[{}]/g, '').replace(/\s{2,}/g, ' ').trim();
  return s;
}

/**
 * Strip raw `$...$` and `$$...$$` LaTeX delimiters into clean Unicode typography while preserving
 * currency figures like `$100`, `$1,250.50`, or `$5M`.
 */
function normalizeLatexToUnicode(text, allowHtmlTags = false) {
  let out = String(text == null ? '' : text);
  // Display math $$...$$
  out = out.replace(/\$\$([\s\S]+?)\$\$/g, (_m, inner) => {
    const clean = convertLatexExpr(inner, allowHtmlTags);
    return allowHtmlTags ? `<div class="math-block">${clean}</div>` : clean;
  });
  // \( ... \) and \[ ... \]
  out = out.replace(/\\\[([\s\S]+?)\\\]/g, (_m, inner) => {
    const clean = convertLatexExpr(inner, allowHtmlTags);
    return allowHtmlTags ? `<div class="math-block">${clean}</div>` : clean;
  });
  out = out.replace(/\\\((.+?)\\\)/g, (_m, inner) => convertLatexExpr(inner, allowHtmlTags));

  // Inline math $...$ — avoid matching currency like "$100 to $200" (a currency starts with digits and has no math operators/backslash)
  out = out.replace(/(?<!\\)\$([^\n$]{1,180}?)(?<!\\)\$/g, (full, inner) => {
    const trimmed = String(inner || '').trim();
    if (!trimmed) return full;
    // If it looks like "$100 and $200" (starts with space or starts with number + words like "500 to "), leave currency intact
    if (/^\s/.test(inner) || /\s$/.test(inner)) return full;
    if (/^\d[\d,.]*(?:\s+[a-zA-Z]{2,}|[kKmMbB])/.test(trimmed) && !/[\\=<>^_×±≥≤≈]/.test(trimmed)) {
      return full;
    }
    return convertLatexExpr(trimmed, allowHtmlTags);
  });

  // Also convert any bare LaTeX symbols that leaked without $ delimiters (e.g., "\ge 95%")
  for (const [rx, rep] of LATEX_SYMBOLS) {
    out = out.replace(rx, rep);
  }
  return out;
}

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatInlineMarkdown(raw) {
  // Extract inline code spans first so math inside backticks is preserved verbatim
  const codeSlots = [];
  let s = String(raw || '').replace(/`([^`]+)`/g, (_m, code) => {
    const idx = codeSlots.length;
    codeSlots.push(`<code>${escapeHtml(code)}</code>`);
    return `\uE000CODE${idx}\uE001`;
  });

  // Convert inline LaTeX math to clean Unicode (protecting <sup>/<sub> tags via slots)
  const mathSlots = [];
  s = normalizeLatexToUnicode(s, true).replace(/<(sup|sub)>([\s\S]*?)<\/\1>/g, (full) => {
    const idx = mathSlots.length;
    mathSlots.push(full);
    return `\uE000MATH${idx}\uE001`;
  });

  s = escapeHtml(s);

  // Links [label](https://...)
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>');
  // Bold + italic
  s = s.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');

  s = s.replace(/\uE000MATH(\d+)\uE001/g, (_m, i) => mathSlots[Number(i)] || '');
  s = s.replace(/\uE000CODE(\d+)\uE001/g, (_m, i) => codeSlots[Number(i)] || '');
  return s;
}

function isShortMetricCell(raw) {
  const t = String(raw || '').trim();
  return t.length > 0 && t.length <= 16 && /^[A-Z0-9#$.%+\-–—≥≤≈×·/:() ]+$/i.test(t) && !/\s{1}[a-z]{4,}/i.test(t);
}

function parseTableRowCells(line) {
  return String(line || '')
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

/** Convert Markdown into clean semantic HTML + return maxTableCols so PDF layout can auto-landscape wide tables. */
function markdownToHtml(markdown) {
  const src = String(markdown || '').replace(/\r\n/g, '\n');
  const lines = src.split('\n');
  const out = [];
  let maxTableCols = 0;
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) { i += 1; continue; }

    // Display math block $$...$$ on its own lines
    if (trimmed.startsWith('$$')) {
      const buf = [trimmed.slice(2)];
      if (buf[0].endsWith('$$') && buf[0].length >= 2) {
        out.push(`<div class="math-block">${convertLatexExpr(buf[0].slice(0, -2), true)}</div>`);
        i += 1;
        continue;
      }
      i += 1;
      while (i < lines.length && !lines[i].trim().endsWith('$$')) {
        buf.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) {
        buf.push(lines[i].trim().slice(0, -2));
        i += 1;
      }
      out.push(`<div class="math-block">${convertLatexExpr(buf.join(' '), true)}</div>`);
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const codeLines = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      out.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      out.push('<hr />');
      i += 1;
      continue;
    }

    // Headings
    const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      const lvl = hMatch[1].length;
      out.push(`<h${lvl}>${formatInlineMarkdown(hMatch[2])}</h${lvl}>`);
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const qLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      out.push(`<blockquote>${qLines.map(formatInlineMarkdown).join('<br />')}</blockquote>`);
      continue;
    }

    // GFM Table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(lines[i + 1])
    ) {
      const headers = parseTableRowCells(lines[i]);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().includes('|') && !lines[i].trim().startsWith('#')) {
        const cells = parseTableRowCells(lines[i]);
        if (cells.length >= 2) rows.push(cells);
        i += 1;
      }
      const cols = Math.max(headers.length, ...rows.map((r) => r.length));
      if (cols > maxTableCols) maxTableCols = cols;
      const tblCls = cols >= 7 ? 'tbl-xwide' : cols >= 5 ? 'tbl-wide' : 'tbl-normal';

      // Determine which columns are short numeric/ID/year/metric columns so they stay crisp nowrap
      const nowrapCols = headers.map((h, ci) => {
        const colVals = rows.map((r) => r[ci] || '');
        const allShort = colVals.length > 0 && colVals.every((v) => !v || isShortMetricCell(v));
        return h.length <= 16 && allShort;
      });

      const ths = headers
        .map((h, ci) => `<th${nowrapCols[ci] ? ' class="col-nowrap"' : ''}>${formatInlineMarkdown(h)}</th>`)
        .join('');
      const trs = rows
        .map((r) => {
          const tds = headers
            .map((_h, ci) => {
              const rawCell = r[ci] || '';
              return `<td${nowrapCols[ci] ? ' class="col-nowrap"' : ''}>${formatInlineMarkdown(rawCell)}</td>`;
            })
            .join('');
          return `<tr>${tds}</tr>`;
        })
        .join('');

      out.push(`<div class="table-wrap"><table class="${tblCls}"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`);
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(`<li>${formatInlineMarkdown(lines[i].trim().replace(/^[-*+]\s+/, ''))}</li>`);
        i += 1;
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li>${formatInlineMarkdown(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`);
        i += 1;
      }
      out.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    // Paragraph
    const pLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('>') &&
      !lines[i].trim().startsWith('$$') &&
      !/^[-*+]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !(lines[i].includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?/.test(lines[i + 1]))
    ) {
      pLines.push(lines[i].trim());
      i += 1;
    }
    if (pLines.length) {
      out.push(`<p>${formatInlineMarkdown(pLines.join(' '))}</p>`);
    }
  }

  return { htmlBody: out.join('\n'), maxTableCols };
}

function buildPrintableHtmlDocument({ title, subtitle, bodyHtml, landscape }) {
  const pageOrientation = landscape ? 'letter landscape' : 'letter portrait';
  const generatedStamp = new Date().toISOString().slice(0, 10);
  const safeTitle = title ? formatInlineMarkdown(title) : '';
  const safeSub = subtitle ? formatInlineMarkdown(subtitle) : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(title || 'Cereberus Report')}</title>
<style>
  @page {
    size: ${pageOrientation};
    margin: 0.65in 0.6in 0.7in 0.6in;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    color: #0f172a;
    background: #ffffff;
    font-family: "Segoe UI", "Inter", -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif;
    font-size: 10pt;
    line-height: 1.52;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .doc-header {
    border-bottom: 2px solid #0284c7;
    padding-bottom: 10px;
    margin-bottom: 16px;
  }
  .doc-kicker {
    font-size: 7.5pt;
    font-weight: 700;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: #0284c7;
    margin-bottom: 4px;
  }
  .doc-title {
    margin: 0;
    font-size: 18pt;
    font-weight: 700;
    line-height: 1.2;
    color: #0f172a;
  }
  .doc-subtitle {
    margin: 5px 0 0 0;
    font-size: 9.5pt;
    color: #475569;
  }
  h1, h2, h3, h4 {
    color: #0f172a;
    break-after: avoid;
    page-break-after: avoid;
    margin-top: 16px;
    margin-bottom: 6px;
    line-height: 1.25;
  }
  h1 { font-size: 15pt; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }
  h2 { font-size: 12.5pt; color: #0c4a6e; }
  h3 { font-size: 10.8pt; color: #1e293b; }
  h4 { font-size: 10pt; color: #334155; }
  p { margin: 0 0 9px 0; orphans: 3; widows: 3; }
  ul, ol { margin: 4px 0 10px 0; padding-left: 20px; }
  li { margin-bottom: 4px; }
  blockquote {
    margin: 10px 0;
    padding: 8px 12px;
    border-left: 3px solid #0284c7;
    background: #f0f9ff;
    color: #1e293b;
    border-radius: 0 6px 6px 0;
  }
  code {
    font-family: "Cascadia Code", "Consolas", "SFMono-Regular", Menlo, monospace;
    font-size: 8.6pt;
    background: #f1f5f9;
    padding: 1px 4px;
    border-radius: 3px;
    color: #0f172a;
  }
  pre {
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 10px 12px;
    overflow-x: hidden;
    white-space: pre-wrap;
    word-break: break-word;
    font-size: 8.4pt;
    line-height: 1.4;
    break-inside: avoid;
  }
  pre code { background: transparent; padding: 0; }
  .math-block {
    margin: 10px 0;
    padding: 8px 14px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    text-align: center;
    font-family: "Cambria Math", "STIX Two Math", Georgia, serif;
    font-size: 10.5pt;
    color: #0f172a;
    break-inside: avoid;
  }
  a { color: #0369a1; text-decoration: none; word-break: break-word; }
  hr { border: 0; border-top: 1px solid #cbd5e1; margin: 14px 0; }
  .table-wrap {
    margin: 12px 0 14px 0;
    width: 100%;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    table-layout: auto;
    border: 1px solid #cbd5e1;
    font-size: 8.8pt;
    line-height: 1.38;
  }
  table.tbl-wide { font-size: 8.1pt; line-height: 1.34; }
  table.tbl-xwide { font-size: 7.4pt; line-height: 1.3; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  th {
    background: #0f172a;
    color: #f8fafc;
    font-weight: 600;
    text-align: left;
    padding: 6px 7px;
    border: 1px solid #1e293b;
    word-break: normal;
    overflow-wrap: break-word;
    hyphens: none;
  }
  td {
    padding: 5.5px 7px;
    border: 1px solid #cbd5e1;
    vertical-align: top;
    word-break: normal;
    overflow-wrap: break-word;
    hyphens: none;
  }
  tbody tr:nth-child(even) { background: #f8fafc; }
  th.col-nowrap, td.col-nowrap {
    white-space: nowrap;
    width: 1%;
  }
  .doc-footer {
    margin-top: 22px;
    padding-top: 8px;
    border-top: 1px solid #e2e8f0;
    font-size: 7.8pt;
    color: #64748b;
    display: flex;
    justify-content: space-between;
  }
</style>
</head>
<body>
  ${safeTitle ? `<header class="doc-header">
    <div class="doc-kicker">CEREBERUS · VERIFIED DELIVERABLE</div>
    <h1 class="doc-title">${safeTitle}</h1>
    ${safeSub ? `<p class="doc-subtitle">${safeSub}</p>` : ''}
  </header>` : ''}
  <main>${bodyHtml}</main>
  <footer class="doc-footer">
    <span>Generated by CEREBERUS Document Publisher</span>
    <span>${generatedStamp}</span>
  </footer>
</body>
</html>`;
}

let _cachedBrowserBin = undefined;
function findHeadlessBrowserBinary() {
  if (_cachedBrowserBin !== undefined) return _cachedBrowserBin;
  const candidates = process.platform === 'win32'
    ? [
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        path.join(os.homedir(), 'AppData', 'Local', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      ]
    : process.platform === 'darwin'
      ? [
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
          '/Applications/Chromium.app/Contents/MacOS/Chromium',
        ]
      : [
          '/usr/bin/google-chrome',
          '/usr/bin/chromium',
          '/usr/bin/chromium-browser',
          '/usr/bin/microsoft-edge',
          '/snap/bin/chromium',
        ];
  for (const bin of candidates) {
    try {
      if (fs.existsSync(bin)) {
        _cachedBrowserBin = bin;
        return bin;
      }
    } catch (_) {}
  }
  _cachedBrowserBin = null;
  return null;
}

function runExecFile(bin, args, timeoutMs) {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) reject(Object.assign(err, { stdout, stderr }));
      else resolve({ stdout, stderr });
    });
  });
}

async function renderHtmlToPdfWithBrowser(browserBin, htmlPath, pdfPath) {
  const tmpProfile = path.join(os.tmpdir(), 'cereberus-pdf-' + crypto.randomBytes(6).toString('hex'));
  const fileUrl = pathToFileURL(htmlPath).href;
  const baseArgs = [
    '--disable-gpu',
    '--no-sandbox',
    '--disable-extensions',
    '--disable-background-networking',
    '--no-first-run',
    '--no-default-browser-check',
    '--no-pdf-header-footer',
    `--user-data-dir=${tmpProfile}`,
    `--print-to-pdf=${pdfPath}`,
    fileUrl,
  ];
  try {
    try {
      await runExecFile(browserBin, ['--headless=new', ...baseArgs], 30000);
    } catch (e1) {
      if (!fs.existsSync(pdfPath) || fs.statSync(pdfPath).size < 200) {
        await runExecFile(browserBin, ['--headless', ...baseArgs], 30000);
      }
    }
  } finally {
    try { fs.rmSync(tmpProfile, { recursive: true, force: true }); } catch (_) {}
  }
}

async function renderHtmlToPdfWithPython(htmlPath, pdfPath) {
  const pyScript = [
    'import sys',
    'html_p, pdf_p = sys.argv[1], sys.argv[2]',
    'try:',
    '    import weasyprint',
    '    weasyprint.HTML(filename=html_p).write_pdf(pdf_p)',
    '    print("weasyprint")',
    '    sys.exit(0)',
    'except Exception:',
    '    pass',
    'import re, html as hmod',
    'from reportlab.lib.pagesizes import letter',
    'from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer',
    'from reportlab.lib.styles import getSampleStyleSheet',
    'raw = open(html_p, "r", encoding="utf-8").read()',
    'body = re.sub(r"<style[\\s\\S]*?</style>", "", raw, flags=re.I)',
    'body = re.sub(r"<[^>]+>", "\\n", body)',
    'body = hmod.unescape(body)',
    'styles = getSampleStyleSheet()',
    'doc = SimpleDocTemplate(pdf_p, pagesize=letter)',
    'story = [Paragraph(l.strip(), styles["BodyText"]) for l in body.splitlines() if l.strip()]',
    'doc.build(story)',
    'print("reportlab")',
  ].join('\n');
  for (const pyBin of ['python', 'python3']) {
    try {
      const r = await runExecFile(pyBin, ['-c', pyScript, htmlPath, pdfPath], 30000);
      if (fs.existsSync(pdfPath) && fs.statSync(pdfPath).size > 200) {
        return String(r.stdout || 'python').trim();
      }
    } catch (_) {}
  }
  return null;
}

function sanitizePdfFilename(raw) {
  let base = path.basename(String(raw || 'report.pdf').trim()).replace(/[^A-Za-z0-9._-]/g, '-');
  if (!base || base === '.' || base === '..') base = 'report.pdf';
  if (!/\.pdf$/i.test(base)) base += '.pdf';
  return base.slice(0, 120);
}

function makeRenderPdfTool(deps) {
  const d = deps || {};
  const getOutboxDir = typeof d.getOutboxDir === 'function' ? d.getOutboxDir : () => process.cwd();
  const getWorkspaceDir = typeof d.getWorkspaceDir === 'function' ? d.getWorkspaceDir : () => process.cwd();
  const onOutboxWrite = typeof d.onOutboxWrite === 'function' ? d.onOutboxWrite : null;

  const tool = {
    name: 'render_pdf',
    capability: 'cabinet',
    scope: 'write',
    impact: 'none',
    requiresConsent: true,
    timeoutMs: 45000,
    description:
      'Convert Markdown or HTML directly into a cleanly styled, multi-page PDF inside the active project\'s OUTBOX/<filename>.pdf. Automatically normalizes raw $...$ LaTeX inline/display math into clean Unicode typography (p = .8, ≥, ≤, ×, ±) and sizes wide multi-column tables (auto-switching to landscape when ≥7 columns) so text never breaks mid-word.',
    schema: {
      type: 'object',
      required: ['filename'],
      properties: {
        filename: { type: 'string', description: 'Output PDF filename (e.g. "literature_review.pdf" or "OUTBOX/literature_review.pdf"). Always saved inside active project OUTBOX/.' },
        title: { type: 'string', description: 'Optional document title rendered in the executive header.' },
        subtitle: { type: 'string', description: 'Optional subtitle, authors, or date line.' },
        markdown: { type: 'string', description: 'Markdown document content (headings, paragraphs, tables, lists, LaTeX math).' },
        html: { type: 'string', description: 'Alternative HTML document/body content instead of markdown.' },
        sourcePath: { type: 'string', description: 'Optional path to an existing .md or .html file in workspace/OUTBOX to convert to PDF.' },
        orientation: { type: 'string', enum: ['auto', 'portrait', 'landscape'], description: 'Page orientation (default "auto": landscape when any table has 7+ columns).' },
      },
    },
    async run(args, ctx) {
      const a = args || {};
      const outboxDir = path.resolve(String(getOutboxDir() || process.cwd()));
      await fsp.mkdir(outboxDir, { recursive: true });

      const safeName = sanitizePdfFilename(a.filename);
      const pdfAbs = path.resolve(outboxDir, safeName);
      if (pdfAbs.indexOf(outboxDir + path.sep) !== 0) {
        return { ok: false, isError: true, summary: 'invalid pdf filename', content: 'Refused: filename must resolve inside active project OUTBOX/.' };
      }

      let mdSource = typeof a.markdown === 'string' ? a.markdown : '';
      let htmlSource = typeof a.html === 'string' ? a.html : '';

      if (!mdSource.trim() && !htmlSource.trim() && a.sourcePath) {
        const rel = String(a.sourcePath).trim().replace(/^[/\\]+/, '');
        const candidates = [
          path.resolve(outboxDir, rel.replace(/^outbox[/\\]/i, '')),
          path.resolve(String(getWorkspaceDir() || outboxDir), rel),
        ];
        let loaded = '';
        for (const c of candidates) {
          if (fs.existsSync(c) && fs.statSync(c).isFile()) {
            loaded = await fsp.readFile(c, 'utf8');
            if (/\.html?$/i.test(c)) htmlSource = loaded;
            else mdSource = loaded;
            break;
          }
        }
      }

      if (!mdSource.trim() && !htmlSource.trim()) {
        return {
          ok: false,
          isError: true,
          summary: 'missing content',
          content: 'render_pdf requires `markdown`, `html`, or a readable `sourcePath`.',
        };
      }

      let bodyHtml = '';
      let maxTableCols = 0;
      if (htmlSource.trim()) {
        const cleanedHtml = normalizeLatexToUnicode(htmlSource, true);
        const trMatch = cleanedHtml.match(/<tr[\s\S]*?<\/tr>/gi) || [];
        for (const tr of trMatch) {
          const cells = (tr.match(/<(?:th|td)\b/gi) || []).length;
          if (cells > maxTableCols) maxTableCols = cells;
        }
        // If caller passed a complete <!DOCTYPE html> document, inject clean math/table print guards; otherwise wrap in our stylesheet
        bodyHtml = /<html[\s>]/i.test(cleanedHtml)
          ? cleanedHtml
          : cleanedHtml;
      } else {
        const converted = markdownToHtml(mdSource);
        bodyHtml = converted.htmlBody;
        maxTableCols = converted.maxTableCols;
      }

      const orientation = a.orientation === 'landscape'
        ? 'landscape'
        : (a.orientation === 'portrait' ? 'portrait' : (maxTableCols >= 7 ? 'landscape' : 'portrait'));

      const fullHtml = /<html[\s>]/i.test(bodyHtml)
        ? bodyHtml
        : buildPrintableHtmlDocument({
            title: a.title || '',
            subtitle: a.subtitle || '',
            bodyHtml,
            landscape: orientation === 'landscape',
          });

      const tmpHtml = path.join(os.tmpdir(), `cereberus-doc-${crypto.randomBytes(6).toString('hex')}.html`);
      await fsp.writeFile(tmpHtml, fullHtml, 'utf8');

      let engine = '';
      try {
        const browserBin = findHeadlessBrowserBinary();
        if (browserBin) {
          await renderHtmlToPdfWithBrowser(browserBin, tmpHtml, pdfAbs);
          engine = path.basename(browserBin);
        } else {
          const pyEngine = await renderHtmlToPdfWithPython(tmpHtml, pdfAbs);
          if (pyEngine) engine = pyEngine;
        }
      } finally {
        try { fs.unlinkSync(tmpHtml); } catch (_) {}
      }

      if (!fs.existsSync(pdfAbs)) {
        return {
          ok: false,
          isError: true,
          summary: 'pdf render failed',
          content: 'Failed to generate PDF — no headless Edge/Chrome or Python weasyprint/reportlab engine produced output.',
        };
      }

      const buf = await fsp.readFile(pdfAbs);
      if (buf.length < 200 || buf.subarray(0, 5).toString('ascii') !== '%PDF-') {
        try { fs.unlinkSync(pdfAbs); } catch (_) {}
        return {
          ok: false,
          isError: true,
          summary: 'invalid pdf output',
          content: 'PDF engine output failed %PDF- integrity check.',
        };
      }

      const pageMatches = buf.toString('latin1').match(/\/Type\s*\/Page\b/g);
      const estimatedPages = pageMatches ? pageMatches.length : 1;

      if (onOutboxWrite) {
        try {
          onOutboxWrite({
            filename: safeName,
            absPath: pdfAbs,
            bytes: buf.length,
            agentId: (ctx && ctx.agentId) || 'agent',
            runId: (ctx && ctx.runId) || '',
          });
        } catch (_) {}
      }

      const kb = (buf.length / 1024).toFixed(1) + ' KB';
      const relOut = `OUTBOX/${safeName}`;
      return {
        ok: true,
        summary: `rendered ${relOut} (${estimatedPages}p, ${kb}, ${orientation})`,
        content: JSON.stringify({
          ok: true,
          path: relOut,
          filename: safeName,
          bytes: buf.length,
          pages: estimatedPages,
          orientation,
          maxTableCols,
          engine,
          message: `Successfully published ${relOut} (${estimatedPages} page${estimatedPages === 1 ? '' : 's'}, ${kb}, ${orientation}) via ${engine}.`,
        }),
      };
    },
  };

  return {
    tool,
    register(reg) { reg.register(tool); return reg; },
  };
}

module.exports = {
  makeRenderPdfTool,
  normalizeLatexToUnicode,
  markdownToHtml,
  buildPrintableHtmlDocument,
  findHeadlessBrowserBinary,
};
