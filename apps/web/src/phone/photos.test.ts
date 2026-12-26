import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PLACES, isBridge } from "../sites/sites";
import { firstPhoto, firstYear, photosFor, stagePhotos, streetPart, yearLabels } from "./photos";

const PUBLIC = join(import.meta.dirname, "../../public");

/** Width by height of a JPEG, from its frame header. */
function jpegRatio(file: string): number {
  const b = readFileSync(file);
  for (let i = 2; i < b.length; i += 2 + b.readUInt16BE(i + 2)) {
    if (b[i + 1]! >= 0xc0 && b[i + 1]! <= 0xc2) return b.readUInt16BE(i + 7) / b.readUInt16BE(i + 5);
  }
  throw new Error(`no frame in ${file}`);
}

describe("stagePhotos", () => {
  it("every place has at least one photograph, and every file is there", () => {
    for (const p of PLACES) {
      const photos = stagePhotos(p.id, isBridge(p));
      expect(photos.length, p.id).toBeGreaterThan(0);
      for (const photo of photos) expect(existsSync(join(PUBLIC, photo.url)), photo.url).toBe(true);
    }
  });

  it("each photograph is listed with its true shape", () => {
    for (const p of PLACES) for (const photo of stagePhotos(p.id, isBridge(p))) expect(photo.ratio, photo.url).toBeCloseTo(jpegRatio(join(PUBLIC, photo.url)), 2);
  });

  it("every place opens with a photograph it has", () => {
    for (const p of PLACES) expect(stagePhotos(p.id, isBridge(p))[firstPhoto(p.id)], p.id).toBeDefined();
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

describe("streetPart", () => {
  it("shows the whole picture when nothing is cut", () => {
    const part = streetPart({ ratio: 1.5 });
    expect(part).toEqual({ ratio: 1.5, width: "100%", height: "100%", left: "0%", top: "0%" });
  });
  it("cuts the frame and keeps the picture's proportions", () => {
    expect(streetPart({ ratio: 1.5, street: [0.25, 0, 0.75, 0.5] })).toEqual({ ratio: 1.5, width: "200%", height: "200%", left: "-50%", top: "0%" });
  });
});
