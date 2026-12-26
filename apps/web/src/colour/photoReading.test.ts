import { describe, expect, it } from "vitest";
import { spotAt } from "./photoReading";

describe("the ring on an old photograph", () => {
  it("covers the point that was tapped", () => {
    expect(spotAt(0.5, 0.5, 640, 400)).toEqual({ left: 313, top: 193 });
  });
  it("stays inside the picture at its edges", () => {
    expect(spotAt(0, 0, 640, 400)).toEqual({ left: 0, top: 0 });
    expect(spotAt(1, 1, 640, 400)).toEqual({ left: 625, top: 385 });
  });
});
