import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFRef,
  PDFString,
} from "pdf-lib";

/**
 * Read and remove embedded files (attachments) in a PDF. pdf-lib can add
 * attachments but offers no list/remove API, so the name tree is walked here.
 * Removal also deletes the file spec and its embedded stream from the object
 * store, so the attached bytes do not survive in the saved file.
 */

export interface PdfAttachmentEntry {
  /** Key in the EmbeddedFiles name tree (usually the file name). */
  key: string;
  /** Display name from the file spec (/UF, /F, or the tree key). */
  name: string;
  /** Indirect reference to the file specification dictionary. */
  ref: PDFRef;
}

function stringValue(value: unknown): string | null {
  if (value instanceof PDFString || value instanceof PDFHexString) {
    try {
      return value.decodeText();
    } catch {
      return null;
    }
  }
  return null;
}

function embeddedFilesRoot(doc: PDFDocument): PDFDict | undefined {
  const names = doc.catalog.lookupMaybe(PDFName.of("Names"), PDFDict);
  return names?.lookupMaybe(PDFName.of("EmbeddedFiles"), PDFDict);
}

function collect(
  doc: PDFDocument,
  node: PDFDict,
  out: PdfAttachmentEntry[],
  seen: Set<string>,
): void {
  // Name trees are acyclic by spec, but a malformed file must not loop us.
  const nodeRef = doc.context.getObjectRef(node);
  const tag = nodeRef ? nodeRef.toString() : node.toString();
  if (seen.has(tag)) return;
  seen.add(tag);

  const names = node.lookupMaybe(PDFName.of("Names"), PDFArray);
  if (names) {
    for (let index = 0; index + 1 < names.size(); index += 2) {
      const key = stringValue(names.lookup(index)) ?? `attachment-${index / 2}`;
      const ref = names.get(index + 1);
      if (!(ref instanceof PDFRef)) continue;
      const spec = doc.context.lookupMaybe(ref, PDFDict);
      const name =
        (spec && stringValue(spec.lookup(PDFName.of("UF")))) ??
        (spec && stringValue(spec.lookup(PDFName.of("F")))) ??
        key;
      out.push({ key, name, ref });
    }
  }

  const kids = node.lookupMaybe(PDFName.of("Kids"), PDFArray);
  if (kids) {
    for (let index = 0; index < kids.size(); index++) {
      const kid = doc.context.lookupMaybe(kids.get(index), PDFDict);
      if (kid) collect(doc, kid, out, seen);
    }
  }
}

/** Every embedded file in the document, in name-tree order. */
export function listEmbeddedFiles(doc: PDFDocument): PdfAttachmentEntry[] {
  const root = embeddedFilesRoot(doc);
  if (!root) return [];
  const entries: PdfAttachmentEntry[] = [];
  collect(doc, root, entries, new Set());
  return entries;
}

/**
 * Removes attachments by display name (or tree key). Returns how many were
 * removed. The file spec and its embedded stream are deleted from the object
 * store, and the name tree is flattened to the remaining pairs.
 */
export function removeEmbeddedFiles(doc: PDFDocument, names: string[]): number {
  const root = embeddedFilesRoot(doc);
  if (!root) return 0;

  const entries = listEmbeddedFiles(doc);
  const remove = new Set(names);
  const kept = entries.filter((entry) => !remove.has(entry.name) && !remove.has(entry.key));
  const removed = entries.length - kept.length;
  if (removed === 0) return 0;

  const removedRefs = new Set<string>();
  for (const entry of entries) {
    if (!remove.has(entry.name) && !remove.has(entry.key)) continue;
    removedRefs.add(entry.ref.toString());
    const spec = doc.context.lookupMaybe(entry.ref, PDFDict);
    const ef = spec?.lookupMaybe(PDFName.of("EF"), PDFDict);
    const streamRefs = new Set<PDFRef>();
    for (const key of ["F", "UF"]) {
      const ref = ef?.get(PDFName.of(key));
      if (ref instanceof PDFRef) streamRefs.add(ref);
    }
    for (const ref of streamRefs) doc.context.delete(ref);
    doc.context.delete(entry.ref);
  }

  // pdf-lib also lists attachments as associated files in the catalog /AF
  // array; leaving a ref there would keep the removed file visible.
  const af = doc.catalog.lookupMaybe(PDFName.of("AF"), PDFArray);
  if (af) {
    for (let index = af.size() - 1; index >= 0; index--) {
      const item = af.get(index);
      if (item instanceof PDFRef && removedRefs.has(item.toString())) af.remove(index);
    }
  }

  if (kept.length === 0) {
    const names = doc.catalog.lookupMaybe(PDFName.of("Names"), PDFDict);
    names?.delete(PDFName.of("EmbeddedFiles"));
  } else {
    const pairs = doc.context.obj([]);
    for (const entry of kept) {
      pairs.push(PDFString.of(entry.key));
      pairs.push(entry.ref);
    }
    // Flattening the tree into the root node is valid PDF and keeps the
    // remaining attachments readable by every viewer.
    root.set(PDFName.of("Names"), pairs);
    root.delete(PDFName.of("Kids"));
    root.delete(PDFName.of("Limits"));
  }

  return removed;
}
