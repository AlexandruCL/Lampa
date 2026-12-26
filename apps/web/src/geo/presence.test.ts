import { describe, expect, it } from "vitest";
import type { Fix } from "./geofence";
import { LEAVE_MS, PRESENCE_START, stepPresence, type Presence } from "./presence";

const place = { lat: 45.7579, lng: 21.229 };
const at = (metres: number, accuracy = 10): Fix => ({ lat: place.lat + metres / 111_195, lng: place.lng, accuracy });
const run = (steps: [Fix, number][]): Presence => steps.reduce((p, [fix, ms]) => stepPresence(p, fix, place, ms), PRESENCE_START);

describe("leaving a place", () => {
  it("counts once the visitor has been out for a while", () => {
    expect(run([[at(20), 0], [at(120), 1000]]).left).toBe(false);
    expect(run([[at(20), 0], [at(120), 1000], [at(130), 1000 + LEAVE_MS]]).left).toBe(true);
  });

  it("one stray fix does not count", () => {
    expect(run([[at(20), 0], [at(140), 1000], [at(30), 5000], [at(140), 1000 + LEAVE_MS]]).left).toBe(false);
  });

  it("a page opened by its code far from the place is never left", () => {
    expect(run([[at(900), 0], [at(900), LEAVE_MS * 3]])).toEqual(PRESENCE_START);
  });

  it("a poor fix says nothing", () => {
    expect(run([[at(20), 0], [at(400, 200), 1000], [at(400, 200), LEAVE_MS * 2]]).left).toBe(false);
  });
});
