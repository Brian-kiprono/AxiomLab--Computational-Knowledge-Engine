import { det, eigs, inv, lusolve, matrix, multiply, transpose, add, subtract } from 'mathjs';
import type { CalculationStep, ComputationOptions, ComputationResult } from '../../types/computation';
import { formatNumericValue, formatPlainNumber } from '../formatting/mathFormat';

export function parseMatrixLiteral(raw: string): number[][] | null {
  const trimmed = raw.trim();
  // Support [[1,2],[3,4]] JSON-like syntax
  if (trimmed.startsWith('[[')) {
    try {
      const parsed = JSON.parse(trimmed.replace(/\s+/g, ''));
      if (
        Array.isArray(parsed) &&
        parsed.length > 0 &&
        parsed.every((row) => Array.isArray(row) && row.length === parsed[0].length && row.every((v) => typeof v === 'number' && Number.isFinite(v)))
      ) {
        return parsed as number[][];
      }
    } catch {
      return null;
    }
  }

  // Support [1, 2; 3, 4] MATLAB-style syntax
  if (trimmed.startsWith('[') && trimmed.endsWith(']') && trimmed.includes(';')) {
    const inner = trimmed.slice(1, -1).trim();
    const rows = inner.split(';').map((r) =>
      r
        .trim()
        .split(/[\s,]+/)
        .filter(Boolean)
        .map(Number)
    );
    if (rows.length > 0 && rows.every((r) => r.length === rows[0].length && r.every((v) => Number.isFinite(v)))) {
      return rows;
    }
  }

  return null;
}

export function formatMatrixText(mat: number[][], precision = 6): string {
  return '[' + mat.map((row) => '[' + row.map((v) => formatPlainNumber(v, precision)).join(', ') + ']').join(', ') + ']';
}

export function formatMatrixLatex(mat: number[][], precision = 6): string {
  const rows = mat.map((row) => row.map((v) => formatPlainNumber(v, precision)).join(' & ')).join(' \\\\ ');
  return `\\begin{bmatrix} ${rows} \\end{bmatrix}`;
}

function computeRank(mat: number[][]): number {
  const m = mat.length;
  const n = mat[0].length;
  const copy = mat.map((r) => [...r]);
  let rank = 0;

  for (let col = 0; col < n && rank < m; col++) {
    let pivot = rank;
    for (let r = rank + 1; r < m; r++) {
      if (Math.abs(copy[r][col]) > Math.abs(copy[pivot][col])) pivot = r;
    }
    if (Math.abs(copy[pivot][col]) < 1e-12) continue;
    [copy[rank], copy[pivot]] = [copy[pivot], copy[rank]];
    const pv = copy[rank][col];
    for (let j = col; j < n; j++) copy[rank][j] /= pv;
    for (let r = 0; r < m; r++) {
      if (r !== rank && Math.abs(copy[r][col]) > 1e-12) {
        const factor = copy[r][col];
        for (let j = col; j < n; j++) copy[r][j] -= factor * copy[rank][j];
      }
    }
    rank++;
  }
  return rank;
}

function computeRREF(mat: number[][]): number[][] {
  const m = mat.length;
  const n = mat[0].length;
  const copy = mat.map((r) => [...r]);
  let lead = 0;

  for (let r = 0; r < m; r++) {
    if (lead >= n) break;
    let i = r;
    while (Math.abs(copy[i][lead]) < 1e-12) {
      i++;
      if (i === m) {
        i = r;
        lead++;
        if (lead === n) return copy;
      }
    }
    [copy[i], copy[r]] = [copy[r], copy[i]];
    const lv = copy[r][lead];
    for (let j = 0; j < n; j++) copy[r][j] /= lv;
    for (let k = 0; k < m; k++) {
      if (k !== r) {
        const factor = copy[k][lead];
        for (let j = 0; j < n; j++) copy[k][j] -= factor * copy[r][j];
      }
    }
    lead++;
  }
  return copy.map((row) => row.map((v) => (Math.abs(v) < 1e-12 ? 0 : v)));
}

export function runMatrixUnaryOp(
  query: string,
  op: 'det' | 'inv' | 'transpose' | 'rank' | 'rref' | 'eigs' | 'trace',
  mat: number[][],
  options: ComputationOptions
): ComputationResult {
  const start = performance.now();
  const rows = mat.length;
  const cols = mat[0].length;
  const isSquare = rows === cols;

  try {
    if ((op === 'det' || op === 'inv' || op === 'eigs' || op === 'trace') && !isSquare) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: formatMatrixText(mat),
        domain: 'linear-algebra',
        operation: `Matrix ${op.toUpperCase()}`,
        status: 'error',
        computationType: 'exact',
        errorMessage: `Operation "${op}" requires a square matrix, but received ${rows}×${cols}.`,
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    if (op === 'det') {
      const d = Number(det(mat));
      const formatted = formatNumericValue(d, options.precision, options.locale);
      const steps: CalculationStep[] = [
        { title: 'Input matrix', latex: formatMatrixLatex(mat) },
      ];
      if (rows === 2) {
        steps.push({
          title: '2×2 Determinant formula: ad - bc',
          expression: `(${mat[0][0]})(${mat[1][1]}) - (${mat[0][1]})(${mat[1][0]}) = ${formatted}`,
        });
      }
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: formatMatrixText(mat),
        domain: 'linear-algebra',
        operation: 'Matrix Determinant',
        status: 'success',
        computationType: Number.isInteger(d) ? 'exact' : 'approximate',
        exactResult: formatted,
        exactLatex: `\\det ${formatMatrixLatex(mat)} = ${formatted}`,
        numericValue: d,
        steps,
        intermediateValues: [
          { label: 'Dimensions', value: `${rows} × ${cols}` },
          { label: 'Invertible', value: Math.abs(d) > 1e-12 ? 'Yes (nonsingular)' : 'No (singular)' },
        ],
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    if (op === 'trace') {
      const tr = mat.reduce((acc, row, i) => acc + row[i], 0);
      const formatted = formatNumericValue(tr, options.precision, options.locale);
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: formatMatrixText(mat),
        domain: 'linear-algebra',
        operation: 'Matrix Trace',
        status: 'success',
        computationType: 'exact',
        exactResult: formatted,
        exactLatex: `\\operatorname{tr}${formatMatrixLatex(mat)} = ${formatted}`,
        numericValue: tr,
        steps: [{ title: 'Sum diagonal entries', expression: mat.map((r, i) => r[i]).join(' + ') + ` = ${formatted}` }],
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    if (op === 'inv') {
      const d = Number(det(mat));
      if (Math.abs(d) < 1e-12) {
        return {
          id: crypto.randomUUID(),
          query,
          normalizedQuery: formatMatrixText(mat),
          domain: 'linear-algebra',
          operation: 'Matrix Inverse',
          status: 'error',
          computationType: 'exact',
          errorMessage: 'Matrix is singular (det = 0) and has no inverse.',
          executionTimeMs: performance.now() - start,
          timestamp: Date.now(),
        };
      }
      const inverted = inv(mat) as number[][];
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: formatMatrixText(mat),
        domain: 'linear-algebra',
        operation: 'Matrix Inverse',
        status: 'success',
        computationType: 'approximate',
        exactResult: formatMatrixText(inverted, options.precision),
        exactLatex: `${formatMatrixLatex(mat)}^{-1} = ${formatMatrixLatex(inverted, 4)}`,
        steps: [
          { title: 'Verify determinant ≠ 0', expression: `det(A) = ${formatNumericValue(d, options.precision, options.locale)}` },
          { title: 'Compute A⁻¹ via Gauss–Jordan elimination', latex: formatMatrixLatex(inverted, 4) },
        ],
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    if (op === 'transpose') {
      const transposed = transpose(mat) as number[][];
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: formatMatrixText(mat),
        domain: 'linear-algebra',
        operation: 'Matrix Transpose',
        status: 'success',
        computationType: 'exact',
        exactResult: formatMatrixText(transposed, options.precision),
        exactLatex: `${formatMatrixLatex(mat)}^T = ${formatMatrixLatex(transposed, 4)}`,
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    if (op === 'rank') {
      const r = computeRank(mat);
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: formatMatrixText(mat),
        domain: 'linear-algebra',
        operation: 'Matrix Rank',
        status: 'success',
        computationType: 'exact',
        exactResult: String(r),
        exactLatex: `\\operatorname{rank}${formatMatrixLatex(mat)} = ${r}`,
        numericValue: r,
        intermediateValues: [
          { label: 'Dimensions', value: `${rows} × ${cols}` },
          { label: 'Nullity', value: String(cols - r) },
        ],
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    if (op === 'rref') {
      const reduced = computeRREF(mat);
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: formatMatrixText(mat),
        domain: 'linear-algebra',
        operation: 'Reduced Row Echelon Form (RREF)',
        status: 'success',
        computationType: 'approximate',
        exactResult: formatMatrixText(reduced, options.precision),
        exactLatex: `\\operatorname{rref}${formatMatrixLatex(mat)} = ${formatMatrixLatex(reduced, 4)}`,
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    // Eigenvalues & eigenvectors
    if (rows === 2) {
      const a = mat[0][0], b = mat[0][1], c = mat[1][0], d = mat[1][1];
      const tr = a + d;
      const dt = a * d - b * c;
      const disc = tr * tr - 4 * dt;

      if (disc < -1e-12) {
        const re = tr / 2;
        const im = Math.sqrt(-disc) / 2;
        const reS = formatPlainNumber(re, options.precision);
        const imS = formatPlainNumber(im, options.precision);
        return {
          id: crypto.randomUUID(),
          query,
          normalizedQuery: formatMatrixText(mat),
          domain: 'linear-algebra',
          operation: 'Eigenvalues (Complex Conjugate Pair)',
          status: 'success',
          computationType: 'approximate',
          exactResult: `λ₁ = ${reS} + ${imS}i, λ₂ = ${reS} - ${imS}i`,
          exactLatex: `\\lambda = ${reS} \\pm ${imS}i`,
          steps: [
            { title: 'Characteristic polynomial', expression: `λ² - (${formatPlainNumber(tr)})λ + (${formatPlainNumber(dt)}) = 0` },
            { title: 'Complex roots', expression: `λ = ${reS} ± ${imS}i` },
          ],
          executionTimeMs: performance.now() - start,
          timestamp: Date.now(),
        };
      }
    }

    const eigRes = eigs(matrix(mat));
    const values = (eigRes.values.valueOf() as Array<number | { re: number; im: number }>).map((v) => {
      if (typeof v === 'number') return formatPlainNumber(v, options.precision);
      return `${formatPlainNumber(v.re, 5)} ${v.im >= 0 ? '+' : '-'} ${formatPlainNumber(Math.abs(v.im), 5)}i`;
    });

    const eigSteps: CalculationStep[] = [
      { title: 'Eigenvalues (λ)', expression: values.join(', ') },
    ];
    if (eigRes.eigenvectors && Array.isArray(eigRes.eigenvectors)) {
      eigRes.eigenvectors.forEach((ev, idx) => {
        const vecArr = (ev.vector.valueOf() as number[]).map((x) => formatPlainNumber(x, 4));
        eigSteps.push({
          title: `Eigenvector v_${idx + 1} for λ_${idx + 1}`,
          expression: `[${vecArr.join(', ')}]ᵀ`,
        });
      });
    }

    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: formatMatrixText(mat),
      domain: 'linear-algebra',
      operation: 'Eigenvalues & Eigenvectors',
      status: 'success',
      computationType: 'approximate',
      exactResult: `λ = [${values.join(', ')}]`,
      exactLatex: `\\lambda = \\{${values.join(',\\; ')}\\}`,
      steps: eigSteps,
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  } catch (err) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: formatMatrixText(mat),
      domain: 'linear-algebra',
      operation: 'Linear Algebra Computation',
      status: 'error',
      computationType: 'exact',
      errorMessage: err instanceof Error ? err.message : 'Matrix computation failed.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }
}

export function runMatrixBinaryOp(
  query: string,
  op: 'add' | 'sub' | 'mul' | 'solve',
  m1: number[][],
  m2: number[][],
  options: ComputationOptions
): ComputationResult {
  const start = performance.now();
  try {
    if (op === 'add' || op === 'sub') {
      if (m1.length !== m2.length || m1[0].length !== m2[0].length) {
        return {
          id: crypto.randomUUID(),
          query,
          normalizedQuery: query,
          domain: 'linear-algebra',
          operation: op === 'add' ? 'Matrix Addition' : 'Matrix Subtraction',
          status: 'error',
          computationType: 'exact',
          errorMessage: `Dimension mismatch: ${m1.length}×${m1[0].length} and ${m2.length}×${m2[0].length} must match.`,
          executionTimeMs: performance.now() - start,
          timestamp: Date.now(),
        };
      }
      const res = (op === 'add' ? add(m1, m2) : subtract(m1, m2)) as number[][];
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: query,
        domain: 'linear-algebra',
        operation: op === 'add' ? 'Matrix Addition' : 'Matrix Subtraction',
        status: 'success',
        computationType: 'exact',
        exactResult: formatMatrixText(res, options.precision),
        exactLatex: formatMatrixLatex(res, 4),
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    if (op === 'mul') {
      if (m1[0].length !== m2.length) {
        return {
          id: crypto.randomUUID(),
          query,
          normalizedQuery: query,
          domain: 'linear-algebra',
          operation: 'Matrix Multiplication',
          status: 'error',
          computationType: 'exact',
          errorMessage: `Inner dimensions must match: ${m1.length}×${m1[0].length} cannot multiply ${m2.length}×${m2[0].length}.`,
          executionTimeMs: performance.now() - start,
          timestamp: Date.now(),
        };
      }
      const res = multiply(m1, m2) as number[][];
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: query,
        domain: 'linear-algebra',
        operation: 'Matrix Multiplication',
        status: 'success',
        computationType: 'exact',
        exactResult: formatMatrixText(res, options.precision),
        exactLatex: `${formatMatrixLatex(m1)} \\cdot ${formatMatrixLatex(m2)} = ${formatMatrixLatex(res, 4)}`,
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    // Solve Ax = b
    if (m1.length !== m1[0].length || m1.length !== m2.length) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: query,
        domain: 'linear-algebra',
        operation: 'Solve Ax = b',
        status: 'error',
        computationType: 'exact',
        errorMessage: 'A must be an n×n square matrix and b must have n rows.',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    const sol = lusolve(m1, m2) as number[][];
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: query,
      domain: 'linear-algebra',
      operation: 'Solve Linear System Ax = b',
      status: 'success',
      computationType: 'approximate',
      exactResult: formatMatrixText(sol, options.precision),
      exactLatex: `\\mathbf{x} = ${formatMatrixLatex(sol, 5)}`,
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  } catch (err) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: query,
      domain: 'linear-algebra',
      operation: 'Matrix Operation',
      status: 'error',
      computationType: 'exact',
      errorMessage: err instanceof Error ? err.message : 'Matrix operation failed.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }
}
