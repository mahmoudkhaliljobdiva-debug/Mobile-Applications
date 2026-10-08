export type Unit = { id: string; label: string; factor: number; offset?: number };
export type Category = { id: string; label: string; units: Unit[]; allowNegative?: boolean };
const unit = (id: string, label: string, factor: number, offset = 0): Unit => ({ id, label, factor, offset });
export const categories: Category[] = [
  { id: 'length', label: 'Length', units: [unit('m', 'Meters', 1), unit('km', 'Kilometers', 1000), unit('cm', 'Centimeters', 0.01), unit('mm', 'Millimeters', 0.001), unit('in', 'Inches', 0.0254), unit('ft', 'Feet', 0.3048), unit('yd', 'Yards', 0.9144), unit('mi', 'Miles', 1609.344)] },
  { id: 'mass', label: 'Mass', units: [unit('kg', 'Kilograms', 1), unit('g', 'Grams', 0.001), unit('mg', 'Milligrams', 0.000001), unit('lb', 'Pounds', 0.45359237), unit('oz', 'Ounces', 0.028349523125), unit('t', 'Metric tonnes', 1000)] },
  { id: 'temperature', label: 'Temperature', allowNegative: true, units: [unit('C', 'Celsius', 1, 273.15), unit('F', 'Fahrenheit', 5 / 9, 273.15 - 32 * 5 / 9), unit('K', 'Kelvin', 1)] },
  { id: 'area', label: 'Area', units: [unit('m2', 'Square meters', 1), unit('km2', 'Square kilometers', 1e6), unit('ft2', 'Square feet', 0.09290304), unit('ha', 'Hectares', 10000), unit('acre', 'Acres', 4046.8564224)] },
  { id: 'volume', label: 'Volume', units: [unit('L', 'Liters', 1), unit('mL', 'Milliliters', 0.001), unit('m3', 'Cubic meters', 1000), unit('galUS', 'US gallons', 3.785411784), unit('galUK', 'Imperial gallons', 4.54609), unit('cupUS', 'US cups', 0.2365882365)] },
  { id: 'speed', label: 'Speed', units: [unit('m/s', 'Meters/second', 1), unit('km/h', 'Kilometers/hour', 1 / 3.6), unit('mph', 'Miles/hour', 0.44704), unit('kn', 'Knots', 1852 / 3600)] },
  { id: 'time', label: 'Time', units: [unit('s', 'Seconds', 1), unit('ms', 'Milliseconds', 0.001), unit('min', 'Minutes', 60), unit('h', 'Hours', 3600), unit('d', 'Days', 86400), unit('wk', 'Weeks', 604800)] },
  { id: 'data', label: 'Data storage', units: [unit('bit', 'Bits', 1 / 8), unit('B', 'Bytes', 1), unit('kB', 'Kilobytes (1000 B)', 1e3), unit('MB', 'Megabytes', 1e6), unit('GB', 'Gigabytes', 1e9), unit('TB', 'Terabytes', 1e12), unit('KiB', 'Kibibytes (1024 B)', 1024), unit('MiB', 'Mebibytes', 1024 ** 2), unit('GiB', 'Gibibytes', 1024 ** 3), unit('TiB', 'Tebibytes', 1024 ** 4)] },
];
export function convert(input: string, category: Category, from: string, to: string): { value?: number; error?: string } {
  if (!input.trim()) return {};
  const normalized = input.trim().replace(',', '.');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(normalized)) return { error: 'Enter a valid number.' };
  const value = Number(normalized);
  if (!Number.isFinite(value)) return { error: 'This number is too large.' };
  if (value < 0 && !category.allowNegative) return { error: 'Use a non-negative value for this category.' };
  const source = category.units.find((u) => u.id === from);
  const target = category.units.find((u) => u.id === to);
  if (!source || !target) return { error: 'Choose valid units.' };
  let base = value * source.factor + (source.offset ?? 0);
  if (category.id === 'temperature') {
    const minimum = source.id === 'C' ? -273.15 : source.id === 'F' ? -459.67 : 0;
    if (value < minimum) return { error: 'Temperature cannot be below absolute zero.' };
    // Remove floating-point noise at the exact Fahrenheit absolute-zero boundary.
    base = Math.max(0, base);
  }
  const result = (base - (target.offset ?? 0)) / target.factor;
  return Number.isFinite(result) ? { value: result } : { error: 'The result is too large.' };
}
export function formatValue(value: number): string {
  return Number(value.toPrecision(12)).toString();
}
