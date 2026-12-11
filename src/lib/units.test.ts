import { describe, expect, it } from "vitest";
import { convertUnit, findUnitGroup, unitGroups } from "./units";

describe("convertUnit", () => {
  it("converts within the metric system", () => {
    expect(convertUnit(1, "km", "m")).toBeCloseTo(1000, 10);
    expect(convertUnit(250, "g", "kg")).toBeCloseTo(0.25, 10);
  });

  it("converts imperial to metric", () => {
    expect(convertUnit(1, "mi", "km")).toBeCloseTo(1.609344, 10);
    expect(convertUnit(1, "lb", "g")).toBeCloseTo(453.59237, 8);
  });

  it("handles affine temperature conversions", () => {
    expect(convertUnit(0, "c", "f")).toBeCloseTo(32, 10);
    expect(convertUnit(100, "c", "k")).toBeCloseTo(373.15, 10);
    expect(convertUnit(-40, "c", "f")).toBeCloseTo(-40, 10);
    expect(convertUnit(212, "f", "c")).toBeCloseTo(100, 10);
  });

  it("distinguishes decimal and binary data units", () => {
    expect(convertUnit(1, "kb", "b")).toBe(1000);
    expect(convertUnit(1, "kib", "b")).toBe(1024);
    expect(convertUnit(1, "gib", "mib")).toBe(1024);
  });

  it("converts time and area", () => {
    expect(convertUnit(2, "h", "min")).toBe(120);
    expect(convertUnit(1, "acre", "sqm")).toBeCloseTo(4046.8564224, 6);
  });

  it("returns null across groups or for unknown units", () => {
    expect(convertUnit(1, "km", "kg")).toBeNull();
    expect(convertUnit(1, "nope", "m")).toBeNull();
  });

  it("has globally unique unit ids", () => {
    const ids = unitGroups.flatMap((group) => group.units.map((unit) => unit.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("findUnitGroup", () => {
  it("locates a unit's group", () => {
    expect(findUnitGroup("f")?.id).toBe("temperature");
    expect(findUnitGroup("sqft")?.id).toBe("area");
    expect(findUnitGroup("unknown")).toBeUndefined();
  });
});
