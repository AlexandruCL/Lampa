import { describe, expect, it } from "vitest";
import { suggestNext } from "../nav/score";
import { findSite, SITES } from "../sites/sites";
import { cityQuestions } from "./cityQuestions";

const next = (position: { lat: number; lng: number } | null) => suggestNext({ sites: SITES, position, glow: null, visited: new Set() }).suggestion;

describe("what the city can be asked", () => {
  it("starts with the story of 1884, in its recorded voice", () => {
    const [first] = cityQuestions("en", next(null));
    expect(first!.q).toBe("What happened in 1884?");
    expect(first!.file).toMatch(/^mx\//);
  });

  it("sends the visitor to the nearest sleeping place, with its distance", () => {
    const near = { lat: findSite("unirii")!.lat + 0.001, lng: findSite("unirii")!.lng };
    expect(cityQuestions("en", next(near)).find((q) => q.id === "where")!.a).toBe("Go to Piața Unirii. It is 110 m from you.");
  });

  it("says no distance without a position, or from another city", () => {
    for (const at of [null, { lat: 44.43, lng: 26.1 }]) {
      expect(cityQuestions("en", next(at)).find((q) => q.id === "where")!.a).not.toMatch(/ m | km/);
    }
  });
});
