import Decimal from 'decimal.js';
import { evaluate as mathEvaluate } from 'mathjs';
import type { CalculationStep, ComputationOptions, ComputationResult } from '../../types/computation';
import { expressionToLatex, formatNumericValue, toExactFractionIfRational } from '../formatting/mathFormat';
import { normalizeImplicitMultiplication } from '../validation/inputValidator';

Decimal.set({ precision: 50, rounding: Decimal.ROUND_HALF_UP });

const DEC_PI = new Decimal('3.14159265358979323846264338327950288419716939937510');
const DEC_E = new Decimal('2.71828182845904523536028747135266249775724709369995');

type Token =
  | { type: 'number'; value: string }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'paren'; value: '(' | ')' };

function tokenizeArithmetic(expr: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;
  const s = expr.replace(/\s+/g, '');

  while (i < s.length) {
    const ch = s[i];
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < s.length && /[0-9.]/.test(s[i])) {
        num += s[i++];
      }
      // Handle scientific notation like 1.5e-4 or 2e10
      if (i < s.length && (s[i] === 'e' || s[i] === 'E') && (i + 1 < s.length && (/[0-9+-]/.test(s[i + 1])))) {
        num += s[i++];
        if (s[i] === '+' || s[i] === '-') {
          num += s[i++];
        }
        if (i >= s.length || !/[0-9]/.test(s[i])) return null;
        while (i < s.length && /[0-9]/.test(s[i])) {
          num += s[i++];
        }
      }
      tokens.push({ type: 'number', value: num });
    } else if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < s.length && /[a-zA-Z0-9_]/.test(s[i])) {
        ident += s[i++];
      }
      tokens.push({ type: 'ident', value: ident });
    } else if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i++;
    } else if (['+', '-', '*', '/', '^', '%', '!'].includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
    } else {
      return null;
    }
  }
  return tokens;
}

function factorialDecimal(n: Decimal): Decimal {
  if (!n.isInteger() || n.isNegative()) {
    throw new Error('Factorial is only defined for non-negative integers in exact arithmetic.');
  }
  const intVal = n.toNumber();
  if (intVal > 170) {
    throw new Error('Factorial argument exceeds safe limit (170).');
  }
  let acc = new Decimal(1);
  for (let k = 2; k <= intVal; k++) {
    acc = acc.times(k);
  }
  return acc;
}

/**
 * Recursive-descent parser backed by Decimal.js (50 digits precision)
 * to avoid IEEE-754 floating-point errors like 0.1 + 0.2 = 0.30000000000000004.
 */
export function evaluateHighPrecision(rawExpr: string): Decimal | null {
  const prepared = normalizeImplicitMultiplication(
    rawExpr.replace(/\bmod\b/gi, '%')
  );
  const tokens = tokenizeArithmetic(prepared);
  if (!tokens || tokens.length === 0) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpression(): Decimal {
    let left = parseTerm();
    while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseTerm();
      left = op === '+' ? left.plus(right) : left.minus(right);
    }
    return left;
  }

  function parseTerm(): Decimal {
    let left = parsePower();
    while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/' || peek().value === '%')) {
      const op = consume().value;
      const right = parsePower();
      if (op === '*') {
        left = left.times(right);
      } else if (op === '/') {
        if (right.isZero()) throw new Error('Division by zero is undefined.');
        left = left.dividedBy(right);
      } else {
        if (right.isZero()) throw new Error('Modulo by zero is undefined.');
        left = left.modulo(right);
      }
    }
    return left;
  }

  function parsePower(): Decimal {
    const base = parseUnary();
    if (peek() && peek().type === 'op' && peek().value === '^') {
      consume();
      const exp = parsePower(); // Right-associative
      if (base.isZero() && exp.isNegative()) {
        throw new Error('Zero raised to a negative power is undefined.');
      }
      if (base.isNegative() && !exp.isInteger()) {
        throw new Error('Fractional exponent of a negative real number is complex.');
      }
      return base.pow(exp);
    }
    return base;
  }

  function parseUnary(): Decimal {
    if (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const val = parseUnary();
      return op === '-' ? val.neg() : val;
    }
    return parsePostfix();
  }

  function parsePostfix(): Decimal {
    let val = parsePrimary();
    while (peek() && peek().type === 'op' && peek().value === '!') {
      consume();
      val = factorialDecimal(val);
    }
    return val;
  }

  function parsePrimary(): Decimal {
    const tok = peek();
    if (!tok) throw new Error('Unexpected end of expression.');

    if (tok.type === 'number') {
      consume();
      return new Decimal(tok.value);
    }

    if (tok.type === 'paren' && tok.value === '(') {
      consume();
      const val = parseExpression();
      const close = consume();
      if (!close || close.type !== 'paren' || close.value !== ')') {
        throw new Error('Expected closing parenthesis.');
      }
      return val;
    }

    if (tok.type === 'ident') {
      consume();
      const name = tok.value.toLowerCase();
      if (peek() && peek().type === 'paren' && peek().value === '(') {
        consume();
        const arg = parseExpression();
        const close = consume();
        if (!close || close.type !== 'paren' || close.value !== ')') {
          throw new Error(`Expected closing parenthesis after ${name}(...).`);
        }
        switch (name) {
          case 'sqrt':
            if (arg.isNegative()) throw new Error('Square root of a negative number is complex.');
            return arg.sqrt();
          case 'cbrt':
            return arg.cbrt();
          case 'abs':
            return arg.abs();
          case 'ln':
          case 'log':
            if (arg.lte(0)) throw new Error('Logarithm is undefined for non-positive real numbers.');
            return Decimal.ln(arg);
          case 'log10':
            if (arg.lte(0)) throw new Error('Logarithm is undefined for non-positive real numbers.');
            return Decimal.log10(arg);
          case 'log2':
            if (arg.lte(0)) throw new Error('Logarithm is undefined for non-positive real numbers.');
            return Decimal.log2(arg);
          case 'exp':
            return Decimal.exp(arg);
          case 'floor':
            return arg.floor();
          case 'ceil':
            return arg.ceil();
          case 'round':
            return arg.round();
          default:
            throw new Error(`Unsupported high-precision function: ${name}`);
        }
      }
      if (name === 'pi') return DEC_PI;
      if (name === 'e') return DEC_E;
      if (name === 'tau') return DEC_PI.times(2);
      if (name === 'phi') return new Decimal(1).plus(new Decimal(5).sqrt()).dividedBy(2);
      throw new Error(`Unknown identifier: ${tok.value}`);
    }

    throw new Error(`Unexpected token: ${tok.value}`);
  }

  try {
    const result = parseExpression();
    if (pos !== tokens.length) return null;
    return result;
  } catch (err) {
    if (err instanceof Error && (
      err.message.includes('Division by zero') ||
      err.message.includes('Modulo by zero') ||
      err.message.includes('Zero raised') ||
      err.message.includes('Factorial') ||
      err.message.includes('Logarithm is undefined')
    )) {
      throw err;
    }
    return null;
  }
}

export function formatDecimalClean(d: Decimal, precision: number): string {
  if (!d.isFinite()) return d.toString();
  if (d.isZero()) return '0';

  const abs = d.abs();
  if (abs.gte('1e15') || abs.lt('1e-8')) {
    return d.toExponential(Math.min(precision, 12)).replace(/\.?0+e/, 'e');
  }
  const str = d.toDecimalPlaces(Math.min(Math.max(precision, 6), 24)).toString();
  return str;
}

export function runPercentageQuery(query: string, normalized: string, options: ComputationOptions): ComputationResult | null {
  const start = performance.now();

  // Pattern 1: "25% of 800" or "25 percent of 800" or "find 25 percent from 800"
  const pctOfMatch = normalized.match(
    /(?:what\s+is|calculate|find|compute)?\s*(-?\d+(?:\.\d+)?)\s*(?:%|percent)\s+(?:of|from)\s+(-?\d+(?:\.\d+)?)/i
  );
  if (pctOfMatch) {
    const pct = new Decimal(pctOfMatch[1]);
    const base = new Decimal(pctOfMatch[2]);
    const factor = pct.dividedBy(100);
    const result = factor.times(base);
    const formatted = formatDecimalClean(result, options.precision);
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'arithmetic',
      operation: 'Percentage Calculation',
      status: 'success',
      computationType: 'exact',
      exactResult: formatted,
      exactLatex: `${pct.toString()}\\% \\times ${base.toString()} = ${formatted}`,
      numericValue: result.toNumber(),
      formula: 'Result = (p / 100) × Base',
      formulaLatex: '\\text{Result} = \\frac{p}{100} \\times B',
      substitution: `(${pct.toString()} / 100) × ${base.toString()}`,
      steps: [
        { title: 'Convert percentage to decimal', expression: `${pct.toString()}% = ${factor.toString()}` },
        { title: 'Multiply by base value', expression: `${factor.toString()} × ${base.toString()} = ${formatted}` },
      ],
      relatedQueries: [
        `increase ${base.toString()} by ${pct.toString()}%`,
        `decrease ${base.toString()} by ${pct.toString()}%`,
      ],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Pattern 2: "increase 150 by 20%" / "decrease 150 by 20%"
  const incDecMatch = normalized.match(
    /(increase|decrease)\s+(-?\d+(?:\.\d+)?)\s+by\s+(-?\d+(?:\.\d+)?)\s*(?:%|percent)/i
  );
  if (incDecMatch) {
    const mode = incDecMatch[1].toLowerCase();
    const base = new Decimal(incDecMatch[2]);
    const pct = new Decimal(incDecMatch[3]);
    const delta = base.times(pct).dividedBy(100);
    const result = mode === 'increase' ? base.plus(delta) : base.minus(delta);
    const formatted = formatDecimalClean(result, options.precision);
    const sign = mode === 'increase' ? '+' : '-';

    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'arithmetic',
      operation: mode === 'increase' ? 'Percentage Increase' : 'Percentage Decrease',
      status: 'success',
      computationType: 'exact',
      exactResult: formatted,
      exactLatex: `${base.toString()} ${sign} ${pct.toString()}\\% = ${formatted}`,
      numericValue: result.toNumber(),
      formula: mode === 'increase' ? 'New = Base × (1 + p/100)' : 'New = Base × (1 - p/100)',
      steps: [
        { title: 'Compute percentage delta', expression: `${pct.toString()}% of ${base.toString()} = ${formatDecimalClean(delta, options.precision)}` },
        { title: 'Apply change', expression: `${base.toString()} ${sign} ${formatDecimalClean(delta, options.precision)} = ${formatted}` },
      ],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Pattern 3: "what percent of 80 is 20" or "20 is what percent of 80"
  const whatPctMatch = normalized.match(
    /(?:what\s+(?:%|percent)\s+of\s+(-?\d+(?:\.\d+)?)\s+is\s+(-?\d+(?:\.\d+)?))|(?:(-?\d+(?:\.\d+)?)\s+is\s+what\s+(?:%|percent)\s+of\s+(-?\d+(?:\.\d+)?))/i
  );
  if (whatPctMatch) {
    const whole = new Decimal(whatPctMatch[1] ?? whatPctMatch[4]);
    const part = new Decimal(whatPctMatch[2] ?? whatPctMatch[3]);
    if (whole.isZero()) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'arithmetic',
        operation: 'Percentage Ratio',
        status: 'error',
        computationType: 'exact',
        errorMessage: 'Cannot compute percentage of zero (division by zero).',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    const pct = part.dividedBy(whole).times(100);
    const formatted = formatDecimalClean(pct, options.precision);
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'arithmetic',
      operation: 'Percentage Ratio',
      status: 'success',
      computationType: 'exact',
      exactResult: `${formatted}%`,
      exactLatex: `\\frac{${part.toString()}}{${whole.toString()}} \\times 100\\% = ${formatted}\\%`,
      numericValue: pct.toNumber(),
      units: '%',
      formula: 'Percentage = (Part / Whole) × 100%',
      steps: [
        { title: 'Compute ratio', expression: `${part.toString()} / ${whole.toString()} = ${formatDecimalClean(part.dividedBy(whole), options.precision)}` },
        { title: 'Multiply by 100', expression: `${formatted}%` },
      ],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  return null;
}

export function runRatioQuery(query: string, normalized: string, options: ComputationOptions): ComputationResult | null {
  const start = performance.now();
  const ratioMatch = normalized.match(/^(?:simplify\s+ratio\s+|ratio\s+)?(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)$/i);
  if (!ratioMatch) return null;

  const a = Number(ratioMatch[1]);
  const b = Number(ratioMatch[2]);
  if (b === 0) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'arithmetic',
      operation: 'Ratio Simplification',
      status: 'error',
      computationType: 'exact',
      errorMessage: 'Ratio second term cannot be zero.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  if (Number.isInteger(a) && Number.isInteger(b)) {
    const gcd = (x: number, y: number): number => (y === 0 ? x : gcd(y, x % y));
    const g = gcd(Math.abs(a), Math.abs(b));
    const sa = a / g;
    const sb = b / g;
    const decVal = a / b;
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'arithmetic',
      operation: 'Ratio Simplification',
      status: 'success',
      computationType: 'exact',
      exactResult: `${sa}:${sb}`,
      exactLatex: `${sa}:${sb}`,
      approximateResult: formatNumericValue(decVal, options.precision, options.locale),
      numericValue: decVal,
      steps: [
        { title: 'Compute greatest common divisor', expression: `gcd(${a}, ${b}) = ${g}` },
        { title: 'Divide both terms by GCD', expression: `${a}/${g} : ${b}/${g} = ${sa}:${sb}` },
      ],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  const decVal = a / b;
  const frac = toExactFractionIfRational(decVal);
  return {
    id: crypto.randomUUID(),
    query,
    normalizedQuery: normalized,
    domain: 'arithmetic',
    operation: 'Ratio Evaluation',
    status: 'success',
    computationType: frac ? 'exact' : 'approximate',
    exactResult: frac ? `${frac.p}:${frac.q}` : undefined,
    approximateResult: formatNumericValue(decVal, options.precision, options.locale),
    numericValue: decVal,
    executionTimeMs: performance.now() - start,
    timestamp: Date.now(),
  };
}

export function runArithmetic(query: string, expr: string, options: ComputationOptions): ComputationResult {
  const start = performance.now();

  const pct = runPercentageQuery(query, expr, options);
  if (pct) return pct;

  const ratio = runRatioQuery(query, expr, options);
  if (ratio) return ratio;

  try {
    const dec = evaluateHighPrecision(expr);
    if (dec !== null) {
      const exactStr = formatDecimalClean(dec, Math.max(options.precision, 16));
      const approxNum = dec.toNumber();
      const frac = toExactFractionIfRational(approxNum);
      const isExactDecimal = exactStr.length <= 28 && !/[a-z]/i.test(expr.replace(/\b(mod|sqrt|cbrt|abs|floor|ceil|round)\b/gi, ''));

      const steps: CalculationStep[] = [
        {
          title: 'High-precision evaluation (50-digit Decimal arithmetic)',
          expression: `${expr} = ${exactStr}`,
          latex: `${expressionToLatex(expr)} = ${exactStr}`,
        },
      ];

      if (frac && !dec.isInteger()) {
        steps.push({
          title: 'Equivalent rational fraction',
          expression: frac.formatted,
          latex: `\\frac{${frac.p}}{${frac.q}}`,
        });
      }

      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: expr,
        domain: 'arithmetic',
        operation: 'Arbitrary-Precision Arithmetic',
        status: 'success',
        computationType: isExactDecimal || dec.isInteger() || frac ? 'exact' : 'approximate',
        exactResult: isExactDecimal || dec.isInteger() ? exactStr : frac ? frac.formatted : undefined,
        exactLatex: isExactDecimal || dec.isInteger() ? exactStr : frac ? `\\frac{${frac.p}}{${frac.q}}` : undefined,
        approximateResult: formatNumericValue(approxNum, options.precision, options.locale),
        numericValue: Number.isFinite(approxNum) ? approxNum : undefined,
        steps,
        intermediateValues: frac && !dec.isInteger() ? [{ label: 'Exact fraction', value: frac.formatted }] : undefined,
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    // Fallback to mathjs for complex numbers or advanced functions like gamma, combinations
    const prepared = normalizeImplicitMultiplication(expr.replace(/\bln\(/g, 'log('));
    const evaluated = mathEvaluate(prepared);

    if (typeof evaluated === 'number') {
      if (!Number.isFinite(evaluated)) {
        return {
          id: crypto.randomUUID(),
          query,
          normalizedQuery: expr,
          domain: 'arithmetic',
          operation: 'Arithmetic Evaluation',
          status: 'error',
          computationType: 'approximate',
          errorMessage: 'Expression evaluates to an undefined or infinite quantity.',
          executionTimeMs: performance.now() - start,
          timestamp: Date.now(),
        };
      }
      const frac = toExactFractionIfRational(evaluated);
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: expr,
        domain: 'arithmetic',
        operation: 'Arithmetic Evaluation',
        status: 'success',
        computationType: Number.isInteger(evaluated) || frac ? 'exact' : 'approximate',
        exactResult: Number.isInteger(evaluated) ? String(evaluated) : frac?.formatted,
        approximateResult: formatNumericValue(evaluated, options.precision, options.locale),
        numericValue: evaluated,
        steps: [{ title: 'Evaluate expression', expression: `${expr} = ${formatNumericValue(evaluated, options.precision, options.locale)}` }],
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    if (evaluated && typeof evaluated === 'object' && 're' in evaluated && 'im' in evaluated) {
      const re = Number((evaluated as { re: number }).re);
      const im = Number((evaluated as { im: number }).im);
      const reStr = formatNumericValue(re, options.precision, options.locale);
      const imAbsStr = formatNumericValue(Math.abs(im), options.precision, options.locale);
      const sign = im >= 0 ? '+' : '-';
      const complexStr = Math.abs(im) < 1e-14 ? reStr : Math.abs(re) < 1e-14 ? `${im < 0 ? '-' : ''}${imAbsStr}i` : `${reStr} ${sign} ${imAbsStr}i`;

      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: expr,
        domain: 'arithmetic',
        operation: 'Complex Number Arithmetic',
        status: 'success',
        computationType: 'approximate',
        exactResult: complexStr,
        exactLatex: complexStr,
        steps: [
          { title: 'Real part Re(z)', expression: reStr },
          { title: 'Imaginary part Im(z)', expression: `${im < 0 ? '-' : ''}${imAbsStr}i` },
        ],
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'arithmetic',
      operation: 'Expression Evaluation',
      status: 'error',
      computationType: 'approximate',
      errorMessage: 'Could not evaluate expression to a scalar or complex value.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  } catch (err) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: expr,
      domain: 'arithmetic',
      operation: 'Arithmetic Evaluation',
      status: 'error',
      computationType: 'exact',
      errorMessage: err instanceof Error ? err.message : 'Failed to evaluate expression.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }
}
