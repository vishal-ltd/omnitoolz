import { beforeEach, describe, expect, it } from "vitest";
import { clearPendingFile, peekPendingFile, setPendingFile, takePendingFile } from "./file-handoff";

const file = (name: string) => new File(["%PDF-1.7"], name, { type: "application/pdf" });

describe("file handoff slot", () => {
  beforeEach(() => clearPendingFile());

  it("starts empty", () => {
    expect(peekPendingFile()).toBeNull();
    expect(takePendingFile()).toBeNull();
  });

  it("peeks without consuming, so a tool can validate first", () => {
    const pending = file("report.pdf");
    setPendingFile(pending);
    expect(peekPendingFile()).toBe(pending);
    expect(peekPendingFile()).toBe(pending);
    expect(takePendingFile()).toBe(pending);
  });

  it("hands the file over exactly once", () => {
    setPendingFile(file("report.pdf"));
    expect(takePendingFile()).not.toBeNull();
    expect(takePendingFile()).toBeNull();
  });

  it("replaces an older handoff and can be cleared", () => {
    const first = file("first.pdf");
    const second = file("second.pdf");
    setPendingFile(first);
    setPendingFile(second);
    expect(peekPendingFile()).toBe(second);
    clearPendingFile();
    expect(peekPendingFile()).toBeNull();
  });
});
