import type { ComputationOptions, ComputationResult } from '../../types/computation';
import { validateAndNormalizeQuery } from '../validation/inputValidator';
import { interpretQuery } from '../interpreter/queryInterpreter';
import { runArithmetic } from '../arithmetic/arithmeticEngine';
import { expandExpression, factorPolynomial, simplifyExpression, solveEquation } from '../algebra/algebraEngine';
import { runDerivative, runIntegral, runLimit } from '../calculus/calculusEngine';
import { parseMatrixLiteral, runMatrixBinaryOp, runMatrixUnaryOp } from '../linear-algebra/linearAlgebraEngine';
import { runConfidenceIntervalZ, runLinearRegression, runStatisticsQuery } from '../statistics/statisticsEngine';
import { runBayesTheorem, runBinomialDistribution, runCombinatorics, runNormalDistribution, runPoissonDistribution } from '../probability/probabilityEngine';
import { runGeometryQuery } from '../geometry/geometryEngine';
import { runTrigonometryQuery } from '../trigonometry/trigonometryEngine';
import { runNumberTheoryQuery } from '../number-theory/numberTheoryEngine';
import { runBisection, runNewtonRaphson } from '../numerical/numericalEngine';
import { convertUnitValue } from '../units/unitConversionEngine';
import { runPhysicsQuery } from '../scientific/physicsEngine';
import { runBalanceChemicalEquation, runChemistryQuery, runMolarMass } from '../scientific/chemistryEngine';
import { runEngineeringQuery } from '../scientific/engineeringEngine';
import { runParametricPlot, runPlot2D, runPolarPlot, runSurface3DPlot } from '../graphing/graphingEngine';
import { KNOWLEDGE_CONCEPTS, PHYSICAL_CONSTANTS } from '../constants/scientificConstants';
import { formatNumericValue } from '../formatting/mathFormat';

export const DEFAULT_COMPUTATION_OPTIONS: ComputationOptions = {
  angleUnit: 'rad',
  precision: 10,
  measurementSystem: 'SI',
  locale: 'en-US',
};

function runKnowledgeLookup(query: string, topic: string, options: ComputationOptions): ComputationResult {
  const start = performance.now();
  const lower = topic.toLowerCase().trim();

  // Check CODATA physical constants first
  const constant = PHYSICAL_CONSTANTS.find(
    (c) =>
      c.name.toLowerCase() === lower ||
      c.symbol.toLowerCase() === lower ||
      c.aliases.some((a) => a.toLowerCase() === lower || lower.includes(a.toLowerCase()))
  );

  if (constant) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: topic,
      domain: 'knowledge',
      operation: `Physical Constant Reference — ${constant.name}`,
      status: 'success',
      computationType: 'reference',
      exactResult: `${constant.exactValueString} ${constant.unit}`,
      exactLatex: `${constant.latexSymbol} = ${constant.exactValueString}\\;\\text{${constant.unit}}`,
      approximateResult: `${formatNumericValue(constant.value, options.precision, options.locale)} ${constant.unit}`,
      numericValue: constant.value,
      units: constant.unit,
      explanation: constant.description,
      intermediateValues: [
        { label: 'Symbol', value: constant.symbol },
        { label: 'Uncertainty', value: constant.uncertainty },
      ],
      referenceSource: constant.source,
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  // Check scientific & mathematical concept definitions
  const concept = KNOWLEDGE_CONCEPTS.find(
    (c) => c.term.toLowerCase() === lower || lower.includes(c.term.toLowerCase()) || c.id === lower
  );

  if (concept) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: topic,
      domain: 'knowledge',
      operation: `${concept.domain} Reference — ${concept.term}`,
      status: 'success',
      computationType: 'reference',
      exactResult: concept.term,
      formulaLatex: concept.formulaLatex,
      explanation: concept.definition,
      assumptions: concept.assumptions,
      relatedQueries: concept.relatedQueries,
      referenceSource: {
        name: 'AxiomLab Local Scientific Reference Library',
        date: '2026',
        note: 'Curated static mathematical and physical reference definitions (no external live database call).',
      },
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  return {
    id: crypto.randomUUID(),
    query,
    normalizedQuery: topic,
    domain: 'knowledge',
    operation: 'Unsupported Knowledge Query',
    status: 'unsupported',
    computationType: 'reference',
    errorMessage: `No verified local computation or reference entry matches "${query}". Try entering a mathematical expression, equation, unit conversion, or supported scientific query.`,
    relatedQueries: [
      'derivative of x^3 + 2x',
      'convert 75 miles per hour to meters per second',
      'standard deviation of 12, 15, 17, 18, 20',
      'speed of light',
    ],
    executionTimeMs: performance.now() - start,
    timestamp: Date.now(),
  };
}

export function computeQuery(
  rawQuery: string,
  partialOptions: Partial<ComputationOptions> = {}
): ComputationResult {
  const start = performance.now();
  const options: ComputationOptions = { ...DEFAULT_COMPUTATION_OPTIONS, ...partialOptions };

  const validation = validateAndNormalizeQuery(rawQuery);
  if (!validation.valid) {
    return {
      id: crypto.randomUUID(),
      query: rawQuery,
      normalizedQuery: validation.normalized,
      domain: 'arithmetic',
      operation: 'Input Validation',
      status: 'error',
      computationType: 'exact',
      errorMessage: validation.error ?? 'Invalid input.',
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  const normalized = validation.normalized;
  const intent = interpretQuery(normalized);

  switch (intent.kind) {
    case 'derivative':
      return runDerivative(rawQuery, intent.expr, intent.variable, intent.order, options);
    case 'integral':
      return runIntegral(rawQuery, intent.expr, intent.variable, intent.bounds, options);
    case 'limit':
      return runLimit(rawQuery, intent.expr, intent.variable, intent.target, options);
    case 'plot2d':
      return runPlot2D(rawQuery, intent.expressions, intent.xRange ?? [-10, 10], options);
    case 'plot3d':
      return runSurface3DPlot(rawQuery, intent.expr);
    case 'parametric':
      return runParametricPlot(rawQuery, intent.xExpr, intent.yExpr);
    case 'polar':
      return runPolarPlot(rawQuery, intent.rExpr);
    case 'solve':
      return solveEquation(rawQuery, intent.equation, options);
    case 'simplify':
      return simplifyExpression(rawQuery, intent.expr, options);
    case 'expand':
      return expandExpression(rawQuery, intent.expr);
    case 'factor':
      return factorPolynomial(rawQuery, intent.expr);
    case 'matrix-unary': {
      const mat = parseMatrixLiteral(intent.rawMatrix);
      if (!mat) {
        return {
          id: crypto.randomUUID(),
          query: rawQuery,
          normalizedQuery: normalized,
          domain: 'linear-algebra',
          operation: 'Matrix Parsing',
          status: 'error',
          computationType: 'exact',
          errorMessage: 'Invalid matrix syntax. Use [[1, 2], [3, 4]] or [1, 2; 3, 4] with equal row lengths.',
          executionTimeMs: performance.now() - start,
          timestamp: Date.now(),
        };
      }
      return runMatrixUnaryOp(rawQuery, intent.op, mat, options);
    }
    case 'matrix-binary': {
      const m1 = parseMatrixLiteral(intent.rawA);
      const m2 = parseMatrixLiteral(intent.rawB);
      if (!m1 || !m2) {
        return {
          id: crypto.randomUUID(),
          query: rawQuery,
          normalizedQuery: normalized,
          domain: 'linear-algebra',
          operation: 'Matrix Parsing',
          status: 'error',
          computationType: 'exact',
          errorMessage: 'Both operands must be valid matrices like [[1,2],[3,4]].',
          executionTimeMs: performance.now() - start,
          timestamp: Date.now(),
        };
      }
      return runMatrixBinaryOp(rawQuery, intent.op, m1, m2, options);
    }
    case 'unit-convert':
      return convertUnitValue(rawQuery, intent.value, intent.fromUnit, intent.toUnit, options);
    case 'stats-summary':
      return runStatisticsQuery(rawQuery, intent.metric, intent.numbers, intent.isPopulation, options);
    case 'regression':
      return runLinearRegression(rawQuery, intent.points, options);
    case 'confidence-interval':
      return runConfidenceIntervalZ(rawQuery, intent.mean, intent.sd, intent.n, intent.level, options);
    case 'combinatorics':
      return runCombinatorics(rawQuery, intent.op, intent.n, intent.r);
    case 'bayes':
      return runBayesTheorem(rawQuery, intent.pA, intent.pBGivenA, intent.pBGivenNotA, options);
    case 'binomial':
      return runBinomialDistribution(rawQuery, intent.n, intent.p, intent.k, options);
    case 'normal':
      return runNormalDistribution(rawQuery, intent.mean, intent.sd, intent.x, options);
    case 'poisson':
      return runPoissonDistribution(rawQuery, intent.lambda, intent.k, options);
    case 'newton':
      return runNewtonRaphson(rawQuery, intent.expr, intent.x0, options);
    case 'bisection':
      return runBisection(rawQuery, intent.expr, intent.a, intent.b, options);
    case 'molar-mass':
      return runMolarMass(rawQuery, intent.formula, options);
    case 'balance-chemical':
      return runBalanceChemicalEquation(rawQuery, intent.equation);
    case 'chemistry': {
      const res = runChemistryQuery(rawQuery, normalized, options);
      if (res) return res;
      return runArithmetic(rawQuery, normalized, options);
    }
    case 'engineering': {
      const res = runEngineeringQuery(rawQuery, normalized, options);
      if (res) return res;
      return runArithmetic(rawQuery, normalized, options);
    }
    case 'physics': {
      const res = runPhysicsQuery(rawQuery, normalized, options);
      if (res) return res;
      return runArithmetic(rawQuery, normalized, options);
    }
    case 'geometry': {
      const res = runGeometryQuery(rawQuery, normalized, options);
      if (res) return res;
      return runArithmetic(rawQuery, normalized, options);
    }
    case 'number-theory': {
      const res = runNumberTheoryQuery(rawQuery, normalized);
      if (res) return res;
      return runArithmetic(rawQuery, normalized, options);
    }
    case 'trigonometry':
      return runTrigonometryQuery(rawQuery, intent.fn, intent.arg, intent.explicitUnit, options);
    case 'knowledge':
      return runKnowledgeLookup(rawQuery, intent.topic, options);
    case 'ambiguous-expr':
      return {
        id: crypto.randomUUID(),
        query: rawQuery,
        normalizedQuery: normalized,
        domain: 'algebra',
        operation: 'Clarification Needed',
        status: 'ambiguous',
        computationType: 'symbolic',
        explanation: `"${intent.expr}" is a symbolic expression in x without an explicit operation. Choose how you would like to evaluate it:`,
        clarificationOptions: [
          { label: `Plot y = ${intent.expr}`, query: `plot ${intent.expr}` },
          { label: `Derivative d/dx (${intent.expr})`, query: `derivative of ${intent.expr}` },
          { label: `Solve ${intent.expr} = 0`, query: `solve ${intent.expr} = 0` },
          { label: `Factor ${intent.expr}`, query: `factor ${intent.expr}` },
        ],
        executionTimeMs: performance.now() - start,
        timestamp: Date.now(),
      };
    case 'arithmetic':
    default:
      return runArithmetic(rawQuery, intent.expr, options);
  }
}
