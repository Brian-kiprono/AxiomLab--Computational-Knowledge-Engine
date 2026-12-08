import type { ComputationOptions, ComputationResult, IntermediateValue } from '../../types/computation';
import { formatNumericValue, formatPlainNumber } from '../formatting/mathFormat';

export function quantile(sorted: number[], p: number): number {
  if (sorted.length === 0) return NaN;
  if (sorted.length === 1) return sorted[0];
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const weight = idx - lo;
  return sorted[lo] * (1 - weight) + sorted[hi] * weight;
}

export function erfApprox(x: number): number {
  // Abramowitz and Stegun 7.1.26 approximation (max error ~1.5e-7)
  const sign = x >= 0 ? 1 : -1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t) *
      Math.exp(-ax * ax);
  return sign * y;
}

export function normalCdf(z: number): number {
  return 0.5 * (1 + erfApprox(z / Math.SQRT2));
}

export function computeDescriptiveStats(data: number[]) {
  const n = data.length;
  const sorted = [...data].sort((a, b) => a - b);
  const sum = data.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;
  const median = quantile(sorted, 0.5);
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const min = sorted[0];
  const max = sorted[n - 1];
  const range = max - min;

  const freq = new Map<number, number>();
  for (const v of data) freq.set(v, (freq.get(v) ?? 0) + 1);
  let maxFreq = 0;
  for (const count of freq.values()) {
    if (count > maxFreq) maxFreq = count;
  }
  const modes = maxFreq > 1 ? Array.from(freq.entries()).filter(([, c]) => c === maxFreq).map(([v]) => v) : [];

  const sqDiffs = data.reduce((acc, v) => acc + (v - mean) ** 2, 0);
  const popVar = sqDiffs / n;
  const popStd = Math.sqrt(popVar);
  const sampleVar = n > 1 ? sqDiffs / (n - 1) : NaN;
  const sampleStd = n > 1 ? Math.sqrt(sampleVar) : NaN;

  return { n, sorted, sum, mean, median, modes, q1, q3, iqr: q3 - q1, min, max, range, popVar, popStd, sampleVar, sampleStd };
}

export function runStatisticsQuery(
  query: string,
  metric: 'summary' | 'mean' | 'median' | 'mode' | 'variance' | 'std' | 'quartiles',
  numbers: number[],
  isPopulation: boolean,
  options: ComputationOptions
): ComputationResult {
  const start = performance.now();
  if (numbers.length === 0) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: query,
      domain: 'statistics',
      operation: 'Descriptive Statistics',
      status: 'error',
      computationType: 'exact',
      errorMessage: 'Provide at least one numeric value to compute statistics.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  const s = computeDescriptiveStats(numbers);
  const fmt = (v: number) => formatNumericValue(v, options.precision, options.locale);

  if ((metric === 'variance' || metric === 'std') && !isPopulation && s.n < 2) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: query,
      domain: 'statistics',
      operation: 'Sample Standard Deviation',
      status: 'error',
      computationType: 'exact',
      errorMessage: 'Sample variance and standard deviation require at least 2 observations (n - 1 denominator).',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  let primaryTitle = 'Statistical Summary';
  let primaryVal = `Mean = ${fmt(s.mean)}, SD = ${s.n > 1 ? fmt(s.sampleStd) : 'N/A'}`;
  let formula = 'x̄ = (1/n) Σ xᵢ';
  let formulaLatex = '\\bar{x} = \\frac{1}{n}\\sum_{i=1}^n x_i';
  let primaryNum: number | undefined = s.mean;

  if (metric === 'mean') {
    primaryTitle = 'Arithmetic Mean';
    primaryVal = fmt(s.mean);
  } else if (metric === 'median') {
    primaryTitle = 'Sample Median';
    primaryVal = fmt(s.median);
    primaryNum = s.median;
    formula = 'Middle value of sorted dataset';
    formulaLatex = '\\text{Median}(X)';
  } else if (metric === 'mode') {
    primaryTitle = 'Mode';
    primaryVal = s.modes.length > 0 ? s.modes.map(fmt).join(', ') : 'No repeated mode (all values appear once)';
    primaryNum = s.modes[0];
  } else if (metric === 'variance') {
    primaryTitle = isPopulation ? 'Population Variance (σ²)' : 'Sample Variance (s²)';
    const v = isPopulation ? s.popVar : s.sampleVar;
    primaryVal = fmt(v);
    primaryNum = v;
    formula = isPopulation ? 'σ² = (1/N) Σ (xᵢ - μ)²' : 's² = (1/(n - 1)) Σ (xᵢ - x̄)²';
    formulaLatex = isPopulation
      ? '\\sigma^2 = \\frac{1}{N}\\sum_{i=1}^N (x_i - \\mu)^2'
      : 's^2 = \\frac{1}{n-1}\\sum_{i=1}^n (x_i - \\bar{x})^2';
  } else if (metric === 'std') {
    primaryTitle = isPopulation ? 'Population Standard Deviation (σ)' : 'Sample Standard Deviation (s)';
    const v = isPopulation ? s.popStd : s.sampleStd;
    primaryVal = fmt(v);
    primaryNum = v;
    formula = isPopulation ? 'σ = √[(1/N) Σ (xᵢ - μ)²]' : 's = √[(1/(n - 1)) Σ (xᵢ - x̄)²]';
    formulaLatex = isPopulation
      ? '\\sigma = \\sqrt{\\frac{1}{N}\\sum_{i=1}^N (x_i - \\mu)^2}'
      : 's = \\sqrt{\\frac{1}{n-1}\\sum_{i=1}^n (x_i - \\bar{x})^2}';
  } else if (metric === 'quartiles') {
    primaryTitle = 'Five-Number Summary & Quartiles';
    primaryVal = `Q1 = ${fmt(s.q1)}, Median = ${fmt(s.median)}, Q3 = ${fmt(s.q3)} (IQR = ${fmt(s.iqr)})`;
    primaryNum = s.median;
  }

  const intermediates: IntermediateValue[] = [
    { label: 'Count (n)', value: String(s.n) },
    { label: 'Sum (Σx)', value: fmt(s.sum) },
    { label: 'Mean (x̄)', value: fmt(s.mean) },
    { label: 'Median', value: fmt(s.median) },
    { label: 'Min / Max', value: `${fmt(s.min)} / ${fmt(s.max)}` },
    { label: 'Range', value: fmt(s.range) },
    { label: 'Q1 / Q3 (IQR)', value: `${fmt(s.q1)} / ${fmt(s.q3)} (${fmt(s.iqr)})` },
  ];
  if (s.n > 1) {
    intermediates.push({ label: 'Sample Std Dev (s, n-1)', value: fmt(s.sampleStd) });
    intermediates.push({ label: 'Sample Variance (s²)', value: fmt(s.sampleVar) });
  }
  intermediates.push({ label: 'Population Std Dev (σ, N)', value: fmt(s.popStd) });

  return {
    id: crypto.randomUUID(),
    query,
    normalizedQuery: query,
    domain: 'statistics',
    operation: primaryTitle,
    status: 'success',
    computationType: 'exact',
    exactResult: primaryVal,
    numericValue: primaryNum,
    formula,
    formulaLatex,
    steps: [
      { title: 'Sort observations', expression: s.sorted.map((v) => formatPlainNumber(v, 6)).join(', ') },
      { title: 'Compute mean', expression: `x̄ = ${fmt(s.sum)} / ${s.n} = ${fmt(s.mean)}` },
      ...(s.n > 1
        ? [{ title: 'Compute sample vs. population dispersion', expression: `Sample s = ${fmt(s.sampleStd)} (n-1); Population σ = ${fmt(s.popStd)} (N)` }]
        : []),
    ],
    intermediateValues: intermediates,
    graph: s.n >= 3
      ? {
          kind: 'histogram',
          title: 'Sample Distribution Histogram',
          xLabel: 'Value',
          yLabel: 'Frequency',
          values: numbers,
          name: 'Observations',
        }
      : undefined,
    assumptions: ['By default, variance and standard deviation report sample statistics (Bessel’s correction n - 1) alongside population statistics (N).'],
    executionTimeMs: performance.now() - start,
    timestamp: Date.now(),
  };
}

export function runLinearRegression(
  query: string,
  points: Array<[number, number]>,
  options: ComputationOptions
): ComputationResult {
  const start = performance.now();
  const n = points.length;
  if (n < 2) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: query,
      domain: 'statistics',
      operation: 'Linear Regression',
      status: 'error',
      computationType: 'exact',
      errorMessage: 'Linear regression requires at least 2 (x, y) data points.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;

  let sxx = 0, syy = 0, sxy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }

  if (Math.abs(sxx) < 1e-15) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: query,
      domain: 'statistics',
      operation: 'Linear Regression',
      status: 'error',
      computationType: 'exact',
      errorMessage: 'All x-coordinates are identical (zero variance in X); slope is undefined.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;
  const r = syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
  const r2 = r * r;
  const covSample = sxy / (n - 1);

  const fmt = (v: number) => formatNumericValue(v, options.precision, options.locale);
  const sign = intercept >= 0 ? '+' : '-';
  const eq = `y = ${fmt(slope)}x ${sign} ${fmt(Math.abs(intercept))}`;

  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const lineXs = [minX, maxX];
  const lineYs = lineXs.map((x) => slope * x + intercept);

  return {
    id: crypto.randomUUID(),
    query,
    normalizedQuery: query,
    domain: 'statistics',
    operation: 'Ordinary Least Squares Linear Regression',
    status: 'success',
    computationType: 'approximate',
    exactResult: eq,
    exactLatex: `\\hat{y} = ${formatPlainNumber(slope, 6)}x ${sign} ${formatPlainNumber(Math.abs(intercept), 6)}`,
    formula: 'm = Σ(xᵢ - x̄)(yᵢ - ȳ) / Σ(xᵢ - x̄)²,  b = ȳ - m·x̄',
    steps: [
      { title: 'Compute sample means', expression: `x̄ = ${fmt(meanX)}, ȳ = ${fmt(meanY)}` },
      { title: 'Compute sums of squares', expression: `Sxx = ${fmt(sxx)}, Sxy = ${fmt(sxy)}, Syy = ${fmt(syy)}` },
      { title: 'Fit regression line', expression: eq },
    ],
    intermediateValues: [
      { label: 'Slope (m)', value: fmt(slope) },
      { label: 'Intercept (b)', value: fmt(intercept) },
      { label: 'Pearson correlation (r)', value: fmt(r) },
      { label: 'Coefficient of determination (R²)', value: fmt(r2) },
      { label: 'Sample covariance', value: fmt(covSample) },
    ],
    graph: {
      kind: 'scatter-regression',
      title: 'Scatter Plot & OLS Regression Fit',
      xLabel: 'x',
      yLabel: 'y',
      traces: [
        { name: 'Data points', x: xs, y: ys, mode: 'markers' },
        { name: `Fit: ${eq}`, x: lineXs, y: lineYs, mode: 'lines', color: '#F59E0B' },
      ],
    },
    executionTimeMs: performance.now() - start,
    timestamp: Date.now(),
  };
}

export function runConfidenceIntervalZ(
  query: string,
  mean: number,
  stdDev: number,
  n: number,
  confidenceLevel: number,
  options: ComputationOptions
): ComputationResult {
  const start = performance.now();
  if (n < 1 || stdDev <= 0 || confidenceLevel <= 0 || confidenceLevel >= 1) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: query,
      domain: 'statistics',
      operation: 'Confidence Interval',
      status: 'error',
      computationType: 'approximate',
      errorMessage: 'Requires n ≥ 1, σ > 0, and confidence level strictly between 0 and 1 (e.g., 0.95).',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Inverse standard normal critical z via rational approximation
  const zCritMap: Record<string, number> = {
    '0.9': 1.6448536269514722,
    '0.95': 1.959963984540054,
    '0.98': 2.3263478740408408,
    '0.99': 2.5758293035489004,
  };
  const zCrit = zCritMap[String(confidenceLevel)] ?? inverseNormalCdf(0.5 + confidenceLevel / 2);
  const se = stdDev / Math.sqrt(n);
  const margin = zCrit * se;
  const lo = mean - margin;
  const hi = mean + margin;
  const fmt = (v: number) => formatNumericValue(v, options.precision, options.locale);

  return {
    id: crypto.randomUUID(),
    query,
    normalizedQuery: query,
    domain: 'statistics',
    operation: `${Math.round(confidenceLevel * 100)}% Normal Confidence Interval`,
    status: 'success',
    computationType: 'approximate',
    exactResult: `[${fmt(lo)}, ${fmt(hi)}]`,
    formula: 'CI = x̄ ± z* · (σ / √n)',
    steps: [
      { title: 'Standard error', expression: `SE = ${fmt(stdDev)} / √${n} = ${fmt(se)}` },
      { title: 'Critical value z*', expression: `z* = ${fmt(zCrit)}` },
      { title: 'Margin of error', expression: `ME = ${fmt(margin)}` },
    ],
    intermediateValues: [
      { label: 'Lower bound', value: fmt(lo) },
      { label: 'Upper bound', value: fmt(hi) },
      { label: 'Margin of error', value: `±${fmt(margin)}` },
    ],
    assumptions: ['Uses standard normal z-critical value (appropriate when population σ is known or n ≥ 30 by Central Limit Theorem).'],
    executionTimeMs: performance.now() - start,
    timestamp: Date.now(),
  };
}

export function inverseNormalCdf(p: number): number {
  // Peter J. Acklam rational approximation
  if (p <= 0 || p >= 1) return NaN;
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const plow = 0.02425;
  const phigh = 1 - plow;

  if (p < plow) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p <= phigh) {
    const q = p - 0.5;
    const r = q * q;
    return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }
  const q = Math.sqrt(-2 * Math.log(1 - p));
  return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
}
