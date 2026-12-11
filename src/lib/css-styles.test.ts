import { describe, expect, it } from "vitest";
import {
  glassmorphismCss,
  hexToRgba,
  neoBrutalismCss,
  neumorphismCss,
  patternCss,
  type PatternType,
} from "./css-styles";

const DECLARATION = /^[a-z-]+: .+;$/;

/** Every generated block is a brace-free list of well-formed declarations. */
function expectValidCss(css: string) {
  const lines = css.split("\n");
  expect(lines.length).toBeGreaterThan(0);
  for (const line of lines) {
    expect(DECLARATION.test(line), `invalid declaration: ${line}`).toBe(true);
  }
}

describe("hexToRgba", () => {
  it("expands 3-digit hex", () => {
    expect(hexToRgba("#f0a", 0.5)).toBe("rgba(255, 0, 170, 0.5)");
  });

  it("parses 6-digit hex with or without the hash", () => {
    expect(hexToRgba("#00ff88", 1)).toBe("rgba(0, 255, 136, 1)");
    expect(hexToRgba("336699", 0.25)).toBe("rgba(51, 102, 153, 0.25)");
  });

  it("clamps the alpha channel to 0..1", () => {
    expect(hexToRgba("#000000", 2)).toBe("rgba(0, 0, 0, 1)");
    expect(hexToRgba("#000000", -1)).toBe("rgba(0, 0, 0, 0)");
    expect(hexToRgba("#000000", Number.NaN)).toBe("rgba(0, 0, 0, 0)");
  });

  it("falls back to black for an invalid hex", () => {
    expect(hexToRgba("not-a-color", 0.4)).toBe("rgba(0, 0, 0, 0.4)");
  });
});

describe("glassmorphismCss", () => {
  const { css } = glassmorphismCss({
    blur: 12,
    tint: "#ffffff",
    tintOpacity: 0.2,
    borderOpacity: 0.4,
    radius: 16,
  });

  it("is a valid declaration block", () => {
    expectValidCss(css);
  });

  it("includes blur, tinted background, border and radius", () => {
    expect(css).toContain("background: rgba(255, 255, 255, 0.2);");
    expect(css).toContain("backdrop-filter: blur(12px);");
    expect(css).toContain("border: 1px solid rgba(255, 255, 255, 0.4);");
    expect(css).toContain("border-radius: 16px;");
  });
});

describe("neumorphismCss", () => {
  const raised = neumorphismCss({
    distance: 6,
    blur: 12,
    intensity: 20,
    baseColor: "#e0e5ec",
    inset: false,
  }).css;

  it("is a valid declaration block", () => {
    expectValidCss(raised);
  });

  it("emits a light and a dark shadow derived from the base color", () => {
    expect(raised).toContain("box-shadow:");
    const colors = raised.match(/#[0-9a-f]{6}/gi) ?? [];
    expect(colors.length).toBeGreaterThanOrEqual(3);
    expect(new Set(colors).size).toBeGreaterThanOrEqual(3);
    expect(raised).toContain("#e0e5ec");
  });

  it("uses inset shadows on demand", () => {
    const inset = neumorphismCss({
      distance: 6,
      blur: 12,
      intensity: 20,
      baseColor: "#e0e5ec",
      inset: true,
    }).css;
    expect(raised).not.toContain("inset");
    expect(inset.match(/inset/g)?.length).toBe(2);
  });

  it("scales the shadow offsets with distance", () => {
    expect(raised).toContain("6px 6px");
    expect(raised).toContain("-6px -6px");
    const wide = neumorphismCss({
      distance: 12,
      blur: 12,
      intensity: 20,
      baseColor: "#e0e5ec",
      inset: false,
    }).css;
    expect(wide).toContain("12px 12px");
    expect(wide).toContain("-12px -12px");
  });
});

describe("neoBrutalismCss", () => {
  const { css } = neoBrutalismCss({
    offset: 6,
    borderWidth: 3,
    background: "#ffcc00",
    shadowColor: "#23242f",
    radius: 0,
  });

  it("is a valid declaration block", () => {
    expectValidCss(css);
  });

  it("paints the background, border, radius and hard shadow", () => {
    expect(css).toContain("background: #ffcc00;");
    expect(css).toContain("border: 3px solid #23242f;");
    expect(css).toContain("border-radius: 0px;");
    expect(css).toContain("box-shadow: 6px 6px 0 0 #23242f;");
  });
});

describe("patternCss", () => {
  const types: PatternType[] = ["stripes", "dots", "checker", "grid"];

  it("builds a valid declaration block for every type", () => {
    for (const type of types) {
      const result = patternCss({ type, size: 20, colorA: "#5b54e8", colorB: "#f6f1e7" });
      expectValidCss(result.css);
      expect(result.css).toContain(`background-image: ${result.backgroundImage};`);
      expect(result.css).toContain(`background-size: ${result.backgroundSize};`);
    }
  });

  it("produces a different background-image per type", () => {
    const images = new Set(
      types.map(
        (type) =>
          patternCss({ type, size: 20, colorA: "#5b54e8", colorB: "#f6f1e7" }).backgroundImage,
      ),
    );
    expect(images.size).toBe(types.length);
  });

  it("drives background-size from size", () => {
    expect(
      patternCss({ type: "dots", size: 12, colorA: "#000000", colorB: "#ffffff" }).backgroundSize,
    ).toBe("12px 12px");
    expect(
      patternCss({ type: "dots", size: 32, colorA: "#000000", colorB: "#ffffff" }).css,
    ).toContain("background-size: 32px 32px;");
  });

  it("keeps both colors in the image", () => {
    const { backgroundImage } = patternCss({
      type: "checker",
      size: 20,
      colorA: "#5b54e8",
      colorB: "#f6f1e7",
    });
    expect(backgroundImage).toContain("#5b54e8");
    expect(backgroundImage).toContain("#f6f1e7");
  });

  it("adds a background color under the grid lines", () => {
    expect(
      patternCss({ type: "grid", size: 20, colorA: "#000000", colorB: "#ffffff" }).css,
    ).toContain("background-color: #ffffff;");
  });
});
