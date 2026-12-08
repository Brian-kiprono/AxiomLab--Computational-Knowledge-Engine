import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { KNOWLEDGE_CONCEPTS, PHYSICAL_CONSTANTS } from '../../engine/constants/scientificConstants';
import { KatexBlock } from '../../components/mathematics/KatexBlock';

interface ExploreCatalogViewProps {
  onSelectQuery: (query: string) => void;
}

const CAPABILITY_GROUPS = [
  {
    title: 'Algebra & Equations',
    summary: 'Exact symbolic manipulation, polynomial factoring, quadratic/rational roots, and Gaussian linear systems.',
    examples: [
      'solve 2x + 5 = 17',
      'solve x + y = 10 and 2x - y = 5',
      'factor x^2 - 5x + 6',
      'expand (x + 2)^3',
      'simplify (3x^2 + 6x) / 3',
    ],
  },
  {
    title: 'Calculus & Analysis',
    summary: 'Symbolic differentiation, higher-order derivatives, elementary antiderivatives, adaptive Simpson definite integrals, and directional limits.',
    examples: [
      'derivative of x^3 + 4x^2 - 7x',
      'second derivative of sin(x) * exp(x)',
      'integrate sin(x) from 0 to pi',
      'integrate 3x^2 + 2x',
      'limit of sin(x)/x as x -> 0',
    ],
  },
  {
    title: 'Linear Algebra',
    summary: 'Matrix arithmetic, determinants, inverses with singularity checks, rank, RREF, and eigenvalues/eigenvectors.',
    examples: [
      'eigenvalues of [[4, 1], [2, 3]]',
      'determinant of [[2, 5, 1], [1, 3, 2], [0, 1, 4]]',
      'inverse of [[1, 2], [3, 4]]',
      'rref [[1, 2, 3], [4, 5, 6]]',
      '[[1, 2], [3, 4]] * [[5, 6], [7, 8]]',
    ],
  },
  {
    title: 'Statistics & Probability',
    summary: 'Sample vs. population variance, quartiles, OLS regression, confidence intervals, Bayes theorem, and discrete/continuous distributions.',
    examples: [
      'standard deviation of 12, 15, 17, 18, 20',
      'linear regression (1,2), (2,4), (3,5), (4,8)',
      'confidence interval mean=50 sd=8 n=36 level=0.95',
      'binomial n=12 p=0.35 k=4',
      'normal mean=100 sd=15 x=120',
    ],
  },
  {
    title: 'Physics & Engineering',
    summary: 'Classical mechanics, kinematics, gravitation, ideal gas, electrostatics, Ohm’s law, resistor networks, and axial stress.',
    examples: [
      'kinetic energy m = 5 v = 12',
      'kinematics v0 = 5 a = 9.8 t = 3',
      'ideal gas n = 2 V = 0.05 T = 300',
      'ohms law V = 12 R = 4',
      'parallel resistors 10, 20, 30',
    ],
  },
  {
    title: 'Chemistry & Unit Conversions',
    summary: 'IUPAC molar mass, exact rational chemical equation balancing, aqueous pH, dilution, and 16-dimension unit conversions.',
    examples: [
      'molar mass of C6H12O6',
      'balance Fe + O2 -> Fe2O3',
      'pH of [H+] = 0.001',
      'convert 75 miles per hour to meters per second',
      'convert 100 C to F',
    ],
  },
  {
    title: 'Number Theory & Numerical Methods',
    summary: 'Primality testing, prime factorization, Euclidean GCD/LCM, modular exponentiation, Newton–Raphson, and Bisection.',
    examples: [
      'prime factors of 360',
      '2^100 mod 97',
      'gcd(48, 180)',
      'newton x^3 - 2x - 5 x0=2',
      'bisection cos(x) - x on [0, 1]',
    ],
  },
  {
    title: 'Trigonometry & Geometry',
    summary: 'Explicit RAD/DEG trigonometric evaluation, special angles, Heron’s formula, 3D solids, and coordinate distance.',
    examples: [
      'sin(30 deg)',
      'circle radius = 5',
      'sphere radius = 3',
      'triangle sides 3, 4, 5',
      'distance between (1, 2) and (4, 6)',
    ],
  },
];

export function ExploreCatalogView({ onSelectQuery }: ExploreCatalogViewProps) {
  const [tab, setTab] = useState<'capabilities' | 'constants' | 'concepts'>('capabilities');

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Computational Capabilities & Reference Library
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Select any supported operation or reference entry to execute it directly in the engine.
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shrink-0">
          {(
            [
              { id: 'capabilities', label: 'Capabilities' },
              { id: 'constants', label: 'CODATA Constants' },
              { id: 'concepts', label: 'Concept Reference' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'capabilities' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {CAPABILITY_GROUPS.map((group) => (
            <section
              key={group.title}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4"
            >
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">{group.title}</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{group.summary}</p>
              </div>
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                {group.examples.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => onSelectQuery(ex)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0B0F17] text-slate-700 dark:text-slate-300 hover:text-cyan-700 dark:hover:text-cyan-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                  >
                    <span className="truncate">{ex}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-60" />
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {tab === 'constants' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Fundamental Physical Constants (Static CODATA 2022 / SI 2019 Reference)
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Click any row to inspect full metadata
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-[#0B0F17] text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3 font-medium">Symbol</th>
                  <th className="px-6 py-3 font-medium">Quantity</th>
                  <th className="px-6 py-3 font-medium">Value</th>
                  <th className="px-6 py-3 font-medium">Unit</th>
                  <th className="px-6 py-3 font-medium">Uncertainty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {PHYSICAL_CONSTANTS.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => onSelectQuery(c.name)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <td className="px-6 py-3 font-mono font-semibold text-cyan-700 dark:text-cyan-400">{c.symbol}</td>
                    <td className="px-6 py-3 text-slate-900 dark:text-slate-100 font-medium">{c.name}</td>
                    <td className="px-6 py-3 font-mono tabular-nums text-slate-700 dark:text-slate-300">{c.exactValueString}</td>
                    <td className="px-6 py-3 font-mono text-xs text-slate-500 dark:text-slate-400">{c.unit}</td>
                    <td className="px-6 py-3 text-xs text-slate-500 dark:text-slate-400">{c.uncertainty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'concepts' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {KNOWLEDGE_CONCEPTS.map((concept) => (
            <article
              key={concept.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">{concept.term}</h2>
                <span className="text-xs text-cyan-700 dark:text-cyan-400">{concept.domain}</span>
              </div>
              {concept.formulaLatex && (
                <div className="py-1 text-slate-800 dark:text-slate-200 overflow-x-auto">
                  <KatexBlock latex={concept.formulaLatex} />
                </div>
              )}
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{concept.definition}</p>
              <div className="pt-2 flex flex-wrap gap-2">
                {concept.relatedQueries.map((rq) => (
                  <button
                    key={rq}
                    type="button"
                    onClick={() => onSelectQuery(rq)}
                    className="px-2.5 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-cyan-500 cursor-pointer"
                  >
                    {rq}
                  </button>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
