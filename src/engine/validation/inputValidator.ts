const MAX_QUERY_LENGTH = 1000;

const BLOCKED_PATTERNS = [
  /__proto__/i,
  /constructor\s*\(/i,
  /prototype/i,
  /\beval\b/i,
  /\bFunction\b/i,
  /\bprocess\b/i,
  /\brequire\b/i,
  /\bimport\b\s*\(/i,
  /<\s*script/i,
  /javascript:/i,
];

const NUMBER_WORDS: Record<string, string> = {
  zero: '0',
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
  ten: '10',
  eleven: '11',
  twelve: '12',
  thirteen: '13',
  fourteen: '14',
  fifteen: '15',
  sixteen: '16',
  seventeen: '17',
  eighteen: '18',
  nineteen: '19',
  twenty: '20',
  thirty: '30',
  forty: '40',
  fifty: '50',
  sixty: '60',
  seventy: '70',
  eighty: '80',
  ninety: '90',
};

const MULTIPLIER_WORDS: Record<string, number> = {
  hundred: 100,
  thousand: 1000,
  million: 1_000_000,
};

export interface ValidationOutcome {
  valid: boolean;
  sanitized: string;
  normalized: string;
  error?: string;
}

/**
 * Replaces simple English number words (e.g., "twenty-five", "eight hundred")
 * with numeric digits deterministically so natural-language queries parse cleanly.
 */
export function replaceNumberWords(input: string): string {
  // Handle hyphenated tens-ones like "twenty-five"
  let out = input.replace(
    /\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[-\s]+(one|two|three|four|five|six|seven|eight|nine)\b/gi,
    (_, tens: string, ones: string) => {
      const t = Number(NUMBER_WORDS[tens.toLowerCase()]);
      const o = Number(NUMBER_WORDS[ones.toLowerCase()]);
      return String(t + o);
    }
  );

  // Handle "<number> hundred/thousand/million"
  out = out.replace(
    /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\s+(hundred|thousand|million)\b/gi,
    (_, baseWord: string, multWord: string) => {
      const base = /^\d+$/.test(baseWord)
        ? Number(baseWord)
        : Number(NUMBER_WORDS[baseWord.toLowerCase()]);
      const mult = MULTIPLIER_WORDS[multWord.toLowerCase()];
      return String(base * mult);
    }
  );

  // Replace standalone number words (avoid replacing "one" inside phrases like "one-sample")
  out = out.replace(
    /\b(zero|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b/gi,
    (match) => NUMBER_WORDS[match.toLowerCase()] ?? match
  );

  return out;
}

export function normalizeUnicodeMath(input: string): string {
  return input
    .replace(/\u00D7/g, '*')
    .replace(/\u00F7/g, '/')
    .replace(/\u2212/g, '-')
    .replace(/\u2013|\u2014/g, '-')
    .replace(/\u00B2/g, '^2')
    .replace(/\u00B3/g, '^3')
    .replace(/\u2074/g, '^4')
    .replace(/\u2075/g, '^5')
    .replace(/\u03C0/g, 'pi')
    .replace(/\u221E/g, 'infinity')
    .replace(/\u221A\(([^)]+)\)/g, 'sqrt($1)')
    .replace(/\u221A([A-Za-z0-9.]+)/g, 'sqrt($1)')
    .replace(/\u2248/g, '=')
    .replace(/\s+/g, ' ')
    .trim();
}

export function checkBalancedDelimiters(input: string): string | null {
  const stack: string[] = [];
  const pairs: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
  const closing = new Set([')', ']', '}']);

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (pairs[ch]) {
      stack.push(pairs[ch]);
    } else if (closing.has(ch)) {
      const expected = stack.pop();
      if (expected !== ch) {
        return `Unmatched delimiter '${ch}' at position ${i + 1}.`;
      }
    }
  }

  if (stack.length > 0) {
    return `Missing closing delimiter '${stack[stack.length - 1]}'.`;
  }
  return null;
}

export function validateAndNormalizeQuery(rawQuery: string): ValidationOutcome {
  if (typeof rawQuery !== 'string') {
    return { valid: false, sanitized: '', normalized: '', error: 'Query must be a text string.' };
  }

  const trimmed = rawQuery.trim();
  if (!trimmed) {
    return { valid: false, sanitized: '', normalized: '', error: 'Enter a mathematical expression, equation, or scientific query.' };
  }

  if (trimmed.length > MAX_QUERY_LENGTH) {
    return {
      valid: false,
      sanitized: trimmed.slice(0, MAX_QUERY_LENGTH),
      normalized: '',
      error: `Query exceeds maximum length of ${MAX_QUERY_LENGTH} characters.`,
    };
  }

  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        valid: false,
        sanitized: '',
        normalized: '',
        error: 'Query contains disallowed script or reserved identifier patterns.',
      };
    }
  }

  const sanitized = trimmed.replace(/[<>]/g, (ch) => (ch === '<' ? '<' : '>'));
  const normalized = replaceNumberWords(normalizeUnicodeMath(sanitized));

  // Skip strict bracket check for English questions that don't use mathematical brackets,
  // but check whenever any bracket appears.
  if (/[()[\]{}]/.test(normalized)) {
    const delimiterErr = checkBalancedDelimiters(normalized);
    if (delimiterErr) {
      return { valid: false, sanitized, normalized, error: delimiterErr };
    }
  }

  return { valid: true, sanitized, normalized };
}

/**
 * Normalizes implicit multiplication such as `2x`, `3(x+1)`, `(x+1)(x-1)`, `4sin(x)`
 * for mathjs parsing while preserving function calls like `sin(x)`, `log(10)`.
 */
export function normalizeImplicitMultiplication(expr: string): string {
  const knownFuncs = new Set([
    'sin', 'cos', 'tan', 'csc', 'sec', 'cot',
    'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh',
    'asinh', 'acosh', 'atanh',
    'sqrt', 'cbrt', 'abs', 'exp', 'ln', 'log', 'log10', 'log2',
    'floor', 'ceil', 'round', 'sign', 'det', 'inv', 'transpose',
  ]);

  let out = expr
    // Number followed by letter or '(' e.g. 2x -> 2*x, 3(x) -> 3*(x)
    .replace(/(\d)([a-zA-Z(])/g, '$1*$2')
    // ')' followed by '(' or letter or digit e.g. (x+1)(x-1) -> (x+1)*(x-1), (x)2 -> (x)*2
    .replace(/\)([a-zA-Z0-9(])/g, ')*$1');

  // Letter followed by '(' only when it's NOT a known function name: e.g. x(x+1) -> x*(x+1)
  out = out.replace(/([a-zA-Z]+)\(/g, (full, ident: string) => {
    if (knownFuncs.has(ident.toLowerCase())) {
      return `${ident}(`;
    }
    return `${ident}*(`;
  });

  return out;
}
