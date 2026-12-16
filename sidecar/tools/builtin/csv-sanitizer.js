/* sidecar/tools/builtin/csv-sanitizer.js — Strict RFC-4180 CSV auto-validator & sanitizer.
   Repairs stray unescaped inner double quotes ("), normalizes inconsistent row column counts
   to match the header row, and re-serializes cleanly per RFC-4180 so Excel and pandas.read_csv()
   always parse Cereberus OUTBOX/*.csv deliverables cleanly without parser errors. */
'use strict';

function parseCsvLenient(rawText) {
  const input = String(rawText == null ? '' : rawText).replace(/^\uFEFF/, '');
  if (!input.trim()) return { rows: [], repairedQuotes: 0 };

  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  let repairedQuotes = 0;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = i + 1 < input.length ? input[i + 1] : '';

    if (inQuotes) {
      if (ch === '"') {
        if (next === '"') {
          // Properly escaped quote inside quoted field
          cell += '"';
          i += 1;
        } else if (next === ',' || next === '\r' || next === '\n' || next === '') {
          // Clean closing quote at field/row boundary
          inQuotes = false;
        } else {
          // Stray unescaped inner double quote inside a quoted field (e.g. "Author wrote "Hello" in 2024")
          cell += '"';
          repairedQuotes += 1;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    // Outside quotes
    if (ch === '"' && cell.length === 0) {
      inQuotes = true;
    } else if (ch === '"') {
      // Stray quote in the middle of an unquoted field (e.g. Study "Alpha" results)
      cell += '"';
      repairedQuotes += 1;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (next === '\n') i += 1;
      row.push(cell);
      cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else if (ch === '\n') {
      row.push(cell);
      cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }

  // Flush final cell/row
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    if (row.some((c) => c.trim() !== '')) rows.push(row);
  }

  return { rows, repairedQuotes };
}

function serializeCellRfc4180(val) {
  const s = String(val == null ? '' : val);
  if (/[",\r\n]/.test(s)) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

/**
 * Parse and re-serialize a CSV string through a strict RFC-4180 normalizer:
 * - Escapes any stray unescaped inner double quotes `"` as `""` inside quoted fields.
 * - Validates and enforces consistent column counts matching the header row across every row.
 * - Serializes strictly per RFC-4180 with CRLF (`\r\n`) row endings.
 */
function sanitizeCsvRfc4180(rawText) {
  const original = String(rawText == null ? '' : rawText);
  const { rows, repairedQuotes } = parseCsvLenient(original);
  if (!rows.length) {
    return {
      csv: original,
      modified: false,
      stats: { rows: 0, cols: 0, repairedQuotes: 0, paddedRows: 0, mergedOverflowRows: 0 },
    };
  }

  const expectedCols = Math.max(1, rows[0].length);
  let paddedRows = 0;
  let mergedOverflowRows = 0;

  const normalizedRows = rows.map((r, rowIdx) => {
    if (rowIdx === 0 || r.length === expectedCols) return r;
    if (r.length < expectedCols) {
      paddedRows += 1;
      const copy = r.slice();
      while (copy.length < expectedCols) copy.push('');
      return copy;
    }
    // Overflow row (usually an unquoted comma inside a descriptive text column):
    // merge trailing overflow cells into the final column so no text is lost and column count matches header.
    mergedOverflowRows += 1;
    const head = r.slice(0, expectedCols - 1);
    const tail = r.slice(expectedCols - 1).map((c) => String(c || '').trim()).filter((c, i) => i === 0 || c.length > 0).join(', ');
    head.push(tail);
    return head;
  });

  const csv = normalizedRows
    .map((r) => r.map(serializeCellRfc4180).join(','))
    .join('\r\n') + '\r\n';

  const modified = csv !== original || repairedQuotes > 0 || paddedRows > 0 || mergedOverflowRows > 0;
  return {
    csv,
    modified,
    stats: {
      rows: normalizedRows.length,
      cols: expectedCols,
      repairedQuotes,
      paddedRows,
      mergedOverflowRows,
    },
  };
}

module.exports = { sanitizeCsvRfc4180, parseCsvLenient, serializeCellRfc4180 };
