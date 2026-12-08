import { evaluate as mathEvaluate } from 'mathjs';
import type { ComputationOptions, ComputationResult, GraphTrace2D } from '../../types/computation';
import { normalizeImplicitMultiplication } from '../validation/inputValidator';

const TRACE_COLORS = ['#06B6D4', '#F59E0B', '#10B981', '#8B5CF6', '#F43F5E'];

/**
 * Evaluates a real-valued mathematical expression over [xMin, xMax] while breaking
 * lines at asymptotes/discontinuities so plots never connect across vertical poles.
 */
export function sampleCartesianFunction(
  expr: string,
  variable = 'x',
  xMin = -10,
  xMax = 10,
  samples = 400
): { x: Array<number | null>; y: Array<number | null>; validCount: number } {
  const norm = normalizeImplicitMultiplication(expr.replace(/\bln\(/g, 'log('));
  const xs: Array<number | null> = [];
  const ys: Array<number | null> = [];
  let prevY: number | null = null;
  let validCount = 0;

  for (let i = 0; i <= samples; i++) {
    const xv = xMin + ((xMax - xMin) * i) / samples;
    let yv: number | null = null;
    try {
      const raw = mathEvaluate(norm, { [variable]: xv });
      if (typeof raw === 'number' && Number.isFinite(raw) && Math.abs(raw) < 1e4) {
        yv = raw;
        validCount++;
      }
    } catch {
      yv = null;
    }

    // Break line across steep sign-flipping asymptote jumps (e.g., tan(x), 1/x)
    if (
      prevY !== null &&
      yv !== null &&
      Math.abs(yv - prevY) > 25 &&
      Math.sign(yv) !== Math.sign(prevY)
    ) {
      xs.push(null);
      ys.push(null);
    }

    xs.push(xv);
    ys.push(yv);
    prevY = yv;
  }

  return { x: xs, y: ys, validCount };
}

export function runPlot2D(
  query: string,
  expressions: string[],
  xRange: [number, number] = [-10, 10],
  _options: ComputationOptions
): ComputationResult {
  const start = performance.now();
  const traces: GraphTrace2D[] = [];
  const warnings: string[] = [];

  for (let idx = 0; idx < expressions.length; idx++) {
    const expr = expressions[idx].trim();
    const sampled = sampleCartesianFunction(expr, 'x', xRange[0], xRange[1], 420);
    if (sampled.validCount === 0) {
      warnings.push(`Expression "${expr}" produced no finite real values on [${xRange[0]}, ${xRange[1]}].`);
    }
    traces.push({
      name: `y = ${expr}`,
      x: sampled.x,
      y: sampled.y,
      mode: 'lines',
      color: TRACE_COLORS[idx % TRACE_COLORS.length],
    });
  }

  if (traces.every((t) => t.x.every((v) => v === null) || t.y.every((v) => v === null))) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expressions.join(', '),
      domain: 'graphing',
      operation: '2D Function Plot',
      status: 'error',
      computationType: 'numerical',
      errorMessage: warnings[0] ?? 'Unable to evaluate expressions for plotting.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  return {
    id: crypto.randomUUID(),
    query,
    normalizedQuery: expressions.join(', '),
    domain: 'graphing',
    operation: expressions.length > 1 ? 'Multi-Function Comparison Plot' : '2D Cartesian Function Plot',
    status: 'success',
    computationType: 'numerical',
    exactResult: expressions.map((e) => `y = ${e}`).join(' | '),
    warnings: warnings.length > 0 ? warnings : undefined,
    graph: {
      kind: '2d',
      title: expressions.length > 1 ? `Plot: ${expressions.join(' vs ')}` : `y = ${expressions[0]}`,
      xLabel: 'x',
      yLabel: 'y',
      xRange,
      traces,
    },
    executionTimeMs: performance.now() - start,
    timestamp: Date.now(),
  };
}

export function runParametricPlot(
  query: string,
  xExpr: string,
  yExpr: string,
  tRange: [number, number] = [0, 2 * Math.PI]
): ComputationResult {
  const start = performance.now();
  const normX = normalizeImplicitMultiplication(xExpr);
  const normY = normalizeImplicitMultiplication(yExpr);
  const xs: Array<number | null> = [];
  const ys: Array<number | null> = [];
  const samples = 400;

  for (let i = 0; i <= samples; i++) {
    const t = tRange[0] + ((tRange[1] - tRange[0]) * i) / samples;
    try {
      const xv = Number(mathEvaluate(normX, { t }));
      const yv = Number(mathEvaluate(normY, { t }));
      if (Number.isFinite(xv) && Number.isFinite(yv)) {
        xs.push(xv);
        ys.push(yv);
      } else {
        xs.push(null);
        ys.push(null);
      }
    } catch {
      xs.push(null);
      ys.push(null);
    }
  }

  return {
    id: crypto.randomUUID(),
    query,
    normalizedQuery: `(${xExpr}, ${yExpr})`,
    domain: 'graphing',
    operation: 'Parametric Curve Plot',
    status: 'success',
    computationType: 'numerical',
    exactResult: `x(t) = ${xExpr}, y(t) = ${yExpr}`,
    graph: {
      kind: 'parametric',
      title: `Parametric: (${xExpr}, ${yExpr})`,
      xLabel: 'x(t)',
      yLabel: 'y(t)',
      traces: [{ name: `(${xExpr}, ${yExpr})`, x: xs, y: ys, mode: 'lines', color: TRACE_COLORS[0] }],
    },
    executionTimeMs: performance.now() - start,
    timestamp: Date.now(),
  };
}

export function runPolarPlot(query: string, rExpr: string): ComputationResult {
  const start = performance.now();
  const normR = normalizeImplicitMultiplication(rExpr.replace(/\btheta\b/gi, 't').replace(/θ/g, 't'));
  const xs: Array<number | null> = [];
  const ys: Array<number | null> = [];
  const samples = 400;

  for (let i = 0; i <= samples; i++) {
    const t = (2 * Math.PI * i) / samples;
    try {
      const r = Number(mathEvaluate(normR, { t, theta: t }));
      if (Number.isFinite(r)) {
        xs.push(r * Math.cos(t));
        ys.push(r * Math.sin(t));
      } else {
        xs.push(null);
        ys.push(null);
      }
    } catch {
      xs.push(null);
      ys.push(null);
    }
  }

  return {
    id: crypto.randomUUID(),
    query,
    normalizedQuery: `r = ${rExpr}`,
    domain: 'graphing',
    operation: 'Polar Curve Plot',
    status: 'success',
    computationType: 'numerical',
    exactResult: `r(θ) = ${rExpr}`,
    graph: {
      kind: 'polar',
      title: `Polar: r(θ) = ${rExpr}`,
      xLabel: 'r cos(θ)',
      yLabel: 'r sin(θ)',
      traces: [{ name: `r = ${rExpr}`, x: xs, y: ys, mode: 'lines', color: TRACE_COLORS[0] }],
    },
    executionTimeMs: performance.now() - start,
    timestamp: Date.now(),
  };
}

export function runSurface3DPlot(query: string, zExpr: string, range: [number, number] = [-5, 5]): ComputationResult {
  const start = performance.now();
  const norm = normalizeImplicitMultiplication(zExpr.replace(/\bln\(/g, 'log('));
  const steps = 42;
  const xs: number[] = [];
  const ys: number[] = [];
  const zGrid: Array<Array<number | null>> = [];

  for (let i = 0; i <= steps; i++) {
    xs.push(range[0] + ((range[1] - range[0]) * i) / steps);
    ys.push(range[0] + ((range[1] - range[0]) * i) / steps);
  }

  let valid = 0;
  for (let yi = 0; yi <= steps; yi++) {
    const row: Array<number | null> = [];
    for (let xi = 0; xi <= steps; xi++) {
      try {
        const val = Number(mathEvaluate(norm, { x: xs[xi], y: ys[yi] }));
        if (Number.isFinite(val) && Math.abs(val) < 1e4) {
          row.push(val);
          valid++;
        } else {
          row.push(null);
        }
      } catch {
        row.push(null);
      }
    }
    zGrid.push(row);
  }

  if (valid === 0) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: zExpr,
      domain: 'graphing',
      operation: '3D Surface Plot',
      status: 'error',
      computationType: 'numerical',
      errorMessage: `Expression "${zExpr}" did not yield finite values over [${range[0]}, ${range[1]}]².`,
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  return {
    id: crypto.randomUUID(),
    query,
    normalizedQuery: zExpr,
    domain: 'graphing',
    operation: '3D Mathematical Surface',
    status: 'success',
    computationType: 'numerical',
    exactResult: `z = ${zExpr}`,
    graph: {
      kind: '3d-surface',
      title: `Surface: z = ${zExpr}`,
      xLabel: 'x',
      yLabel: 'y',
      zLabel: 'z',
      x: xs,
      y: ys,
      z: zGrid,
    },
    executionTimeMs: performance.now() - start,
    timestamp: Date.now(),
  };
}
