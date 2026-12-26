import { useLayoutEffect, useRef } from "react";
import { PLACES } from "../sites/sites";
import styles from "./FlatMap.module.css";
import { Labels, type LabelsHandle } from "./Labels";
import { mapPaper } from "./paper";
import { onTable, PAPER } from "./plan";
import { useFree } from "./useFree";

/** The same paper map, flat, for a browser without WebGL. */
export function FlatMap({ onPick }: { onPick?: (id: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef<LabelsHandle>(null);
  const free = useFree();

  useLayoutEffect(() => {
    const paper = mapPaper();
    paper.className = styles.paper!;
    host.current?.append(paper);
    return () => paper.remove();
  }, []);

  useLayoutEffect(() => {
    const box = host.current;
    const paper = box?.querySelector("canvas");
    if (!box || !paper) return;
    const w = box.clientWidth - free.left - free.right - 16;
    const h = box.clientHeight - free.top - free.bottom - 16;
    const k = Math.min(w / PAPER.w, h / PAPER.h);
    const left = free.left + 8 + (w - PAPER.w * k) / 2;
    const top = free.top + 8 + (h - PAPER.h * k) / 2;
    Object.assign(paper.style, { left: `${left}px`, top: `${top}px`, width: `${PAPER.w * k}px`, height: `${PAPER.h * k}px` });
    const spots = new Map(
      PLACES.map((p) => {
        const [x, z] = onTable(p.lat, p.lng);
        const y = top + (z - PAPER.z + PAPER.h / 2) * k;
        return [p.id, { x: left + (x - PAPER.x + PAPER.w / 2) * k, half: 0, foot: y, top: y }];
      }),
    );
    labels.current?.place((id) => spots.get(id) ?? null, { left: free.left, top: free.top, right: box.clientWidth - free.right, bottom: box.clientHeight - free.bottom });
  });

  return (
    <>
      <div ref={host} className={styles.host} aria-hidden="true" />
      {onPick && <Labels ref={labels} onPick={onPick} />}
    </>
  );
}
