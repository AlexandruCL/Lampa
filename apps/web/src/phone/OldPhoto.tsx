import { useEffect, useRef, useState, type CSSProperties } from "react";
import { photoReader } from "../colour/photoReading";
import type { Reading } from "../colour/reading";
import { LANG, t } from "../i18n/t";
import styles from "./OldPhoto.module.css";
import type { StagePhoto } from "./photos";

/** A colour of the photograph and where it is on the screen. */
export type Picked = { reading: Reading; x: number; y: number };
type Point = { x: number; y: number };

const START: Point = { x: 0.5, y: 0.35 };
const STEP = 0.04;
const KEYS: Record<string, [number, number]> = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] };
const inside = (v: number) => Math.min(1, Math.max(0, v));

/** The old photograph of a place, for a phone without a camera: a tap chooses the colour, and so do the arrow keys. */
export function OldPhoto({ photo, room, done, onPick }: { photo: StagePhoto; /** The colour is caught: the photograph only stands there. */ done: boolean; room: { left: number; right: number; top: number; bottom: number }; onPick: (picked: Picked) => void }) {
  const img = useRef<HTMLImageElement>(null);
  const read = useRef<((x: number, y: number) => Reading | null) | null>(null);
  const [at, setAt] = useState(START);

  const pick = (p: Point) => {
    const reading = read.current?.(p.x, p.y);
    const box = img.current?.getBoundingClientRect();
    if (!reading || !box || done) return;
    setAt(p);
    onPick({ reading, x: box.left + p.x * box.width, y: box.top + p.y * box.height });
  };
  // the dock changed its height or the phone turned: the ring stays on its spot of the picture
  useEffect(() => {
    pick(at);
    const onResize = () => pick(at);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [room.left, room.right, room.top, room.bottom, at.x, at.y]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={styles.area} style={room}>
      <button
        type="button"
        disabled={done}
        className={styles.frame}
        style={{ "--ratio": photo.ratio } as CSSProperties}
        aria-label={t("lens.old_label", { caption: photo.caption[LANG] })}
        onClick={(e) => {
          if (e.detail === 0) return; // the Enter key: the arrows move the ring, "Catch it" takes the colour
          const box = img.current!.getBoundingClientRect();
          pick({ x: inside((e.clientX - box.left) / box.width), y: inside((e.clientY - box.top) / box.height) });
        }}
        onKeyDown={(e) => {
          const by = KEYS[e.key];
          if (!by) return;
          e.preventDefault();
          pick({ x: inside(at.x + by[0]), y: inside(at.y + by[1]) });
        }}
      >
        <img
          ref={img}
          className={styles.photo}
          src={photo.url}
          alt=""
          onLoad={(e) => {
            read.current = photoReader(e.currentTarget);
            pick(at);
          }}
        />
      </button>
    </div>
  );
}
