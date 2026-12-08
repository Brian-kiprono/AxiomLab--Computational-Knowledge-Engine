import { describe, expect, it } from 'vitest';
import { computeQuery } from '../engine/router/computeRouter';

describe('Arithmetic & Precision Engine', () => {
  it('avoids IEEE-754 floating point drift on 0.1 + 0.2', () => {
    const res = computeQuery('0.1 + 0.2');
    expect(res.status).toBe('success');
    expect(res.exactResult).toBe('0.3');
  });

  it('rejects division by zero cleanly', () => {
    const res = computeQuery('42 / 0');
    expect(res.status).toBe('error');
    expect(res.errorMessage).toMatch(/zero/i);
  });

  it('computes exact factorials and modular exponentiation', () => {
    const fact = computeQuery('10!');
    expect(fact.status).toBe('success');
    expect(fact.exactResult).toBe('3628800');

    const mod = computeQuery('2^10 mod 1000');
    expect(mod.status).toBe('success');
    expect(mod.exactResult).toBe('24');
  });

  it('interprets natural language percentages identically', () => {
    const r1 = computeQuery('What is 25% of 800?');
    const r2 = computeQuery('Calculate twenty-five percent of eight hundred');
    const r3 = computeQuery('Find 25 percent from 800');
    expect(r1.exactResult).toBe('200');
    expect(r2.exactResult).toBe('200');
    expect(r3.exactResult).toBe('200');
  });
});

describe('Algebra Engine', () => {
  it('solves linear equations accurately', () => {
    const res = computeQuery('solve 2x + 5 = 17');
    expect(res.status).toBe('success');
    expect(res.numericValue).toBeCloseTo(6, 10);
  });

  it('solves quadratic equations with complex roots without fabricating reals', () => {
    const res = computeQuery('solve x^2 + 1 = 0');
    expect(res.status).toBe('success');
    expect(res.exactResult).toContain('i');
  });

  it('solves 2x2 linear systems via Gaussian elimination', () => {
    const res = computeQuery('Solve the system x + y = 10 and 2x - y = 5');
    expect(res.status).toBe('success');
    expect(res.exactResult).toContain('x = 5');
    expect(res.exactResult).toContain('y = 5');
  });

  it('factors and expands polynomials', () => {
    const fac = computeQuery('factor x^2 - 5x + 6');
    expect(fac.status).toBe('success');
    expect(fac.exactResult).toMatch(/\(x\s*-\s*2\)|\(x\s*-\s*3\)/);

    const exp = computeQuery('expand (x + 2)^2');
    expect(exp.status).toBe('success');
    expect(exp.exactResult).toBe('x^2 + 4x + 4');
  });
});

describe('Calculus Engine', () => {
  it('computes symbolic derivatives with graph data', () => {
    const res = computeQuery('What is the derivative of x^3 + 2x?');
    expect(res.status).toBe('success');
    expect(res.computationType).toBe('symbolic');
    expect(res.exactResult?.replace(/\s+/g, '')).toContain('3*x^2+2');
    expect(res.graph?.kind).toBe('2d');
  });

  it('computes symbolic indefinite integrals and accurate definite integrals', () => {
    const indef = computeQuery('integrate sin(x)');
    expect(indef.status).toBe('success');
    expect(indef.exactResult).toContain('-cos(x)');

    const def = computeQuery('integrate sin(x) from 0 to pi');
    expect(def.status).toBe('success');
    expect(def.numericValue).toBeCloseTo(2, 8);
  });

  it('honestly reports unsupported non-elementary antiderivatives', () => {
    const res = computeQuery('integrate exp(-x^2)');
    expect(res.status).toBe('unsupported');
  });

  it('evaluates limits including sin(x)/x as x -> 0', () => {
    const res = computeQuery('limit of sin(x)/x as x -> 0');
    expect(res.status).toBe('success');
    expect(res.numericValue).toBeCloseTo(1, 5);
  });
});

describe('Linear Algebra Engine', () => {
  it('computes determinants and rejects singular matrix inversion', () => {
    const detRes = computeQuery('determinant of [[2, 5], [1, 3]]');
    expect(detRes.status).toBe('success');
    expect(detRes.numericValue).toBeCloseTo(1, 10);

    const invSingular = computeQuery('inverse of [[1, 2], [2, 4]]');
    expect(invSingular.status).toBe('error');
    expect(invSingular.errorMessage).toMatch(/singular/i);
  });

  it('computes eigenvalues of a 2x2 matrix', () => {
    const res = computeQuery('eigenvalues of [[4, 1], [2, 3]]');
    expect(res.status).toBe('success');
    expect(res.exactResult).toContain('5');
    expect(res.exactResult).toContain('2');
  });
});

describe('Statistics, Probability & Numerical Methods', () => {
  it('computes sample standard deviation accurately', () => {
    const res = computeQuery('Find the standard deviation of 12, 15, 17, 18, 20');
    expect(res.status).toBe('success');
    // Sample variance of [12,15,17,18,20]: mean=16.4, sum sq = 37.2, s = sqrt(9.3) ≈ 3.04959
    expect(res.numericValue).toBeCloseTo(Math.sqrt(9.3), 5);
  });

  it('computes OLS linear regression', () => {
    const res = computeQuery('linear regression (1,2), (2,4), (3,6)');
    expect(res.status).toBe('success');
    expect(res.exactResult).toContain('2x');
  });

  it('computes binomial and normal distributions with parameter validation', () => {
    const bin = computeQuery('binomial n=10 p=0.5 k=5');
    expect(bin.status).toBe('success');
    expect(bin.numericValue).toBeCloseTo(0.24609375, 5);

    const badProb = computeQuery('binomial n=10 p=1.5 k=5');
    expect(badProb.status).toBe('error');

    const norm = computeQuery('normal mean=0 sd=1 x=0');
    expect(norm.status).toBe('success');
    expect(norm.numericValue).toBeCloseTo(0.5, 5);
  });

  it('converges with Newton-Raphson and Bisection', () => {
    const nr = computeQuery('newton x^2 - 2 x0=1.5');
    expect(nr.status).toBe('success');
    expect(nr.numericValue).toBeCloseTo(Math.SQRT2, 8);

    const bis = computeQuery('bisection cos(x) - x on [0, 1]');
    expect(bis.status).toBe('success');
    expect(bis.numericValue).toBeCloseTo(0.739085133, 6);
  });
});

describe('Units, Physics, Chemistry & Engineering', () => {
  it('converts speed and affine temperatures and rejects incompatible dimensions', () => {
    const speed = computeQuery('Convert 75 miles per hour to meters per second');
    expect(speed.status).toBe('success');
    expect(speed.numericValue).toBeCloseTo(33.528, 4);

    const temp = computeQuery('convert 100 C to F');
    expect(temp.status).toBe('success');
    expect(temp.numericValue).toBeCloseTo(212, 6);

    const belowZero = computeQuery('convert -300 C to K');
    expect(belowZero.status).toBe('error');

    const mismatch = computeQuery('convert 10 kg to meters');
    expect(mismatch.status).toBe('error');
    expect(mismatch.errorMessage).toMatch(/incompatible/i);
  });

  it('computes IUPAC molar mass and balances chemical equations exactly', () => {
    const mass = computeQuery('molar mass of C6H12O6');
    expect(mass.status).toBe('success');
    expect(mass.numericValue).toBeCloseTo(180.156, 2);

    const bal = computeQuery('balance Fe + O2 -> Fe2O3');
    expect(bal.status).toBe('success');
    expect(bal.exactResult).toBe('4 Fe + 3 O2 -> 2 Fe2O3');
  });

  it('computes physics kinetic energy and engineering Ohm’s law', () => {
    const ke = computeQuery('kinetic energy m = 5 v = 12');
    expect(ke.status).toBe('success');
    expect(ke.numericValue).toBeCloseTo(360, 6);

    const ohm = computeQuery('ohms law V = 12 R = 4');
    expect(ohm.status).toBe('success');
    expect(ohm.exactResult).toContain('I = 3 A');
    expect(ohm.exactResult).toContain('P = 36 W');
  });
});
