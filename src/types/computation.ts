export type ComputationDomain =
  | 'arithmetic'
  | 'algebra'
  | 'calculus'
  | 'linear-algebra'
  | 'statistics'
  | 'probability'
  | 'geometry'
  | 'trigonometry'
  | 'number-theory'
  | 'numerical'
  | 'physics'
  | 'chemistry'
  | 'engineering'
  | 'units'
  | 'graphing'
  | 'knowledge';

export type ComputationStatus = 'success' | 'ambiguous' | 'unsupported' | 'error';

export type ComputationType = 'exact' | 'approximate' | 'symbolic' | 'numerical' | 'reference';

export type AngleUnit = 'rad' | 'deg';

export type MeasurementSystem = 'SI' | 'Imperial';

export type ThemeMode = 'dark' | 'light';

export interface CalculationStep {
  title: string;
  expression?: string;
  latex?: string;
  detail?: string;
}

export interface IntermediateValue {
  label: string;
  value: string;
  unit?: string;
  latex?: string;
}

export interface GraphTrace2D {
  name: string;
  x: Array<number | null>;
  y: Array<number | null>;
  mode?: 'lines' | 'markers' | 'lines+markers';
  fill?: 'none' | 'tozeroy';
  color?: string;
  dash?: 'solid' | 'dash' | 'dot';
}

export interface GraphSpec2D {
  kind: '2d' | 'parametric' | 'polar' | 'scatter-regression';
  title: string;
  xLabel: string;
  yLabel: string;
  traces: GraphTrace2D[];
  xRange?: [number, number];
  yRange?: [number, number];
}

export interface GraphSpecHistogram {
  kind: 'histogram';
  title: string;
  xLabel: string;
  yLabel: string;
  values: number[];
  name?: string;
}

export interface GraphSpecBar {
  kind: 'bar';
  title: string;
  xLabel: string;
  yLabel: string;
  x: Array<string | number>;
  y: number[];
  name?: string;
}

export interface GraphSpecSurface3D {
  kind: '3d-surface';
  title: string;
  xLabel: string;
  yLabel: string;
  zLabel: string;
  x: number[];
  y: number[];
  z: Array<Array<number | null>>;
}

export type GraphSpec = GraphSpec2D | GraphSpecHistogram | GraphSpecBar | GraphSpecSurface3D;

export interface ReferenceSource {
  name: string;
  date: string;
  note: string;
}

export interface ClarificationOption {
  label: string;
  query: string;
}

export interface ComputationOptions {
  angleUnit: AngleUnit;
  precision: number;
  measurementSystem: MeasurementSystem;
  locale: string;
}

export interface ComputationResult {
  id: string;
  query: string;
  normalizedQuery: string;
  domain: ComputationDomain;
  operation: string;
  status: ComputationStatus;
  computationType: ComputationType;
  exactResult?: string;
  exactLatex?: string;
  approximateResult?: string;
  numericValue?: number;
  units?: string;
  formula?: string;
  formulaLatex?: string;
  substitution?: string;
  steps?: CalculationStep[];
  intermediateValues?: IntermediateValue[];
  graph?: GraphSpec;
  explanation?: string;
  assumptions?: string[];
  warnings?: string[];
  limitations?: string[];
  relatedQueries?: string[];
  clarificationOptions?: ClarificationOption[];
  errorMessage?: string;
  executionTimeMs: number;
  timestamp: number;
  referenceSource?: ReferenceSource;
}

export interface HistoryEntry {
  id: string;
  query: string;
  domain: ComputationDomain;
  operation: string;
  summaryResult: string;
  status: ComputationStatus;
  timestamp: number;
  result: ComputationResult;
}

export interface SavedComputation {
  id: string;
  title: string;
  collection: string;
  notes?: string;
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
  result: ComputationResult;
}

export interface DatasetColumnStats {
  name: string;
  type: 'numeric' | 'categorical';
  count: number;
  missingCount: number;
  mean?: number;
  median?: number;
  stdDev?: number;
  min?: number;
  max?: number;
}

export interface DatasetRecord {
  id: string;
  name: string;
  format: 'csv' | 'json' | 'txt';
  sizeBytes: number;
  rowCount: number;
  columns: string[];
  rows: Array<Record<string, string | number | null>>;
  columnStats: DatasetColumnStats[];
  isSample?: boolean;
  createdAt: number;
}

export interface UserPreferences {
  theme: ThemeMode;
  angleUnit: AngleUnit;
  precision: number;
  measurementSystem: MeasurementSystem;
  locale: string;
  enableAiExplanations: boolean;
}

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
  providerId: string;
}

export type PersistenceBackendMode = 'local-guest' | 'firebase-cloud';
