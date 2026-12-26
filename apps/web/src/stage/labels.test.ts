import { describe, expect, it } from "vitest";
import { placeLabels } from "./labels";

const room = { left: 0, top: 60, right: 390, bottom: 400 };
const at = (id: string, x: number, foot: number, width = 100) => ({ id, width, height: 34, spot: { x, foot, top: foot - 60, half: 30 } });

describe("the names on the map", () => {
  it("stand under their card", () => expect(placeLabels([at("a", 200, 200)], room).get("a")).toMatchObject({ x: 150, y: 205 }));

  it("never overlap", () => {
    const out = placeLabels([at("a", 200, 200), at("b", 210, 205), at("c", 190, 198), at("d", 200, 202)], room);
    const all = [...out.values()];
    for (const p of all) for (const q of all) if (p !== q) expect(Math.abs(p.x - q.x) >= 100 || Math.abs(p.y - q.y) >= 32).toBe(true);
  });

  it("stay on the screen, clear of the bar and the dock", () => {
    const out = placeLabels([at("left", 5, 200), at("right", 388, 300), at("low", 200, 398)], room);
    expect(out.get("left")!.x).toBeGreaterThanOrEqual(6);
    expect(out.get("right")!.x).toBeLessThanOrEqual(284);
    expect(out.get("low")!.y).toBe(302); // above its card
  });

  it("all find a spot on a small phone, where the cards stand close together", () => {
    const small = { left: 0, top: 62, right: 360, bottom: 298 };
    const places: [number, number, number][] = [[122, 178, 100], [62, 266, 87], [66, 232, 119], [186, 178, 140], [306, 114, 103], [36, 280, 105], [270, 178, 117], [222, 252, 156]];
    const out = placeLabels(places.map(([x, foot, width], i) => ({ ...at(String(i), x, foot, width), height: 30 })), small);
    expect(out.size).toBe(8);
    const boxes = [...out].map(([id, p]) => ({ ...p, w: places[Number(id)]![2] }));
    for (const a of boxes) for (const b of boxes) if (a !== b) expect(a.x + a.w <= b.x || b.x + b.w <= a.x || Math.abs(a.y - b.y) >= 30).toBe(true);
  });

  it("give way when that brings them all nearer to their cards", () => {
    // "wide" would take the only line that "corner" can reach
    const out = placeLabels([at("wide", 90, 300, 150), at("corner", 10, 360, 110)], room);
    expect(out.get("corner")!.y).toBeGreaterThan(320);
    expect(out.get("wide")!.y).toBeLessThan(310);
  });

  it("are not laid where they would name the card behind", () => {
    const out = placeLabels([at("front", 100, 340), at("behind", 100, 280)], room);
    expect(out.get("front")!.y).toBeGreaterThan(out.get("behind")!.y);
  });

  it("stand in the order of cards that are side by side", () => {
    const out = placeLabels([at("left", 120, 220, 110), at("right", 190, 216, 150)], room);
    expect(out.get("left")!.x + 55).toBeLessThan(out.get("right")!.x + 75);
  });

  it("a name with no room is left out rather than laid over another", () => {
    const one = { left: 0, top: 60, right: 120, bottom: 100 };
    expect(placeLabels([at("a", 60, 60), at("b", 60, 60)], one).size).toBe(1);
  });
});

it("the search ends within a frame", () => {
  const many = Array.from({ length: 8 }, (_, i) => at(String(i), 180 + i, 200 + i, 140));
  const start = performance.now();
  expect(placeLabels(many, { left: 0, top: 60, right: 360, bottom: 300 }).size).toBeGreaterThan(5);
  expect(performance.now() - start).toBeLessThan(250); // a slow test machine; a few ms on a phone
});
