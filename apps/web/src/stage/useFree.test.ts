import { describe, expect, it } from "vitest";
import { cardRoom } from "./useFree";

const free = { left: 0, top: 60, right: 0, bottom: 400 };

describe("the room of the card", () => {
  it("is the free part of the screen when a place has one photograph", () => {
    expect(cardRoom(free, { width: 390, height: 844 }, false)).toEqual({ ...free, column: false });
  });
  it("keeps a row for the years on a tall screen", () => {
    expect(cardRoom(free, { width: 390, height: 844 }, true)).toEqual({ ...free, bottom: 456, column: false });
  });
  it("keeps the height and gives up the sides on a short one", () => {
    expect(cardRoom(free, { width: 360, height: 640 }, true)).toEqual({ ...free, left: 84, right: 84, column: true });
  });
});
