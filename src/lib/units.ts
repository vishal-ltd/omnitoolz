/** Unit conversion tables (pure, unit-testable). Temperature is affine; the rest are linear factors. */

export interface Unit {
  id: string;
  label: string;
  toBase: (value: number) => number;
  fromBase: (value: number) => number;
}

export interface UnitGroup {
  id: string;
  label: string;
  units: Unit[];
}

function linear(id: string, label: string, factor: number): Unit {
  return {
    id,
    label,
    toBase: (value) => value * factor,
    fromBase: (value) => value / factor,
  };
}

export const unitGroups: UnitGroup[] = [
  {
    id: "length",
    label: "Length",
    units: [
      linear("mm", "Millimeter (mm)", 0.001),
      linear("cm", "Centimeter (cm)", 0.01),
      linear("m", "Meter (m)", 1),
      linear("km", "Kilometer (km)", 1000),
      linear("in", "Inch (in)", 0.0254),
      linear("ft", "Foot (ft)", 0.3048),
      linear("yd", "Yard (yd)", 0.9144),
      linear("mi", "Mile (mi)", 1609.344),
    ],
  },
  {
    id: "mass",
    label: "Mass",
    units: [
      linear("mg", "Milligram (mg)", 0.000001),
      linear("g", "Gram (g)", 0.001),
      linear("kg", "Kilogram (kg)", 1),
      linear("t", "Tonne (t)", 1000),
      linear("oz", "Ounce (oz)", 0.028349523125),
      linear("lb", "Pound (lb)", 0.45359237),
      linear("st", "Stone (st)", 6.35029318),
    ],
  },
  {
    id: "temperature",
    label: "Temperature",
    units: [
      { id: "c", label: "Celsius (°C)", toBase: (v) => v, fromBase: (v) => v },
      {
        id: "f",
        label: "Fahrenheit (°F)",
        toBase: (v) => ((v - 32) * 5) / 9,
        fromBase: (v) => (v * 9) / 5 + 32,
      },
      {
        id: "k",
        label: "Kelvin (K)",
        toBase: (v) => v - 273.15,
        fromBase: (v) => v + 273.15,
      },
    ],
  },
  {
    id: "data",
    label: "Data size",
    units: [
      linear("b", "Byte (B)", 1),
      linear("kb", "Kilobyte (KB)", 1000),
      linear("mb", "Megabyte (MB)", 1e6),
      linear("gb", "Gigabyte (GB)", 1e9),
      linear("tb", "Terabyte (TB)", 1e12),
      linear("kib", "Kibibyte (KiB)", 1024),
      linear("mib", "Mebibyte (MiB)", 1024 ** 2),
      linear("gib", "Gibibyte (GiB)", 1024 ** 3),
    ],
  },
  {
    id: "time",
    label: "Time",
    units: [
      linear("ms", "Millisecond (ms)", 0.001),
      linear("s", "Second (s)", 1),
      linear("min", "Minute (min)", 60),
      linear("h", "Hour (h)", 3600),
      linear("day", "Day", 86400),
      linear("week", "Week", 604800),
    ],
  },
  {
    id: "area",
    label: "Area",
    units: [
      linear("sqm", "Square meter (m²)", 1),
      linear("sqcm", "Square centimeter (cm²)", 0.0001),
      linear("sqkm", "Square kilometer (km²)", 1e6),
      linear("sqft", "Square foot (ft²)", 0.09290304),
      linear("acre", "Acre", 4046.8564224),
      linear("ha", "Hectare (ha)", 10000),
    ],
  },
];

export function findUnitGroup(unitId: string): UnitGroup | undefined {
  return unitGroups.find((group) => group.units.some((unit) => unit.id === unitId));
}

/** Converts between two units of the same group; null when they don't belong together. */
export function convertUnit(value: number, fromId: string, toId: string): number | null {
  const group = unitGroups.find(
    (candidate) =>
      candidate.units.some((unit) => unit.id === fromId) &&
      candidate.units.some((unit) => unit.id === toId),
  );
  if (!group) return null;
  const from = group.units.find((unit) => unit.id === fromId)!;
  const to = group.units.find((unit) => unit.id === toId)!;
  return to.fromBase(from.toBase(value));
}
