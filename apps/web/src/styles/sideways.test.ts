import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(import.meta.dirname, "..");

describe("nothing in the app moves sideways", () => {
  it("no part of a page scrolls or snaps left and right", () => {
    const files = globSync("**/*.css", { cwd: SRC });
    expect(files.length).toBeGreaterThan(30);
    for (const f of files) {
      const css = readFileSync(join(SRC, f), "utf8");
      expect(css, f).not.toMatch(/overflow-x:\s*(auto|scroll)|overflow:\s*(auto|scroll)\s*[;}]|scroll-snap-type:\s*(x|both)/);
    }
  });

  it("a finger can only scroll a page up and down", () => {
    expect(readFileSync(join(SRC, "styles/tokens.css"), "utf8")).toMatch(/touch-action: pan-y pinch-zoom/);
  });
});
