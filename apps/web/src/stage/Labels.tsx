import { useImperativeHandle, useRef, type Ref } from "react";
import { siteName, t, type Key } from "../i18n/t";
import { isBridge, PLACES, type PhoneSite } from "../sites/sites";
import styles from "./Labels.module.css";
import { placeLabels, type Box } from "./labels";
import type { Spot } from "./table";

export type LabelsHandle = { /** Without a room the names are hidden, as while the view is moving. */ place(where: (id: string) => Spot | null, room: Box | null): void };

/** Who has first choice of a spot: the crowded middle of the town before the places at its edges. */
const ORDER = ["unirii", "cathedral", "victoriei", "bastion", "mx", "pod-maria", "pod-decebal", "pod-michelangelo"];
const SORTED: PhoneSite[] = [...PLACES].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));

const SHORT: Record<string, Key> = { mx: "map_name.mx", cathedral: "map_name.cathedral" };
/** A long name is cut to what people call the place. */
const mapName = (s: PhoneSite) => (SHORT[s.id] ? t(SHORT[s.id]!) : siteName(s));

/** The names of the places on the map, as buttons. They are moved without a render, when the view has come to rest. */
export function Labels({ onPick, ref }: { onPick: (id: string) => void; ref: Ref<LabelsHandle> }) {
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const placed = useRef("");
  useImperativeHandle(ref, () => ({
    place(where, room) {
      const items = !room ? [] : SORTED.flatMap((s) => {
        const spot = where(s.id);
        const b = buttons.current.get(s.id);
        return spot && b ? [{ id: s.id, width: b.offsetWidth, height: b.offsetHeight, spot }] : [];
      });
      // a frame is also drawn when only the light changes: then the names stay
      const key = JSON.stringify([room, items]);
      if (key === placed.current) return;
      placed.current = key;
      const at = room ? placeLabels(items, room) : new Map<string, never>();
      for (const [id, b] of buttons.current) {
        const p = at.get(id);
        b.classList.toggle(styles.on!, !!p);
        if (p) b.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
      }
    },
  }));
  return (
    <div className={styles.labels}>
      {SORTED.map((s) => (
        <button
          key={s.id}
          ref={(b) => {
            if (b) buttons.current.set(s.id, b);
            else buttons.current.delete(s.id);
          }}
          type="button"
          className={`${styles.label} ${isBridge(s) ? styles.small : ""}`}
          aria-label={siteName(s)}
          onClick={() => onPick(s.id)}
        >
          {mapName(s)}
        </button>
      ))}
    </div>
  );
}
