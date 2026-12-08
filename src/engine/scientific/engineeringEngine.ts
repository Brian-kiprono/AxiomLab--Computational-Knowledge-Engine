import type { ComputationOptions, ComputationResult } from '../../types/computation';
import { formatNumericValue } from '../formatting/mathFormat';

function extractParams(input: string): Record<string, number> {
  const params: Record<string, number> = {};
  const regex = /\b([a-zA-Z_][a-zA-Z0-9_]*)\s*=?\s*(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)/gi;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(input)) !== null) {
    params[m[1].toLowerCase()] = Number(m[2]);
  }
  return params;
}

export function runEngineeringQuery(query: string, normalized: string, options: ComputationOptions): ComputationResult | null {
  const start = performance.now();
  const fmt = (v: number) => formatNumericValue(v, options.precision, options.locale);
  const p = extractParams(normalized);

  // Ohm's law & Electrical Power: any 2 of V, I, R
  if (/\bohm'?s?\s+law\b|\belectrical\s+power\b/i.test(normalized)) {
    const V = p.v;
    const I = p.i;
    const R = p.r;
    const known = [V, I, R].filter((x) => x !== undefined).length;
    if (known !== 2) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'engineering',
        operation: "Ohm's Law & Power",
        status: 'error',
        computationType: 'exact',
        errorMessage: 'Provide exactly two of V (volts), I (amperes), R (ohms), e.g., "ohms law V = 12 R = 4".',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    let outV = V, outI = I, outR = R;
    if (outV === undefined) outV = outI! * outR!;
    else if (outI === undefined) {
      if (outR === 0) throw new Error('Resistance R cannot be zero.');
      outI = outV / outR!;
    } else {
      if (outI === 0) throw new Error('Current I cannot be zero.');
      outR = outV / outI;
    }
    const power = outV * outI;
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'engineering',
      operation: "Ohm's Law & DC Power",
      status: 'success',
      computationType: 'exact',
      exactResult: `V = ${fmt(outV)} V, I = ${fmt(outI)} A, R = ${fmt(outR)} Ω, P = ${fmt(power)} W`,
      formula: 'V = I·R,  P = V·I = I²R = V²/R',
      intermediateValues: [
        { label: 'Voltage (V)', value: fmt(outV), unit: 'V' },
        { label: 'Current (I)', value: fmt(outI), unit: 'A' },
        { label: 'Resistance (R)', value: fmt(outR), unit: 'Ω' },
        { label: 'Power (P)', value: fmt(power), unit: 'W' },
      ],
      assumptions: ['Linear ohmic resistor under steady-state DC (or RMS AC with unity power factor).'],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Parallel / Series resistors: "parallel resistors 10, 20, 30"
  const resM = normalized.match(/\b(parallel|series)\s+resistors?\s*:?\s*([\d.,\s]+)/i);
  if (resM) {
    const mode = resM[1].toLowerCase();
    const values = resM[2].split(/[,\s]+/).filter(Boolean).map(Number).filter((v) => Number.isFinite(v));
    if (values.length < 2 || values.some((v) => v <= 0)) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'engineering',
        operation: `${mode === 'parallel' ? 'Parallel' : 'Series'} Resistance`,
        status: 'error',
        computationType: 'exact',
        errorMessage: 'Provide at least two strictly positive resistor values (Ω).',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    const req = mode === 'series'
      ? values.reduce((a, b) => a + b, 0)
      : 1 / values.reduce((a, b) => a + 1 / b, 0);

    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'engineering',
      operation: `Equivalent ${mode === 'parallel' ? 'Parallel' : 'Series'} Resistance`,
      status: 'success',
      computationType: 'approximate',
      exactResult: `${fmt(req)} Ω`,
      numericValue: req,
      units: 'Ω',
      formula: mode === 'series' ? 'R_eq = Σ Rᵢ' : '1 / R_eq = Σ (1 / Rᵢ)',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Axial Stress & Strain: stress F = ..., A = ...
  if (/\bstress\b/i.test(normalized) && p.f !== undefined && p.a !== undefined && p.a > 0) {
    const stress = p.f / p.a;
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'engineering',
      operation: 'Axial Normal Stress',
      status: 'success',
      computationType: 'exact',
      exactResult: `${fmt(stress)} Pa (${fmt(stress / 1e6)} MPa)`,
      numericValue: stress,
      units: 'Pa',
      formula: 'σ = F / A',
      assumptions: ['Uniform uniaxial load applied through the centroid of cross-sectional area A.'],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  return null;
}
