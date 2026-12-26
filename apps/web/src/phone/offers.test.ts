import { describe, expect, it } from "vitest";
import { findSite, type PhoneSite } from "../sites/sites";
import { hasYears, lampAt, listensToRiver, mainOf, offersOf, sendsBottles } from "./offers";

const place = (id: string) => findSite(id)!;
const added = (interactions: string[]): PhoneSite => ({ id: "x", name: "X", lat: 0, lng: 0, is_memorial: false, lamp: interactions.includes("lamp"), interactions });

describe("what a place offers", () => {
  it("Piața Unirii: Talk in the middle, and everything else in the tray", () => {
    expect(mainOf(place("unirii"))).toBe("talk");
    expect(offersOf(place("unirii"), false)).toEqual(["colours", "echo", "bells", "about", "paint", "next"]);
  });

  it("the bells stay at Piața Unirii", () => expect(offersOf(place("mx"), false)).not.toContain("bells"));

  it("the lamp has its own button everywhere but at the memorial", () => {
    expect(lampAt(place("mx"), false)).toBe("raise");
    expect(lampAt(place("pod-maria"), false)).toBe("story");
    expect(lampAt(added(["talk"]), false)).toBe("story");
    expect(lampAt(added(["talk", "lamp"]), false)).toBe("raise");
    expect(lampAt(place("cathedral"), false)).toBeNull();
  });

  it("the years need the spot and its own photographs", () => {
    expect(["mx", "unirii", "victoriei", "bastion"].every((id) => hasYears(place(id), false))).toBe(true);
    expect(hasYears(place("unirii"), true)).toBe(false);
    expect(hasYears(place("cathedral"), false)).toBe(false);
    expect(hasYears(place("pod-maria"), false)).toBe(false);
    expect(hasYears(added(["talk"]), false)).toBe(false);
  });

  it("a remote visit cannot raise a lamp and has no bells", () => {
    expect(lampAt(place("unirii"), true)).toBe("story");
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
    expect(offersOf(added(["talk", "lamp"]), false)).toEqual(["about", "next"]);
    expect(mainOf(added(["lamp"]))).toBe("next");
  });
});
