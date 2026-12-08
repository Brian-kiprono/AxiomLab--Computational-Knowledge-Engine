import { derivative, evaluate as mathEvaluate, parse as mathParse, simplify } from 'mathjs';
import type { CalculationStep, ComputationOptions, ComputationResult } from '../../types/computation';
import { expressionToLatex, formatNumericValue } from '../formatting/mathFormat';
import { normalizeImplicitMultiplication } from '../validation/inputValidator';
import { extractPolynomial, formatPoly } from '../algebra/algebraEngine';

/**
 * Computes symbolic first, higher-order, or partial derivatives using mathjs AST differentiation.
 */
export function runDerivative(
  query: string,
  expr: string,
  variable = 'x',
  order = 1,
  options: ComputationOptions
): ComputationResult {
  const start = performance.now();
  try {
    const normalized = normalizeImplicitMultiplication(expr.replace(/\bln\(/g, 'log('));
    let current = mathParse(normalized);
    const steps: CalculationStep[] = [
      {
        title: 'Input function',
        expression: `f(${variable}) = ${expr}`,
        latex: `f(${variable}) = ${current.toTex({ parenthesis: 'auto', implicit: 'hide' })}`,
      },
    ];

    for (let k = 1; k <= Math.min(order, 5); k++) {
      current = simplify(derivative(current, variable));
      steps.push({
        title: k === 1 ? `Differentiate with respect to ${variable}` : `Order-${k} derivative`,
        expression: current.toString(),
        latex: `\\frac{d${k > 1 ? `^${k}` : ''}}{d${variable}${k > 1 ? `^${k}` : ''}} = ${current.toTex({ parenthesis: 'auto', implicit: 'hide' })}`,
      });
    }

    const resultStr = current.toString();
    const resultLatex = current.toTex({ parenthesis: 'auto', implicit: 'hide' });

    // Generate comparison graph of f(x) and f'(x)
    const xs: number[] = [];
    const ysOrig: Array<number | null> = [];
    const ysDeriv: Array<number | null> = [];
    for (let i = 0; i <= 200; i++) {
      const xv = -6 + (12 * i) / 200;
      xs.push(xv);
      try {
        const y0 = Number(mathEvaluate(normalized, { [variable]: xv }));
        ysOrig.push(Number.isFinite(y0) && Math.abs(y0) < 1e4 ? y0 : null);
      } catch {
        ysOrig.push(null);
      }
      try {
        const y1 = Number(current.evaluate({ [variable]: xv }));
        ysDeriv.push(Number.isFinite(y1) && Math.abs(y1) < 1e4 ? y1 : null);
      } catch {
        ysDeriv.push(null);
      }
    }

    // Critical points for low-degree derivatives
    const intermediateValues = [];
    const derivPoly = extractPolynomial(resultStr, variable);
    if (derivPoly) {
      const deg = Math.max(0, ...Object.keys(derivPoly).map(Number));
      if (deg === 1) {
        const crit = -(derivPoly[0] ?? 0) / (derivPoly[1] ?? 1);
        intermediateValues.push({
          label: `Critical point (${resultStr} = 0)`,
          value: `${variable} = ${formatNumericValue(crit, options.precision, options.locale)}`,
        });
      } else if (deg === 2) {
        const a = derivPoly[2] ?? 0;
        const b = derivPoly[1] ?? 0;
        const c = derivPoly[0] ?? 0;
        const disc = b * b - 4 * a * c;
        if (disc >= 0) {
          const r1 = (-b + Math.sqrt(disc)) / (2 * a);
          const r2 = (-b - Math.sqrt(disc)) / (2 * a);
          intermediateValues.push({
            label: `Real critical points`,
            value: `${variable} = ${formatNumericValue(r1, options.precision, options.locale)}, ${formatNumericValue(r2, options.precision, options.locale)}`,
          });
        }
      }
    }

    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'calculus',
      operation: order === 1 ? `Symbolic Derivative (d/d${variable})` : `Order-${order} Derivative`,
      status: 'success',
      computationType: 'symbolic',
      exactResult: resultStr,
      exactLatex: resultLatex,
      steps,
      intermediateValues: intermediateValues.length > 0 ? intermediateValues : undefined,
      graph: {
        kind: '2d',
        title: `f(${variable}) and Derivative`,
        xLabel: variable,
        yLabel: 'y',
        traces: [
          { name: `f(${variable})`, x: xs, y: ysOrig, mode: 'lines' },
          { name: order === 1 ? `f'(${variable})` : `f^(${order})(${variable})`, x: xs, y: ysDeriv, mode: 'lines', dash: 'dash' },
        ],
      },
      relatedQueries: [
        `integrate ${expr}`,
        `plot ${expr} and ${resultStr}`,
      ],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  } catch (err) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'calculus',
      operation: 'Symbolic Differentiation',
      status: 'error',
      computationType: 'symbolic',
      errorMessage: err instanceof Error ? err.message : 'Unable to differentiate expression.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }
}

/**
 * Symbolic elementary antiderivative engine covering polynomials, trig, exponentials,
 * 1/x, and linear u-substitutions ax + b. Never fabricates antiderivatives for unsupported forms.
 */
function symbolicAntiderivative(expr: string, variable: string): { result: string; latex: string; rule: string } | null {
  const norm = normalizeImplicitMultiplication(expr.replace(/\s+/g, ''));

  // 1. Check if it's a polynomial in variable
  const poly = extractPolynomial(norm, variable);
  if (poly) {
    const integrated: Record<number, number> = {};
    for (const [dStr, c] of Object.entries(poly)) {
      const d = Number(dStr);
      integrated[d + 1] = c / (d + 1);
    }
    const res = formatPoly(integrated, variable);
    return {
      result: res,
      latex: expressionToLatex(normalizeImplicitMultiplication(res)),
      rule: 'Power rule: ∫ xⁿ dx = xⁿ⁺¹ / (n + 1)',
    };
  }

  // 2. Try linear splitting over top-level + and -
  const terms = splitTopLevelSum(norm);
  if (terms.length > 1) {
    const parts: Array<{ res: string; latex: string; sign: string }> = [];
    for (const term of terms) {
      const sub = symbolicAntiderivative(term.expr, variable);
      if (!sub) return null;
      parts.push({ res: sub.result, latex: sub.latex, sign: term.sign });
    }
    const combined = parts
      .map((p, idx) => (idx === 0 ? (p.sign === '-' ? `-(${p.res})` : p.res) : ` ${p.sign} ${p.res}`))
      .join('');
    const combinedLatex = parts
      .map((p, idx) => (idx === 0 ? (p.sign === '-' ? `-${p.latex}` : p.latex) : ` ${p.sign} ${p.latex}`))
      .join('');
    return {
      result: combined,
      latex: combinedLatex,
      rule: 'Linearity of integration: ∫(f ± g) dx = ∫f dx ± ∫g dx',
    };
  }

  // Strip constant scalar multiplier k * g(x) or g(x) * k
  const scalarMatch = norm.match(/^(-?\d+(?:\.\d+)?)\*(.+)$/);
  if (scalarMatch) {
    const k = Number(scalarMatch[1]);
    const inner = symbolicAntiderivative(scalarMatch[2], variable);
    if (inner) {
      const res = k === 1 ? inner.result : k === -1 ? `-(${inner.result})` : `${k}*(${inner.result})`;
      return { result: res, latex: `${k === 1 ? '' : k === -1 ? '-' : k}${inner.latex}`, rule: inner.rule };
    }
  }

  // Elementary single-term forms with optional inner linear u = a*x + b
  const matchLinearArg = (inner: string): { a: number; b: number } | null => {
    const p = extractPolynomial(inner, variable);
    if (!p) return null;
    const deg = Math.max(0, ...Object.keys(p).map(Number));
    if (deg !== 1) return null;
    return { a: p[1] ?? 0, b: p[0] ?? 0 };
  };

  // sin(ax+b)
  const sinM = norm.match(/^sin\((.+)\)$/);
  if (sinM) {
    const lin = matchLinearArg(sinM[1]);
    if (lin) {
      const coeff = lin.a === 1 ? '-' : lin.a === -1 ? '' : `(-1/${lin.a})*`;
      return {
        result: `${coeff}cos(${sinM[1]})`,
        latex: `${lin.a === 1 ? '-' : lin.a === -1 ? '' : `-\\frac{1}{${lin.a}}`}\\cos(${expressionToLatex(sinM[1])})`,
        rule: '∫ sin(u) du = -cos(u)',
      };
    }
  }

  // cos(ax+b)
  const cosM = norm.match(/^cos\((.+)\)$/);
  if (cosM) {
    const lin = matchLinearArg(cosM[1]);
    if (lin) {
      const coeff = lin.a === 1 ? '' : `(${1 / lin.a})*`;
      return {
        result: `${coeff}sin(${cosM[1]})`,
        latex: `${lin.a === 1 ? '' : `\\frac{1}{${lin.a}}`}\\sin(${expressionToLatex(cosM[1])})`,
        rule: '∫ cos(u) du = sin(u)',
      };
    }
  }

  // exp(ax+b) or e^(ax+b)
  const expM = norm.match(/^(?:exp|e\^)\((.+)\)$/) ?? (norm === `e^${variable}` ? [norm, variable] : null);
  if (expM) {
    const lin = matchLinearArg(expM[1]);
    if (lin) {
      const coeff = lin.a === 1 ? '' : `(1/${lin.a})*`;
      return {
        result: `${coeff}exp(${expM[1]})`,
        latex: `${lin.a === 1 ? '' : `\\frac{1}{${lin.a}}`}e^{${expressionToLatex(expM[1])}}`,
        rule: '∫ eᵘ du = eᵘ',
      };
    }
  }

  // 1/x
  if (norm === `1/${variable}`) {
    return {
      result: `ln(abs(${variable}))`,
      latex: `\\ln|${variable}|`,
      rule: '∫ (1/x) dx = ln|x|',
    };
  }

  // sec(x)^2
  if (norm === `sec(${variable})^2` || norm === `1/cos(${variable})^2`) {
    return {
      result: `tan(${variable})`,
      latex: `\\tan(${variable})`,
      rule: '∫ sec²(x) dx = tan(x)',
    };
  }

  return null;
}

function splitTopLevelSum(expr: string): Array<{ sign: '+' | '-'; expr: string }> {
  const result: Array<{ sign: '+' | '-'; expr: string }> = [];
  let depth = 0;
  let startIdx = 0;
  let currentSign: '+' | '-' = '+';

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if (depth === 0 && (ch === '+' || ch === '-') && i > 0) {
      const prev = expr[i - 1];
      if (prev === '^' || prev === '*' || prev === '/' || prev === 'e' || prev === 'E') continue;
      result.push({ sign: currentSign, expr: expr.slice(startIdx, i) });
      currentSign = ch;
      startIdx = i + 1;
    }
  }
  result.push({ sign: currentSign, expr: expr.slice(startIdx) });
  return result;
}

/**
 * Adaptive Simpson's quadrature with error estimation.
 */
export function adaptiveSimpson(
  f: (x: number) => number,
  a: number,
  b: number,
  tol = 1e-10,
  maxDepth = 16
): { value: number; errorEstimate: number; evaluations: number } {
  let evals = 0;
  const evalFn = (x: number) => {
    evals++;
    return f(x);
  };

  function simpson(fa: number, fm: number, fb: number, lo: number, hi: number): number {
    return ((hi - lo) / 6) * (fa + 4 * fm + fb);
  }

  function recurse(
    lo: number,
    hi: number,
    fa: number,
    fm: number,
    fb: number,
    whole: number,
    eps: number,
    depth: number
  ): { val: number; err: number } {
    const mid = 0.5 * (lo + hi);
    const leftMid = 0.5 * (lo + mid);
    const rightMid = 0.5 * (mid + hi);
    const fLm = evalFn(leftMid);
    const fRm = evalFn(rightMid);
    if (!Number.isFinite(fLm) || !Number.isFinite(fRm)) {
      throw new Error('Integrand is non-finite or singular inside the integration interval.');
    }
    const left = simpson(fa, fLm, fm, lo, mid);
    const right = simpson(fm, fRm, fb, mid, hi);
    const delta = left + right - whole;

    if (depth <= 0 || Math.abs(delta) <= 15 * eps) {
      return { val: left + right + delta / 15, err: Math.abs(delta) / 15 };
    }
    const lRes = recurse(lo, mid, fa, fLm, fm, left, eps / 2, depth - 1);
    const rRes = recurse(mid, hi, fm, fRm, fb, right, eps / 2, depth - 1);
    return { val: lRes.val + rRes.val, err: lRes.err + rRes.err };
  }

  const fa = evalFn(a);
  const mid = 0.5 * (a + b);
  const fm = evalFn(mid);
  const fb = evalFn(b);
  if (!Number.isFinite(fa) || !Number.isFinite(fm) || !Number.isFinite(fb)) {
    throw new Error('Integrand is undefined at an endpoint or midpoint.');
  }
  const whole = simpson(fa, fm, fb, a, b);
  const res = recurse(a, b, fa, fm, fb, whole, tol, maxDepth);
  return { value: res.val, errorEstimate: res.err, evaluations: evals };
}

export function runIntegral(
  query: string,
  expr: string,
  variable = 'x',
  bounds: { aExpr: string; bExpr: string } | null,
  options: ComputationOptions
): ComputationResult {
  const start = performance.now();
  const normalized = normalizeImplicitMultiplication(expr.replace(/\bln\(/g, 'log('));
  const symbolic = symbolicAntiderivative(expr, variable);

  if (!bounds) {
    if (!symbolic) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: expr,
        domain: 'calculus',
        operation: 'Indefinite Integral',
        status: 'unsupported',
        computationType: 'symbolic',
        errorMessage: `No closed-form elementary antiderivative could be determined for "${expr}" in the local symbolic integrator.`,
        limitations: [
          'The local symbolic integrator supports polynomials, linear combinations, sin(ax+b), cos(ax+b), exp(ax+b), 1/x, and sec²(x).',
          'For non-elementary or general integrands, specify definite bounds (e.g., "from 0 to 1") to use adaptive Simpson numerical quadrature.',
        ],
        relatedQueries: [`integrate ${expr} from 0 to 1`, `derivative of ${expr}`],
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'calculus',
      operation: 'Symbolic Indefinite Integral',
      status: 'success',
      computationType: 'symbolic',
      exactResult: `${symbolic.result} + C`,
      exactLatex: `\\int (${expressionToLatex(normalized)})\\,d${variable} = ${symbolic.latex} + C`,
      steps: [
        { title: 'Apply integration rule', expression: symbolic.rule },
        { title: 'Add constant of integration C', expression: `${symbolic.result} + C` },
      ],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Definite integral
  try {
    const a = Number(mathEvaluate(normalizeImplicitMultiplication(bounds.aExpr)));
    const b = Number(mathEvaluate(normalizeImplicitMultiplication(bounds.bExpr)));
    if (!Number.isFinite(a) || !Number.isFinite(b)) {
      throw new Error('Integration bounds must evaluate to finite real numbers.');
    }

    const f = (x: number): number => Number(mathEvaluate(normalized, { [variable]: x }));
    const quad = adaptiveSimpson(f, a, b, 1e-10);
    const numFormatted = formatNumericValue(quad.value, options.precision, options.locale);

    const steps: CalculationStep[] = [];
    let exactStr: string | undefined;

    if (symbolic) {
      const antiNorm = normalizeImplicitMultiplication(symbolic.result.replace(/\bln\(/g, 'log('));
      try {
        const Fa = Number(mathEvaluate(antiNorm, { [variable]: a }));
        const Fb = Number(mathEvaluate(antiNorm, { [variable]: b }));
        if (Number.isFinite(Fa) && Number.isFinite(Fb)) {
          const exactVal = Fb - Fa;
          exactStr = formatNumericValue(exactVal, options.precision, options.locale);
          steps.push({ title: 'Find antiderivative F(x)', expression: `F(${variable}) = ${symbolic.result}`, latex: `F(${variable}) = ${symbolic.latex}` });
          steps.push({ title: 'Evaluate F(b) - F(a)', expression: `F(${bounds.bExpr}) - F(${bounds.aExpr}) = ${exactStr}` });
        }
      } catch {
        // Ignore if antiderivative hits domain edge at endpoint
      }
    }

    steps.push({
      title: 'Verify with Adaptive Simpson Quadrature',
      expression: `≈ ${numFormatted} (estimated error ≤ ${quad.errorEstimate.toExponential(2)}, ${quad.evaluations} function evaluations)`,
    });

    // Plot shaded area under curve
    const xs: number[] = [];
    const ys: Array<number | null> = [];
    const pad = Math.max(1, Math.abs(b - a) * 0.25);
    const lo = Math.min(a, b) - pad;
    const hi = Math.max(a, b) + pad;
    const fillXs: number[] = [];
    const fillYs: Array<number | null> = [];

    for (let i = 0; i <= 160; i++) {
      const xv = lo + ((hi - lo) * i) / 160;
      xs.push(xv);
      try {
        const yv = f(xv);
        ys.push(Number.isFinite(yv) ? yv : null);
        if (xv >= Math.min(a, b) && xv <= Math.max(a, b)) {
          fillXs.push(xv);
          fillYs.push(Number.isFinite(yv) ? yv : null);
        }
      } catch {
        ys.push(null);
      }
    }

    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'calculus',
      operation: 'Definite Integral',
      status: 'success',
      computationType: exactStr ? 'exact' : 'numerical',
      exactResult: exactStr,
      approximateResult: numFormatted,
      numericValue: quad.value,
      exactLatex: `\\int_{${bounds.aExpr}}^{${bounds.bExpr}} (${expressionToLatex(normalized)})\\,d${variable} \\approx ${numFormatted}`,
      steps,
      intermediateValues: [
        { label: 'Lower bound', value: bounds.aExpr },
        { label: 'Upper bound', value: bounds.bExpr },
        { label: 'Quadrature error bound', value: quad.errorEstimate.toExponential(2) },
      ],
      graph: {
        kind: '2d',
        title: `Definite Integral of ${expr} on [${bounds.aExpr}, ${bounds.bExpr}]`,
        xLabel: variable,
        yLabel: 'f(x)',
        traces: [
          { name: `f(${variable})`, x: xs, y: ys, mode: 'lines' },
          { name: 'Integrated Area', x: fillXs, y: fillYs, mode: 'lines', fill: 'tozeroy' },
        ],
      },
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  } catch (err) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'calculus',
      operation: 'Definite Integral',
      status: 'error',
      computationType: 'numerical',
      errorMessage: err instanceof Error ? err.message : 'Unable to compute definite integral.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }
}

export function runLimit(
  query: string,
  expr: string,
  variable: string,
  targetStr: string,
  options: ComputationOptions
): ComputationResult {
  const start = performance.now();
  const normalized = normalizeImplicitMultiplication(expr.replace(/\bln\(/g, 'log('));
  const isPosInf = /^(?:\+?inf(?:inity)?)$/i.test(targetStr);
  const isNegInf = /^-\s*inf(?:inity)?$/i.test(targetStr);

  try {
    const f = (x: number): number => Number(mathEvaluate(normalized, { [variable]: x }));

    if (isPosInf || isNegInf) {
      const sign = isPosInf ? 1 : -1;
      const samples = [1e2, 1e3, 1e4, 1e5, 1e6].map((m) => ({ x: sign * m, y: f(sign * m) }));
      const last = samples[samples.length - 1].y;
      const prev = samples[samples.length - 2].y;

      if (!Number.isFinite(last) || Math.abs(last) > 1e12) {
        const divergesSign = last > 0 ? '+∞' : '-∞';
        return {
          id: crypto.randomUUID(),
          query,
          normalizedQuery: expr,
          domain: 'calculus',
          operation: 'Limit Evaluation',
          status: 'success',
          computationType: 'numerical',
          approximateResult: divergesSign,
          steps: samples.map((s) => ({ title: `f(${s.x})`, expression: formatNumericValue(s.y, 6, options.locale) })),
          limitations: ['Evaluated via asymptotic numerical probing up to ±10⁶.'],
          executionTimeMs: performance.now() - start,
          timestamp: Date.now(),
        };
      }

      if (Math.abs(last - prev) < 1e-4) {
        const formatted = formatNumericValue(last, options.precision, options.locale);
        return {
          id: crypto.randomUUID(),
          query,
          normalizedQuery: expr,
          domain: 'calculus',
          operation: 'Limit at Infinity',
          status: 'success',
          computationType: 'numerical',
          approximateResult: formatted,
          numericValue: last,
          exactLatex: `\\lim_{${variable} \\to ${isPosInf ? '\\infty' : '-\\infty'}} (${expressionToLatex(normalized)}) \\approx ${formatted}`,
          steps: samples.map((s) => ({ title: `${variable} = ${s.x}`, expression: formatNumericValue(s.y, 8, options.locale) })),
          limitations: ['Evaluated via numerical asymptotic convergence sequence.'],
          executionTimeMs: performance.now() - start,
          timestamp: Date.now(),
        };
      }

      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: expr,
        domain: 'calculus',
        operation: 'Limit at Infinity',
        status: 'error',
        computationType: 'numerical',
        errorMessage: 'Limit appears oscillatory or non-convergent as x approaches infinity.',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    const a = Number(mathEvaluate(normalizeImplicitMultiplication(targetStr)));
    if (!Number.isFinite(a)) throw new Error(`Invalid limit target "${targetStr}".`);

    // Direct substitution check
    let direct: number | null = null;
    try {
      const d = f(a);
      if (Number.isFinite(d)) direct = d;
    } catch {
      direct = null;
    }

    const deltas = [1e-2, 1e-4, 1e-6, 1e-8];
    const leftVals = deltas.map((d) => f(a - d));
    const rightVals = deltas.map((d) => f(a + d));
    const lLim = leftVals[leftVals.length - 1];
    const rLim = rightVals[rightVals.length - 1];

    if (Number.isFinite(lLim) && Number.isFinite(rLim) && Math.abs(lLim - rLim) < 1e-5) {
      const avg = 0.5 * (lLim + rLim);
      const val = direct !== null && Math.abs(direct - avg) < 1e-5 ? direct : avg;
      const formatted = formatNumericValue(val, options.precision, options.locale);
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: expr,
        domain: 'calculus',
        operation: 'Limit Evaluation',
        status: 'success',
        computationType: direct !== null ? 'exact' : 'numerical',
        exactResult: direct !== null ? formatted : undefined,
        approximateResult: formatted,
        numericValue: val,
        exactLatex: `\\lim_{${variable} \\to ${targetStr}} (${expressionToLatex(normalized)}) = ${formatted}`,
        steps: [
          { title: `Left-hand approach (${variable} → ${targetStr}⁻)`, expression: formatNumericValue(lLim, 8, options.locale) },
          { title: `Right-hand approach (${variable} → ${targetStr}⁺)`, expression: formatNumericValue(rLim, 8, options.locale) },
        ],
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'calculus',
      operation: 'Limit Evaluation',
      status: 'error',
      computationType: 'numerical',
      errorMessage: `Limit does not exist (left-hand ≈ ${formatNumericValue(lLim, 5, options.locale)}, right-hand ≈ ${formatNumericValue(rLim, 5, options.locale)}).`,
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  } catch (err) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'calculus',
      operation: 'Limit Evaluation',
      status: 'error',
      computationType: 'numerical',
      errorMessage: err instanceof Error ? err.message : 'Unable to evaluate limit.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }
}
