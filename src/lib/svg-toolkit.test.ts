import { describe, expect, it } from "vitest";
import { minifySvg, optimizeSvg, parseSvgInfo, sizeOf } from "./svg-toolkit";

const SAMPLE = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" viewBox="0 0 120 80">
  <path d="M0 0 L10 10" fill="#ff0000" />
  <path d="M10 10 L20 0" fill="#ff0000" stroke="#00ff00" />
  <text x="5" y="20" fill="rgb(0, 0, 255)">Hi</text>
</svg>`;

const EDITOR_SVG = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">
<!-- Created with Inkscape -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" width="10" height="10" viewBox="0 0 10 10" inkscape:version="1.0" sodipodi:docname="logo.svg">
  <metadata>
    <rdf:RDF><cc:Work><dc:title>Logo</dc:title></cc:Work></rdf:RDF>
  </metadata>
  <sodipodi:namedview pagecolor="#ffffff" inkscape:zoom="2" />
  <path d="M0 0 L10 10" fill="#ff0000" />
  <text x="1" y="2">Keep   this  text</text>
</svg>`;

describe("parseSvgInfo", () => {
  it("reads dimensions, viewBox, counts and colors in frequency order", () => {
    expect(parseSvgInfo(SAMPLE)).toEqual({
      width: "120",
      height: "80",
      viewBox: "0 0 120 80",
      elementCount: 4,
      pathCount: 2,
      textCount: 1,
      colors: ["#ff0000", "#00ff00", "rgb(0,0,255)"],
    });
  });

  it("returns null when there is no svg root", () => {
    expect(parseSvgInfo("<div>not svg</div>")).toBeNull();
    expect(parseSvgInfo("plain text")).toBeNull();
    expect(parseSvgInfo("")).toBeNull();
  });

  it("reports missing dimensions as null", () => {
    const info = parseSvgInfo('<svg viewBox="0 0 10 10"><path d="M0 0" /></svg>');
    expect(info?.width).toBeNull();
    expect(info?.height).toBeNull();
    expect(info?.viewBox).toBe("0 0 10 10");
  });

  it("collects colors from inline styles and ignores keywords and urls", () => {
    const info = parseSvgInfo(
      '<svg><rect style="fill: #00FF00; stroke: none" fill="currentColor"/><circle stop-color="rgb(1 2 3)" fill="url(#grad)"/></svg>',
    );
    expect(info?.colors).toEqual(["#00ff00", "rgb(1,2,3)"]);
  });
});

describe("optimizeSvg", () => {
  it("strips declarations, comments, metadata and editor attributes", () => {
    const result = optimizeSvg(EDITOR_SVG);
    expect(result).not.toContain("<?xml");
    expect(result).not.toContain("<!DOCTYPE");
    expect(result).not.toContain("<!--");
    expect(result).not.toContain("<metadata");
    expect(result).not.toContain("namedview");
    expect(result).not.toContain("inkscape:");
    expect(result).not.toContain("sodipodi:");
    expect(result).not.toContain("\n");
  });

  it("preserves paths and text content", () => {
    const result = optimizeSvg(EDITOR_SVG);
    expect(result).toContain('<path d="M0 0 L10 10" fill="#ff0000"');
    expect(result).toContain("Keep   this  text");
    expect(result).toContain('viewBox="0 0 10 10"');
  });

  it("is idempotent", () => {
    const once = optimizeSvg(EDITOR_SVG);
    expect(optimizeSvg(once)).toBe(once);
  });
});

describe("minifySvg", () => {
  it("is a fixed point", () => {
    const once = minifySvg(EDITOR_SVG);
    expect(minifySvg(once)).toBe(once);
  });

  it("collapses attribute whitespace but never text content", () => {
    const result = minifySvg(
      '<svg  width = "10"   height="10" >\n  <text x="1" y="2">  Hello   World  </text>\n</svg>',
    );
    expect(result).toBe(
      '<svg width="10" height="10"><text x="1" y="2">  Hello   World  </text></svg>',
    );
  });
});

describe("sizeOf", () => {
  it("counts UTF-8 bytes", () => {
    expect(sizeOf("")).toBe(0);
    expect(sizeOf("abc")).toBe(3);
    expect(sizeOf("é")).toBe(2);
    expect(sizeOf("😀")).toBe(4);
  });
});
