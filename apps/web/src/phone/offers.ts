import { BRIDGES, isBridge, type PhoneSite } from "../sites/sites";
import { photosFor } from "./photos";

/** What can be done at a place, apart from its main button. The order is the order in the tray. */
export type Offer = "colours" | "echo" | "bells" | "about" | "paint" | "next";
/** The lamp in the middle of the dock. */
export type Main = "talk" | "bottle" | "colours" | "next";

/** Echoes dropped at a bridge above this one drift past it; nothing drifts down to the first bridge. */
export const listensToRiver = (site: PhoneSite): boolean => isBridge(site) && site.id !== BRIDGES[0]!.id;
/** The last bridge has no bridge below it to hear a bottle. */
export const sendsBottles = (site: PhoneSite): boolean => isBridge(site) && site.id !== BRIDGES.at(-1)!.id;

/** A place fetched from the console lists what it offers; a bundled site offers everything. */
const has = (site: PhoneSite, i: string): boolean => !site.interactions || site.interactions.includes(i);

export function mainOf(site: PhoneSite): Main {
  if (isBridge(site)) return sendsBottles(site) ? "bottle" : "next";
  if (has(site, "talk")) return "talk";
  return has(site, "colours") ? "colours" : "next";
}

/** The lamps of 1884 are not in the tray: they have a button of their own (LampCall). null: this place does not speak of them. */
export const lampAt = (site: PhoneSite, remote: boolean): "raise" | "story" | null => (site.is_memorial ? null : site.lamp && !remote ? "raise" : "story");

/** The old photographs over the live camera: on the spot, at a place that has photographs of its own. */
export const hasYears = (site: PhoneSite, remote: boolean): boolean => !remote && !site.is_memorial && !isBridge(site) && photosFor(site.id).length > 0;

/** The bells need the visitor on the spot, so a remote visit leaves them out. */
export function offersOf(site: PhoneSite, remote: boolean): Offer[] {
  const main = mainOf(site);
  const all: [Offer, boolean][] = [
    ["colours", has(site, "colours") && main !== "colours"],
    ["echo", !site.interactions],
    ["bells", !!site.bells && !remote],
    ["about", true],
    ["paint", has(site, "colours")],
    ["next", main !== "next"],
  ];
  return all.flatMap(([o, on]) => (on ? [o] : []));
}
