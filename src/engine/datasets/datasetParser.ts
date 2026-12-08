import type { DatasetColumnStats, DatasetRecord } from '../../types/computation';
import { computeDescriptiveStats } from '../statistics/statisticsEngine';

const MAX_DATASET_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_ROWS = 20000;

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseDatasetContent(
  name: string,
  content: string,
  sizeBytes: number,
  isSample = false
): DatasetRecord {
  if (sizeBytes > MAX_DATASET_BYTES) {
    throw new Error(`File exceeds the 5 MB limit (${(sizeBytes / (1024 * 1024)).toFixed(2)} MB).`);
  }

  const trimmed = content.trim();
  if (!trimmed) throw new Error('Uploaded file is empty.');

  // Block dangerous script-like or HTML payloads regardless of filename extension
  if (/<\s*script\b|javascript:/i.test(trimmed)) {
    throw new Error('File content rejected due to disallowed script markup.');
  }

  let format: 'csv' | 'json' | 'txt' = 'csv';
  let columns: string[] = [];
  let rows: Array<Record<string, string | number | null>> = [];

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    format = 'json';
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('Malformed JSON dataset.');
    }
    const arr = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { data?: unknown }).data)
        ? (parsed as { data: unknown[] }).data
        : null;

    if (!arr || arr.length === 0 || !arr.every((item) => typeof item === 'object' && item !== null && !Array.isArray(item))) {
      throw new Error('JSON dataset must be a non-empty array of objects (or { "data": [...] }).');
    }

    const limited = arr.slice(0, MAX_ROWS) as Array<Record<string, unknown>>;
    const colSet = new Set<string>();
    for (const row of limited) {
      for (const k of Object.keys(row)) colSet.add(k);
    }
    columns = Array.from(colSet);
    rows = limited.map((row) => {
      const out: Record<string, string | number | null> = {};
      for (const col of columns) {
        const val = row[col];
        if (val === undefined || val === null || val === '') out[col] = null;
        else if (typeof val === 'number' && Number.isFinite(val)) out[col] = val;
        else if (typeof val === 'string' && /^-?\d+(?:\.\d+)?$/.test(val.trim())) out[col] = Number(val.trim());
        else out[col] = String(val);
      }
      return out;
    });
  } else {
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      throw new Error('Tabular CSV/TXT datasets must include a header row and at least one data row.');
    }
    const firstLine = lines[0];
    const delimiter = firstLine.includes('\t') ? '\t' : firstLine.includes(';') && !firstLine.includes(',') ? ';' : ',';
    format = delimiter === '\t' ? 'txt' : 'csv';

    columns = splitCsvLine(firstLine, delimiter).map((c, idx) => c || `column_${idx + 1}`);
    const dataLines = lines.slice(1, MAX_ROWS + 1);

    rows = dataLines.map((line) => {
      const cells = splitCsvLine(line, delimiter);
      const record: Record<string, string | number | null> = {};
      columns.forEach((col, idx) => {
        const raw = (cells[idx] ?? '').trim();
        if (raw === '' || raw.toLowerCase() === 'null' || raw.toLowerCase() === 'na') {
          record[col] = null;
        } else if (/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(raw)) {
          const num = Number(raw);
          record[col] = Number.isFinite(num) ? num : raw;
        } else {
          record[col] = raw;
        }
      });
      return record;
    });
  }

  const columnStats: DatasetColumnStats[] = columns.map((col) => {
    const vals = rows.map((r) => r[col]);
    const nonMissing = vals.filter((v) => v !== null);
    const missingCount = vals.length - nonMissing.length;
    const numericVals = nonMissing.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));

    if (numericVals.length > 0 && numericVals.length >= nonMissing.length * 0.8) {
      const stats = computeDescriptiveStats(numericVals);
      return {
        name: col,
        type: 'numeric',
        count: numericVals.length,
        missingCount,
        mean: stats.mean,
        median: stats.median,
        stdDev: numericVals.length > 1 ? stats.sampleStd : 0,
        min: stats.min,
        max: stats.max,
      };
    }

    return {
      name: col,
      type: 'categorical',
      count: nonMissing.length,
      missingCount,
    };
  });

  return {
    id: crypto.randomUUID(),
    name,
    format,
    sizeBytes,
    rowCount: rows.length,
    columns,
    rows,
    columnStats,
    isSample,
    createdAt: Date.now(),
  };
}

export const SAMPLE_DATASETS: Array<{ name: string; description: string; csv: string }> = [
  {
    name: 'Sample — Harmonic Oscillator Lab Measurements.csv',
    description: 'Demonstration dataset: pendulum period vs. string length trials.',
    csv: [
      'length_m,period_s,period_sq_s2',
      '0.25,1.01,1.0201',
      '0.50,1.42,2.0164',
      '0.75,1.74,3.0276',
      '1.00,2.01,4.0401',
      '1.25,2.24,5.0176',
      '1.50,2.46,6.0516',
      '1.75,2.65,7.0225',
      '2.00,2.84,8.0656',
    ].join('\n'),
  },
  {
    name: 'Sample — Calibration Thermal Drift.csv',
    description: 'Demonstration dataset: temperature vs. voltage output sensor calibration.',
    csv: [
      'temp_C,voltage_mV,noise_mV',
      '20,101.2,0.12',
      '30,115.8,0.15',
      '40,130.1,0.11',
      '50,144.9,0.14',
      '60,159.4,0.18',
      '70,174.0,0.16',
    ].join('\n'),
  },
];
