import { describe, expect, it } from "vitest";
import { CoverFailures } from "../src/core/cover-failures";

const cover = (id: string, filePath: string, remote = false) => ({
  id,
  filePath,
  remote,
  signature: `image|0||${filePath}`,
});
const nothing = () => false;

describe("CoverFailures", () => {
  it("refuses a cover that did not load, for that clipping alone", () => {
    const failures = new CoverFailures(nothing);
    expect(failures.refuses(cover("a.md", "x.jpg"))).toBe(false);
    expect(failures.add(cover("a.md", "x.jpg"))).toBe(true);
    expect(failures.refuses(cover("a.md", "x.jpg"))).toBe(true);
    expect(failures.refuses(cover("a.md", "y.jpg"))).toBe(false);
    expect(failures.refuses(cover("b.md", "x.jpg"))).toBe(false);
  });

  it("holds every cover of a clipping that failed, not the last one alone", () => {
    const failures = new CoverFailures(nothing);
    failures.add(cover("a.md", "x.jpg"));
    failures.add(cover("a.md", "y.jpg"));
    expect(failures.refuses(cover("a.md", "x.jpg"))).toBe(true);
    expect(failures.refuses(cover("a.md", "y.jpg"))).toBe(true);
  });

  it("says when a failure was already known, so the wall is not painted again", () => {
    const failures = new CoverFailures(nothing);
    failures.add(cover("a.md", "x.jpg"));
    expect(failures.add(cover("a.md", "x.jpg"))).toBe(false);
  });

  it("refuses a deleted file wherever it is a cover", () => {
    const failures = new CoverFailures(nothing);
    failures.lost("x.jpg");
    expect(failures.refuses(cover("a.md", "x.jpg"))).toBe(true);
    expect(failures.refuses(cover("b.md", "x.jpg"))).toBe(true);
  });

  it("knows a deleted file by its name, which is all a link to it says afterwards", () => {
    const held = new Set(["Other/x.jpg"]);
    const failures = new CoverFailures((path) => held.has(path));
    expect(failures.lost("Attachments/X.jpg")).toBe(true);
    expect(failures.lost("Attachments/X.jpg")).toBe(false);
    expect(failures.refuses(cover("a.md", "x.jpg"))).toBe(true);
    // The link leads to another file of that name now, which is there.
    expect(failures.refuses(cover("a.md", "Other/x.jpg"))).toBe(false);
    expect(failures.refuses(cover("a.md", "https://example.com/x.jpg", true))).toBe(false);
    failures.found("Attachments/X.jpg");
    expect(failures.refuses(cover("a.md", "x.jpg"))).toBe(false);
  });

  it("shows a file again once it is back, whichever way it was missed", () => {
    const failures = new CoverFailures(nothing);
    failures.lost("x.jpg");
    failures.add(cover("a.md", "x.jpg"));
    failures.add(cover("a.md", "y.jpg"));
    expect(failures.found("x.jpg")).toBe(true);
    expect(failures.refuses(cover("a.md", "x.jpg"))).toBe(false);
    expect(failures.refuses(cover("a.md", "y.jpg"))).toBe(true);
    expect(failures.found("x.jpg")).toBe(false);
  });
});
