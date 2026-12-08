import { evaluate as mathEvaluate, parse as mathParse, simplify, rationalize, type MathNode } from 'mathjs';
import type { CalculationStep, ComputationOptions, ComputationResult } from '../../types/computation';
import { expressionToLatex, formatNumericValue, formatPlainNumber, toExactFractionIfRational } from '../formatting/mathFormat';
import { normalizeImplicitMultiplication } from '../validation/inputValidator';

interface PolyMap {
  [degree: number]: number;
}

function addPoly(a: PolyMap, b: PolyMap, sign = 1): PolyMap {
  const res: PolyMap = { ...a };
  for (const [degStr, coeff] of Object.entries(b)) {
    const deg = Number(degStr);
    res[deg] = (res[deg] ?? 0) + sign * coeff;
    if (Math.abs(res[deg]) < 1e-12) delete res[deg];
  }
  return res;
}

function mulPoly(a: PolyMap, b: PolyMap): PolyMap {
  const res: PolyMap = {};
  for (const [d1, c1] of Object.entries(a)) {
    for (const [d2, c2] of Object.entries(b)) {
      const deg = Number(d1) + Number(d2);
      res[deg] = (res[deg] ?? 0) + c1 * c2;
      if (Math.abs(res[deg]) < 1e-12) delete res[deg];
    }
  }
  return res;
}

function powPoly(base: PolyMap, exp: number): PolyMap | null {
  if (!Number.isInteger(exp) || exp < 0 || exp > 12) return null;
  let result: PolyMap = { 0: 1 };
  for (let i = 0; i < exp; i++) {
    result = mulPoly(result, base);
  }
  return result;
}

/**
 * Extracts exact univariate polynomial coefficients from a mathjs AST node.
 * Returns null if the expression is not a polynomial in `variable`.
 */
export function extractPolynomial(expr: string, variable = 'x'): PolyMap | null {
  try {
    const normalized = normalizeImplicitMultiplication(expr);
    const node: MathNode = mathParse(normalized);

    function visit(n: MathNode): PolyMap | null {
      if (n.type === 'ConstantNode') {
        const val = Number((n as unknown as { value: unknown }).value);
        return Number.isFinite(val) ? { 0: val } : null;
      }
      if (n.type === 'SymbolNode') {
        const name = (n as unknown as { name: string }).name;
        if (name === variable) return { 1: 1 };
        if (name === 'pi') return { 0: Math.PI };
        if (name === 'e') return { 0: Math.E };
        return null;
      }
      if (n.type === 'ParenthesisNode') {
        return visit((n as unknown as { content: MathNode }).content);
      }
      if (n.type === 'OperatorNode') {
        const opNode = n as unknown as { op: string; fn: string; args: MathNode[] };
        if (opNode.fn === 'unaryMinus') {
          const inner = visit(opNode.args[0]);
          return inner ? addPoly({}, inner, -1) : null;
        }
        if (opNode.fn === 'unaryPlus') {
          return visit(opNode.args[0]);
        }
        if (opNode.args.length === 2) {
          const left = visit(opNode.args[0]);
          const right = visit(opNode.args[1]);
          if (!left || !right) return null;

          if (opNode.op === '+') return addPoly(left, right, 1);
          if (opNode.op === '-') return addPoly(left, right, -1);
          if (opNode.op === '*') return mulPoly(left, right);
          if (opNode.op === '/') {
            const rightKeys = Object.keys(right);
            if (rightKeys.length === 0) return null;
            if (rightKeys.length === 1 && right[0] !== undefined && Math.abs(right[0]) > 1e-12) {
              const inv = 1 / right[0];
              return mulPoly(left, { 0: inv });
            }
            return null;
          }
          if (opNode.op === '^') {
            const rightKeys = Object.keys(right);
            if (rightKeys.length === 1 && right[0] !== undefined) {
              return powPoly(left, right[0]);
            }
            if (rightKeys.length === 0) return { 0: 1 };
            return null;
          }
        }
      }
      return null;
    }

    return visit(node);
  } catch {
    return null;
  }
}

export function formatPoly(poly: PolyMap, variable = 'x'): string {
  const degrees = Object.keys(poly)
    .map(Number)
    .filter((d) => Math.abs(poly[d]) > 1e-12)
    .sort((a, b) => b - a);

  if (degrees.length === 0) return '0';

  return degrees
    .map((deg, idx) => {
      const c = poly[deg];
      const absC = Math.abs(c);
      const sign = c < 0 ? (idx === 0 ? '-' : ' - ') : idx === 0 ? '' : ' + ';
      const frac = toExactFractionIfRational(absC);
      const coeffStr = frac && !Number.isInteger(absC) ? `(${frac.p}/${frac.q})` : formatPlainNumber(absC, 8);

      if (deg === 0) return `${sign}${coeffStr}`;
      const varPart = deg === 1 ? variable : `${variable}^${deg}`;
      if (Math.abs(absC - 1) < 1e-12) return `${sign}${varPart}`;
      return `${sign}${coeffStr}${varPart}`;
    })
    .join('');
}

function detectVariable(expr: string): string {
  const cleaned = expr.replace(/\b(sin|cos|tan|log|ln|sqrt|exp|pi|e)\b/gi, '');
  const match = cleaned.match(/\b([a-zA-Z])\b/);
  return match ? match[1] : 'x';
}

export function simplifyExpression(query: string, expr: string, options: ComputationOptions): ComputationResult {
  const start = performance.now();
  try {
    const normalized = normalizeImplicitMultiplication(expr);
    const simplified = simplify(normalized);
    const simpStr = simplified.toString();
    const simpLatex = simplified.toTex({ parenthesis: 'auto', implicit: 'hide' });

    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'algebra',
      operation: 'Algebraic Simplification',
      status: 'success',
      computationType: 'symbolic',
      exactResult: simpStr,
      exactLatex: simpLatex,
      steps: [
        { title: 'Parse expression', expression: expr, latex: expressionToLatex(normalized) },
        { title: 'Combine like terms and reduce', expression: simpStr, latex: simpLatex },
      ],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  } catch (err) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'algebra',
      operation: 'Algebraic Simplification',
      status: 'error',
      computationType: 'symbolic',
      errorMessage: err instanceof Error ? err.message : 'Unable to simplify expression.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }
}

export function expandExpression(query: string, expr: string): ComputationResult {
  const start = performance.now();
  const variable = detectVariable(expr);
  const poly = extractPolynomial(expr, variable);

  if (poly) {
    const expanded = formatPoly(poly, variable);
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'algebra',
      operation: 'Polynomial Expansion',
      status: 'success',
      computationType: 'symbolic',
      exactResult: expanded,
      exactLatex: expressionToLatex(expanded),
      steps: [
        { title: 'Original expression', expression: expr, latex: expressionToLatex(normalizeImplicitMultiplication(expr)) },
        { title: 'Distribute products and powers', expression: expanded, latex: expressionToLatex(expanded) },
      ],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  try {
    const rat = rationalize(normalizeImplicitMultiplication(expr));
    const str = rat.toString();
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'algebra',
      operation: 'Symbolic Expansion',
      status: 'success',
      computationType: 'symbolic',
      exactResult: str,
      exactLatex: rat.toTex({ parenthesis: 'auto', implicit: 'hide' }),
      steps: [{ title: 'Expand and collect terms', expression: str }],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  } catch {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'algebra',
      operation: 'Symbolic Expansion',
      status: 'unsupported',
      computationType: 'symbolic',
      errorMessage: 'Expansion is currently supported for univariate polynomials and rational expressions.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }
}

export function factorPolynomial(query: string, expr: string): ComputationResult {
  const start = performance.now();
  const variable = detectVariable(expr);
  const poly = extractPolynomial(expr, variable);

  if (!poly) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'algebra',
      operation: 'Polynomial Factorization',
      status: 'unsupported',
      computationType: 'symbolic',
      errorMessage: 'Factorization supports univariate polynomials with real or rational coefficients.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  const deg = Math.max(0, ...Object.keys(poly).map(Number));
  if (deg === 0) {
    const c = poly[0] ?? 0;
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'algebra',
      operation: 'Polynomial Factorization',
      status: 'success',
      computationType: 'symbolic',
      exactResult: formatPlainNumber(c),
      exactLatex: formatPlainNumber(c),
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  if (deg === 1) {
    const a = poly[1] ?? 0;
    const b = poly[0] ?? 0;
    const res = formatPoly(poly, variable);
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'algebra',
      operation: 'Polynomial Factorization',
      status: 'success',
      computationType: 'symbolic',
      exactResult: Number.isInteger(a) && Number.isInteger(b) && Math.abs(gcdInt(a, b)) > 1
        ? (() => {
            const g = Math.abs(gcdInt(a, b));
            return `${g}(${formatPoly({ 1: a / g, 0: b / g }, variable)})`;
          })()
        : res,
      steps: [{ title: 'Factor out common scalar factor', expression: res }],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Factor out lowest power of x first
  const minDeg = Math.min(...Object.keys(poly).map(Number));
  const working: PolyMap = {};
  for (const [d, c] of Object.entries(poly)) {
    working[Number(d) - minDeg] = c;
  }
  const commonVar = minDeg === 0 ? '' : minDeg === 1 ? variable : `${variable}^${minDeg}`;
  const workingDeg = deg - minDeg;

  const steps: CalculationStep[] = [];
  if (minDeg > 0) {
    steps.push({
      title: `Factor out common ${commonVar}`,
      expression: `${commonVar}(${formatPoly(working, variable)})`,
    });
  }

  if (workingDeg === 2) {
    const a = working[2] ?? 0;
    const b = working[1] ?? 0;
    const c = working[0] ?? 0;
    const disc = b * b - 4 * a * c;

    if (disc >= -1e-12) {
      const sqrtD = Math.sqrt(Math.max(0, disc));
      const r1 = (-b + sqrtD) / (2 * a);
      const r2 = (-b - sqrtD) / (2 * a);

      const f1 = toExactFractionIfRational(r1);
      const f2 = toExactFractionIfRational(r2);

      const factorTerm = (root: number, frac: { p: number; q: number; formatted: string } | null) => {
        if (Math.abs(root) < 1e-12) return variable;
        if (frac) {
          const sign = frac.p > 0 ? '-' : '+';
          const absP = Math.abs(frac.p);
          return frac.q === 1 ? `(${variable} ${sign} ${absP})` : `(${frac.q}${variable} ${sign} ${absP})`;
        }
        const sign = root > 0 ? '-' : '+';
        return `(${variable} ${sign} ${formatPlainNumber(Math.abs(root), 6)})`;
      };

      let leading = a;
      if (f1) leading /= f1.q;
      if (f2) leading /= f2.q;
      const leadStr = Math.abs(leading - 1) < 1e-10 ? '' : Math.abs(leading + 1) < 1e-10 ? '-' : formatPlainNumber(leading, 6);
      const factored = `${leadStr}${commonVar}${factorTerm(r1, f1)}${factorTerm(r2, f2)}`;

      steps.push({
        title: 'Compute discriminant and roots',
        expression: `Δ = ${formatPlainNumber(disc, 8)}, roots: ${formatPlainNumber(r1, 8)}, ${formatPlainNumber(r2, 8)}`,
      });
      steps.push({ title: 'Construct linear factors', expression: factored });

      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: expr,
        domain: 'algebra',
        operation: 'Quadratic Factorization',
        status: 'success',
        computationType: f1 && f2 ? 'symbolic' : 'approximate',
        exactResult: factored,
        exactLatex: expressionToLatex(normalizeImplicitMultiplication(factored)),
        steps,
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'algebra',
      operation: 'Quadratic Factorization',
      status: 'success',
      computationType: 'symbolic',
      exactResult: minDeg > 0 ? `${commonVar}(${formatPoly(working, variable)})` : formatPoly(working, variable),
      explanation: 'The quadratic factor has negative discriminant (Δ < 0) and is irreducible over the real numbers.',
      steps,
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Rational root search for higher degree integer polynomials
  const coeffsInt = Object.entries(working).every(([, v]) => Number.isInteger(v));
  if (coeffsInt && workingDeg >= 3) {
    const a0 = Math.abs(working[0] ?? 0);
    const an = Math.abs(working[workingDeg] ?? 1);
    const pDivs = getDivisors(a0);
    const qDivs = getDivisors(an);
    const roots: number[] = [];
    let current = { ...working };

    for (const p of pDivs) {
      for (const q of qDivs) {
        for (const cand of [p / q, -p / q]) {
          while (evalPoly(current, cand) !== null && Math.abs(evalPoly(current, cand)!) < 1e-10) {
            roots.push(cand);
            current = syntheticDivide(current, cand);
          }
        }
      }
    }

    if (roots.length > 0) {
      const linearFactors = roots
        .map((r) => {
          const fr = toExactFractionIfRational(r);
          if (fr) {
            const sign = fr.p > 0 ? '-' : '+';
            return fr.q === 1 ? `(${variable} ${sign} ${Math.abs(fr.p)})` : `(${fr.q}${variable} ${sign} ${Math.abs(fr.p)})`;
          }
          return `(${variable} - ${formatPlainNumber(r, 6)})`;
        })
        .join('');
      const remDeg = Math.max(0, ...Object.keys(current).map(Number));
      const remStr = remDeg === 0
        ? (Math.abs((current[0] ?? 1) - 1) < 1e-10 ? '' : formatPlainNumber(current[0] ?? 1, 6))
        : `(${formatPoly(current, variable)})`;
      const resultStr = `${remStr}${commonVar}${linearFactors}`;
      steps.push({ title: 'Rational Root Theorem factorization', expression: resultStr });
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: expr,
        domain: 'algebra',
        operation: 'Polynomial Factorization',
        status: 'success',
        computationType: 'symbolic',
        exactResult: resultStr,
        exactLatex: expressionToLatex(normalizeImplicitMultiplication(resultStr)),
        steps,
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
  }

  return {
    id: crypto.randomUUID(),
    query,
    normalizedQuery: expr,
    domain: 'algebra',
    operation: 'Polynomial Factorization',
    status: 'success',
    computationType: 'symbolic',
    exactResult: minDeg > 0 ? `${commonVar}(${formatPoly(working, variable)})` : formatPoly(poly, variable),
    explanation: 'No rational linear factors were found for this higher-degree polynomial.',
    steps,
    executionTimeMs: performance.now() - start,
    timestamp: Date.now(),
  };
}

function gcdInt(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function getDivisors(n: number): number[] {
  const num = Math.abs(Math.round(n));
  if (num === 0) return [1];
  const divs: number[] = [];
  for (let i = 1; i * i <= num; i++) {
    if (num % i === 0) {
      divs.push(i);
      if (i * i !== num) divs.push(num / i);
    }
  }
  return divs;
}

function evalPoly(poly: PolyMap, x: number): number | null {
  let sum = 0;
  for (const [d, c] of Object.entries(poly)) {
    sum += c * Math.pow(x, Number(d));
  }
  return Number.isFinite(sum) ? sum : null;
}

function syntheticDivide(poly: PolyMap, root: number): PolyMap {
  const deg = Math.max(0, ...Object.keys(poly).map(Number));
  const res: PolyMap = {};
  let carry = 0;
  for (let d = deg; d >= 1; d--) {
    const c = (poly[d] ?? 0) + carry;
    if (Math.abs(c) > 1e-12) {
      res[d - 1] = c;
    }
    carry = c * root;
  }
  return res;
}

/**
 * Solves univariate equations (linear, quadratic, rational-root polynomial, or numerical bisection/Newton)
 * and systems of linear equations.
 */
export function solveEquation(query: string, equationText: string, options: ComputationOptions): ComputationResult {
  const start = performance.now();

  // Check if it's a system of equations (contains "and", ";", or multiple "=")
  const eqParts = equationText
    .split(/\band\b|;|,/i)
    .map((p) => p.trim())
    .filter((p) => p.includes('='));

  if (eqParts.length >= 2) {
    return solveLinearSystem(query, eqParts, options, start);
  }

  const sides = equationText.split('=');
  if (sides.length !== 2) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: equationText,
      domain: 'algebra',
      operation: 'Equation Solver',
      status: 'error',
      computationType: 'symbolic',
      errorMessage: 'Equation must contain a single "=" sign (e.g., 2x + 5 = 17).',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  const lhs = sides[0].trim();
  const rhs = sides[1].trim();
  const combinedExpr = `(${lhs}) - (${rhs})`;
  const variable = detectVariable(combinedExpr);
  const poly = extractPolynomial(combinedExpr, variable);

  if (poly) {
    const deg = Object.keys(poly).length === 0 ? 0 : Math.max(...Object.keys(poly).map(Number));

    if (deg === 0) {
      const c = poly[0] ?? 0;
      const isIdentity = Math.abs(c) < 1e-12;
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: equationText,
        domain: 'algebra',
        operation: 'Equation Solver',
        status: 'success',
        computationType: 'exact',
        exactResult: isIdentity ? 'All real numbers (identity)' : 'No solution (contradiction)',
        steps: [
          { title: 'Move all terms to one side', expression: `${formatPlainNumber(c, 8)} = 0` },
        ],
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    if (deg === 1) {
      const a = poly[1] ?? 0;
      const b = poly[0] ?? 0;
      const sol = -b / a;
      const frac = toExactFractionIfRational(sol);
      const exactStr = Number.isInteger(sol) ? `${variable} = ${sol}` : frac ? `${variable} = ${frac.formatted}` : undefined;
      const approxStr = `${variable} = ${formatNumericValue(sol, options.precision, options.locale)}`;

      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: equationText,
        domain: 'algebra',
        operation: 'Linear Equation Solver',
        status: 'success',
        computationType: exactStr ? 'exact' : 'approximate',
        exactResult: exactStr ?? approxStr,
        exactLatex: frac ? `${variable} = \\frac{${frac.p}}{${frac.q}}` : `${variable} = ${formatPlainNumber(sol, options.precision)}`,
        approximateResult: approxStr,
        numericValue: sol,
        formula: 'ax + b = 0  ⇒  x = -b / a',
        steps: [
          { title: 'Standard linear form', expression: `${formatPoly(poly, variable)} = 0` },
          { title: `Isolate ${variable}`, expression: `${formatPlainNumber(a, 8)}${variable} = ${formatPlainNumber(-b, 8)}` },
          { title: 'Divide by coefficient', expression: exactStr ?? approxStr },
        ],
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    if (deg === 2) {
      const a = poly[2] ?? 0;
      const b = poly[1] ?? 0;
      const c = poly[0] ?? 0;
      const disc = b * b - 4 * a * c;
      const steps: CalculationStep[] = [
        { title: 'Write in standard quadratic form', expression: `${formatPoly(poly, variable)} = 0` },
        {
          title: 'Compute discriminant Δ = b² - 4ac',
          expression: `Δ = (${formatPlainNumber(b)})² - 4(${formatPlainNumber(a)})(${formatPlainNumber(c)}) = ${formatPlainNumber(disc, 8)}`,
        },
      ];

      if (disc > 1e-12) {
        const sqrtD = Math.sqrt(disc);
        const r1 = (-b + sqrtD) / (2 * a);
        const r2 = (-b - sqrtD) / (2 * a);
        const f1 = toExactFractionIfRational(r1);
        const f2 = toExactFractionIfRational(r2);
        const r1Str = f1 ? f1.formatted : formatNumericValue(r1, options.precision, options.locale);
        const r2Str = f2 ? f2.formatted : formatNumericValue(r2, options.precision, options.locale);
        steps.push({ title: 'Apply quadratic formula', expression: `${variable}₁ = ${r1Str}, ${variable}₂ = ${r2Str}` });

        // Build parabola plot
        const xs: number[] = [];
        const ys: number[] = [];
        const span = Math.max(4, Math.abs(r1 - r2) * 1.5);
        const mid = (r1 + r2) / 2;
        for (let i = 0; i <= 120; i++) {
          const xv = mid - span + (2 * span * i) / 120;
          xs.push(xv);
          ys.push(a * xv * xv + b * xv + c);
        }

        return {
          id: crypto.randomUUID(),
          query,
          normalizedQuery: equationText,
          domain: 'algebra',
          operation: 'Quadratic Equation Solver',
          status: 'success',
          computationType: f1 && f2 ? 'exact' : 'approximate',
          exactResult: `${variable} = ${r1Str}, ${r2Str}`,
          exactLatex: `${variable} = ${r1Str},\\; ${r2Str}`,
          approximateResult: `${variable} ≈ ${formatNumericValue(r1, options.precision, options.locale)}, ${formatNumericValue(r2, options.precision, options.locale)}`,
          formula: 'x = (-b ± √(b² - 4ac)) / (2a)',
          formulaLatex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
          steps,
          graph: {
            kind: '2d',
            title: `Roots of ${formatPoly(poly, variable)} = 0`,
            xLabel: variable,
            yLabel: 'f(x)',
            traces: [
              { name: formatPoly(poly, variable), x: xs, y: ys, mode: 'lines' },
              { name: 'Real Roots', x: [r1, r2], y: [0, 0], mode: 'markers', color: '#F59E0B' },
            ],
          },
          executionTimeMs: performance.now() - start,
          timestamp: Date.now(),
        };
      }

      if (Math.abs(disc) <= 1e-12) {
        const r = -b / (2 * a);
        const f = toExactFractionIfRational(r);
        const rStr = f ? f.formatted : formatNumericValue(r, options.precision, options.locale);
        steps.push({ title: 'Repeated real root (Δ = 0)', expression: `${variable} = ${rStr}` });
        return {
          id: crypto.randomUUID(),
          query,
          normalizedQuery: equationText,
          domain: 'algebra',
          operation: 'Quadratic Equation Solver',
          status: 'success',
          computationType: f ? 'exact' : 'approximate',
          exactResult: `${variable} = ${rStr} (multiplicity 2)`,
          numericValue: r,
          formula: 'x = -b / (2a)',
          steps,
          executionTimeMs: performance.now() - start,
          timestamp: Date.now(),
        };
      }

      // Complex conjugate roots
      const realPart = -b / (2 * a);
      const imagPart = Math.sqrt(-disc) / (2 * a);
      const realStr = formatNumericValue(realPart, options.precision, options.locale);
      const imagStr = formatNumericValue(Math.abs(imagPart), options.precision, options.locale);
      const resStr = `${variable} = ${realStr} ± ${imagStr}i`;
      steps.push({ title: 'Complex conjugate roots (Δ < 0)', expression: resStr });

      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: equationText,
        domain: 'algebra',
        operation: 'Quadratic Equation Solver (Complex Roots)',
        status: 'success',
        computationType: 'approximate',
        exactResult: resStr,
        exactLatex: `${variable} = ${realStr} \\pm ${imagStr}i`,
        formula: 'x = (-b ± i√(4ac - b²)) / (2a)',
        steps,
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
  }

  // Fallback numerical root finder via scanning + Newton/Bisection on f(x) = lhs - rhs
  try {
    const normExpr = normalizeImplicitMultiplication(combinedExpr);
    const f = (val: number): number => {
      const res = mathEvaluate(normExpr, { [variable]: val });
      return typeof res === 'number' ? res : NaN;
    };

    const roots: number[] = [];
    const scanMin = -50;
    const scanMax = 50;
    const stepSize = 0.25;
    let prevX = scanMin;
    let prevY = f(prevX);

    for (let x = scanMin + stepSize; x <= scanMax; x += stepSize) {
      const y = f(x);
      if (Number.isFinite(y) && Math.abs(y) < 1e-11) {
        if (!roots.some((r) => Math.abs(r - x) < 1e-4)) roots.push(x);
      } else if (Number.isFinite(prevY) && Number.isFinite(y) && prevY * y < 0) {
        // Bisection refine
        let lo = prevX;
        let hi = x;
        let fLo = prevY;
        for (let iter = 0; iter < 60; iter++) {
          const mid = 0.5 * (lo + hi);
          const fMid = f(mid);
          if (!Number.isFinite(fMid)) break;
          if (Math.abs(fMid) < 1e-12 || (hi - lo) < 1e-12) {
            lo = hi = mid;
            break;
          }
          if (fLo * fMid <= 0) {
            hi = mid;
          } else {
            lo = mid;
            fLo = fMid;
          }
        }
        const root = 0.5 * (lo + hi);
        if (!roots.some((r) => Math.abs(r - root) < 1e-4)) {
          roots.push(root);
        }
      }
      prevX = x;
      prevY = y;
    }

    if (roots.length === 0) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: equationText,
        domain: 'algebra',
        operation: 'Numerical Equation Solver',
        status: 'unsupported',
        computationType: 'numerical',
        errorMessage: `No real roots found in [${scanMin}, ${scanMax}] for ${equationText}.`,
        limitations: ['Non-polynomial equations are scanned numerically over [-50, 50].'],
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    const formattedRoots = roots.map((r) => formatNumericValue(r, options.precision, options.locale)).join(', ');
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: equationText,
      domain: 'algebra',
      operation: 'Numerical Equation Solver',
      status: 'success',
      computationType: 'numerical',
      approximateResult: `${variable} ≈ ${formattedRoots}`,
      steps: [
        { title: 'Rewrite as root-finding problem f(x) = 0', expression: `${combinedExpr} = 0` },
        { title: 'Bracket and refine roots via bisection (tolerance 10⁻¹²)', expression: `${variable} ≈ ${formattedRoots}` },
      ],
      limitations: ['Numerical root scan covers [-50, 50] with step 0.25; tangent/even-multiplicity roots without sign change may not be bracketed.'],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  } catch (err) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: equationText,
      domain: 'algebra',
      operation: 'Equation Solver',
      status: 'error',
      computationType: 'symbolic',
      errorMessage: err instanceof Error ? err.message : 'Unable to parse equation.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }
}

function solveLinearSystem(
  query: string,
  equations: string[],
  options: ComputationOptions,
  start: number
): ComputationResult {
  // Identify variables across all equations
  const varSet = new Set<string>();
  const reserved = new Set(['pi', 'e']);
  for (const eq of equations) {
    const matches = eq.match(/[a-zA-Z]+/g) ?? [];
    for (const m of matches) {
      if (!reserved.has(m.toLowerCase())) varSet.add(m);
    }
  }
  const vars = Array.from(varSet).sort();
  if (vars.length === 0 || vars.length !== equations.length) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: equations.join('; '),
      domain: 'algebra',
      operation: 'Linear System Solver',
      status: 'error',
      computationType: 'exact',
      errorMessage: `Expected a square system with equal equations (${equations.length}) and variables (${vars.length}).`,
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  const n = vars.length;
  const A: number[][] = [];
  const b: number[] = [];

  try {
    for (const eq of equations) {
      const [lhs, rhs] = eq.split('=');
      if (!lhs || !rhs) throw new Error(`Invalid equation: ${eq}`);
      const expr = normalizeImplicitMultiplication(`(${lhs}) - (${rhs})`);

      const zeroScope: Record<string, number> = Object.fromEntries(vars.map((v) => [v, 0]));
      const c0 = Number(mathEvaluate(expr, zeroScope));
      const row: number[] = [];
      for (const v of vars) {
        const unitScope = { ...zeroScope, [v]: 1 };
        const val = Number(mathEvaluate(expr, unitScope));
        const coeff = val - c0;
        // Verify linearity at v = 2
        const checkScope = { ...zeroScope, [v]: 2 };
        const val2 = Number(mathEvaluate(expr, checkScope));
        if (Math.abs((val2 - c0) - 2 * coeff) > 1e-8) {
          throw new Error(`Equation "${eq}" appears nonlinear in ${v}.`);
        }
        row.push(coeff);
      }
      A.push(row);
      b.push(-c0);
    }

    // Gaussian elimination with partial pivoting
    const aug = A.map((row, i) => [...row, b[i]]);
    const steps: CalculationStep[] = [
      {
        title: 'Construct augmented matrix [A | b]',
        expression: aug.map((r) => `[${r.map((v) => formatPlainNumber(v, 4)).join(', ')}]`).join(' ; '),
      },
    ];

    for (let col = 0; col < n; col++) {
      let pivotRow = col;
      for (let r = col + 1; r < n; r++) {
        if (Math.abs(aug[r][col]) > Math.abs(aug[pivotRow][col])) pivotRow = r;
      }
      if (Math.abs(aug[pivotRow][col]) < 1e-12) {
        return {
          id: crypto.randomUUID(),
          query,
          normalizedQuery: equations.join('; '),
          domain: 'algebra',
          operation: 'Linear System Solver',
          status: 'error',
          computationType: 'exact',
          errorMessage: 'The linear system is singular (either no solution or infinitely many solutions).',
          steps,
          executionTimeMs: performance.now() - start,
          timestamp: Date.now(),
        };
      }
      if (pivotRow !== col) {
        [aug[col], aug[pivotRow]] = [aug[pivotRow], aug[col]];
      }
      const pivot = aug[col][col];
      for (let j = col; j <= n; j++) aug[col][j] /= pivot;
      for (let r = 0; r < n; r++) {
        if (r !== col && Math.abs(aug[r][col]) > 1e-12) {
          const factor = aug[r][col];
          for (let j = col; j <= n; j++) {
            aug[r][j] -= factor * aug[col][j];
          }
        }
      }
    }

    const sol = aug.map((row) => row[n]);
    const formattedPairs = vars.map((v, idx) => {
      const fr = toExactFractionIfRational(sol[idx]);
      return fr && !Number.isInteger(sol[idx])
        ? `${v} = ${fr.formatted}`
        : `${v} = ${formatNumericValue(sol[idx], options.precision, options.locale)}`;
    });

    steps.push({
      title: 'Reduced Row Echelon Form (RREF)',
      expression: formattedPairs.join(', '),
    });

    const graph =
      n === 2 && vars.includes('x') && vars.includes('y')
        ? (() => {
            const xIdx = vars.indexOf('x');
            const yIdx = vars.indexOf('y');
            const sx = sol[xIdx];
            const sy = sol[yIdx];
            const xs = [sx - 6, sx + 6];
            const traces = equations.map((eq, idx) => {
              const a = A[idx][xIdx];
              const cy = A[idx][yIdx];
              const rhsVal = b[idx];
              if (Math.abs(cy) < 1e-12) {
                const xv = rhsVal / a;
                return { name: eq, x: [xv, xv], y: [sy - 6, sy + 6], mode: 'lines' as const };
              }
              return {
                name: eq,
                x: xs,
                y: xs.map((xv) => (rhsVal - a * xv) / cy),
                mode: 'lines' as const,
              };
            });
            traces.push({
              name: 'Intersection',
              x: [sx],
              y: [sy],
              mode: 'markers' as const,
              color: '#F59E0B',
            } as unknown as typeof traces[number]);
            return {
              kind: '2d' as const,
              title: 'System Intersection',
              xLabel: 'x',
              yLabel: 'y',
              traces,
            };
          })()
        : undefined;

    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: equations.join('; '),
      domain: 'algebra',
      operation: `${n}×${n} Linear System (Gaussian Elimination)`,
      status: 'success',
      computationType: sol.every((v) => Number.isInteger(v) || toExactFractionIfRational(v) !== null) ? 'exact' : 'approximate',
      exactResult: formattedPairs.join(', '),
      exactLatex: formattedPairs.join(',\\; '),
      steps,
      graph,
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  } catch (err) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: equations.join('; '),
      domain: 'algebra',
      operation: 'Linear System Solver',
      status: 'error',
      computationType: 'exact',
      errorMessage: err instanceof Error ? err.message : 'Unable to solve system of equations.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }
}
