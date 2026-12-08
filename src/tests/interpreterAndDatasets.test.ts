import { describe, expect, it } from 'vitest';
import { computeQuery } from '../engine/router/computeRouter';
import { sampleCartesianFunction } from '../engine/graphing/graphingEngine';
import { parseDatasetContent } from '../engine/datasets/datasetParser';
import { validateAndNormalizeQuery } from '../engine/validation/inputValidator';

describe('Security Validation, Query Ambiguity & Graphing', () => {
  it('blocks prototype pollution and script injection patterns', () => {
    const bad1 = validateAndNormalizeQuery('__proto__.polluted = 1');
    expect(bad1.valid).toBe(false);

    const bad2 = validateAndNormalizeQuery('<script>alert(1)</script>');
    expect(bad2.valid).toBe(false);
  });

  it('asks for clarification on bare ambiguous symbolic expressions', () => {
    const res = computeQuery('x^2 + 3x - 4');
    expect(res.status).toBe('ambiguous');
    expect(res.clarificationOptions?.length).toBeGreaterThanOrEqual(3);
  });

  it('breaks graph lines across tan(x) asymptotes instead of connecting poles', () => {
    const sampled = sampleCartesianFunction('tan(x)', 'x', -4, 4, 200);
    expect(sampled.y.some((v) => v === null)).toBe(true);
  });

  it('plots multiple functions on the same graph', () => {
    const res = computeQuery('Plot sin(x) and cos(x) on the same graph');
    expect(res.status).toBe('success');
    expect(res.graph?.kind).toBe('2d');
    if (res.graph?.kind === '2d') {
      expect(res.graph.traces).toHaveLength(2);
    }
  });
});

describe('Dataset Parser & Security', () => {
  it('parses valid CSV datasets and computes column statistics', () => {
    const csv = 'x,y\n1,2\n2,4\n3,6\n4,8';
    const ds = parseDatasetContent('test.csv', csv, csv.length, false);
    expect(ds.rowCount).toBe(4);
    expect(ds.columns).toEqual(['x', 'y']);
    const yStats = ds.columnStats.find((c) => c.name === 'y');
    expect(yStats?.mean).toBe(5);
    expect(yStats?.min).toBe(2);
    expect(yStats?.max).toBe(8);
  });

  it('rejects files containing script payloads regardless of extension', () => {
    const badCsv = 'col1,col2\n1,<script>alert(1)</script>';
    expect(() => parseDatasetContent('fake.csv', badCsv, badCsv.length)).toThrow(/disallowed/i);
  });
});
