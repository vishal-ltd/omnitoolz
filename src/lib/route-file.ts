/**
 * Which tool should open when a file is dropped on the homepage? Kept pure
 * (no DOM, no registry import) so the table is unit-testable; the dropzone
 * resolves the tool id through the registry and hands the file over.
 */

/** Extension → tool id. Every target must accept the file type. */
export const FILE_ROUTES: Record<string, string> = {
  pdf: "edit-pdf",
  png: "compress-image",
  jpg: "compress-image",
  jpeg: "compress-image",
  webp: "compress-image",
  heic: "heic-to-jpg",
  heif: "heic-to-jpg",
  zip: "zip-archiver",
  mp4: "video-frame-capture",
  mov: "video-frame-capture",
  m4v: "video-frame-capture",
  ogv: "video-frame-capture",
  docx: "word-to-pdf",
  pptx: "pptx-to-pdf",
  xlsx: "excel-to-pdf",
  mp3: "audio-trimmer",
  wav: "audio-trimmer",
  m4a: "audio-trimmer",
  aac: "audio-trimmer",
  flac: "audio-trimmer",
};

export interface FileRoute {
  toolId: string;
  extension: string;
}

/**
 * .webm and .ogg can be audio or video, so the MIME type decides; other
 * formats are unambiguous by extension.
 */
export function routeFile(name: string, mimeType = ""): FileRoute | null {
  const dot = name.lastIndexOf(".");
  if (dot <= 0) return null;
  const extension = name.slice(dot + 1).toLowerCase();

  if (extension === "webm") {
    return {
      toolId: mimeType.startsWith("audio/") ? "audio-trimmer" : "video-frame-capture",
      extension,
    };
  }
  if (extension === "ogg") {
    return {
      toolId: mimeType.startsWith("video/") ? "video-frame-capture" : "audio-trimmer",
      extension,
    };
  }

  const toolId = FILE_ROUTES[extension];
  return toolId ? { toolId, extension } : null;
}

/** Extensions the dropzone's file picker should offer. */
export function routedExtensions(): string[] {
  return [...Object.keys(FILE_ROUTES), "webm", "ogg"];
}
