import { describe, expect, it } from "vitest";
import { focalOf, hold, poseOf, seen } from "./anchor";

const F = 660;
/** Upright, the rear camera towards north; `east` turns the visitor to the right, `up` tilts the camera up. */
const facing = (east: number, up = 0) => poseOf(-east, 90 + up, 0);

describe("a photograph held on its spot of the street", () => {
  it("does not move while the phone does not", () => {
    const spot = { x: 20, y: -120 };
    const now = seen(hold(facing(30, 5), spot, F), facing(30, 5), F)!;
    expect(now.x).toBeCloseTo(20);
    expect(now.y).toBeCloseTo(-120);
    expect(now.roll).toBeCloseTo(0);
  });

  it("goes left when the visitor turns right, and down when the camera looks up", () => {
    const anchor = hold(facing(0), { x: 0, y: 0 }, F);
    expect(seen(anchor, facing(10), F)!.x).toBeCloseTo(-F * Math.tan(Math.PI / 18));
    expect(seen(anchor, facing(0, 10), F)!.y).toBeCloseTo(F * Math.tan(Math.PI / 18));
  });

  it("comes back when the visitor turns back", () => {
    const anchor = hold(facing(350), { x: 0, y: 0 }, F);
    expect(seen(anchor, facing(370), F)!.x).toBeCloseTo(-F * Math.tan(Math.PI / 9));
    expect(seen(anchor, facing(350), F)!.x).toBeCloseTo(0);
  });

  it("is gone behind the visitor", () => expect(seen(hold(facing(0), { x: 0, y: 0 }, F), facing(180), F)).toBeNull());

  it("stays level when the phone leans to one side", () => {
    // the phone leans clockwise by 20 degrees around the line it looks along
    const [c, s] = [Math.cos(Math.PI / 9), Math.sin(Math.PI / 9)];
    const leaning = facing(0).map(([x, y, z]) => [x * c - y * s, x * s + y * c, z]) as unknown as ReturnType<typeof poseOf>;
    const now = seen(hold(facing(0), { x: 0, y: 0 }, F), leaning, F)!;
    expect(now.x).toBeCloseTo(0);
    expect(now.roll).toBeCloseTo(-20);
  });

  it("works with the phone held sideways", () => {
    // turned to the left by a quarter: the device's x now points up and its y to the left; the page is turned by 90
    const sideways = (east: number) => facing(east).map(([x, y, z]) => [y, -x, z]) as unknown as ReturnType<typeof poseOf>;
    const anchor = hold(sideways(0), { x: 0, y: 0 }, F, 90);
    const now = seen(anchor, sideways(10), F, 90)!;
    expect(now.x).toBeCloseTo(-F * Math.tan(Math.PI / 18));
    expect(now.y).toBeCloseTo(0);
    expect(now.roll).toBeCloseTo(0);
  });
});

describe("focalOf", () => {
  it("counts the part of the video that is cut off", () => {
    const upright = { width: 390, height: 844 };
    expect(focalOf(upright, { width: 1080, height: 1920 })).toBeCloseTo(844 / 2 / Math.tan((32.5 * Math.PI) / 180));
    expect(focalOf({ width: 800, height: 600 }, { width: 1080, height: 1920 })).toBeGreaterThan(focalOf({ width: 400, height: 600 }, { width: 1080, height: 1920 }));
  });
  it("works before the camera has a picture", () => expect(focalOf({ width: 390, height: 844 }, { width: 0, height: 0 })).toBeGreaterThan(0));
});
