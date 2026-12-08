export type InterpretedIntent =
  | { kind: 'derivative'; expr: string; variable: string; order: number }
  | { kind: 'integral'; expr: string; variable: string; bounds: { aExpr: string; bExpr: string } | null }
  | { kind: 'limit'; expr: string; variable: string; target: string }
  | { kind: 'plot2d'; expressions: string[]; xRange?: [number, number] }
  | { kind: 'plot3d'; expr: string; range?: [number, number] }
  | { kind: 'parametric'; xExpr: string; yExpr: string }
  | { kind: 'polar'; rExpr: string }
  | { kind: 'solve'; equation: string }
  | { kind: 'simplify'; expr: string }
  | { kind: 'expand'; expr: string }
  | { kind: 'factor'; expr: string }
  | { kind: 'matrix-unary'; op: 'det' | 'inv' | 'transpose' | 'rank' | 'rref' | 'eigs' | 'trace'; rawMatrix: string }
  | { kind: 'matrix-binary'; op: 'add' | 'sub' | 'mul' | 'solve'; rawA: string; rawB: string }
  | { kind: 'unit-convert'; value: number; fromUnit: string; toUnit: string }
  | { kind: 'stats-summary'; metric: 'summary' | 'mean' | 'median' | 'mode' | 'variance' | 'std' | 'quartiles'; numbers: number[]; isPopulation: boolean }
  | { kind: 'regression'; points: Array<[number, number]> }
  | { kind: 'confidence-interval'; mean: number; sd: number; n: number; level: number }
  | { kind: 'combinatorics'; op: 'ncr' | 'npr'; n: number; r: number }
  | { kind: 'bayes'; pA: number; pBGivenA: number; pBGivenNotA: number }
  | { kind: 'binomial'; n: number; p: number; k: number }
  | { kind: 'normal'; mean: number; sd: number; x: number }
  | { kind: 'poisson'; lambda: number; k: number }
  | { kind: 'newton'; expr: string; x0: number }
  | { kind: 'bisection'; expr: string; a: number; b: number }
  | { kind: 'molar-mass'; formula: string }
  | { kind: 'balance-chemical'; equation: string }
  | { kind: 'chemistry' }
  | { kind: 'physics' }
  | { kind: 'engineering' }
  | { kind: 'geometry' }
  | { kind: 'number-theory' }
  | { kind: 'trigonometry'; fn: string; arg: string; explicitUnit: 'rad' | 'deg' | null }
  | { kind: 'knowledge'; topic: string }
  | { kind: 'ambiguous-expr'; expr: string }
  | { kind: 'arithmetic'; expr: string };

function stripQuestionWrapper(s: string): string {
  return s
    .replace(/^(?:what\s+is|calculate|compute|find|evaluate|determine|please)\s+(?:the\s+)?/i, '')
    .replace(/\?+$/, '')
    .trim();
}

export function interpretQuery(normalized: string): InterpretedIntent {
  const s = normalized.trim();
  const stripped = stripQuestionWrapper(s);

  // 1. Chemical equation balancing: "balance Fe + O2 -> Fe2O3" or any arrow equation
  const balM = stripped.match(/^(?:balance\s+(?:the\s+)?(?:chemical\s+)?(?:equation\s+)?:?\s*)?([A-Za-z0-9()[\]+\s·.]+(?:->|=>)[A-Za-z0-9()[\]+\s·.]+)$/i);
  if (balM && /->|=>/.test(balM[1])) {
    return { kind: 'balance-chemical', equation: balM[1].trim() };
  }

  // 2. Molar / Molecular mass
  const molarM = stripped.match(/^(?:molar|molecular)\s+(?:mass|weight)\s+(?:of\s+)?([A-Za-z0-9()[\]·.]+)$/i);
  if (molarM) {
    return { kind: 'molar-mass', formula: molarM[1].trim() };
  }

  // 3. Unit conversion: "convert 75 miles per hour to meters per second" or "75 km/h to m/s" or "100 C in F"
  const convM = stripped.match(
    /^(?:convert\s+)?(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\s*([a-zA-Z°/^\d\s-]+?)\s+(?:to|in|into)\s+([a-zA-Z°/^\d\s-]+)$/i
  );
  if (convM && !/\b(from|percent|mod)\b/i.test(convM[2])) {
    return {
      kind: 'unit-convert',
      value: Number(convM[1]),
      fromUnit: convM[2].trim(),
      toUnit: convM[3].trim(),
    };
  }

  // 4. Derivatives
  const orderDerivM = stripped.match(
    /^(?:(second|2nd|third|3rd|fourth|4th)\s+derivative\s+(?:of\s+)?|d\^?(\d)\/d([a-zA-Z])\^?\d\s+)(.+?)(?:\s+(?:with\s+respect\s+to|wrt)\s+([a-zA-Z]))?$/i
  );
  if (orderDerivM) {
    const wordMap: Record<string, number> = { second: 2, '2nd': 2, third: 3, '3rd': 3, fourth: 4, '4th': 4 };
    const order = orderDerivM[1] ? wordMap[orderDerivM[1].toLowerCase()] : Number(orderDerivM[2]);
    const variable = orderDerivM[3] ?? orderDerivM[5] ?? 'x';
    return { kind: 'derivative', expr: orderDerivM[4].trim(), variable, order };
  }

  const derivM = stripped.match(
    /^(?:(?:partial\s+)?derivative\s+(?:of\s+)?|differentiate\s+|d\/d([a-zA-Z])\s*)(.+?)(?:\s+(?:with\s+respect\s+to|wrt)\s+([a-zA-Z]))?$/i
  );
  if (derivM) {
    const variable = derivM[1] ?? derivM[3] ?? 'x';
    return { kind: 'derivative', expr: derivM[2].trim(), variable, order: 1 };
  }

  // 5. Integrals
  const defIntM = stripped.match(
    /^(?:numerical(?:ly)?\s+)?(?:integrate|integral\s+of|∫)\s+(.+?)\s+from\s+([^\s]+(?:\s*[^\s]+)*?)\s+to\s+([^\s]+(?:\s*[^\s]+)*?)(?:\s+d([a-zA-Z]))?$/i
  );
  if (defIntM) {
    return {
      kind: 'integral',
      expr: defIntM[1].replace(/\bd[a-zA-Z]\s*$/i, '').trim(),
      variable: defIntM[4] ?? 'x',
      bounds: { aExpr: defIntM[2].trim(), bExpr: defIntM[3].trim() },
    };
  }

  const indefIntM = stripped.match(/^(?:integrate|integral\s+of|antiderivative\s+of|∫)\s+(.+?)(?:\s+d([a-zA-Z]))?$/i);
  if (indefIntM) {
    return {
      kind: 'integral',
      expr: indefIntM[1].replace(/\bd[a-zA-Z]\s*$/i, '').trim(),
      variable: indefIntM[2] ?? 'x',
      bounds: null,
    };
  }

  // 6. Limits: "limit of sin(x)/x as x -> 0" or "lim x->0 sin(x)/x"
  const limM1 = stripped.match(/^(?:limit\s+(?:of\s+)?)(.+?)\s+as\s+([a-zA-Z])\s*(?:->|→|approaches)\s*([^\s]+)$/i);
  if (limM1) {
    return { kind: 'limit', expr: limM1[1].trim(), variable: limM1[2], target: limM1[3].trim() };
  }
  const limM2 = stripped.match(/^lim\s+([a-zA-Z])\s*(?:->|→)\s*([^\s]+)\s+(.+)$/i);
  if (limM2) {
    return { kind: 'limit', expr: limM2[3].trim(), variable: limM2[1], target: limM2[2].trim() };
  }

  // 7. Graphing: 3D, parametric, polar, 2D multi-function
  const plot3dM = stripped.match(/^(?:plot3d|surface\s+plot|3d\s+plot)\s+(?:z\s*=\s*)?(.+)$/i);
  if (plot3dM) {
    return { kind: 'plot3d', expr: plot3dM[1].trim() };
  }

  const paramM = stripped.match(/^parametric\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)$/i);
  if (paramM) {
    return { kind: 'parametric', xExpr: paramM[1].trim(), yExpr: paramM[2].trim() };
  }

  const polarM = stripped.match(/^polar\s+(?:r\s*=\s*)?(.+)$/i);
  if (polarM) {
    return { kind: 'polar', rExpr: polarM[1].trim() };
  }

  const plot2dM = stripped.match(
    /^(?:plot|graph)\s+(.+?)(?:\s+on\s+the\s+same\s+(?:graph|plot|axes))?(?:\s+from\s+(-?\d+(?:\.\d+)?)\s+to\s+(-?\d+(?:\.\d+)?))?$/i
  );
  if (plot2dM) {
    const exprs = plot2dM[1]
      .replace(/^(?:y\s*=\s*|f\(x\)\s*=\s*)/i, '')
      .split(/\s+and\s+|,\s*/)
      .map((e) => e.replace(/^(?:y\s*=\s*|f\(x\)\s*=\s*)/i, '').trim())
      .filter(Boolean);
    const xRange: [number, number] | undefined =
      plot2dM[2] !== undefined && plot2dM[3] !== undefined ? [Number(plot2dM[2]), Number(plot2dM[3])] : undefined;
    return { kind: 'plot2d', expressions: exprs, xRange };
  }

  // 8. Matrix unary & binary operations
  const matUnaryM = stripped.match(
    /^(?:the\s+)?(det(?:erminant)?|inv(?:erse)?|transpose|rank|rref|eigenvalues?(?:\s+and\s+eigenvectors?)?|trace)\s+(?:of\s+)?(\[\s*\[[\s\S]+\]\s*\]|\[[\d.,;\s-]+\])$/i
  );
  if (matUnaryM) {
    const rawOp = matUnaryM[1].toLowerCase();
    const op =
      rawOp.startsWith('det') ? 'det' :
      rawOp.startsWith('inv') ? 'inv' :
      rawOp.startsWith('trans') ? 'transpose' :
      rawOp.startsWith('rank') ? 'rank' :
      rawOp.startsWith('rref') ? 'rref' :
      rawOp.startsWith('trace') ? 'trace' : 'eigs';
    return { kind: 'matrix-unary', op, rawMatrix: matUnaryM[2] };
  }

  const matBinM = stripped.match(/^(\[\s*\[[\s\S]+?\]\s*\])\s*([+*-])\s*(\[\s*\[[\s\S]+?\]\s*\])$/);
  if (matBinM) {
    const op = matBinM[2] === '+' ? 'add' : matBinM[2] === '-' ? 'sub' : 'mul';
    return { kind: 'matrix-binary', op, rawA: matBinM[1], rawB: matBinM[3] };
  }

  // 9. Algebra: solve, simplify, expand, factor
  const solveM = stripped.match(/^solve\s+(?:the\s+)?(?:system\s+)?(?:of\s+equations\s+)?(.+)$/i);
  if (solveM) {
    return { kind: 'solve', equation: solveM[1].trim() };
  }

  // Direct equation with "=" (when not a physics/stats/probability param list)
  if (
    s.includes('=') &&
    !/\b(ohms?\s+law|ideal\s+gas|kinetic\s+energy|potential\s+energy|kinematics|binomial|normal|poisson|bayes|confidence|newton|bisection|polar|ph)\b/i.test(s)
  ) {
    return { kind: 'solve', equation: s };
  }

  const simpM = stripped.match(/^simplify\s+(.+)$/i);
  if (simpM) return { kind: 'simplify', expr: simpM[1].trim() };

  const expM = stripped.match(/^expand\s+(.+)$/i);
  if (expM) return { kind: 'expand', expr: expM[1].trim() };

  const facM = stripped.match(/^factor\s+(?:polynomial\s+)?(.+)$/i);
  if (facM && !/^\d+$/.test(facM[1].trim())) {
    return { kind: 'factor', expr: facM[1].trim() };
  }

  // 10. Regression: "linear regression (1,2), (2,4), (3,5)"
  if (/\b(?:linear\s+)?regression\b|\bcorrelation\b/i.test(stripped)) {
    const pts: Array<[number, number]> = [];
    const ptRe = /\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/g;
    let m: RegExpExecArray | null;
    while ((m = ptRe.exec(stripped)) !== null) {
      pts.push([Number(m[1]), Number(m[2])]);
    }
    return { kind: 'regression', points: pts };
  }

  // 11. Confidence interval: "confidence interval mean=50 sd=8 n=36 level=0.95"
  if (/\bconfidence\s+interval\b/i.test(stripped)) {
    const mean = Number(stripped.match(/\bmean\s*=?\s*(-?\d+(?:\.\d+)?)/i)?.[1] ?? NaN);
    const sd = Number(stripped.match(/\b(?:sd|std|sigma)\s*=?\s*(-?\d+(?:\.\d+)?)/i)?.[1] ?? NaN);
    const n = Number(stripped.match(/\bn\s*=?\s*(\d+)/i)?.[1] ?? NaN);
    const level = Number(stripped.match(/\b(?:level|conf)\s*=?\s*(0\.\d+)/i)?.[1] ?? 0.95);
    return { kind: 'confidence-interval', mean, sd, n, level };
  }

  // 12. Descriptive Statistics
  const statM = stripped.match(
    /^(?:(population|sample)\s+)?(mean|average|median|mode|variance|standard\s+deviation|std\s*dev|quartiles|summary|stats|statistics)\s*(?:of|:)?\s*([\d.,\s-]+)$/i
  );
  if (statM) {
    const isPopulation = (statM[1] ?? '').toLowerCase() === 'population';
    const rawMetric = statM[2].toLowerCase();
    const metric =
      rawMetric.includes('mean') || rawMetric.includes('average') ? 'mean' :
      rawMetric.includes('median') ? 'median' :
      rawMetric.includes('mode') ? 'mode' :
      rawMetric.includes('variance') ? 'variance' :
      rawMetric.includes('standard') || rawMetric.includes('std') ? 'std' :
      rawMetric.includes('quart') ? 'quartiles' : 'summary';

    const nums = statM[3]
      .split(/[,\s]+/)
      .filter(Boolean)
      .map(Number)
      .filter((v) => Number.isFinite(v));
    return { kind: 'stats-summary', metric, numbers: nums, isPopulation };
  }

  // 13. Probability: Combinatorics, Bayes, Binomial, Normal, Poisson
  const combM = stripped.match(/^(C|P)\s*\(\s*(\d+)\s*,\s*(\d+)\s*\)$/i) ?? stripped.match(/^(\d+)\s*(C|P)\s*(\d+)$/i);
  if (combM) {
    const isPrefix = combM[1].toUpperCase() === 'C' || combM[1].toUpperCase() === 'P';
    const op = (isPrefix ? combM[1] : combM[2]).toUpperCase() === 'C' ? 'ncr' : 'npr';
    const n = Number(isPrefix ? combM[2] : combM[1]);
    const r = Number(combM[3]);
    return { kind: 'combinatorics', op, n, r };
  }

  if (/\bbayes\b/i.test(stripped)) {
    const pA = Number(stripped.match(/P\(A\)\s*=\s*([\d.]+)/i)?.[1] ?? NaN);
    const pBA = Number(stripped.match(/P\(B\s*\|\s*A\)\s*=\s*([\d.]+)/i)?.[1] ?? NaN);
    const pBNotA = Number(stripped.match(/P\(B\s*\|\s*(?:not\s+A|!A|~A)\)\s*=\s*([\d.]+)/i)?.[1] ?? NaN);
    return { kind: 'bayes', pA, pBGivenA: pBA, pBGivenNotA: pBNotA };
  }

  if (/\bbinomial\b/i.test(stripped)) {
    const n = Number(stripped.match(/\bn\s*=?\s*(\d+)/i)?.[1] ?? NaN);
    const p = Number(stripped.match(/\bp\s*=?\s*([\d.]+)/i)?.[1] ?? NaN);
    const k = Number(stripped.match(/\bk\s*=?\s*(\d+)/i)?.[1] ?? NaN);
    return { kind: 'binomial', n, p, k };
  }

  if (/\bnormal\b/i.test(stripped)) {
    const mean = Number(stripped.match(/\b(?:mean|mu)\s*=?\s*(-?\d+(?:\.\d+)?)/i)?.[1] ?? 0);
    const sd = Number(stripped.match(/\b(?:sd|std|sigma)\s*=?\s*(-?\d+(?:\.\d+)?)/i)?.[1] ?? 1);
    const x = Number(stripped.match(/\bx\s*=?\s*(-?\d+(?:\.\d+)?)/i)?.[1] ?? NaN);
    return { kind: 'normal', mean, sd, x };
  }

  if (/\bpoisson\b/i.test(stripped)) {
    const lambda = Number(stripped.match(/\b(?:lambda|rate)\s*=?\s*([\d.]+)/i)?.[1] ?? NaN);
    const k = Number(stripped.match(/\bk\s*=?\s*(\d+)/i)?.[1] ?? NaN);
    return { kind: 'poisson', lambda, k };
  }

  // 14. Numerical root finding
  const newtonM = stripped.match(/^newton(?:-raphson)?\s+(.+?)\s+x0\s*=?\s*(-?\d+(?:\.\d+)?)$/i);
  if (newtonM) {
    return { kind: 'newton', expr: newtonM[1].trim(), x0: Number(newtonM[2]) };
  }
  const bisectM = stripped.match(/^bisection\s+(.+?)\s+(?:on\s+)?\[\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\]$/i);
  if (bisectM) {
    return { kind: 'bisection', expr: bisectM[1].trim(), a: Number(bisectM[2]), b: Number(bisectM[3]) };
  }

  // 15. Number theory
  if (/^(?:is\s+-?\d+\s+(?:a\s+)?prime|isprime\(|prime\s+factor|factorize\s+\d+|(?:gcd|lcm)\b|.*?\bmod\b|\bfib(?:onacci)?\b)/i.test(stripped)) {
    return { kind: 'number-theory' };
  }

  // 16. Chemistry (pH, dilution)
  if (/\b(?:ph\b|dilution\b)/i.test(stripped)) {
    return { kind: 'chemistry' };
  }

  // 17. Engineering
  if (/\b(?:ohm'?s?\s+law|electrical\s+power|(?:parallel|series)\s+resistors?|stress\b)/i.test(stripped)) {
    return { kind: 'engineering' };
  }

  // 18. Physics
  if (/\b(?:kinetic\s+energy|potential\s+energy|newton|gravitation|ideal\s+gas|kinematics|wave\b|coulomb)\b/i.test(stripped)) {
    return { kind: 'physics' };
  }

  // 19. Geometry
  if (/\b(?:circle|sphere|cylinder|cone|triangle|distance\s+(?:between\s+)?\()\b/i.test(stripped)) {
    return { kind: 'geometry' };
  }

  // 20. Explicit Trigonometry single-call: sin(30 deg), cos(pi/4), atan(1)
  const trigM = stripped.match(/^(sin|cos|tan|csc|sec|cot|asin|acos|atan|sinh|cosh|tanh)\s*\(\s*([^)]+?)\s*(deg(?:rees?)?|rad(?:ians?)?)?\s*\)$/i);
  if (trigM) {
    const unitHint = trigM[3] ? (trigM[3].toLowerCase().startsWith('d') ? 'deg' : 'rad') : null;
    return { kind: 'trigonometry', fn: trigM[1], arg: trigM[2], explicitUnit: unitHint };
  }

  // 21. Knowledge & physical constants lookup
  if (/^(?:what\s+is\s+|define\s+|explain\s+|constant\s+)?[a-zA-Z\s-]+$/i.test(s) && !/\d/.test(s)) {
    return { kind: 'knowledge', topic: stripped };
  }

  // 22. Bare symbolic expression in x without command (e.g., "x^2 + 3x - 4") -> clarify!
  if (/^[a-zA-Z0-9\s+\-*/^().]+$/.test(s) && /\bx\b/.test(s) && !/\b(exp|max|min)\b/.test(s)) {
    return { kind: 'ambiguous-expr', expr: s };
  }

  // 23. Default: arithmetic / math expression
  return { kind: 'arithmetic', expr: stripped };
}
