import { parse as mathParse } from 'mathjs';

export function formatNumericValue(value: number, precision = 10, locale = 'en-US'): string {
  if (!Number.isFinite(value)) {
    if (Number.isNaN(value)) return 'Undefined (NaN)';
    return value > 0 ? '∞' : '-∞';
  }

  if (Math.abs(value) < 1e-15) return '0';

  const abs = Math.abs(value);
  if ((abs >= 1e9 || (abs > 0 && abs < 1e-5))) {
    return value.toExponential(Math.min(precision, 8));
  }

  const rounded = Number(value.toPrecision(Math.min(Math.max(precision, 2), 14)));
  try {
    return new Intl.NumberFormat(locale, {
      maximumSignificantDigits: Math.min(Math.max(precision, 2), 14),
    }).format(rounded);
  } catch {
    return String(rounded);
  }
}

export function formatPlainNumber(value: number, precision = 10): string {
  if (!Number.isFinite(value)) return String(value);
  if (Math.abs(value) < 1e-15) return '0';
  const abs = Math.abs(value);
  if (abs >= 1e9 || (abs > 0 && abs < 1e-5)) {
    return value.toExponential(Math.min(precision, 8));
  }
  return String(Number(value.toPrecision(Math.min(Math.max(precision, 2), 14))));
}

/**
 * Converts a mathematical expression into LaTeX safely using mathjs AST parser.
 */
export function expressionToLatex(expr: string): string {
  try {
    const normalized = expr.replace(/\bln\(/g, 'log(');
    const node = mathParse(normalized);
    return node.toTex({ parenthesis: 'auto', implicit: 'hide' });
  } catch {
    return expr
      .replace(/\*/g, ' \\cdot ')
      .replace(/\bpi\b/g, '\\pi')
      .replace(/\bsqrt\(([^)]+)\)/g, '\\sqrt{$1}');
  }
}

/**
 * Converts a decimal value to an exact reduced fraction string p/q if it closely matches
 * a small-denominator rational number (within 1e-12).
 */
export function toExactFractionIfRational(value: number, maxDenominator = 10000): { p: number; q: number; formatted: string } | null {
  if (!Number.isFinite(value) || Number.isInteger(value)) return null;

  const sign = value < 0 ? -1 : 1;
  const x = Math.abs(value);

  let h1 = 1, h2 = 0;
  let k1 = 0, k2 = 1;
  let b = x;

  for (let i = 0; i < 32; i++) {
    const a = Math.floor(b);
    const h = a * h1 + h2;
    const k = a * k1 + k2;
    if (k > maxDenominator) break;

    h2 = h1;
    h1 = h;
    k2 = k1;
    k1 = k;

    const approx = h1 / k1;
    if (Math.abs(x - approx) < 1e-12) {
      return {
        p: sign * h1,
        q: k1,
        formatted: `${sign * h1}/${k1}`,
      };
    }

    const frac = b - a;
    if (frac < 1e-14) break;
    b = 1 / frac;
  }

  return null;
}
