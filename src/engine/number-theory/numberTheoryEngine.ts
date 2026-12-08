import type { ComputationResult } from '../../types/computation';

export function isPrimeNumber(n: number): boolean {
  if (!Number.isInteger(n) || n < 2) return false;
  if (n === 2 || n === 3) return true;
  if (n % 2 === 0 || n % 3 === 0) return false;
  for (let i = 5; i * i <= n; i += 6) {
    if (n % i === 0 || n % (i + 2) === 0) return false;
  }
  return true;
}

export function primeFactorization(n: number): Array<{ prime: number; exponent: number }> {
  let rem = n;
  const factors: Array<{ prime: number; exponent: number }> = [];

  for (let p = 2; p * p <= rem; p++) {
    if (rem % p === 0) {
      let exp = 0;
      while (rem % p === 0) {
        rem /= p;
        exp++;
      }
      factors.push({ prime: p, exponent: exp });
    }
  }
  if (rem > 1) factors.push({ prime: rem, exponent: 1 });
  return factors;
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

export function lcm(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return Math.abs(a * b) / gcd(a, b);
}

export function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  let result = 1n;
  let b = ((base % mod) + mod) % mod;
  let e = exp;
  while (e > 0n) {
    if (e % 2n === 1n) result = (result * b) % mod;
    e /= 2n;
    b = (b * b) % mod;
  }
  return result;
}

export function fibonacciBigInt(n: number): bigint {
  let a = 0n, b = 1n;
  for (let i = 0; i < n; i++) {
    const next = a + b;
    a = b;
    b = next;
  }
  return a;
}

export function runNumberTheoryQuery(query: string, normalized: string): ComputationResult | null {
  const start = performance.now();

  // Prime check: "is 97 prime" or "isprime(97)"
  const primeCheckM = normalized.match(/^(?:is\s+(-?\d+)\s+(?:a\s+)?prime\??|isprime\(\s*(-?\d+)\s*\))$/i);
  if (primeCheckM) {
    const n = Number(primeCheckM[1] ?? primeCheckM[2]);
    if (!Number.isSafeInteger(n) || n > 1e13) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'number-theory',
        operation: 'Primality Test',
        status: 'error',
        computationType: 'exact',
        errorMessage: 'Deterministic trial-division primality test supports integers up to 10¹³.',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    const prime = isPrimeNumber(n);
    const factors = n >= 2 && !prime ? primeFactorization(n) : [];
    const factorStr = factors.map((f) => (f.exponent > 1 ? `${f.prime}^${f.exponent}` : String(f.prime))).join(' × ');
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'number-theory',
      operation: 'Primality Test',
      status: 'success',
      computationType: 'exact',
      exactResult: prime ? `${n} is prime` : `${n} is not prime`,
      explanation: prime
        ? `${n} has no positive divisors other than 1 and itself.`
        : n < 2
          ? 'By definition, primes are integers greater than 1.'
          : `${n} is composite: ${factorStr}.`,
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Prime factorization: "factorize 360" / "prime factors of 360"
  const factorM = normalized.match(/^(?:prime\s+factor(?:s|ization)\s+(?:of\s+)?|factorize\s+)(\d+)$/i);
  if (factorM) {
    const n = Number(factorM[1]);
    if (!Number.isSafeInteger(n) || n < 2 || n > 1e13) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'number-theory',
        operation: 'Prime Factorization',
        status: 'error',
        computationType: 'exact',
        errorMessage: 'Prime factorization requires an integer between 2 and 10¹³.',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    const factors = primeFactorization(n);
    const text = factors.map((f) => (f.exponent > 1 ? `${f.prime}^${f.exponent}` : String(f.prime))).join(' × ');
    const latex = factors.map((f) => (f.exponent > 1 ? `${f.prime}^{${f.exponent}}` : String(f.prime))).join(' \\cdot ');
    const divisorCount = factors.reduce((acc, f) => acc * (f.exponent + 1), 1);
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'number-theory',
      operation: 'Prime Factorization',
      status: 'success',
      computationType: 'exact',
      exactResult: text,
      exactLatex: `${n} = ${latex}`,
      intermediateValues: [
        { label: 'Distinct prime factors', value: String(factors.length) },
        { label: 'Total positive divisors', value: String(divisorCount) },
      ],
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // GCD / LCM: "gcd(48, 180)" or "lcm of 12, 18, 30"
  const gcdLcmM = normalized.match(/^(gcd|lcm)\s*(?:of\s*)?\(?([\d,\s]+)\)?$/i);
  if (gcdLcmM) {
    const mode = gcdLcmM[1].toLowerCase();
    const nums = gcdLcmM[2].split(/[,\s]+/).filter(Boolean).map(Number);
    if (nums.length < 2 || nums.some((v) => !Number.isInteger(v))) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'number-theory',
        operation: mode.toUpperCase(),
        status: 'error',
        computationType: 'exact',
        errorMessage: `Provide at least two integers for ${mode.toUpperCase()}.`,
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    const result = mode === 'gcd' ? nums.reduce((a, b) => gcd(a, b)) : nums.reduce((a, b) => lcm(a, b));
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'number-theory',
      operation: mode === 'gcd' ? 'Greatest Common Divisor (Euclidean Algorithm)' : 'Least Common Multiple',
      status: 'success',
      computationType: 'exact',
      exactResult: String(result),
      exactLatex: `\\operatorname{${mode}}(${nums.join(', ')}) = ${result}`,
      numericValue: result,
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Modular exponentiation: "2^10 mod 1000" or "17 mod 5"
  const modPowM = normalized.match(/^(-?\d+)\s*\^\s*(\d+)\s*mod\s*(\d+)$/i);
  if (modPowM) {
    const base = BigInt(modPowM[1]);
    const exp = BigInt(modPowM[2]);
    const mod = BigInt(modPowM[3]);
    if (mod <= 0n) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'number-theory',
        operation: 'Modular Exponentiation',
        status: 'error',
        computationType: 'exact',
        errorMessage: 'Modulus must be a positive integer.',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    const res = modPow(base, exp, mod).toString();
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'number-theory',
      operation: 'Modular Exponentiation',
      status: 'success',
      computationType: 'exact',
      exactResult: res,
      exactLatex: `${modPowM[1]}^{${modPowM[2]}} \\equiv ${res} \\pmod{${modPowM[3]}}`,
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Fibonacci: "fibonacci 20" or "fib(20)"
  const fibM = normalized.match(/^(?:fibonacci|fib)\s*\(?\s*(\d+)\s*\)?$/i);
  if (fibM) {
    const n = Number(fibM[1]);
    if (n < 0 || n > 2000) {
      return {
        id: crypto.randomUUID(),
        query,
        normalizedQuery: normalized,
        domain: 'number-theory',
        operation: 'Fibonacci Number',
        status: 'error',
        computationType: 'exact',
        errorMessage: 'Fibonacci index must satisfy 0 ≤ n ≤ 2000.',
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    }
    const val = fibonacciBigInt(n).toString();
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: normalized,
      domain: 'number-theory',
      operation: `Fibonacci Number F_${n}`,
      status: 'success',
      computationType: 'exact',
      exactResult: val,
      exactLatex: `F_{${n}} = ${val}`,
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  return null;
}
