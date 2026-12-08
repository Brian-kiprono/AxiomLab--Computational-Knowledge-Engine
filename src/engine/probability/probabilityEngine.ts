import type { ComputationOptions, ComputationResult } from '../../types/computation';
import { formatNumericValue } from '../formatting/mathFormat';
import { normalCdf } from '../statistics/statisticsEngine';

function logGamma(z: number): number {
  const g = 7;
  const p = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  z -= 1;
  let x = p[0];
  for (let i = 1; i < g + 2; i++) x += p[i] / (z + i);
  const t = z + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

export function combinationsBigInt(n: number, r: number): bigint {
  if (r < 0 || r > n) return 0n;
  const k = Math.min(r, n - r);
  let res = 1n;
  for (let i = 1; i <= k; i++) {
    res = (res * BigInt(n - k + i)) / BigInt(i);
  }
  return res;
}

export function permutationsBigInt(n: number, r: number): bigint {
  if (r < 0 || r > n) return 0n;
  let res = 1n;
  for (let i = 0; i < r; i++) {
    res *= BigInt(n - i);
  }
  return res;
}

export function runCombinatorics(
  query: string,
  kind: 'ncr' | 'npr',
  n: number,
  r: number
): ComputationResult {
  const start = performance.now();
  if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n || n > 1000) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: query,
      domain: 'probability',
      operation: kind === 'ncr' ? 'Combinations C(n, r)' : 'Permutations P(n, r)',
      status: 'error',
      computationType: 'exact',
      errorMessage: 'Requires integers 0 ≤ r ≤ n ≤ 1000.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  const val = kind === 'ncr' ? combinationsBigInt(n, r) : permutationsBigInt(n, r);
  const valStr = val.toString();

  return {
    id: crypto.randomUUID(),
    query,
    normalizedQuery: query,
    domain: 'probability',
    operation: kind === 'ncr' ? `Combinations C(${n}, ${r})` : `Permutations P(${n}, ${r})`,
    status: 'success',
    computationType: 'exact',
    exactResult: valStr,
    exactLatex: kind === 'ncr'
      ? `\\binom{${n}}{${r}} = ${valStr}`
      : `P(${n}, ${r}) = ${valStr}`,
    numericValue: Number.isSafeInteger(Number(valStr)) ? Number(valStr) : undefined,
    formula: kind === 'ncr' ? 'C(n, r) = n! / (r! (n - r)!)' : 'P(n, r) = n! / (n - r)!',
    steps: [
      {
        title: 'Apply exact integer recurrence',
        expression: `${kind === 'ncr' ? `C(${n}, ${r})` : `P(${n}, ${r})`} = ${valStr}`,
      },
    ],
    executionTimeMs: performance.now() - start,
    timestamp: Date.now(),
  };
}

export function runBayesTheorem(
  query: string,
  pA: number,
  pBGivenA: number,
  pBGivenNotA: number,
  options: ComputationOptions
): ComputationResult {
  const start = performance.now();
  if ([pA, pBGivenA, pBGivenNotA].some((v) => !Number.isFinite(v) || v < 0 || v > 1)) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: query,
      domain: 'probability',
      operation: "Bayes' Theorem",
      status: 'error',
      computationType: 'exact',
      errorMessage: 'All probabilities must lie within [0, 1].',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  const pB = pBGivenA * pA + pBGivenNotA * (1 - pA);
  if (pB === 0) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: query,
      domain: 'probability',
      operation: "Bayes' Theorem",
      status: 'error',
      computationType: 'exact',
      errorMessage: 'Marginal probability P(B) = 0; posterior P(A|B) is undefined.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  const pAGivenB = (pBGivenA * pA) / pB;
  const fmt = (v: number) => formatNumericValue(v, options.precision, options.locale);

  return {
    id: crypto.randomUUID(),
    query,
    normalizedQuery: query,
    domain: 'probability',
    operation: "Bayes' Theorem Posterior Probability",
    status: 'success',
    computationType: 'exact',
    exactResult: `P(A|B) = ${fmt(pAGivenB)} (${fmt(pAGivenB * 100)}%)`,
    numericValue: pAGivenB,
    formula: 'P(A|B) = [P(B|A) · P(A)] / [P(B|A)·P(A) + P(B|¬A)·P(¬A)]',
    formulaLatex: 'P(A\\mid B) = \\frac{P(B\\mid A)P(A)}{P(B)}',
    steps: [
      { title: 'Compute marginal probability P(B)', expression: `P(B) = (${pBGivenA})(${pA}) + (${pBGivenNotA})(${1 - pA}) = ${fmt(pB)}` },
      { title: 'Compute posterior P(A|B)', expression: `P(A|B) = ${fmt(pBGivenA * pA)} / ${fmt(pB)} = ${fmt(pAGivenB)}` },
    ],
    intermediateValues: [
      { label: 'Prior P(A)', value: fmt(pA) },
      { label: 'Marginal P(B)', value: fmt(pB) },
      { label: 'Posterior P(A|B)', value: `${fmt(pAGivenB * 100)}%` },
    ],
    executionTimeMs: performance.now() - start,
    timestamp: Date.now(),
  };
}

export function runBinomialDistribution(
  query: string,
  n: number,
  p: number,
  k: number,
  options: ComputationOptions
): ComputationResult {
  const start = performance.now();
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 1 || n > 500 || k < 0 || k > n || p < 0 || p > 1) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: query,
      domain: 'probability',
      operation: 'Binomial Distribution',
      status: 'error',
      computationType: 'exact',
      errorMessage: 'Requires integer 1 ≤ n ≤ 500, 0 ≤ k ≤ n, and 0 ≤ p ≤ 1.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  const pmf = (x: number): number => {
    if (p === 0) return x === 0 ? 1 : 0;
    if (p === 1) return x === n ? 1 : 0;
    const logP = logGamma(n + 1) - logGamma(x + 1) - logGamma(n - x + 1) + x * Math.log(p) + (n - x) * Math.log(1 - p);
    return Math.exp(logP);
  };

  const probExact = pmf(k);
  let cdf = 0;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= n; i++) {
    const prob = pmf(i);
    if (i <= k) cdf += prob;
    if (n <= 60 || Math.abs(i - n * p) <= 5 * Math.sqrt(n * p * (1 - p) + 1)) {
      xs.push(i);
      ys.push(prob);
    }
  }

  const fmt = (v: number) => formatNumericValue(v, options.precision, options.locale);
  const mean = n * p;
  const sd = Math.sqrt(n * p * (1 - p));

  return {
    id: crypto.randomUUID(),
    query,
    normalizedQuery: query,
    domain: 'probability',
    operation: `Binomial Distribution B(${n}, ${p})`,
    status: 'success',
    computationType: 'approximate',
    exactResult: `P(X = ${k}) = ${fmt(probExact)}`,
    numericValue: probExact,
    formula: 'P(X = k) = C(n, k) · pᵏ · (1 - p)ⁿ⁻ᵏ',
    formulaLatex: 'P(X = k) = \\binom{n}{k} p^k (1-p)^{n-k}',
    intermediateValues: [
      { label: `P(X = ${k})`, value: fmt(probExact) },
      { label: `P(X ≤ ${k})`, value: fmt(cdf) },
      { label: `P(X ≥ ${k})`, value: fmt(1 - cdf + probExact) },
      { label: 'Expected value E[X] = np', value: fmt(mean) },
      { label: 'Std deviation σ', value: fmt(sd) },
    ],
    graph: {
      kind: 'bar',
      title: `Binomial PMF B(n=${n}, p=${p})`,
      xLabel: 'k (successes)',
      yLabel: 'P(X = k)',
      x: xs,
      y: ys,
      name: 'P(X = k)',
    },
    executionTimeMs: performance.now() - start,
    timestamp: Date.now(),
  };
}

export function runNormalDistribution(
  query: string,
  mean: number,
  sd: number,
  x: number,
  options: ComputationOptions
): ComputationResult {
  const start = performance.now();
  if (!Number.isFinite(mean) || !Number.isFinite(sd) || sd <= 0 || !Number.isFinite(x)) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: query,
      domain: 'probability',
      operation: 'Normal Distribution',
      status: 'error',
      computationType: 'approximate',
      errorMessage: 'Normal distribution requires finite mean, standard deviation σ > 0, and finite x.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  const z = (x - mean) / sd;
  const pdf = Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
  const cdf = normalCdf(z);
  const fmt = (v: number) => formatNumericValue(v, options.precision, options.locale);

  const xs: number[] = [];
  const ys: number[] = [];
  const fillXs: number[] = [];
  const fillYs: number[] = [];
  const lo = mean - 4 * sd;
  const hi = mean + 4 * sd;
  for (let i = 0; i <= 160; i++) {
    const xv = lo + ((hi - lo) * i) / 160;
    const zv = (xv - mean) / sd;
    const yv = Math.exp(-0.5 * zv * zv) / (sd * Math.sqrt(2 * Math.PI));
    xs.push(xv);
    ys.push(yv);
    if (xv <= x) {
      fillXs.push(xv);
      fillYs.push(yv);
    }
  }

  return {
    id: crypto.randomUUID(),
    query,
    normalizedQuery: query,
    domain: 'probability',
    operation: `Normal Distribution N(${mean}, ${sd}²)`,
    status: 'success',
    computationType: 'approximate',
    exactResult: `P(X ≤ ${x}) = ${fmt(cdf)}`,
    numericValue: cdf,
    formula: 'z = (x - μ) / σ',
    formulaLatex: 'f(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}} e^{-\\frac{1}{2}\\left(\\frac{x-\\mu}{\\sigma}\\right)^2}',
    intermediateValues: [
      { label: 'z-score', value: fmt(z) },
      { label: `CDF P(X ≤ ${x})`, value: fmt(cdf) },
      { label: `Upper tail P(X > ${x})`, value: fmt(1 - cdf) },
      { label: `Density f(${x})`, value: fmt(pdf) },
    ],
    graph: {
      kind: '2d',
      title: `Normal Distribution N(μ=${mean}, σ=${sd})`,
      xLabel: 'x',
      yLabel: 'Density f(x)',
      traces: [
        { name: 'PDF f(x)', x: xs, y: ys, mode: 'lines' },
        { name: `P(X ≤ ${x})`, x: fillXs, y: fillYs, mode: 'lines', fill: 'tozeroy' },
      ],
    },
    executionTimeMs: performance.now() - start,
    timestamp: Date.now(),
  };
}

export function runPoissonDistribution(
  query: string,
  lambda: number,
  k: number,
  options: ComputationOptions
): ComputationResult {
  const start = performance.now();
  if (!Number.isFinite(lambda) || lambda <= 0 || !Number.isInteger(k) || k < 0 || k > 500) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: query,
      domain: 'probability',
      operation: 'Poisson Distribution',
      status: 'error',
      computationType: 'approximate',
      errorMessage: 'Requires rate λ > 0 and integer 0 ≤ k ≤ 500.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  const pmf = (x: number) => Math.exp(x * Math.log(lambda) - lambda - logGamma(x + 1));
  const prob = pmf(k);
  let cdf = 0;
  const maxK = Math.max(k + 5, Math.ceil(lambda + 4 * Math.sqrt(lambda) + 3));
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= Math.min(maxK, 120); i++) {
    const p = pmf(i);
    if (i <= k) cdf += p;
    xs.push(i);
    ys.push(p);
  }
  const fmt = (v: number) => formatNumericValue(v, options.precision, options.locale);

  return {
    id: crypto.randomUUID(),
    query,
    normalizedQuery: query,
    domain: 'probability',
    operation: `Poisson Distribution Pois(λ=${lambda})`,
    status: 'success',
    computationType: 'approximate',
    exactResult: `P(X = ${k}) = ${fmt(prob)}`,
    numericValue: prob,
    formula: 'P(X = k) = (λᵏ · e⁻λ) / k!',
    formulaLatex: 'P(X = k) = \\frac{\\lambda^k e^{-\\lambda}}{k!}',
    intermediateValues: [
      { label: `P(X = ${k})`, value: fmt(prob) },
      { label: `P(X ≤ ${k})`, value: fmt(cdf) },
      { label: 'Mean & Variance (λ)', value: fmt(lambda) },
      { label: 'Std Deviation (√λ)', value: fmt(Math.sqrt(lambda)) },
    ],
    graph: {
      kind: 'bar',
      title: `Poisson PMF (λ=${lambda})`,
      xLabel: 'k',
      yLabel: 'P(X = k)',
      x: xs,
      y: ys,
    },
    executionTimeMs: performance.now() - start,
    timestamp: Date.now(),
  };
}
