import { describe, expect, it } from "vitest";
import { PDFArray, PDFDict, PDFDocument, PDFName } from "pdf-lib";
import { listEmbeddedFiles, removeEmbeddedFiles } from "./attachment-core";

/**
 * pdf-lib registers attachments on the document but only writes the name
 * tree when saving, so round-trip through save/load to get a realistic file.
 */
async function docWithAttachments(): Promise<PDFDocument> {
  const source = await PDFDocument.create();
  source.addPage();
  await source.attach(new TextEncoder().encode("SECRET-ATTACHMENT-MARKER"), "notes.txt", {
    mimeType: "text/plain",
  });
  await source.attach(new Uint8Array([1, 2, 3, 4]), "data.bin");
  return PDFDocument.load(await source.save());
}

describe("pdf attachments", () => {
  it("lists embedded files with display names", async () => {
    const doc = await docWithAttachments();
    const entries = listEmbeddedFiles(doc);
    expect(entries.map((entry) => entry.name).sort()).toEqual(["data.bin", "notes.txt"]);
    expect(entries.every((entry) => entry.ref)).toBe(true);
  });

  it("returns nothing for a PDF without attachments", async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    expect(listEmbeddedFiles(doc)).toEqual([]);
  });

  it("removes one attachment and purges its objects", async () => {
    const doc = await docWithAttachments();
    const target = listEmbeddedFiles(doc).find((entry) => entry.name === "notes.txt")!;
    const spec = doc.context.lookup(target.ref, PDFDict);
    const ef = spec.lookup(PDFName.of("EF"), PDFDict);
    const streamRef = ef.get(PDFName.of("F"))!;

    expect(removeEmbeddedFiles(doc, ["notes.txt"])).toBe(1);
    expect(listEmbeddedFiles(doc).map((entry) => entry.name)).toEqual(["data.bin"]);
    // The file spec and its embedded stream are gone from the object store,
    // so the attached bytes cannot be recovered from the saved file.
    expect(doc.context.lookup(target.ref)).toBeUndefined();
    expect(doc.context.lookup(streamRef)).toBeUndefined();
    // …and the catalog's associated-files array no longer mentions it.
    const af = doc.catalog.lookupMaybe(PDFName.of("AF"), PDFArray);
    const afRefs = af ? Array.from({ length: af.size() }, (_, index) => af.get(index).toString()) : [];
    expect(afRefs).not.toContain(target.ref.toString());
  });

  it("keeps the remaining attachments readable after a save round-trip", async () => {
    const doc = await docWithAttachments();
    removeEmbeddedFiles(doc, ["notes.txt"]);
    const reloaded = await PDFDocument.load(await doc.save());
    expect(listEmbeddedFiles(reloaded).map((entry) => entry.name)).toEqual(["data.bin"]);
  });

  it("removes the whole name tree when every attachment goes", async () => {
    const doc = await docWithAttachments();
    expect(removeEmbeddedFiles(doc, ["notes.txt", "data.bin"])).toBe(2);
    expect(listEmbeddedFiles(doc)).toEqual([]);
    const names = doc.catalog.lookupMaybe(PDFName.of("Names"), PDFDict);
    expect(names?.get(PDFName.of("EmbeddedFiles"))).toBeUndefined();

    const reloaded = await PDFDocument.load(await doc.save());
    expect(listEmbeddedFiles(reloaded)).toEqual([]);
  });

  it("ignores unknown names and reports zero removals", async () => {
    const doc = await docWithAttachments();
    expect(removeEmbeddedFiles(doc, ["nope.txt"])).toBe(0);
    expect(listEmbeddedFiles(doc)).toHaveLength(2);
  });
});
