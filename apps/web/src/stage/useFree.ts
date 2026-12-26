import { useEffect, useState } from "react";
import { freeMargins, getDockRect, onDockRect, type Free } from "../dock/dockRect";

export const BAR_PX = 60;
/** What the year buttons take: a row under the card, or a column beside it on a short screen. */
const YEARS_ROW = 56;
const YEARS_COLUMN = 84;

export type StageRoom = Free & { /** A short screen: the years stand in a column at the left. */ column: boolean };

/** The part of the stage left for the card, without the bar, the dock and, with `years`, the year buttons. */
export function cardRoom(free: Free, screen: { width: number; height: number }, years: boolean): StageRoom {
  const column = screen.height <= 720;
  if (!years) return { ...free, column };
  return column ? { ...free, left: free.left + YEARS_COLUMN, right: free.right + YEARS_COLUMN, column } : { ...free, bottom: free.bottom + YEARS_ROW, column };
}

const screenNow = () => (typeof window === "undefined" ? { width: 0, height: 0 } : { width: window.innerWidth, height: window.innerHeight });
const read = (years: boolean) => cardRoom(freeMargins(getDockRect(), screenNow(), BAR_PX), screenNow(), years);

/** The free part of the stage, kept up to date. */
export function useFree(years = false): StageRoom {
  const [free, setFree] = useState(() => read(years));
  useEffect(() => {
    const update = () => setFree(read(years));
    update();
    const off = onDockRect(update);
    window.addEventListener("resize", update);
    return () => {
      off();
      window.removeEventListener("resize", update);
    };
  }, [years]);
  return free;
}
