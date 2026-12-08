import type { ComputationOptions, ComputationResult } from '../../types/computation';
import { ELEMENT_BY_SYMBOL, IUPAC_SOURCE } from '../constants/scientificConstants';
import { formatNumericValue } from '../formatting/mathFormat';

/**
 * Parses a chemical formula (supporting parentheses and hydrates like CuSO4·5H2O)
 * into a map of element symbols -> stoichiometric atom counts.
 */
export function parseChemicalFormula(formula: string): Record<string, number> {
  const cleaned = formula.trim().replace(/\s+/g, '');
  if (!cleaned) throw new Error('Chemical formula cannot be empty.');

  const parts = cleaned.split(/[·.*]/);
  const total: Record<string, number> = {};

  for (const part of parts) {
    if (!part) throw new Error(`Invalid separator in formula "${formula}".`);
    const leadingMultMatch = part.match(/^(\d+)(.+)$/);
    const partMult = leadingMultMatch ? Number(leadingMultMatch[1]) : 1;
    const expr = leadingMultMatch ? leadingMultMatch[2] : part;

    const counts = parseSegment(expr);
    for (const [el, count] of Object.entries(counts)) {
      total[el] = (total[el] ?? 0) + count * partMult;
    }
  }

  return total;
}

function parseSegment(expr: string): Record<string, number> {
  const stack: Array<Record<string, number>> = [{}];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];
    if (ch === '(' || ch === '[') {
      stack.push({});
      i++;
    } else if (ch === ')' || ch === ']') {
      if (stack.length < 2) throw new Error('Unmatched closing bracket in chemical formula.');
      i++;
      let numStr = '';
      while (i < expr.length && /\d/.test(expr[i])) numStr += expr[i++];
      const mult = numStr ? Number(numStr) : 1;
      const top = stack.pop()!;
      const parent = stack[stack.length - 1];
      for (const [el, c] of Object.entries(top)) {
        parent[el] = (parent[el] ?? 0) + c * mult;
      }
    } else if (/[A-Z]/.test(ch)) {
      let sym = ch;
      i++;
      if (i < expr.length && /[a-z]/.test(expr[i])) {
        sym += expr[i++];
      }
      if (!ELEMENT_BY_SYMBOL[sym]) {
        throw new Error(`Unknown chemical element symbol "${sym}".`);
      }
      let numStr = '';
      while (i < expr.length && /\d/.test(expr[i])) numStr += expr[i++];
      const count = numStr ? Number(numStr) : 1;
      const current = stack[stack.length - 1];
      current[sym] = (current[sym] ?? 0) + count;
    } else {
      throw new Error(`Unexpected character "${ch}" in chemical formula "${expr}".`);
    }
  }

  if (stack.length !== 1) throw new Error('Unclosed parenthesis in chemical formula.');
  return stack[0];
}

export function runMolarMass(query: string, formula: string, options: ComputationOptions): ComputationResult {
  const start = performance.now();
  try {
    const counts = parseChemicalFormula(formula);
    let totalMass = 0;
    const breakdown: Array<{ symbol: string; name: string; count: number; atomicMass: number; subtotal: number }> = [];

    for (const [sym, count] of Object.entries(counts)) {
      const el = ELEMENT_BY_SYMBOL[sym];
      const sub = el.atomicMass * count;
      totalMass += sub;
      breakdown.push({ symbol: sym, name: el.name, count, atomicMass: el.atomicMass, subtotal: sub });
    }

    const fmt = (v: number) => formatNumericValue(v, options.precision, options.locale);
    const massStr = fmt(totalMass);

    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: formula,
      domain: 'chemistry',
      operation: `Molar Mass of ${formula}`,
      status: 'success',
      computationType: 'exact',
      exactResult: `${massStr} g/mol`,
      numericValue: totalMass,
      units: 'g/mol',
      steps: breakdown.map((b) => ({
        title: `${b.name} (${b.symbol}) × ${b.count}`,
        expression: `${b.count} × ${b.atomicMass} = ${fmt(b.subtotal)} g/mol (${((b.subtotal / totalMass) * 100).toFixed(2)}%)`,
      })),
      intermediateValues: breakdown.map((b) => ({
        label: `${b.symbol} mass fraction`,
        value: `${((b.subtotal / totalMass) * 100).toFixed(2)}%`,
      })),
      referenceSource: IUPAC_SOURCE,
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  } catch (err) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: formula,
      domain: 'chemistry',
      operation: 'Molar Mass Calculator',
      status: 'error',
      computationType: 'exact',
      errorMessage: err instanceof Error ? err.message : 'Invalid chemical formula.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }
}

function gcdBig(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x === 0n ? 1n : x;
}

function lcmBig(a: bigint, b: bigint): bigint {
  return (a / gcdBig(a, b)) * b;
}

class Rational {
  num: bigint;
  den: bigint;
  constructor(num: bigint, den = 1n) {
    if (den === 0n) throw new Error('Division by zero in rational matrix.');
    const sign = den < 0n ? -1n : 1n;
    const g = gcdBig(num, den);
    this.num = (sign * num) / g;
    this.den = (sign * den) / g;
  }
  add(o: Rational) {
    return new Rational(this.num * o.den + o.num * this.den, this.den * o.den);
  }
  sub(o: Rational) {
    return new Rational(this.num * o.den - o.num * this.den, this.den * o.den);
  }
  mul(o: Rational) {
    return new Rational(this.num * o.num, this.den * o.den);
  }
  div(o: Rational) {
    return new Rational(this.num * o.den, this.den * o.num);
  }
  isZero() {
    return this.num === 0n;
  }
}

/**
 * Balances a chemical equation using exact rational Gaussian elimination
 * to compute the integer null-space vector of the element-species stoichiometry matrix.
 */
export function runBalanceChemicalEquation(query: string, equationStr: string): ComputationResult {
  const start = performance.now();
  try {
    const arrowParts = equationStr.split(/->|=>|=/);
    if (arrowParts.length !== 2) {
      throw new Error('Chemical equation must separate reactants and products with "->" (e.g., Fe + O2 -> Fe2O3).');
    }

    const reactants = arrowParts[0].split('+').map((s) => s.trim()).filter(Boolean);
    const products = arrowParts[1].split('+').map((s) => s.trim()).filter(Boolean);
    if (reactants.length === 0 || products.length === 0) {
      throw new Error('Provide at least one reactant and one product.');
    }

    const species = [...reactants, ...products];
    const parsedSpecies = species.map((sp) => parseChemicalFormula(sp));
    const elements = Array.from(new Set(parsedSpecies.flatMap((p) => Object.keys(p))));

    const rows = elements.length;
    const cols = species.length;
    const mat: Rational[][] = elements.map((el) =>
      parsedSpecies.map((counts, cIdx) => {
        const val = BigInt(counts[el] ?? 0);
        return new Rational(cIdx < reactants.length ? val : -val, 1n);
      })
    );

    // RREF over Q
    const pivotCols: number[] = [];
    let r = 0;
    for (let c = 0; c < cols && r < rows; c++) {
      let piv = r;
      while (piv < rows && mat[piv][c].isZero()) piv++;
      if (piv === rows) continue;
      [mat[r], mat[piv]] = [mat[piv], mat[r]];
      const pv = mat[r][c];
      for (let j = c; j < cols; j++) mat[r][j] = mat[r][j].div(pv);
      for (let i = 0; i < rows; i++) {
        if (i !== r && !mat[i][c].isZero()) {
          const factor = mat[i][c];
          for (let j = c; j < cols; j++) {
            mat[i][j] = mat[i][j].sub(factor.mul(mat[r][j]));
          }
        }
      }
      pivotCols.push(c);
      r++;
    }

    const freeCols = [];
    for (let c = 0; c < cols; c++) {
      if (!pivotCols.includes(c)) freeCols.push(c);
    }

    if (freeCols.length !== 1) {
      throw new Error(
        freeCols.length === 0
          ? 'No non-trivial stoichiometric balance exists (check species formulas).'
          : 'Equation has multiple independent reaction pathways (underdetermined).'
      );
    }

    const freeCol = freeCols[0];
    const coeffsRat: Rational[] = Array.from({ length: cols }, () => new Rational(0n));
    coeffsRat[freeCol] = new Rational(1n);
    pivotCols.forEach((pCol, rowIdx) => {
      coeffsRat[pCol] = new Rational(0n).sub(mat[rowIdx][freeCol]);
    });

    // Clear denominators
    let commonDen = 1n;
    for (const cr of coeffsRat) commonDen = lcmBig(commonDen, cr.den);
    let ints = coeffsRat.map((cr) => (cr.num * commonDen) / cr.den);
    if (ints.every((v) => v < 0n)) ints = ints.map((v) => -v);

    if (ints.some((v) => v <= 0n)) {
      throw new Error('Could not find strictly positive stoichiometric coefficients.');
    }

    const g = ints.reduce((acc, v) => gcdBig(acc, v));
    ints = ints.map((v) => v / g);

    const fmtSide = (list: string[], offset: number) =>
      list
        .map((sp, i) => {
          const k = ints[offset + i];
          return k === 1n ? sp : `${k.toString()} ${sp}`;
        })
        .join(' + ');

    const balanced = `${fmtSide(reactants, 0)} -> ${fmtSide(products, reactants.length)}`;
    const balancedLatex = `${fmtSide(reactants, 0)} \\rightarrow ${fmtSide(products, reactants.length)}`;

    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: equationStr,
      domain: 'chemistry',
      operation: 'Stoichiometric Equation Balancing',
      status: 'success',
      computationType: 'exact',
      exactResult: balanced,
      exactLatex: balancedLatex,
      steps: [
        { title: 'Construct atom conservation matrix', expression: `Elements: ${elements.join(', ')}` },
        { title: 'Solve rational null-space via exact RREF', expression: `Coefficients: [${ints.map((v) => v.toString()).join(', ')}]` },
      ],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  } catch (err) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: equationStr,
      domain: 'chemistry',
      operation: 'Chemical Equation Balancer',
      status: 'error',
      computationType: 'exact',
      errorMessage: err instanceof Error ? err.message : 'Unable to balance chemical equation.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }
}

export function runChemistryQuery(query: string, normalized: string, options: ComputationOptions): ComputationResult | null {
  const start = performance.now();
  const fmt = (v: number) => formatNumericValue(v, options.precision, options.locale);

  // pH calculation: "pH of [H+] = 0.001" or "pH of 1e-4 M"
  const phM = normalized.match(/\bph\b.*?(?:=\s*|of\s+)(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)/i);
  if (phM) {
    const hPlus = Number(phM[1]);
    if (!Number.isFinite(hPlus) || hPlus <= 0) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'chemistry',
        operation: 'pH Calculation',
        status: 'error',
        computationType: 'approximate',
        errorMessage: 'Hydrogen ion concentration [H⁺] must be strictly positive (mol/L).',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    const ph = -Math.log10(hPlus);
    const poh = 14 - ph;
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'chemistry',
      operation: 'Aqueous pH & pOH',
      status: 'success',
      computationType: 'approximate',
      exactResult: `pH = ${fmt(ph)}`,
      numericValue: ph,
      formula: 'pH = -log₁₀([H⁺]),  pOH = 14 - pH',
      formulaLatex: '\\text{pH} = -\\log_{10}[\\text{H}^+]',
      intermediateValues: [
        { label: 'pH', value: fmt(ph) },
        { label: 'pOH (25 °C)', value: fmt(poh) },
        { label: 'Classification', value: ph < 6.99 ? 'Acidic' : ph > 7.01 ? 'Basic' : 'Neutral' },
      ],
      assumptions: ['Dilute aqueous solution at 25 °C (Kw = 1.0 × 10⁻¹⁴) with unit activity coefficient.'],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Dilution C1*V1 = C2*V2
  if (/\bdilution\b/i.test(normalized)) {
    const c1 = normalized.match(/\bc1\s*=?\s*(\d+(?:\.\d+)?)/i)?.[1];
    const v1 = normalized.match(/\bv1\s*=?\s*(\d+(?:\.\d+)?)/i)?.[1];
    const c2 = normalized.match(/\bc2\s*=?\s*(\d+(?:\.\d+)?)/i)?.[1];
    const v2 = normalized.match(/\bv2\s*=?\s*(\d+(?:\.\d+)?)/i)?.[1];
    const vals = [c1, v1, c2, v2].map((x) => (x !== undefined ? Number(x) : undefined));
    if (vals.filter((v) => v !== undefined).length === 3) {
      let label = '';
      let res = 0;
      if (vals[0] === undefined) { label = 'C₁'; res = (vals[2]! * vals[3]!) / vals[1]!; }
      else if (vals[1] === undefined) { label = 'V₁'; res = (vals[2]! * vals[3]!) / vals[0]!; }
      else if (vals[2] === undefined) { label = 'C₂'; res = (vals[0]! * vals[1]!) / vals[3]!; }
      else { label = 'V₂'; res = (vals[0]! * vals[1]!) / vals[2]!; }
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'chemistry',
        operation: 'Solution Dilution (C₁V₁ = C₂V₂)',
        status: 'success',
        computationType: 'exact',
        exactResult: `${label} = ${fmt(res)}`,
        numericValue: res,
        formula: 'C₁ · V₁ = C₂ · V₂',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
  }

  return null;
}
