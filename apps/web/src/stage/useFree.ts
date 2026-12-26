import { useEffect, useState } from "react";
import { freeMargins, getDockRect, onDockRect, type Free } from "../dock/dockRect";

export const BAR_PX = 60;

const read = (): Free =>
  freeMargins(getDockRect(), typeof window === "undefined" ? { width: 0, height: 0 } : { width: window.innerWidth, height: window.innerHeight }, BAR_PX);

/** The margins the bar and the dock take from the screen, kept up to date. */
export function useFree(): Free {
  const [free, setFree] = useState(read);
  useEffect(() => {
    const update = () => setFree(read());
    update();
    const off = onDockRect(update);
    window.addEventListener("resize", update);
    return () => {
      off();
      window.removeEventListener("resize", update);
    };
  }, []);
  return free;
}
