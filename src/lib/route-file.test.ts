import { describe, expect, it } from "vitest";
import { liveTools } from "./tools/registry";
import { FILE_ROUTES, routeFile, routedExtensions } from "./route-file";

describe("routeFile", () => {
  it("routes common file types to a tool", () => {
    expect(routeFile("report.pdf")?.toolId).toBe("edit-pdf");
    expect(routeFile("photo.PNG")?.toolId).toBe("compress-image");
    expect(routeFile("backup.zip")?.toolId).toBe("zip-archiver");
    expect(routeFile("letter.docx")?.toolId).toBe("word-to-pdf");
  });

  it("uses the MIME type to split .webm and .ogg", () => {
    expect(routeFile("clip.webm", "video/webm")?.toolId).toBe("video-frame-capture");
    expect(routeFile("voice.webm", "audio/webm")?.toolId).toBe("audio-trimmer");
    expect(routeFile("clip.ogg", "video/ogg")?.toolId).toBe("video-frame-capture");
    expect(routeFile("song.ogg", "audio/ogg")?.toolId).toBe("audio-trimmer");
  });

  it("returns null for unknown or missing extensions", () => {
    expect(routeFile("notes.txt")).toBeNull();
    expect(routeFile("data.gzip")).toBeNull();
    expect(routeFile("README")).toBeNull();
    expect(routeFile(".gitignore")).toBeNull();
  });

  it("every route targets a live tool", () => {
    const live = new Set(liveTools().map((tool) => tool.id));
    for (const [extension, toolId] of Object.entries(FILE_ROUTES)) {
      expect(live.has(toolId), `${extension} → ${toolId}`).toBe(true);
    }
    for (const extension of ["webm", "ogg"]) {
      const route = routeFile(`file.${extension}`, "audio/x");
      expect(route, extension).not.toBeNull();
      expect(live.has(route!.toolId), extension).toBe(true);
    }
  });

  it("lists every pickable extension exactly once", () => {
    const extensions = routedExtensions();
    expect(new Set(extensions).size).toBe(extensions.length);
    expect(extensions).toEqual(expect.arrayContaining(["pdf", "png", "zip", "mp4", "mp3", "docx"]));
  });
});
