import type { ComputationOptions, ComputationResult } from '../../types/computation';
import { formatNumericValue } from '../formatting/mathFormat';

export function runGeometryQuery(query: string, normalized: string, options: ComputationOptions): ComputationResult | null {
  const start = performance.now();
  const fmt = (v: number) => formatNumericValue(v, options.precision, options.locale);

  // Circle: radius r
  const circleM = normalized.match(/\bcircle\b.*\b(?:r|radius)\s*=?\s*(-?\d+(?:\.\d+)?)/i);
  if (circleM) {
    const r = Number(circleM[1]);
    if (r <= 0) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'geometry',
        operation: 'Circle Geometry',
        status: 'error',
        computationType: 'exact',
        errorMessage: 'Circle radius must be strictly positive.',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    const area = Math.PI * r * r;
    const circ = 2 * Math.PI * r;
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'geometry',
      operation: 'Circle Properties',
      status: 'success',
      computationType: 'approximate',
      exactResult: `Area = ${fmt(area)}, Circumference = ${fmt(circ)}`,
      exactLatex: `A = \\pi r^2 \\approx ${fmt(area)},\\quad C = 2\\pi r \\approx ${fmt(circ)}`,
      formula: 'A = πr², C = 2πr',
      intermediateValues: [
        { label: 'Radius (r)', value: fmt(r) },
        { label: 'Diameter (d)', value: fmt(2 * r) },
        { label: 'Area (πr²)', value: fmt(area) },
        { label: 'Circumference (2πr)', value: fmt(circ) },
      ],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Sphere: radius r
  const sphereM = normalized.match(/\bsphere\b.*\b(?:r|radius)\s*=?\s*(-?\d+(?:\.\d+)?)/i);
  if (sphereM) {
    const r = Number(sphereM[1]);
    if (r <= 0) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'geometry',
        operation: 'Sphere Geometry',
        status: 'error',
        computationType: 'exact',
        errorMessage: 'Sphere radius must be strictly positive.',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    const vol = (4 / 3) * Math.PI * r ** 3;
    const sa = 4 * Math.PI * r ** 2;
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'geometry',
      operation: 'Sphere Volume & Surface Area',
      status: 'success',
      computationType: 'approximate',
      exactResult: `Volume = ${fmt(vol)}, Surface Area = ${fmt(sa)}`,
      formula: 'V = (4/3)πr³, A = 4πr²',
      formulaLatex: 'V = \\frac{4}{3}\\pi r^3,\\quad A = 4\\pi r^2',
      intermediateValues: [
        { label: 'Volume', value: fmt(vol) },
        { label: 'Surface Area', value: fmt(sa) },
      ],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Cylinder: radius r, height h
  const cylM = normalized.match(/\bcylinder\b.*\b(?:r|radius)\s*=?\s*(\d+(?:\.\d+)?).*\b(?:h|height)\s*=?\s*(\d+(?:\.\d+)?)/i);
  if (cylM) {
    const r = Number(cylM[1]);
    const h = Number(cylM[2]);
    if (r <= 0 || h <= 0) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'geometry',
        operation: 'Cylinder Geometry',
        status: 'error',
        computationType: 'exact',
        errorMessage: 'Cylinder radius and height must be positive.',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    const vol = Math.PI * r * r * h;
    const sa = 2 * Math.PI * r * (r + h);
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'geometry',
      operation: 'Right Circular Cylinder',
      status: 'success',
      computationType: 'approximate',
      exactResult: `Volume = ${fmt(vol)}, Surface Area = ${fmt(sa)}`,
      formula: 'V = πr²h, A = 2πr(r + h)',
      intermediateValues: [
        { label: 'Volume', value: fmt(vol) },
        { label: 'Total Surface Area', value: fmt(sa) },
        { label: 'Lateral Surface Area', value: fmt(2 * Math.PI * r * h) },
      ],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Cone: radius r, height h
  const coneM = normalized.match(/\bcone\b.*\b(?:r|radius)\s*=?\s*(\d+(?:\.\d+)?).*\b(?:h|height)\s*=?\s*(\d+(?:\.\d+)?)/i);
  if (coneM) {
    const r = Number(coneM[1]);
    const h = Number(coneM[2]);
    const slant = Math.sqrt(r * r + h * h);
    const vol = (1 / 3) * Math.PI * r * r * h;
    const sa = Math.PI * r * (r + slant);
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'geometry',
      operation: 'Right Circular Cone',
      status: 'success',
      computationType: 'approximate',
      exactResult: `Volume = ${fmt(vol)}, Surface Area = ${fmt(sa)}`,
      formula: 'V = (1/3)πr²h, A = πr(r + √(r² + h²))',
      intermediateValues: [
        { label: 'Volume', value: fmt(vol) },
        { label: 'Surface Area', value: fmt(sa) },
        { label: 'Slant Height', value: fmt(slant) },
      ],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Triangle Heron's formula: triangle sides a, b, c
  const triM = normalized.match(/\btriangle\b.*\b(?:sides|a|b|c)?\s*(\d+(?:\.\d+)?)[,\s]+(\d+(?:\.\d+)?)[,\s]+(\d+(?:\.\d+)?)/i);
  if (triM) {
    const a = Number(triM[1]);
    const b = Number(triM[2]);
    const c = Number(triM[3]);
    if (a + b <= c || a + c <= b || b + c <= a) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'geometry',
        operation: 'Triangle Geometry',
        status: 'error',
        computationType: 'exact',
        errorMessage: `Sides (${a}, ${b}, ${c}) violate the triangle inequality (sum of any two sides must exceed the third).`,
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    const perim = a + b + c;
    const s = perim / 2;
    const area = Math.sqrt(s * (s - a) * (s - b) * (s - c));
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'geometry',
      operation: "Triangle Properties (Heron's Formula)",
      status: 'success',
      computationType: 'approximate',
      exactResult: `Area = ${fmt(area)}, Perimeter = ${fmt(perim)}`,
      formula: 'Area = √[s(s - a)(s - b)(s - c)], s = (a + b + c)/2',
      intermediateValues: [
        { label: 'Semiperimeter (s)', value: fmt(s) },
        { label: 'Area', value: fmt(area) },
        { label: 'Perimeter', value: fmt(perim) },
      ],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Coordinate distance between (x1, y1) and (x2, y2)
  const distM = normalized.match(/distance\s+(?:between\s+)?\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)\s*(?:and|,)\s*\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/i);
  if (distM) {
    const x1 = Number(distM[1]), y1 = Number(distM[2]), x2 = Number(distM[3]), y2 = Number(distM[4]);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    const midX = (x1 + x2) / 2;
    const midY = (y1 + y2) / 2;
    const slope = Math.abs(dx) > 1e-14 ? fmt(dy / dx) : 'Undefined (vertical line)';
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'geometry',
      operation: 'Coordinate Distance & Midpoint',
      status: 'success',
      computationType: Number.isInteger(dist) ? 'exact' : 'approximate',
      exactResult: `d = ${fmt(dist)}`,
      formula: 'd = √[(x₂ - x₁)² + (y₂ - y₁)²]',
      intermediateValues: [
        { label: 'Distance', value: fmt(dist) },
        { label: 'Midpoint', value: `(${fmt(midX)}, ${fmt(midY)})` },
        { label: 'Slope', value: slope },
      ],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  return null;
}
