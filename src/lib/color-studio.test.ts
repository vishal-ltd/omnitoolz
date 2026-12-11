import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  generatePalette,
  relativeLuminance,
  simulateColorBlindness,
  wcagGrade,
  type ColorBlindnessType,
  type PaletteScheme,
} from "./color-studio";

const HEX = /^#[0-9a-f]{6}$/;

function channels(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

describe("relative luminance", () => {
  it("is 0 for black and 1 for white", () => {
    expect(relativeLuminance("#000000")).toBeCloseTo(0, 5);
    expect(relativeLuminance("#ffffff")).toBeCloseTo(1, 5);
  });

  it("matches the known value for mid gray", () => {
    // #777777 → ~0.1845 linear luminance.
    expect(relativeLuminance("#777777")).toBeCloseTo(0.1845, 3);
  });
});

describe("contrast ratio", () => {
  it("is 21:1 for black against white, in either order", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 5);
  });

  it("is 1:1 for a color against itself", () => {
    expect(contrastRatio("#5b54e8", "#5b54e8")).toBe(1);
  });

  it("matches the known #777-on-white ratio", () => {
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  });

  it("rejects invalid hex", () => {
    expect(() => contrastRatio("nope", "#ffffff")).toThrow();
    expect(() => contrastRatio("#ffffff", "#12345")).toThrow();
  });
});

describe("WCAG grades", () => {
  it("grades normal text at the boundaries", () => {
    expect(wcagGrade(21)).toBe("AAA");
    expect(wcagGrade(7)).toBe("AAA");
    expect(wcagGrade(6.99)).toBe("AA");
    expect(wcagGrade(4.5)).toBe("AA");
    expect(wcagGrade(4.49)).toBe("AA Large");
    expect(wcagGrade(3)).toBe("AA Large");
    expect(wcagGrade(2.99)).toBe("Fail");
  });

  it("uses the relaxed thresholds for large text", () => {
    expect(wcagGrade(21, true)).toBe("AAA");
    expect(wcagGrade(4.5, true)).toBe("AAA");
    expect(wcagGrade(4.49, true)).toBe("AA");
    expect(wcagGrade(3, true)).toBe("AA");
    expect(wcagGrade(2.99, true)).toBe("Fail");
  });
});

const SCHEMES: PaletteScheme[] = ["analogous", "complementary", "triadic", "monochrome"];

describe("palette generation", () => {
  it.each(SCHEMES)("returns five valid hex swatches for %s", (scheme) => {
    const palette = generatePalette("#5b54e8", scheme);
    expect(palette).toHaveLength(5);
    for (const hex of palette) expect(hex).toMatch(HEX);
  });

  it("keeps the base color in a monochrome palette", () => {
    expect(generatePalette("#c2410c", "monochrome")).toContain("#c2410c");
    // Case and shorthand are normalized to the base color's hex.
    expect(generatePalette("#C2410C", "monochrome")).toContain("#c2410c");
  });

  it("is deterministic and depends on the scheme", () => {
    expect(generatePalette("#5b54e8", "triadic")).toEqual(generatePalette("#5b54e8", "triadic"));
    expect(generatePalette("#5b54e8", "triadic")).not.toEqual(generatePalette("#5b54e8", "analogous"));
  });
});

const BLINDNESS_TYPES: ColorBlindnessType[] = [
  "protanopia",
  "deuteranopia",
  "tritanopia",
  "achromatopsia",
];

describe("color blindness simulation", () => {
  it.each(BLINDNESS_TYPES)("leaves gray unchanged for %s", (type) => {
    expect(simulateColorBlindness("#808080", type)).toBe("#808080");
  });

  it("simulates a known red deterministically and plausibly", () => {
    const protan = simulateColorBlindness("#ff0000", "protanopia");
    expect(protan).toBe(simulateColorBlindness("#ff0000", "protanopia"));
    expect(protan).toMatch(HEX);
    expect(protan).not.toBe("#ff0000");

    // A protanope loses red: the result is a desaturated olive, not pure red.
    const [r, g, b] = channels(protan);
    expect(Math.abs(r - g)).toBeLessThanOrEqual(1);
    expect(b).toBeLessThan(g);

    // Different deficiencies produce different results.
    expect(simulateColorBlindness("#ff0000", "deuteranopia")).not.toBe(protan);
  });

  it("renders achromatopsia as pure gray", () => {
    const gray = simulateColorBlindness("#ff0000", "achromatopsia");
    const [r, g, b] = channels(gray);
    expect(r).toBe(g);
    expect(g).toBe(b);
  });
});
