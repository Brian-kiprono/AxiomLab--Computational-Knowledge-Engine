import { useState } from 'react';
import { Bookmark, Check, Copy, Download, Sparkles, AlertTriangle, Info } from 'lucide-react';
import type { ComputationResult, ThemeMode } from '../../types/computation';
import { KatexBlock } from './KatexBlock';
import { PlotlyChart } from '../visualization/PlotlyChart';
import { requestAiExplanation } from '../../services/ai/aiExplainClient';

interface ComputationResultViewProps {
  result: ComputationResult;
  theme: ThemeMode;
  enableAiExplanations: boolean;
  isSaved: boolean;
  onSaveResult: (result: ComputationResult) => void;
  onRunRelatedQuery: (query: string) => void;
}

export function ComputationResultView({
  result,
  theme,
  enableAiExplanations,
  isSaved,
  onSaveResult,
  onRunRelatedQuery,
}: ComputationResultViewProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [aiText, setAiText] = useState<string | null>(null);
  const [aiStatusMsg, setAiStatusMsg] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const handleCopy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // Clipboard blocked in some non-HTTPS iframes
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `axiomlab-${result.domain}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExplainWithAi = async () => {
    setAiLoading(true);
    setAiStatusMsg(null);
    try {
      const resp = await requestAiExplanation(result);
      if (resp.available && resp.explanation) {
        setAiText(resp.explanation);
      } else {
        setAiStatusMsg(resp.reason ?? 'Optional AI explanation is unavailable.');
      }
    } catch {
      setAiStatusMsg('Could not connect to AI explanation endpoint.');
    } finally {
      setAiLoading(false);
    }
  };

  const primaryDisplay = result.exactResult ?? result.approximateResult ?? 'No result';

  if (result.status === 'ambiguous') {
    return (
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
        <div className="flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400">
          <Info className="w-4 h-4 shrink-0" />
          <span className="font-medium">Clarification required</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{result.executionTimeMs.toFixed(1)} ms</span>
        </div>
        <p className="text-sm text-slate-700 dark:text-slate-300">{result.explanation}</p>
        <div className="flex flex-wrap gap-2">
          {result.clarificationOptions?.map((opt) => (
            <button
              key={opt.query}
              type="button"
              onClick={() => onRunRelatedQuery(opt.query)}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-cyan-500 hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>
    );
  }

  if (result.status === 'error' || result.status === 'unsupported') {
    return (
      <section className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-[#111827] p-6 space-y-4">
        <div className="flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span className="font-semibold">
            {result.status === 'unsupported' ? 'Unsupported Operation' : 'Computation Error'}
          </span>
          <span aria-hidden="true">·</span>
          <span>{result.operation}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{result.executionTimeMs.toFixed(1)} ms</span>
        </div>
        <p className="text-sm text-slate-800 dark:text-slate-200">{result.errorMessage}</p>
        {result.limitations && result.limitations.length > 0 && (
          <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc pl-5">
            {result.limitations.map((lim, i) => (
              <li key={i}>{lim}</li>
            ))}
          </ul>
        )}
        {result.relatedQueries && result.relatedQueries.length > 0 && (
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Try a supported computation:</p>
            <div className="flex flex-wrap gap-2">
              {result.relatedQueries.map((rq) => (
                <button
                  key={rq}
                  type="button"
                  onClick={() => onRunRelatedQuery(rq)}
                  className="px-3 py-1.5 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-800 hover:border-cyan-500 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                >
                  {rq}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <article className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] divide-y divide-slate-200 dark:divide-slate-800">
      {/* Header metadata & primary actions */}
      <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="capitalize font-medium text-cyan-700 dark:text-cyan-400">{result.domain.replace('-', ' ')}</span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">{result.computationType} result</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{result.executionTimeMs.toFixed(1)} ms</span>
          </div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{result.operation}</h2>
          <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">Input: {result.query}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleCopy('answer', primaryDisplay)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-cyan-500 transition-colors cursor-pointer whitespace-nowrap"
          >
            {copiedField === 'answer' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedField === 'answer' ? 'Copied' : 'Copy answer'}</span>
          </button>

          <button
            type="button"
            onClick={() => onSaveResult(result)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              isSaved
                ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-cyan-500'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>{isSaved ? 'Saved' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-cyan-500 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      {/* Primary Answer Zone */}
      <div className="p-6 space-y-4">
        <div className="space-y-2">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {result.exactResult ? 'Exact / Primary Output' : 'Numerical Output'}
          </div>
          <div className="text-2xl sm:text-3xl font-mono font-semibold tabular-nums text-slate-900 dark:text-white break-words">
            {primaryDisplay}
          </div>
          {result.exactLatex && (
            <div className="pt-1 text-slate-800 dark:text-slate-200 overflow-x-auto">
              <KatexBlock latex={result.exactLatex} displayMode />
            </div>
          )}
        </div>

        {result.exactResult && result.approximateResult && result.exactResult !== result.approximateResult && (
          <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800/70 flex flex-wrap items-baseline gap-3">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Decimal approximation:</span>
            <span className="text-base font-mono tabular-nums text-slate-800 dark:text-slate-200">
              {result.approximateResult}
            </span>
          </div>
        )}
      </div>

      {/* Formula & Substitution */}
      {(result.formula || result.formulaLatex || result.substitution) && (
        <div className="p-6 space-y-3 bg-slate-50/60 dark:bg-[#0D131F]">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Formula & Model
            </h3>
            {result.formula && (
              <button
                type="button"
                onClick={() => handleCopy('formula', result.formula!)}
                className="text-xs text-slate-500 hover:text-cyan-600 dark:hover:text-cyan-400 cursor-pointer"
              >
                {copiedField === 'formula' ? 'Copied' : 'Copy formula'}
              </button>
            )}
          </div>
          {result.formulaLatex ? (
            <div className="text-slate-900 dark:text-slate-100">
              <KatexBlock latex={result.formulaLatex} displayMode />
            </div>
          ) : (
            <p className="font-mono text-sm text-slate-800 dark:text-slate-200">{result.formula}</p>
          )}
          {result.substitution && (
            <p className="text-xs font-mono text-slate-600 dark:text-slate-400">
              Substitution: {result.substitution}
            </p>
          )}
        </div>
      )}

      {/* Intermediate Values Grid */}
      {result.intermediateValues && result.intermediateValues.length > 0 && (
        <div className="p-6 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Computed Quantities
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3">
            {result.intermediateValues.map((item) => (
              <div key={item.label} className="flex items-baseline justify-between gap-3 py-1.5 border-b border-slate-100 dark:border-slate-800/80">
                <span className="text-xs text-slate-600 dark:text-slate-400">{item.label}</span>
                <span className="text-sm font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                  {item.value}
                  {item.unit ? <span className="text-xs text-slate-500 ml-1">{item.unit}</span> : null}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Interactive Graph */}
      {result.graph && (
        <div className="p-6 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Interactive Visualization
          </h3>
          <PlotlyChart graph={result.graph} theme={theme} />
        </div>
      )}

      {/* Step-by-Step Working */}
      {result.steps && result.steps.length > 0 && (
        <div className="p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Step-by-Step Derivation
            </h3>
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  'steps',
                  result.steps!.map((s, i) => `${i + 1}. ${s.title}${s.expression ? `: ${s.expression}` : ''}`).join('\n')
                )
              }
              className="text-xs text-slate-500 hover:text-cyan-600 dark:hover:text-cyan-400 cursor-pointer"
            >
              {copiedField === 'steps' ? 'Copied' : 'Copy steps'}
            </button>
          </div>
          <ol className="space-y-2.5">
            {result.steps.map((step, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm">
                <span className="font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500 pt-0.5 shrink-0">
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                <div className="space-y-1 min-w-0">
                  <div className="text-slate-700 dark:text-slate-300 font-medium">{step.title}</div>
                  {step.latex ? (
                    <div className="text-slate-900 dark:text-slate-100 overflow-x-auto">
                      <KatexBlock latex={step.latex} />
                    </div>
                  ) : step.expression ? (
                    <div className="font-mono text-xs text-slate-600 dark:text-slate-400 break-all">
                      {step.expression}
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Explanation, Assumptions, Limitations, Reference Source & Optional AI */}
      {(result.explanation ||
        (result.assumptions && result.assumptions.length > 0) ||
        (result.warnings && result.warnings.length > 0) ||
        (result.limitations && result.limitations.length > 0) ||
        result.referenceSource ||
        enableAiExplanations) && (
        <div className="p-6 space-y-4 text-sm">
          {result.explanation && (
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{result.explanation}</p>
          )}

          {result.warnings && result.warnings.length > 0 && (
            <div className="text-xs text-amber-700 dark:text-amber-400 space-y-1">
              {result.warnings.map((w, i) => (
                <p key={i}>Warning: {w}</p>
              ))}
            </div>
          )}

          {result.assumptions && result.assumptions.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Assumptions
              </p>
              <ul className="text-xs text-slate-600 dark:text-slate-400 list-disc pl-5 space-y-1">
                {result.assumptions.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>
          )}

          {result.limitations && result.limitations.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Limitations
              </p>
              <ul className="text-xs text-slate-600 dark:text-slate-400 list-disc pl-5 space-y-1">
                {result.limitations.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            </div>
          )}

          {result.referenceSource && (
            <div className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800/80">
              Source: {result.referenceSource.name} ({result.referenceSource.date}) — {result.referenceSource.note}
            </div>
          )}

          {enableAiExplanations && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
              {!aiText && (
                <button
                  type="button"
                  onClick={handleExplainWithAi}
                  disabled={aiLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-cyan-500 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5 text-cyan-500" />
                  <span>{aiLoading ? 'Generating grounded explanation...' : 'Explain verified result with AI'}</span>
                </button>
              )}
              {aiText && (
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] space-y-1">
                  <p className="text-xs font-medium text-cyan-700 dark:text-cyan-400">
                    Conceptual Explanation (Grounded on Verified Result)
                  </p>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{aiText}</p>
                </div>
              )}
              {aiStatusMsg && (
                <p className="text-xs text-slate-500 dark:text-slate-400">{aiStatusMsg}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Related Calculations */}
      {result.relatedQueries && result.relatedQueries.length > 0 && (
        <div className="px-6 py-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">Related:</span>
          {result.relatedQueries.map((rq) => (
            <button
              key={rq}
              type="button"
              onClick={() => onRunRelatedQuery(rq)}
              className="px-2.5 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-cyan-500 hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors cursor-pointer"
            >
              {rq}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}
