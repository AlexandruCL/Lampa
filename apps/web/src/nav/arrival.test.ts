import { describe, expect, it } from "vitest";
import { arrivedAt } from "./arrival";

describe("arrivedAt", () => {
  it("entering any place arrives", () => {
    expect(arrivedAt({ insideId: "mx" }, "unirii")).toBe("mx");
    expect(arrivedAt({ insideId: "mx" }, undefined)).toBe("mx");
  });

  it("being outside every place does not", () => {
    expect(arrivedAt({ insideId: null }, "unirii")).toBeNull();
    expect(arrivedAt({ insideId: null }, undefined)).toBeNull();
  });

  it("the place just left never arrives", () => expect(arrivedAt({ insideId: "unirii" }, "unirii")).toBeNull());
});
