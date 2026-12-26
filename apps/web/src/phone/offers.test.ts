import { describe, expect, it } from "vitest";
import { findSite, type PhoneSite } from "../sites/sites";
import { listensToRiver, mainOf, offersOf, sendsBottles } from "./offers";

const place = (id: string) => findSite(id)!;
const added = (interactions: string[]): PhoneSite => ({ id: "x", name: "X", lat: 0, lng: 0, is_memorial: false, lamp: interactions.includes("lamp"), interactions });

describe("what a place offers", () => {
  it("Piața Unirii: Talk in the middle, and everything else in the tray", () => {
    expect(mainOf(place("unirii"))).toBe("talk");
    expect(offersOf(place("unirii"), false)).toEqual(["colours", "echo", "lamp", "bells", "about", "paint", "next"]);
  });

  it("the bells stay at Piața Unirii", () => expect(offersOf(place("mx"), false)).not.toContain("bells"));

  it("a remote visit has no lamp and no bells", () => {
    expect(offersOf(place("unirii"), true)).toEqual(["colours", "echo", "about", "paint", "next"]);
  });

  it("a bridge offers only the river: the first sends, the last listens", () => {
    expect(mainOf(place("pod-decebal"))).toBe("bottle");
    expect(offersOf(place("pod-decebal"), false)).toEqual(["about", "next"]);
    expect(listensToRiver(place("pod-decebal"))).toBe(false);
    expect(listensToRiver(place("pod-michelangelo"))).toBe(true);
    expect(sendsBottles(place("pod-maria"))).toBe(false);
    expect(mainOf(place("pod-maria"))).toBe("next");
    expect(offersOf(place("pod-maria"), false)).toEqual(["about"]);
  });

  it("a place from the console offers what it lists, and never an echo", () => {
    expect(mainOf(added(["colours", "echo"]))).toBe("colours");
    expect(offersOf(added(["colours", "echo"]), false)).toEqual(["about", "paint", "next"]);
    expect(offersOf(added(["talk", "lamp"]), false)).toEqual(["lamp", "about", "next"]);
    expect(mainOf(added(["lamp"]))).toBe("next");
  });
});
