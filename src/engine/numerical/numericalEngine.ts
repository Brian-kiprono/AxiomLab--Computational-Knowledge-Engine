import { derivative, evaluate as mathEvaluate, parse as mathParse } from 'mathjs';
import type { CalculationStep, ComputationOptions, ComputationResult } from '../../types/computation';
import { formatNumericValue } from '../formatting/mathFormat';
import { normalizeImplicitMultiplication } from '../validation/inputValidator';

export function runNewtonRaphson(
  query: string,
  expr: string,
  x0: number,
  options: ComputationOptions,
  tol = 1e-10,
  maxIter = 50
): ComputationResult {
  const start = performance.now();
  try {
    const norm = normalizeImplicitMultiplication(expr);
    const fNode = mathParse(norm);
    const dfNode = derivative(fNode, 'x');

    let x = x0;
    const steps: CalculationStep[] = [];
    const fmt = (v: number) => formatNumericValue(v, options.precision, options.locale);

    for (let iter = 1; iter <= maxIter; iter++) {
      const fx = Number(fNode.evaluate({ x }));
      const dfx = Number(dfNode.evaluate({ x }));
      if (!Number.isFinite(fx) || !Number.isFinite(dfx)) {
        throw new Error(`Non-finite function or derivative value at iteration ${iter} (x = ${x}).`);
      }
      if (Math.abs(dfx) < 1e-14) {
        return {
          id: crypto.randomUUID(),
          query,
          normalizedQuery: expr,
          domain: 'numerical',
          operation: 'Newton–Raphson Root Finding',
          status: 'error',
          computationType: 'numerical',
          errorMessage: `Zero derivative encountered at x = ${fmt(x)} (iteration ${iter}); method cannot continue.`,
          steps,
          executionTimeMs: performance.now() - start,
          timestamp: Date.now(),
        };
      }
      const nextX = x - fx / dfx;
      if (iter <= 10 || Math.abs(nextX - x) < tol) {
        steps.push({
          title: `Iteration ${iter}`,
          expression: `x = ${fmt(x)}, f(x) = ${fx.toExponential(3)}, x_next = ${fmt(nextX)}`,
        });
      }
      if (Math.abs(nextX - x) < tol && Math.abs(fx) < 1e-8) {
        return {
          id: crypto.randomUUID(),
          query,
          normalizedQuery: expr,
          domain: 'numerical',
          operation: 'Newton–Raphson Root Finding',
          status: 'success',
          computationType: 'numerical',
          approximateResult: `x ≈ ${fmt(nextX)}`,
          numericValue: nextX,
          formula: 'xₙ₊₁ = xₙ - f(xₙ) / f′(xₙ)',
          steps,
          intermediateValues: [
            { label: 'Iterations', value: String(iter) },
            { label: 'Residual |f(x)|', value: Math.abs(Number(fNode.evaluate({ x: nextX }))).toExponential(2) },
            { label: 'Tolerance', value: tol.toExponential(1) },
          ],
          executionTimeMs: performance.now() - start,
          timestamp: Date.now(),
        };
      }
      x = nextX;
    }

    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'numerical',
      operation: 'Newton–Raphson Root Finding',
      status: 'error',
      computationType: 'numerical',
      errorMessage: `Did not converge within ${maxIter} iterations starting from x₀ = ${x0}. Try a closer initial guess or use Bisection.`,
      steps,
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  } catch (err) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'numerical',
      operation: 'Newton–Raphson Root Finding',
      status: 'error',
      computationType: 'numerical',
      errorMessage: err instanceof Error ? err.message : 'Newton–Raphson failed.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }
}

export function runBisection(
  query: string,
  expr: string,
  a0: number,
  b0: number,
  options: ComputationOptions,
  tol = 1e-10,
  maxIter = 80
): ComputationResult {
  const start = performance.now();
  try {
    const norm = normalizeImplicitMultiplication(expr);
    const f = (x: number) => Number(mathEvaluate(norm, { x }));
    let a = a0, b = b0;
    let fa = f(a), fb = f(b);
    if (!Number.isFinite(fa) || !Number.isFinite(fb)) {
      throw new Error('Function is undefined at one or both bracket endpoints.');
    }
    if (fa * fb > 0) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: expr,
        domain: 'numerical',
        operation: 'Bisection Root Finding',
        status: 'error',
        computationType: 'numerical',
        errorMessage: `f(${a}) = ${fa.toExponential(3)} and f(${b}) = ${fb.toExponential(3)} have the same sign; interval does not bracket a sign-changing root.`,
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    const fmt = (v: number) => formatNumericValue(v, options.precision, options.locale);
    const steps: CalculationStep[] = [];

    for (let iter = 1; iter <= maxIter; iter++) {
      const mid = 0.5 * (a + b);
      const fm = f(mid);
      if (iter <= 8) {
        steps.push({ title: `Step ${iter}`, expression: `[${fmt(a)}, ${fmt(b)}], mid = ${fmt(mid)}, f(mid) = ${fm.toExponential(2)}` });
      }
      if (Math.abs(fm) < tol || 0.5 * (b - a) < tol) {
        return {
          id: crypto.randomUUID(),
          query,
          normalizedQuery: expr,
          domain: 'numerical',
          operation: 'Bisection Root Finding',
          status: 'success',
          computationType: 'numerical',
          approximateResult: `x ≈ ${fmt(mid)}`,
          numericValue: mid,
          steps,
          intermediateValues: [
            { label: 'Iterations', value: String(iter) },
            { label: 'Interval width', value: (b - a).toExponential(2) },
            { label: 'Residual |f(x)|', value: Math.abs(fm).toExponential(2) },
          ],
          executionTimeMs: performance.now() - start,
          timestamp: Date.now(),
        };
      }
      if (fa * fm <= 0) {
        b = mid;
        fb = fm;
      } else {
        a = mid;
        fa = fm;
      }
    }

    const mid = 0.5 * (a + b);
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'numerical',
      operation: 'Bisection Root Finding',
      status: 'success',
      computationType: 'numerical',
      approximateResult: `x ≈ ${fmt(mid)}`,
      numericValue: mid,
      steps,
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  } catch (err) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'numerical',
      operation: 'Bisection Root Finding',
      status: 'error',
      computationType: 'numerical',
      errorMessage: err instanceof Error ? err.message : 'Bisection method failed.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }
}
