import { describe, expect, it } from "vitest";
import {
  analyzeSocialPost,
  extractHashtags,
  platformLimits,
  SOCIAL_PRESETS,
  splitThread,
  threadPrefixLength,
} from "./social";

describe("extractHashtags", () => {
  it("counts case-insensitively and keeps the first spelling", () => {
    expect(extractHashtags("Hello #AI world #ai and #WebDev")).toEqual([
      { tag: "AI", count: 2 },
      { tag: "WebDev", count: 1 },
    ]);
  });

  it("supports underscores, digits and non-latin tags", () => {
    const tags = extractHashtags("#2026 #unit_test #été").map((entry) => entry.tag);
    expect(tags).toHaveLength(3);
    expect(tags).toEqual(expect.arrayContaining(["2026", "unit_test", "été"]));
  });

  it("returns nothing when there are no tags", () => {
    expect(extractHashtags("plain text")).toEqual([]);
  });
});

describe("analyzeSocialPost", () => {
  it("counts characters, words, mentions and links", () => {
    const analysis = analyzeSocialPost("Hi @ada see https://example.com #dev");
    expect(analysis.characters).toBe(36);
    expect(analysis.words).toBe(5);
    expect(analysis.mentions).toBe(1);
    expect(analysis.links).toBe(1);
    expect(analysis.hashtags).toEqual([{ tag: "dev", count: 1 }]);
  });

  it("counts emoji as one code point", () => {
    expect(analyzeSocialPost("🚀").characters).toBe(1);
    expect(analyzeSocialPost("🚀").charactersNoSpaces).toBe(1);
  });

  it("flags platforms over their limit", () => {
    const analysis = analyzeSocialPost("x".repeat(281));
    const x = analysis.platforms.find((platform) => platform.id === "x")!;
    expect(x.over).toBe(true);
    expect(x.remaining).toBe(-1);
    const facebook = analysis.platforms.find((platform) => platform.id === "facebook")!;
    expect(facebook.over).toBe(false);
  });

  it("treats empty text as zero everywhere", () => {
    const analysis = analyzeSocialPost("   ");
    expect(analysis.characters).toBe(3);
    expect(analysis.words).toBe(0);
    expect(analysis.platforms.every((platform) => !platform.over)).toBe(true);
  });

  it("keeps platform limits sorted smallest first for the UI", () => {
    expect(platformLimits[0].limit).toBeLessThan(platformLimits[1].limit);
  });
});

describe("SOCIAL_PRESETS", () => {
  it("has unique ids and positive sizes", () => {
    const ids = SOCIAL_PRESETS.map((preset) => preset.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const preset of SOCIAL_PRESETS) {
      expect(preset.width).toBeGreaterThan(0);
      expect(preset.height).toBeGreaterThan(0);
    }
  });

  it("covers the common platform sizes", () => {
    expect(SOCIAL_PRESETS).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ width: 1080, height: 1080 }), // Instagram post
        expect.objectContaining({ width: 1080, height: 1920 }), // Instagram story
        expect.objectContaining({ width: 1600, height: 900 }), // X post
        expect.objectContaining({ width: 1500, height: 500 }), // X header
        expect.objectContaining({ width: 1280, height: 720 }), // YouTube thumbnail
        expect.objectContaining({ width: 1584, height: 396 }), // LinkedIn banner
        expect.objectContaining({ width: 1200, height: 630 }), // OG card
      ]),
    );
  });
});

describe("splitThread", () => {
  it("returns nothing for empty text", () => {
    expect(splitThread("", 280)).toEqual([]);
    expect(splitThread("   \n ", 280)).toEqual([]);
  });

  it("keeps text that exactly fills the limit in one post", () => {
    const posts = splitThread("a".repeat(100), 104); // "1/1 " is 4 code points
    expect(posts).toHaveLength(1);
    expect(posts[0].text).toBe(`1/1 ${"a".repeat(100)}`);
    expect(posts[0].characters).toBe(104);
  });

  it("hard-splits a word longer than the limit", () => {
    const posts = splitThread("x".repeat(50), 20);
    expect(posts.every((post) => post.characters <= 20)).toBe(true);
    expect(posts.map((post) => post.body).join("")).toBe("x".repeat(50));
  });

  it("prefers sentence boundaries", () => {
    const posts = splitThread("First sentence here. Second sentence here.", 30);
    expect(posts.map((post) => post.body)).toEqual([
      "First sentence here.",
      "Second sentence here.",
    ]);
  });

  it("reserves room for wider numbering", () => {
    expect(threadPrefixLength(9)).toBe(4); // "9/9 "
    expect(threadPrefixLength(10)).toBe(6); // "10/10 "
    const posts = splitThread("word ".repeat(60).trim(), 30);
    expect(posts.length).toBeGreaterThanOrEqual(10);
    expect(posts[posts.length - 1].text.startsWith(`${posts.length}/${posts.length} `)).toBe(true);
    expect(posts.every((post) => post.characters <= 30)).toBe(true);
  });
});
