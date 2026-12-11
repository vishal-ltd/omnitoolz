import { describe, expect, it } from "vitest";
import {
  aspectRatio,
  borderRadiusCss,
  boxShadowCss,
  clampCss,
  gcd,
  pxToRem,
  remToPx,
  textShadowCss,
} from "./css-generators";

describe("shadow strings", () => {
  it("builds box shadows, inset included", () => {
    expect(boxShadowCss({ x: 3, y: 3, blur: 0, spread: 0, color: "#000", inset: false })).toBe(
      "3px 3px 0px 0px #000",
    );
    expect(boxShadowCss({ x: 1, y: 2, blur: 3, spread: 4, color: "#fff", inset: true })).toBe(
      "inset 1px 2px 3px 4px #fff",
    );
  });

  it("builds text shadows", () => {
    expect(textShadowCss(2, 2, 4, "#f00")).toBe("2px 2px 4px #f00");
  });
});

describe("border radius", () => {
  it("keeps the four-corner order", () => {
    expect(borderRadiusCss(1, 2, 3, 4)).toBe("1px 2px 3px 4px");
  });
});

describe("clampCss", () => {
  it("orders the bounds and keeps the preferred value inside them", () => {
    expect(clampCss(32, 16, 8)).toBe("clamp(8px, 16px, 32px)");
    expect(clampCss(8, 100, 32)).toBe("clamp(8px, 32px, 32px)");
  });

  it("supports other units", () => {
    expect(clampCss(1, 2, 3, "rem")).toBe("clamp(1rem, 2rem, 3rem)");
  });
});

describe("px ↔ rem", () => {
  it("converts with the base font size", () => {
    expect(pxToRem(16)).toBe(1);
    expect(pxToRem(24)).toBe(1.5);
    expect(remToPx(1.5)).toBe(24);
    expect(pxToRem(20, 20)).toBe(1);
  });

  it("guards against a zero base", () => {
    expect(pxToRem(16, 0)).toBe(0);
  });
});

describe("aspectRatio", () => {
  it("reduces common resolutions", () => {
    expect(aspectRatio(1920, 1080)).toEqual({ width: 16, height: 9, css: "aspect-ratio: 16 / 9;" });
    expect(aspectRatio(800, 600).css).toBe("aspect-ratio: 4 / 3;");
  });

  it("keeps odd sizes whole", () => {
    expect(aspectRatio(101, 50)).toEqual({ width: 101, height: 50, css: "aspect-ratio: 101 / 50;" });
  });

  it("computes the greatest common divisor", () => {
    expect(gcd(1920, 1080)).toBe(120);
    expect(gcd(7, 13)).toBe(1);
    expect(gcd(0, 5)).toBe(5);
  });
});
