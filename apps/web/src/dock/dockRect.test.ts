import { afterEach, describe, expect, it, vi } from "vitest";
import { freeMargins, getDockRect, onDockRect, setDockRect } from "./dockRect";

const phone = { width: 390, height: 844 };

describe("freeMargins", () => {
  it("a dock across the phone leaves the part above it", () => {
    expect(freeMargins({ left: 0, top: 500, width: 390, height: 344 }, phone, 60)).toEqual({ left: 0, top: 60, right: 0, bottom: 344 });
  });

  it("a dock at the side of a desktop leaves the part next to it", () => {
    expect(freeMargins({ left: 24, top: 200, width: 412, height: 600 }, { width: 1280, height: 800 }, 60)).toEqual({ left: 436, top: 60, right: 0, bottom: 0 });
  });

  it("a phone held sideways has the dock at its left", () => {
    expect(freeMargins({ left: 0, top: 0, width: 388, height: 390 }, { width: 844, height: 390 }, 60).left).toBe(388);
  });

  it("with no dock or no screen only the bar is taken", () => {
    const bar = { left: 0, top: 60, right: 0, bottom: 0 };
    expect(freeMargins(null, phone, 60)).toEqual(bar);
    expect(freeMargins({ left: 0, top: 0, width: 1, height: 1 }, { width: 0, height: 0 }, 60)).toEqual(bar);
  });
});

describe("setDockRect", () => {
  const dock = {};
  const over = {};
  afterEach(() => [dock, over].forEach((d) => setDockRect(d, null)));

  it("tells its listeners about a move, and stays quiet when nothing moved", () => {
    const heard = vi.fn();
    const off = onDockRect(heard);
    setDockRect(dock, { left: 0, top: 10, width: 5, height: 5 });
    setDockRect(dock, { left: 0, top: 10, width: 5, height: 5 });
    expect(heard).toHaveBeenCalledTimes(1);
    expect(getDockRect()?.top).toBe(10);
    off();
    setDockRect(dock, { left: 0, top: 20, width: 5, height: 5 });
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it("a dock opened over another one counts until it closes", () => {
    const below = { left: 0, top: 400, width: 390, height: 444 };
    const above = { left: 0, top: 600, width: 390, height: 244 };
    setDockRect(dock, below);
    setDockRect(over, above);
    expect(getDockRect()).toEqual(above);
    setDockRect(dock, { ...below, top: 380 });
    expect(getDockRect()).toEqual(above);
    setDockRect(over, null);
    expect(getDockRect()).toEqual({ ...below, top: 380 });
  });
});
