import { useState, type ChangeEvent } from 'react';
import { Upload, Trash2, Download } from 'lucide-react';
import type { DatasetRecord, GraphSpec, ThemeMode } from '../../types/computation';
import { parseDatasetContent, SAMPLE_DATASETS } from '../../engine/datasets/datasetParser';
import { runLinearRegression } from '../../engine/statistics/statisticsEngine';
import { DEFAULT_COMPUTATION_OPTIONS } from '../../engine/router/computeRouter';
import { PlotlyChart } from '../../components/visualization/PlotlyChart';

interface DatasetsViewProps {
  datasets: DatasetRecord[];
  theme: ThemeMode;
  onAddDataset: (ds: DatasetRecord) => void;
  onDeleteDataset: (id: string) => void;
}

export function DatasetsView({ datasets, theme, onAddDataset, onDeleteDataset }: DatasetsViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(datasets[0]?.id ?? null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [xCol, setXCol] = useState<string>('');
  const [yCol, setYCol] = useState<string>('');
  const [chart, setChart] = useState<GraphSpec | null>(null);

  const activeDataset = datasets.find((d) => d.id === selectedId) ?? datasets[0] ?? null;

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !['csv', 'json', 'txt'].includes(ext)) {
      setUploadError('Unsupported file format. Upload .csv, .json, or .txt tabular files.');
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseDatasetContent(file.name, text, file.size, false);
      onAddDataset(parsed);
      setSelectedId(parsed.id);
      setChart(null);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to parse uploaded file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleLoadSample = (sample: { name: string; csv: string }) => {
    setUploadError(null);
    try {
      const parsed = parseDatasetContent(sample.name, sample.csv, new Blob([sample.csv]).size, true);
      onAddDataset(parsed);
      setSelectedId(parsed.id);
      setChart(null);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to load sample dataset.');
    }
  };

  const numericColumns = activeDataset?.columnStats.filter((c) => c.type === 'numeric').map((c) => c.name) ?? [];
  const effectiveX = numericColumns.includes(xCol) ? xCol : numericColumns[0] ?? '';
  const effectiveY = numericColumns.includes(yCol) ? yCol : numericColumns[1] ?? numericColumns[0] ?? '';

  const handleGenerateHistogram = (colName: string) => {
    if (!activeDataset) return;
    const vals = activeDataset.rows
      .map((r) => r[colName])
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    setChart({
      kind: 'histogram',
      title: `Histogram of ${colName}`,
      xLabel: colName,
      yLabel: 'Frequency',
      values: vals,
    });
  };

  const handleGenerateScatterRegression = () => {
    if (!activeDataset || !effectiveX || !effectiveY) return;
    const pts: Array<[number, number]> = [];
    for (const row of activeDataset.rows) {
      const xv = row[effectiveX];
      const yv = row[effectiveY];
      if (typeof xv === 'number' && typeof yv === 'number') {
        pts.push([xv, yv]);
      }
    }
    const res = runLinearRegression(`regression ${effectiveX} vs ${effectiveY}`, pts, DEFAULT_COMPUTATION_OPTIONS);
    if (res.graph) setChart(res.graph);
  };

  const handleExportCsv = (ds: DatasetRecord) => {
    const header = ds.columns.join(',');
    const body = ds.rows
      .map((r) => ds.columns.map((c) => JSON.stringify(r[c] ?? '')).join(','))
      .join('\n');
    const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = ds.name.endsWith('.csv') ? ds.name : `${ds.name}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Datasets & Statistical Analysis
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Import local CSV, JSON, or TXT datasets (up to 5 MB) for descriptive statistics, histograms, and linear regression.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer whitespace-nowrap shrink-0">
          <Upload className="w-4 h-4" />
          <span>Import CSV / JSON / TXT</span>
          <input type="file" accept=".csv,.json,.txt" onChange={handleFileUpload} className="hidden" />
        </label>
      </div>

      {uploadError && (
        <div className="p-4 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-700 dark:text-rose-300">
          {uploadError}
        </div>
      )}

      {/* Sample datasets */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-slate-500 dark:text-slate-400">Load demonstration sample:</span>
        {SAMPLE_DATASETS.map((s) => (
          <button
            key={s.name}
            type="button"
            onClick={() => handleLoadSample(s)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 hover:border-cyan-500 cursor-pointer"
          >
            {s.name}
          </button>
        ))}
      </div>

      {datasets.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">No datasets imported yet</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Import a CSV/JSON/TXT file or load one of the demonstration datasets above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Dataset list */}
          <div className="lg:col-span-4 space-y-2">
            {datasets.map((ds) => (
              <div
                key={ds.id}
                onClick={() => {
                  setSelectedId(ds.id);
                  setChart(null);
                }}
                className={`p-4 rounded-xl border cursor-pointer transition-colors ${
                  activeDataset?.id === ds.id
                    ? 'border-cyan-500 bg-white dark:bg-[#111827]'
                    : 'border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-[#111827]/60 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{ds.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                      {ds.rowCount} rows · {ds.columns.length} cols · {ds.format.toUpperCase()}
                      {ds.isSample ? ' · Demo Sample' : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete dataset"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteDataset(ds.id);
                    }}
                    className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Active Dataset Details */}
          {activeDataset && (
            <div className="lg:col-span-8 space-y-6">
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">Column Summary Statistics</h2>
                  <button
                    type="button"
                    onClick={() => handleExportCsv(activeDataset)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-cyan-500 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-[#0B0F17] text-slate-500 dark:text-slate-400 uppercase">
                      <tr>
                        <th className="px-3 py-2">Column</th>
                        <th className="px-3 py-2">Type</th>
                        <th className="px-3 py-2">Count</th>
                        <th className="px-3 py-2">Mean</th>
                        <th className="px-3 py-2">Median</th>
                        <th className="px-3 py-2">Std Dev</th>
                        <th className="px-3 py-2">Min / Max</th>
                        <th className="px-3 py-2">Plot</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                      {activeDataset.columnStats.map((col) => (
                        <tr key={col.name}>
                          <td className="px-3 py-2 font-sans font-medium text-slate-900 dark:text-slate-100">{col.name}</td>
                          <td className="px-3 py-2 font-sans text-slate-500">{col.type}</td>
                          <td className="px-3 py-2">{col.count}</td>
                          <td className="px-3 py-2">{col.mean !== undefined ? col.mean.toFixed(4) : '—'}</td>
                          <td className="px-3 py-2">{col.median !== undefined ? col.median.toFixed(4) : '—'}</td>
                          <td className="px-3 py-2">{col.stdDev !== undefined ? col.stdDev.toFixed(4) : '—'}</td>
                          <td className="px-3 py-2">
                            {col.min !== undefined && col.max !== undefined ? `${col.min} / ${col.max}` : '—'}
                          </td>
                          <td className="px-3 py-2">
                            {col.type === 'numeric' && (
                              <button
                                type="button"
                                onClick={() => handleGenerateHistogram(col.name)}
                                className="font-sans text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                              >
                                Histogram
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {numericColumns.length >= 2 && (
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Scatter & Regression:</span>
                    <select
                      value={effectiveX}
                      onChange={(e) => setXCol(e.target.value)}
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17]"
                    >
                      {numericColumns.map((c) => (
                        <option key={c} value={c}>X: {c}</option>
                      ))}
                    </select>
                    <select
                      value={effectiveY}
                      onChange={(e) => setYCol(e.target.value)}
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17]"
                    >
                      {numericColumns.map((c) => (
                        <option key={c} value={c}>Y: {c}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleGenerateScatterRegression}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-800 text-white hover:bg-cyan-600 transition-colors cursor-pointer"
                    >
                      Plot OLS Fit
                    </button>
                  </div>
                )}
              </section>

              {chart && <PlotlyChart graph={chart} theme={theme} />}

              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
                <div className="px-6 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Data Preview (first 25 rows)
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-mono tabular-nums">
                    <thead className="bg-slate-50 dark:bg-[#0B0F17] text-slate-500 dark:text-slate-400">
                      <tr>
                        {activeDataset.columns.map((c) => (
                          <th key={c} className="px-4 py-2 font-sans font-medium">{c}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {activeDataset.rows.slice(0, 25).map((row, idx) => (
                        <tr key={idx}>
                          {activeDataset.columns.map((c) => (
                            <td key={c} className="px-4 py-2 text-slate-700 dark:text-slate-300">
                              {row[c] !== null && row[c] !== undefined ? String(row[c]) : '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
