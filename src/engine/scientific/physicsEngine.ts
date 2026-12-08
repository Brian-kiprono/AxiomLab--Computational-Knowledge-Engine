import type { ComputationOptions, ComputationResult } from '../../types/computation';
import { formatNumericValue } from '../formatting/mathFormat';

const G_CONST = 6.67430e-11;
const R_GAS = 8.31446261815324;
const K_COULOMB = 8.9875517923e9;
const G_EARTH = 9.80665;

function extractNamedParams(input: string): Record<string, number> {
  const params: Record<string, number> = {};
  const regex = /\b([a-zA-Z_][a-zA-Z0-9_]*)\s*=?\s*(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)/gi;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(input)) !== null) {
    const key = m[1].toLowerCase();
    const val = Number(m[2]);
    if (Number.isFinite(val)) params[key] = val;
  }
  return params;
}

export function runPhysicsQuery(query: string, normalized: string, options: ComputationOptions): ComputationResult | null {
  const start = performance.now();
  const fmt = (v: number) => formatNumericValue(v, options.precision, options.locale);
  const params = extractNamedParams(normalized);

  // Kinetic energy: KE = 1/2 m v^2
  if (/\bkinetic\s+energy\b/i.test(normalized)) {
    const m = params.m ?? params.mass;
    const v = params.v ?? params.velocity ?? params.speed;
    if (m === undefined || v === undefined) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'physics',
        operation: 'Kinetic Energy',
        status: 'error',
        computationType: 'exact',
        errorMessage: 'Specify mass m (kg) and velocity v (m/s), e.g., "kinetic energy m = 5 v = 12".',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    if (m < 0) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'physics',
        operation: 'Kinetic Energy',
        status: 'error',
        computationType: 'exact',
        errorMessage: 'Mass cannot be negative.',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    const ke = 0.5 * m * v * v;
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'physics',
      operation: 'Classical Kinetic Energy',
      status: 'success',
      computationType: 'exact',
      exactResult: `${fmt(ke)} J`,
      numericValue: ke,
      units: 'J',
      formula: 'KE = ½ m v²',
      formulaLatex: 'E_k = \\frac{1}{2}mv^2',
      substitution: `0.5 × ${m} kg × (${v} m/s)²`,
      steps: [{ title: 'Evaluate classical kinetic energy', expression: `KE = ${fmt(ke)} J` }],
      assumptions: ['Assumes non-relativistic regime (v ≪ c) and rigid-body translational motion.'],
      limitations: ['For velocities approaching the speed of light c, use relativistic KE = (γ - 1)mc².'],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Potential energy: PE = m g h
  if (/\bpotential\s+energy\b/i.test(normalized)) {
    const m = params.m ?? params.mass;
    const h = params.h ?? params.height;
    const g = params.g ?? G_EARTH;
    if (m === undefined || h === undefined) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'physics',
        operation: 'Gravitational Potential Energy',
        status: 'error',
        computationType: 'exact',
        errorMessage: 'Specify mass m (kg) and height h (m), e.g., "potential energy m = 10 h = 25".',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    const pe = m * g * h;
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'physics',
      operation: 'Gravitational Potential Energy',
      status: 'success',
      computationType: 'exact',
      exactResult: `${fmt(pe)} J`,
      numericValue: pe,
      units: 'J',
      formula: 'PE = m g h',
      formulaLatex: 'U_g = mgh',
      substitution: `${m} kg × ${g} m/s² × ${h} m`,
      assumptions: [`Uniform gravitational field g = ${g} m/s² near planetary surface.`],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Newton's 2nd law: F = m a
  if (/\b(?:newton|force)\b/i.test(normalized) && (params.m !== undefined || params.mass !== undefined) && (params.a !== undefined || params.acceleration !== undefined)) {
    const m = params.m ?? params.mass;
    const a = params.a ?? params.acceleration;
    const f = m * a;
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'physics',
      operation: "Newton's Second Law (F = ma)",
      status: 'success',
      computationType: 'exact',
      exactResult: `${fmt(f)} N`,
      numericValue: f,
      units: 'N',
      formula: 'F = m · a',
      formulaLatex: 'F = ma',
      substitution: `${m} kg × ${a} m/s²`,
      assumptions: ['Constant mass system in an inertial reference frame.'],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Universal Gravitation: F = G m1 m2 / r^2
  if (/\bgravitation(?:al)?\b/i.test(normalized) && params.m1 !== undefined && params.m2 !== undefined && params.r !== undefined) {
    if (params.r <= 0) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'physics',
        operation: 'Universal Gravitation',
        status: 'error',
        computationType: 'approximate',
        errorMessage: 'Separation distance r must be strictly positive.',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    const f = (G_CONST * params.m1 * params.m2) / (params.r ** 2);
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'physics',
      operation: "Newton's Law of Universal Gravitation",
      status: 'success',
      computationType: 'approximate',
      exactResult: `${fmt(f)} N`,
      numericValue: f,
      units: 'N',
      formula: 'F = G · m₁ · m₂ / r²',
      formulaLatex: 'F = G\\frac{m_1 m_2}{r^2}',
      substitution: `(6.67430×10⁻¹¹) × ${params.m1} × ${params.m2} / ${params.r}²`,
      assumptions: ['Point masses or spherically symmetric mass distributions in weak-field Newtonian gravity.'],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Ideal gas law: PV = nRT
  if (/\bideal\s+gas\b/i.test(normalized)) {
    const p = params.p;
    const v = params.v;
    const n = params.n;
    const t = params.t;
    const knownCount = [p, v, n, t].filter((x) => x !== undefined).length;
    if (knownCount !== 3) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'physics',
        operation: 'Ideal Gas Law (PV = nRT)',
        status: 'error',
        computationType: 'approximate',
        errorMessage: 'Provide exactly 3 of P (Pa), V (m³), n (mol), and T (K), e.g., "ideal gas n = 2 V = 0.05 T = 300".',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    if (t !== undefined && t <= 0) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'physics',
        operation: 'Ideal Gas Law',
        status: 'error',
        computationType: 'approximate',
        errorMessage: 'Absolute temperature T must be > 0 K.',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }

    let targetLabel = '';
    let resultVal = 0;
    let unit = '';
    if (p === undefined) {
      resultVal = (n! * R_GAS * t!) / v!;
      targetLabel = 'Pressure P';
      unit = 'Pa';
    } else if (v === undefined) {
      resultVal = (n! * R_GAS * t!) / p;
      targetLabel = 'Volume V';
      unit = 'm³';
    } else if (n === undefined) {
      resultVal = (p * v) / (R_GAS * t!);
      targetLabel = 'Amount n';
      unit = 'mol';
    } else {
      resultVal = (p * v) / (n * R_GAS);
      targetLabel = 'Temperature T';
      unit = 'K';
    }

    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'physics',
      operation: `Ideal Gas Law — Solve for ${targetLabel}`,
      status: 'success',
      computationType: 'approximate',
      exactResult: `${fmt(resultVal)} ${unit}`,
      numericValue: resultVal,
      units: unit,
      formula: 'P·V = n·R·T (R = 8.31446 J/(mol·K))',
      formulaLatex: 'PV = nRT',
      assumptions: ['Assumes ideal gas behavior (low pressure, high temperature relative to condensation point).'],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Kinematics: v0, a, t -> v, s
  if (/\bkinematics\b/i.test(normalized)) {
    const v0 = params.v0 ?? params.u ?? 0;
    const a = params.a;
    const t = params.t;
    if (a === undefined || t === undefined || t < 0) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'physics',
        operation: '1D Constant-Acceleration Kinematics',
        status: 'error',
        computationType: 'exact',
        errorMessage: 'Specify acceleration a (m/s²) and time t ≥ 0 (s), e.g., "kinematics v0 = 5 a = 9.8 t = 3".',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    const v = v0 + a * t;
    const s = v0 * t + 0.5 * a * t * t;
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'physics',
      operation: '1D Constant-Acceleration Kinematics',
      status: 'success',
      computationType: 'exact',
      exactResult: `v = ${fmt(v)} m/s, s = ${fmt(s)} m`,
      formula: 'v = v₀ + at,  s = v₀t + ½at²',
      intermediateValues: [
        { label: 'Final velocity (v)', value: fmt(v), unit: 'm/s' },
        { label: 'Displacement (s)', value: fmt(s), unit: 'm' },
        { label: 'Average velocity', value: fmt((v0 + v) / 2), unit: 'm/s' },
      ],
      assumptions: ['Constant linear acceleration without aerodynamic drag.'],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Wave equation: v = f * lambda
  if (/\bwave\b/i.test(normalized) && (params.f !== undefined || params.lambda !== undefined)) {
    const v = params.v;
    const f = params.f;
    const lambda = params.lambda;
    if (v !== undefined && f !== undefined && f > 0) {
      const l = v / f;
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'physics',
        operation: 'Wave Wavelength (λ = v / f)',
        status: 'success',
        computationType: 'exact',
        exactResult: `${fmt(l)} m`,
        numericValue: l,
        units: 'm',
        formula: 'v = f · λ',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    if (f !== undefined && lambda !== undefined) {
      const vel = f * lambda;
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'physics',
        operation: 'Wave Speed (v = fλ)',
        status: 'success',
        computationType: 'exact',
        exactResult: `${fmt(vel)} m/s`,
        numericValue: vel,
        units: 'm/s',
        formula: 'v = f · λ',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
  }

  // Coulomb's law
  if (/\bcoulomb\b/i.test(normalized) && params.q1 !== undefined && params.q2 !== undefined && params.r !== undefined && params.r > 0) {
    const f = (K_COULOMB * Math.abs(params.q1 * params.q2)) / (params.r ** 2);
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'physics',
      operation: "Coulomb's Electrostatic Force",
      status: 'success',
      computationType: 'approximate',
      exactResult: `${fmt(f)} N`,
      numericValue: f,
      units: 'N',
      formula: 'F = k_e |q₁ q₂| / r²',
      assumptions: ['Stationary point charges in vacuum (ε_r = 1).'],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  return null;
}
