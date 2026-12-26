import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { LatLng } from "../geo/geo";
import type { PhoneSite } from "../sites/sites";
import { Labels, type LabelsHandle } from "./Labels";
import { loadTable, readyTable } from "./loadTable";
import styles from "./MapStage.module.css";
import type { CardFace, Table } from "./table";
import { useFree } from "./useFree";

type Props = {
  /** The place the view stands before; null is the whole city. */
  at: string | null;
  /** What stands on the cards. A place left out keeps the card it has. */
  faces: ReadonlyMap<string, CardFace>;
  /** A place from the console, which is not on the map by itself. */
  site?: PhoneSite;
  glow?: Readonly<Record<string, number>> | null;
  lamps?: number;
  candles?: readonly string[];
  you?: LatLng | null;
  /** Leaves room for the year buttons. */
  years?: boolean;
  /** Shows the names of the places, to tap. */
  onPick?: (id: string) => void;
  /** Stands in when this browser cannot show the table, and while it is slow to arrive. */
  fallback: ReactNode;
  /** Asleep: the lamplight is turned down. */
  dim?: boolean;
};

const SLOW_MS = 700;

/** The paper map with the cards of the places. One table is kept for the whole visit and handed from view to view. */
export function MapStage({ at, faces, site, glow, lamps, candles, you, years = false, onPick, fallback, dim }: Props) {
  const [table, setTable] = useState<Table | null>(readyTable);
  const [flat, setFlat] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef<LabelsHandle>(null);
  const free = useFree(years);
  const room = useRef(free);
  room.current = free;

  useEffect(() => {
    if (table) return;
    let live = true;
    const slow = setTimeout(() => setFlat(true), SLOW_MS);
    void loadTable().then((made) => {
      clearTimeout(slow);
      if (!live) return;
      setFlat(!made);
      setTable(made);
    });
    return () => {
      live = false;
      clearTimeout(slow);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (table && site) table.add(site);
  }, [table, site]);
  useEffect(() => {
    if (table) for (const [id, face] of faces) table.setFace(id, face);
  }, [table, faces]);
  useEffect(() => {
    if (table && glow) for (const [id, g] of Object.entries(glow)) table.setGlow(id, g);
  }, [table, glow]);
  useEffect(() => {
    if (lamps !== undefined) table?.setLamps(lamps);
  }, [table, lamps]);
  useEffect(() => {
    if (candles) table?.setCandles(candles);
  }, [table, candles]);
  useEffect(() => {
    if (you !== undefined) table?.setYou(you);
  }, [table, you]);

  useLayoutEffect(() => {
    if (!table || !host.current) return;
    const box = host.current;
    return table.mount(box, (still) => {
      const r = room.current;
      labels.current?.place(table.where, still ? { left: r.left, top: r.top, right: box.clientWidth - r.right, bottom: box.clientHeight - r.bottom } : null);
    });
  }, [table]);
  useLayoutEffect(() => {
    table?.setFree({ left: free.left, top: free.top, right: free.right, bottom: free.bottom });
  }, [table, free.left, free.top, free.right, free.bottom]);
  // the first view stands there at once, a change flies
  const shown = useRef(false);
  useLayoutEffect(() => {
    if (!table) return;
    table.show(at, !shown.current && !table.shownBefore);
    shown.current = true;
  }, [table, at]);

  if (!table) return flat ? fallback : null;
  return (
    <>
      <div
        ref={host}
        className={`${styles.host} ${dim ? styles.dim : ""}`}
        aria-hidden="true"
        onClick={(e) => {
          const id = onPick && table.pick(e.clientX, e.clientY);
          if (id) onPick(id);
        }}
      />
      {onPick && at === null && <Labels ref={labels} onPick={onPick} />}
    </>
  );
}
