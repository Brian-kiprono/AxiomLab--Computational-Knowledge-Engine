import { evaluate as mathEvaluate } from 'mathjs';
import type { AngleUnit, ComputationOptions, ComputationResult } from '../../types/computation';
import { formatNumericValue } from '../formatting/mathFormat';
import { normalizeImplicitMultiplication } from '../validation/inputValidator';

const SPECIAL_DEGREES: Record<number, { sin: string; cos: string; tan: string }> = {
  0: { sin: '0', cos: '1', tan: '0' },
  30: { sin: '1/2', cos: '√3/2', tan: '1/√3' },
  45: { sin: '√2/2', cos: '√2/2', tan: '1' },
  60: { sin: '√3/2', cos: '1/2', tan: '√3' },
  90: { sin: '1', cos: '0', tan: 'Undefined' },
  120: { sin: '√3/2', cos: '-1/2', tan: '-√3' },
  135: { sin: '√2/2', cos: '-√2/2', tan: '-1' },
  150: { sin: '1/2', cos: '-√3/2', tan: '-1/√3' },
  180: { sin: '0', cos: '-1', tan: '0' },
  270: { sin: '-1', cos: '0', tan: 'Undefined' },
  360: { sin: '0', cos: '1', tan: '0' },
};

export function runTrigonometryQuery(
  query: string,
  fnName: string,
  argExpr: string,
  explicitUnit: AngleUnit | null,
  options: ComputationOptions
): ComputationResult {
  const start = performance.now();
  const unit: AngleUnit = explicitUnit ?? options.angleUnit;
  const fn = fnName.toLowerCase();

  try {
    const rawArg = Number(mathEvaluate(normalizeImplicitMultiplication(argExpr)));
    if (!Number.isFinite(rawArg)) throw new Error(`Invalid angle or input "${argExpr}".`);

    const isInverse = ['asin', 'acos', 'atan'].includes(fn);
    const isHyperbolic = ['sinh', 'cosh', 'tanh'].includes(fn);

    if (isInverse) {
      if ((fn === 'asin' || fn === 'acos') && (rawArg < -1 || rawArg > 1)) {
        return {
          id: crypto.randomUUID(),
          query,
          normalizedQuery: query,
          domain: 'trigonometry',
          operation: `Inverse Trigonometric Function (${fn})`,
          status: 'error',
          computationType: 'approximate',
          errorMessage: `${fn}(x) domain requires -1 ≤ x ≤ 1 for real outputs (received ${rawArg}).`,
          executionTimeMs: performance.now() - start,
          timestamp: Date.now(),
        };
      }
      const rad = fn === 'asin' ? Math.asin(rawArg) : fn === 'acos' ? Math.acos(rawArg) : Math.atan(rawArg);
      const deg = (rad * 180) / Math.PI;
      const outVal = unit === 'deg' ? deg : rad;
      const fmt = (v: number) => formatNumericValue(v, options.precision, options.locale);

      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: query,
        domain: 'trigonometry',
        operation: `Inverse Trigonometry (${fn})`,
        status: 'success',
        computationType: 'approximate',
        approximateResult: `${fmt(outVal)} ${unit}`,
        numericValue: outVal,
        units: unit,
        intermediateValues: [
          { label: 'Radians', value: `${fmt(rad)} rad` },
          { label: 'Degrees', value: `${fmt(deg)}°` },
        ],
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    if (isHyperbolic) {
      const val = fn === 'sinh' ? Math.sinh(rawArg) : fn === 'cosh' ? Math.cosh(rawArg) : Math.tanh(rawArg);
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: query,
        domain: 'trigonometry',
        operation: `Hyperbolic Function (${fn})`,
        status: 'success',
        computationType: 'approximate',
        approximateResult: formatNumericValue(val, options.precision, options.locale),
        numericValue: val,
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    const rad = unit === 'deg' ? (rawArg * Math.PI) / 180 : rawArg;
    const deg = unit === 'deg' ? rawArg : (rawArg * 180) / Math.PI;

    let resultVal: number;
    if (fn === 'sin') resultVal = Math.sin(rad);
    else if (fn === 'cos') resultVal = Math.cos(rad);
    else if (fn === 'tan') {
      if (Math.abs(Math.cos(rad)) < 1e-14) {
        return {
          id: crypto.randomUUID(),
          query,
          normalizedQuery: query,
          domain: 'trigonometry',
          operation: 'Trigonometric Evaluation (tan)',
          status: 'error',
          computationType: 'exact',
          errorMessage: `tan(${argExpr} ${unit}) is undefined (asymptote where cos = 0).`,
          executionTimeMs: performance.now() - start,
          timestamp: Date.now(),
        };
      }
      resultVal = Math.tan(rad);
    } else if (fn === 'csc') {
      if (Math.abs(Math.sin(rad)) < 1e-14) throw new Error(`csc(${argExpr} ${unit}) is undefined (sin = 0).`);
      resultVal = 1 / Math.sin(rad);
    } else if (fn === 'sec') {
      if (Math.abs(Math.cos(rad)) < 1e-14) throw new Error(`sec(${argExpr} ${unit}) is undefined (cos = 0).`);
      resultVal = 1 / Math.cos(rad);
    } else if (fn === 'cot') {
      if (Math.abs(Math.sin(rad)) < 1e-14) throw new Error(`cot(${argExpr} ${unit}) is undefined (sin = 0).`);
      resultVal = Math.cos(rad) / Math.sin(rad);
    } else {
      throw new Error(`Unsupported trigonometric function "${fn}".`);
    }

    if (Math.abs(resultVal) < 1e-15) resultVal = 0;
    const normalizedDeg = ((Math.round(deg * 1e6) / 1e6) % 360 + 360) % 360;
    const special = SPECIAL_DEGREES[normalizedDeg];
    const exactForm = special && (fn === 'sin' || fn === 'cos' || fn === 'tan') ? special[fn] : undefined;
    const fmt = (v: number) => formatNumericValue(v, options.precision, options.locale);

    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: query,
      domain: 'trigonometry',
      operation: `Trigonometric Function (${fn})`,
      status: 'success',
      computationType: exactForm ? 'exact' : 'approximate',
      exactResult: exactForm,
      approximateResult: fmt(resultVal),
      numericValue: resultVal,
      steps: [
        { title: 'Angle unit applied', expression: `${argExpr} ${unit} (${fmt(rad)} rad / ${fmt(deg)}°)` },
        { title: `Evaluate ${fn}`, expression: exactForm ? `${exactForm} ≈ ${fmt(resultVal)}` : fmt(resultVal) },
      ],
      assumptions: [`Angle interpreted in ${unit === 'deg' ? 'degrees' : 'radians'}.`],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  } catch (err) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: query,
      domain: 'trigonometry',
      operation: 'Trigonometric Evaluation',
      status: 'error',
      computationType: 'approximate',
      errorMessage: err instanceof Error ? err.message : 'Unable to evaluate trigonometric expression.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }
}
