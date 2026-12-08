import type { ComputationOptions, ComputationResult } from '../../types/computation';
import { formatNumericValue, formatPlainNumber } from '../formatting/mathFormat';

export interface UnitDefinition {
  key: string;
  symbol: string;
  category:
    | 'Length'
    | 'Area'
    | 'Volume'
    | 'Mass'
    | 'Time'
    | 'Speed'
    | 'Acceleration'
    | 'Force'
    | 'Energy'
    | 'Power'
    | 'Pressure'
    | 'Temperature'
    | 'Frequency'
    | 'Angle'
    | 'Data Storage'
    | 'Electrical';
  toBase: (v: number) => number;
  fromBase: (b: number) => number;
  factorToBase?: number;
  aliases: string[];
}

function linearUnit(
  key: string,
  symbol: string,
  category: UnitDefinition['category'],
  factorToBase: number,
  aliases: string[]
): UnitDefinition {
  return {
    key,
    symbol,
    category,
    factorToBase,
    toBase: (v) => v * factorToBase,
    fromBase: (b) => b / factorToBase,
    aliases,
  };
}

export const UNIT_DEFINITIONS: UnitDefinition[] = [
  // Length (base: meter)
  linearUnit('m', 'm', 'Length', 1, ['m', 'meter', 'meters', 'metre', 'metres']),
  linearUnit('km', 'km', 'Length', 1000, ['km', 'kilometer', 'kilometers', 'kilometre', 'kilometres']),
  linearUnit('cm', 'cm', 'Length', 0.01, ['cm', 'centimeter', 'centimeters']),
  linearUnit('mm', 'mm', 'Length', 0.001, ['mm', 'millimeter', 'millimeters']),
  linearUnit('um', 'μm', 'Length', 1e-6, ['um', 'μm', 'micrometer', 'micrometers', 'micron', 'microns']),
  linearUnit('nm', 'nm', 'Length', 1e-9, ['nm', 'nanometer', 'nanometers']),
  linearUnit('mi', 'mi', 'Length', 1609.344, ['mi', 'mile', 'miles']),
  linearUnit('yd', 'yd', 'Length', 0.9144, ['yd', 'yard', 'yards']),
  linearUnit('ft', 'ft', 'Length', 0.3048, ['ft', 'foot', 'feet']),
  linearUnit('in', 'in', 'Length', 0.0254, ['in', 'inch', 'inches']),
  linearUnit('nmi', 'nmi', 'Length', 1852, ['nmi', 'nautical mile', 'nautical miles']),

  // Area (base: m^2)
  linearUnit('m2', 'm²', 'Area', 1, ['m2', 'm^2', 'm²', 'square meter', 'square meters']),
  linearUnit('km2', 'km²', 'Area', 1e6, ['km2', 'km^2', 'km²', 'square kilometer', 'square kilometers']),
  linearUnit('cm2', 'cm²', 'Area', 1e-4, ['cm2', 'cm^2', 'cm²', 'square centimeter', 'square centimeters']),
  linearUnit('ft2', 'ft²', 'Area', 0.09290304, ['ft2', 'ft^2', 'ft²', 'square foot', 'square feet']),
  linearUnit('acre', 'acre', 'Area', 4046.8564224, ['acre', 'acres']),
  linearUnit('ha', 'ha', 'Area', 10000, ['ha', 'hectare', 'hectares']),

  // Volume (base: m^3)
  linearUnit('m3', 'm³', 'Volume', 1, ['m3', 'm^3', 'm³', 'cubic meter', 'cubic meters', 'cubic metre', 'cubic metres']),
  linearUnit('L', 'L', 'Volume', 0.001, ['l', 'liter', 'liters', 'litre', 'litres']),
  linearUnit('mL', 'mL', 'Volume', 1e-6, ['ml', 'milliliter', 'milliliters', 'millilitre', 'millilitres']),
  linearUnit('cm3', 'cm³', 'Volume', 1e-6, ['cm3', 'cm^3', 'cm³', 'cc', 'cubic centimeter', 'cubic centimeters']),
  linearUnit('gal', 'gal', 'Volume', 0.003785411784, ['gal', 'gallon', 'gallons']),

  // Mass (base: kg)
  linearUnit('kg', 'kg', 'Mass', 1, ['kg', 'kilogram', 'kilograms']),
  linearUnit('g', 'g', 'Mass', 0.001, ['g', 'gram', 'grams']),
  linearUnit('mg', 'mg', 'Mass', 1e-6, ['mg', 'milligram', 'milligrams']),
  linearUnit('t', 't', 'Mass', 1000, ['t', 'tonne', 'tonnes', 'metric ton', 'metric tons']),
  linearUnit('lb', 'lb', 'Mass', 0.45359237, ['lb', 'lbs', 'pound', 'pounds']),
  linearUnit('oz', 'oz', 'Mass', 0.028349523125, ['oz', 'ounce', 'ounces']),

  // Time (base: s)
  linearUnit('s', 's', 'Time', 1, ['s', 'sec', 'second', 'seconds']),
  linearUnit('ms', 'ms', 'Time', 0.001, ['ms', 'millisecond', 'milliseconds']),
  linearUnit('min', 'min', 'Time', 60, ['min', 'minute', 'minutes']),
  linearUnit('h', 'h', 'Time', 3600, ['h', 'hr', 'hrs', 'hour', 'hours']),
  linearUnit('day', 'd', 'Time', 86400, ['d', 'day', 'days']),
  linearUnit('wk', 'wk', 'Time', 604800, ['wk', 'week', 'weeks']),
  linearUnit('yr', 'yr', 'Time', 31557600, ['yr', 'year', 'years']),

  // Speed (base: m/s)
  linearUnit('m/s', 'm/s', 'Speed', 1, ['m/s', 'mps', 'meter per second', 'meters per second', 'metre per second', 'metres per second']),
  linearUnit('km/h', 'km/h', 'Speed', 1 / 3.6, ['km/h', 'kph', 'kmh', 'kilometer per hour', 'kilometers per hour']),
  linearUnit('mph', 'mph', 'Speed', 0.44704, ['mph', 'mi/h', 'mile per hour', 'miles per hour']),
  linearUnit('knot', 'kn', 'Speed', 1852 / 3600, ['kn', 'kt', 'knot', 'knots']),
  linearUnit('ft/s', 'ft/s', 'Speed', 0.3048, ['ft/s', 'fps', 'foot per second', 'feet per second']),

  // Acceleration (base: m/s^2)
  linearUnit('m/s2', 'm/s²', 'Acceleration', 1, ['m/s2', 'm/s^2', 'm/s²']),
  linearUnit('g0', 'g₀', 'Acceleration', 9.80665, ['g0', 'gee', 'standard gravity']),
  linearUnit('ft/s2', 'ft/s²', 'Acceleration', 0.3048, ['ft/s2', 'ft/s^2', 'ft/s²']),

  // Force (base: N)
  linearUnit('N', 'N', 'Force', 1, ['n', 'newton', 'newtons']),
  linearUnit('kN', 'kN', 'Force', 1000, ['kn', 'kilonewton', 'kilonewtons']),
  linearUnit('lbf', 'lbf', 'Force', 4.4482216152605, ['lbf', 'pound-force', 'pounds-force']),
  linearUnit('dyn', 'dyn', 'Force', 1e-5, ['dyn', 'dyne', 'dynes']),

  // Energy (base: J)
  linearUnit('J', 'J', 'Energy', 1, ['j', 'joule', 'joules']),
  linearUnit('kJ', 'kJ', 'Energy', 1000, ['kj', 'kilojoule', 'kilojoules']),
  linearUnit('cal', 'cal', 'Energy', 4.184, ['cal', 'calorie', 'calories']),
  linearUnit('kcal', 'kcal', 'Energy', 4184, ['kcal', 'kilocalorie', 'kilocalories']),
  linearUnit('Wh', 'Wh', 'Energy', 3600, ['wh', 'watt-hour', 'watt-hours']),
  linearUnit('kWh', 'kWh', 'Energy', 3.6e6, ['kwh', 'kilowatt-hour', 'kilowatt-hours']),
  linearUnit('eV', 'eV', 'Energy', 1.602176634e-19, ['ev', 'electronvolt', 'electronvolts']),
  linearUnit('BTU', 'BTU', 'Energy', 1055.05585262, ['btu', 'btus']),

  // Power (base: W)
  linearUnit('W', 'W', 'Power', 1, ['w', 'watt', 'watts']),
  linearUnit('kW', 'kW', 'Power', 1000, ['kw', 'kilowatt', 'kilowatts']),
  linearUnit('MW', 'MW', 'Power', 1e6, ['mw', 'megawatt', 'megawatts']),
  linearUnit('hp', 'hp', 'Power', 745.6998715822702, ['hp', 'horsepower']),

  // Pressure (base: Pa)
  linearUnit('Pa', 'Pa', 'Pressure', 1, ['pa', 'pascal', 'pascals']),
  linearUnit('kPa', 'kPa', 'Pressure', 1000, ['kpa', 'kilopascal', 'kilopascals']),
  linearUnit('MPa', 'MPa', 'Pressure', 1e6, ['mpa', 'megapascal', 'megapascals']),
  linearUnit('bar', 'bar', 'Pressure', 1e5, ['bar', 'bars']),
  linearUnit('atm', 'atm', 'Pressure', 101325, ['atm', 'atmosphere', 'atmospheres']),
  linearUnit('psi', 'psi', 'Pressure', 6894.757293168361, ['psi']),
  linearUnit('mmHg', 'mmHg', 'Pressure', 133.322387415, ['mmhg', 'torr']),

  // Temperature (base: Kelvin — exact affine conversion)
  {
    key: 'K',
    symbol: 'K',
    category: 'Temperature',
    toBase: (v) => v,
    fromBase: (b) => b,
    aliases: ['k', 'kelvin', 'kelvins'],
  },
  {
    key: 'C',
    symbol: '°C',
    category: 'Temperature',
    toBase: (v) => v + 273.15,
    fromBase: (b) => b - 273.15,
    aliases: ['c', '°c', 'celsius', 'degc', 'centigrade'],
  },
  {
    key: 'F',
    symbol: '°F',
    category: 'Temperature',
    toBase: (v) => (v - 32) * (5 / 9) + 273.15,
    fromBase: (b) => (b - 273.15) * (9 / 5) + 32,
    aliases: ['f', '°f', 'fahrenheit', 'degf'],
  },
  {
    key: 'R',
    symbol: '°R',
    category: 'Temperature',
    toBase: (v) => v * (5 / 9),
    fromBase: (b) => b * (9 / 5),
    aliases: ['°r', 'rankine'],
  },

  // Frequency (base: Hz)
  linearUnit('Hz', 'Hz', 'Frequency', 1, ['hz', 'hertz']),
  linearUnit('kHz', 'kHz', 'Frequency', 1000, ['khz', 'kilohertz']),
  linearUnit('MHz', 'MHz', 'Frequency', 1e6, ['mhz', 'megahertz']),
  linearUnit('GHz', 'GHz', 'Frequency', 1e9, ['ghz', 'gigahertz']),

  // Angle (base: rad)
  linearUnit('rad', 'rad', 'Angle', 1, ['rad', 'radian', 'radians']),
  linearUnit('deg', '°', 'Angle', Math.PI / 180, ['deg', 'degree', 'degrees', '°']),
  linearUnit('grad', 'grad', 'Angle', Math.PI / 200, ['grad', 'gradian', 'gradians']),

  // Data Storage (base: Byte)
  linearUnit('B', 'B', 'Data Storage', 1, ['byte', 'bytes']),
  linearUnit('bit', 'bit', 'Data Storage', 0.125, ['bit', 'bits']),
  linearUnit('KB', 'KB', 'Data Storage', 1000, ['kb', 'kilobyte', 'kilobytes']),
  linearUnit('MB', 'MB', 'Data Storage', 1e6, ['mb', 'megabyte', 'megabytes']),
  linearUnit('GB', 'GB', 'Data Storage', 1e9, ['gb', 'gigabyte', 'gigabytes']),
  linearUnit('TB', 'TB', 'Data Storage', 1e12, ['tb', 'terabyte', 'terabytes']),
  linearUnit('KiB', 'KiB', 'Data Storage', 1024, ['kib', 'kibibyte', 'kibibytes']),
  linearUnit('MiB', 'MiB', 'Data Storage', 1048576, ['mib', 'mebibyte', 'mebibytes']),
  linearUnit('GiB', 'GiB', 'Data Storage', 1073741824, ['gib', 'gibibyte', 'gibibytes']),

  // Electrical (base units per sub-dimension — note we tag Electrical sub-dimensions carefully)
  linearUnit('V', 'V', 'Electrical', 1, ['v', 'volt', 'volts']),
  linearUnit('mV', 'mV', 'Electrical', 0.001, ['mv', 'millivolt', 'millivolts']),
  linearUnit('kV', 'kV', 'Electrical', 1000, ['kv', 'kilovolt', 'kilovolts']),
];

const ELECTRICAL_AMP_UNITS: UnitDefinition[] = [
  linearUnit('A', 'A', 'Electrical', 1, ['a', 'amp', 'amps', 'ampere', 'amperes']),
  linearUnit('mA', 'mA', 'Electrical', 0.001, ['ma', 'milliamp', 'milliamps', 'milliampere']),
];

const ELECTRICAL_OHM_UNITS: UnitDefinition[] = [
  linearUnit('ohm', 'Ω', 'Electrical', 1, ['ohm', 'ohms', 'ω']),
  linearUnit('kohm', 'kΩ', 'Electrical', 1000, ['kohm', 'kohms', 'kω', 'kilohm']),
  linearUnit('Mohm', 'MΩ', 'Electrical', 1e6, ['mohm', 'mohms', 'mω', 'megohm']),
];

const ALL_UNITS = [...UNIT_DEFINITIONS, ...ELECTRICAL_AMP_UNITS, ...ELECTRICAL_OHM_UNITS];

export function findUnit(raw: string): { unit: UnitDefinition; subGroup: string } | null {
  const cleaned = raw.trim().toLowerCase().replace(/^degrees?\s+/, '');
  // Preserve case-sensitive 'B' vs 'bit' or 'm' vs 'M' when exact symbol matches
  for (const u of UNIT_DEFINITIONS) {
    if (u.aliases.includes(cleaned) || u.symbol.toLowerCase() === cleaned) {
      return { unit: u, subGroup: u.category };
    }
  }
  for (const u of ELECTRICAL_AMP_UNITS) {
    if (u.aliases.includes(cleaned)) return { unit: u, subGroup: 'Electrical-Current' };
  }
  for (const u of ELECTRICAL_OHM_UNITS) {
    if (u.aliases.includes(cleaned)) return { unit: u, subGroup: 'Electrical-Resistance' };
  }
  return null;
}

export function convertUnitValue(
  query: string,
  value: number,
  fromRaw: string,
  toRaw: string,
  options: ComputationOptions
): ComputationResult {
  const start = performance.now();
  const fromFound = findUnit(fromRaw);
  const toFound = findUnit(toRaw);

  if (!fromFound) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: query,
      domain: 'units',
      operation: 'Unit Conversion',
      status: 'error',
      computationType: 'exact',
      errorMessage: `Unrecognized source unit "${fromRaw}".`,
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }
  if (!toFound) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: query,
      domain: 'units',
      operation: 'Unit Conversion',
      status: 'error',
      computationType: 'exact',
      errorMessage: `Unrecognized target unit "${toRaw}".`,
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  if (fromFound.subGroup !== toFound.subGroup) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: query,
      domain: 'units',
      operation: 'Dimensional Validation',
      status: 'error',
      computationType: 'exact',
      errorMessage: `Incompatible dimensions: cannot convert ${fromFound.unit.symbol} (${fromFound.subGroup}) to ${toFound.unit.symbol} (${toFound.subGroup}).`,
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  const baseVal = fromFound.unit.toBase(value);
  if (fromFound.unit.category === 'Temperature' && baseVal < 0) {
    return {
      id: crypto.randomUUID(),
      query,
      normalizedQuery: query,
      domain: 'units',
      operation: 'Temperature Conversion',
      status: 'error',
      computationType: 'exact',
      errorMessage: `Physical temperature ${value} ${fromFound.unit.symbol} is below absolute zero (0 K = -273.15 °C).`,
      executionTimeMs: performance.now() - start,
      timestamp: Date.now(),
    };
  }

  const converted = toFound.unit.fromBase(baseVal);
  const fmt = (v: number) => formatNumericValue(v, options.precision, options.locale);
  const formattedOut = fmt(converted);

  const steps = [];
  let formula: string | undefined;

  if (fromFound.unit.category === 'Temperature') {
    formula = 'K = °C + 273.15 = (°F - 32) × 5/9 + 273.15';
    steps.push({ title: 'Convert to Kelvin base', expression: `${value} ${fromFound.unit.symbol} = ${fmt(baseVal)} K` });
    steps.push({ title: `Convert Kelvin to ${toFound.unit.symbol}`, expression: `${formattedOut} ${toFound.unit.symbol}` });
  } else if (fromFound.unit.factorToBase && toFound.unit.factorToBase) {
    const factor = fromFound.unit.factorToBase / toFound.unit.factorToBase;
    formula = `1 ${fromFound.unit.symbol} = ${formatPlainNumber(factor, 10)} ${toFound.unit.symbol}`;
    steps.push({
      title: 'Apply conversion factor',
      expression: `${value} ${fromFound.unit.symbol} × ${formatPlainNumber(factor, 8)} = ${formattedOut} ${toFound.unit.symbol}`,
    });
  }

  return {
    id: crypto.randomUUID(),
    query,
    normalizedQuery: query,
    domain: 'units',
    operation: `${fromFound.unit.category} Unit Conversion`,
    status: 'success',
    computationType: 'exact',
    exactResult: `${formattedOut} ${toFound.unit.symbol}`,
    numericValue: converted,
    units: toFound.unit.symbol,
    formula,
    steps,
    intermediateValues: [
      { label: 'Original quantity', value: `${value} ${fromFound.unit.symbol}` },
      { label: 'Converted quantity', value: `${formattedOut} ${toFound.unit.symbol}` },
      { label: 'Dimension', value: fromFound.unit.category },
    ],
    executionTimeMs: performance.now() - start,
    timestamp: Date.now(),
  };
}

export function getUnitsByCategory(): Record<string, UnitDefinition[]> {
  const groups: Record<string, UnitDefinition[]> = {};
  for (const u of ALL_UNITS) {
    if (!groups[u.category]) groups[u.category] = [];
    groups[u.category].push(u);
  }
  return groups;
}
