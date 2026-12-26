import { LAMP_TARGET } from "@lampa/shared";
import { describe, expect, it } from "vitest";
import { PLACES } from "../sites/sites";
import { candlePoint, lampPoints, onPaper, onTable } from "./plan";

describe("the plan of the table", () => {
  it("every place stands on the paper", () => {
    for (const p of PLACES) expect(onPaper(onTable(p.lat, p.lng)), p.id).toBe(true);
  });

  it("north is up and east is right", () => {
    const [x, z] = onTable(45.7555, 21.2335);
    const [xe] = onTable(45.7555, 21.24);
    const [, zn] = onTable(45.76, 21.2335);
    expect(xe).toBeGreaterThan(x);
    expect(zn).toBeLessThan(z);
  });

  it("there is a street for each of the 731 lamps", () => {
    const lamps = lampPoints(LAMP_TARGET);
    expect(lamps).toHaveLength(LAMP_TARGET);
    expect(lamps.every((p) => p.every(Number.isFinite))).toBe(true);
    expect(new Set(lamps.map(String)).size).toBeGreaterThan(LAMP_TARGET * 0.99);
  });

  it("a candle keeps its place", () => {
    expect(candlePoint("abc")).toEqual(candlePoint("abc"));
    expect(candlePoint("abc")).not.toEqual(candlePoint("abd"));
    expect(Math.abs(candlePoint("x")[0])).toBeLessThanOrEqual(16);
  });
});
