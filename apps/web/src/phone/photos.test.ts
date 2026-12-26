import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PLACES, isBridge } from "../sites/sites";
import { firstYear, photosFor, stagePhotos, yearLabels } from "./photos";

const PUBLIC = join(import.meta.dirname, "../../public");

describe("stagePhotos", () => {
  it("every place has at least one photograph, and every file is there", () => {
    for (const p of PLACES) {
      const photos = stagePhotos(p.id, isBridge(p));
      expect(photos.length, p.id).toBeGreaterThan(0);
      for (const photo of photos) expect(existsSync(join(PUBLIC, photo.url)), photo.url).toBe(true);
    }
  });

  it("a place from the console has none", () => expect(stagePhotos("somewhere")).toEqual([]));

  it("the photographs stand oldest first", () => {
    for (const p of PLACES) {
      const years = photosFor(p.id).map((x) => Number(firstYear(x)));
      expect(years).toEqual([...years].sort((a, b) => a - b));
    }
  });
});

describe("yearLabels", () => {
  it("takes the first year of a range", () => expect(yearLabels(photosFor("victoriei"))).toEqual(["1880", "1905", "1920"]));
  it("numbers a second photograph of the same year", () => expect(yearLabels(photosFor("mx"))).toEqual(["1900", "1900 · 2"]));
});
