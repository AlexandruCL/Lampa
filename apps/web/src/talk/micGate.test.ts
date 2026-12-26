import { describe, expect, it } from "vitest";
import { GATE_CLOSED, GATE_OPEN, HOLD_TO_TALK_MS, micOn, stepGate, type Gate } from "./micGate";

const tap = (g: Gate, speaking: boolean, at = 0): Gate => stepGate(stepGate(g, { type: "press", at, speaking }), { type: "release", at: at + 80 });
const hold = (g: Gate, speaking: boolean): Gate[] => {
  const down = stepGate(g, { type: "press", at: 0, speaking });
  return [down, stepGate(down, { type: "release", at: HOLD_TO_TALK_MS })];
};

describe("the microphone in a live conversation", () => {
  it("is open from the start, closes while the place speaks and opens again after it", () => {
    expect(micOn(GATE_OPEN, false)).toBe(true);
    expect(micOn(GATE_OPEN, true)).toBe(false);
    expect(micOn(stepGate(GATE_OPEN, { type: "spoke" }), false)).toBe(true);
  });

  it("a tap while listening closes it, the next tap opens it", () => {
    const off = tap(GATE_OPEN, false);
    expect(micOn(off, false)).toBe(false);
    expect(micOn(tap(off, false), false)).toBe(true);
  });

  it("a tap while the place speaks interrupts it, and only that answer", () => {
    const over = tap(GATE_OPEN, true);
    expect(micOn(over, true)).toBe(true);
    const after = stepGate(over, { type: "spoke" });
    expect(micOn(after, false)).toBe(true);
    expect(micOn(after, true)).toBe(false);
  });

  it("holding talks while the finger is down", () => {
    const [down, up] = hold(GATE_CLOSED, false);
    expect(micOn(down!, false)).toBe(true);
    expect(micOn(up!, false)).toBe(false);
  });

  it("holding over the place's voice interrupts it", () => {
    const [down, up] = hold(GATE_OPEN, true);
    expect(micOn(down!, true)).toBe(true);
    expect(micOn(up!, false)).toBe(false);
  });

  it("typing closes it, and a release with no press changes nothing", () => {
    expect(micOn(stepGate(GATE_OPEN, { type: "typing" }), false)).toBe(false);
    expect(stepGate(GATE_OPEN, { type: "release", at: 5000 })).toBe(GATE_OPEN);
  });

  it("a second finger does not restart the press", () => {
    const down = stepGate(GATE_CLOSED, { type: "press", at: 0, speaking: false });
    expect(stepGate(down, { type: "press", at: 50, speaking: false })).toBe(down);
  });
});
