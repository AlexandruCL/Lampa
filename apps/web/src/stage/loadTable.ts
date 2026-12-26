import { PLACES } from "../sites/sites";
import type { Table } from "./table";

let loading: Promise<Table | null> | null = null;
let ready: Table | null = null;

/** The one table of the page, with its three.js part loaded on first use; null when this browser cannot show it. */
export function loadTable(): Promise<Table | null> {
  return (loading ??= Promise.all([import("./table"), document.fonts?.load("600 40px Piazzolla").catch(() => {})]).then(
    ([m]) => {
      try {
        ready = m.createTable();
        PLACES.forEach(ready.add);
      } catch {
        ready = null; // no WebGL: the flat map and the flat card stand in
      }
      return ready;
    },
    () => {
      loading = null; // the file did not arrive: the next view asks again
      return null;
    },
  ));
}

/** The table when it is already there, so that a new view has it from its first frame. */
export const readyTable = (): Table | null => ready;
