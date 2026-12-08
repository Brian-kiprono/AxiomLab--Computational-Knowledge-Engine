import { useState } from 'react';
import { HelpCircle } from 'lucide-react';

interface EquationToolbarProps {
  onInsert: (snippet: string) => void;
}

const SNIPPETS: Array<{ label: string; insert: string; title: string }> = [
  { label: 'x²', insert: '^2', title: 'Square exponent' },
  { label: 'xⁿ', insert: '^', title: 'Power exponent' },
  { label: '√', insert: 'sqrt()', title: 'Square root' },
  { label: 'π', insert: 'pi', title: 'Pi constant' },
  { label: 'eˣ', insert: 'exp()', title: 'Exponential' },
  { label: 'ln', insert: 'ln()', title: 'Natural logarithm' },
  { label: 'd/dx', insert: 'derivative of ', title: 'Differentiate expression' },
  { label: '∫', insert: 'integrate  from 0 to 1', title: 'Definite integral template' },
  { label: 'lim', insert: 'limit of  as x -> 0', title: 'Limit template' },
  { label: '[A]', insert: '[[1, 2], [3, 4]]', title: '2×2 Matrix template' },
  { label: '→', insert: ' -> ', title: 'Reaction / limit arrow' },
];

export function EquationToolbar({ onInsert }: EquationToolbarProps) {
  const [showGuide, setShowGuide] = useState(false);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1" role="toolbar" aria-label="Mathematical symbols">
          {SNIPPETS.map((item) => (
            <button
              key={item.label}
              type="button"
              title={item.title}
              onClick={() => onInsert(item.insert)}
              className="px-2.5 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 hover:border-cyan-500/60 hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          aria-expanded={showGuide}
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>{showGuide ? 'Hide syntax guide' : 'Syntax guide'}</span>
        </button>
      </div>

      {showGuide && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] text-xs">
          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-200 mb-1">Calculus & Algebra</p>
            <p className="font-mono text-slate-600 dark:text-slate-400">derivative of x^3 * sin(x)</p>
            <p className="font-mono text-slate-600 dark:text-slate-400">integrate x^2 from 0 to 3</p>
            <p className="font-mono text-slate-600 dark:text-slate-400">solve x + y = 10 and 2x - y = 5</p>
          </div>
          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-200 mb-1">Linear Algebra & Stats</p>
            <p className="font-mono text-slate-600 dark:text-slate-400">eigenvalues of [[4, 1], [2, 3]]</p>
            <p className="font-mono text-slate-600 dark:text-slate-400">standard deviation of 12, 15, 17, 20</p>
            <p className="font-mono text-slate-600 dark:text-slate-400">linear regression (1,2), (2,4), (3,5)</p>
          </div>
          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-200 mb-1">Science, Units & Graphs</p>
            <p className="font-mono text-slate-600 dark:text-slate-400">convert 75 mph to m/s</p>
            <p className="font-mono text-slate-600 dark:text-slate-400">balance Fe + O2 -&gt; Fe2O3</p>
            <p className="font-mono text-slate-600 dark:text-slate-400">plot sin(x) and cos(x)</p>
          </div>
        </div>
      )}
    </div>
  );
}
