import { useLayoutEffect, useRef } from "react";
import { t } from "../i18n/t";
import { relativeAngle, unwrapAngle } from "../nav/format";
import styles from "./CompassDial.module.css";

const POINTS = ["compass.n", "compass.e", "compass.s", "compass.w"] as const;
const TICKS = Array.from({ length: 24 }, (_, i) => i).filter((i) => i % 6 !== 0);

type Props = {
  /** Where the place is, from north; null while the position is unknown. */
  bearing: number | null;
  /** Where the phone points; without it the dial keeps north up and marks the place on its rim. */
  heading: number | null;
  /** The position is rough. */
  weak?: boolean;
};

/** An old compass: its ring turns with the phone and the arrow points to the place. Both are turned through a ref, with no transition (5.2). */
export function CompassDial({ bearing, heading, weak }: Props) {
  const ring = useRef<SVGGElement>(null);
  const arrow = useRef<SVGGElement>(null);
  const angles = useRef<{ ring: number | null; arrow: number | null }>({ ring: null, arrow: null });
  const north = heading === null ? 0 : relativeAngle(0, heading);
  const place = bearing === null || heading === null ? null : relativeAngle(bearing, heading);

  useLayoutEffect(() => {
    const turn = (what: "ring" | "arrow", el: SVGGElement | null, to: number | null) => {
      if (!el || to === null) return;
      const was = angles.current[what];
      const angle = (angles.current[what] = was === null ? to : unwrapAngle(was, to));
      el.style.transform = `rotate(${angle}deg)`;
    };
    turn("ring", ring.current, north);
    turn("arrow", arrow.current, place);
  });

  return (
    <svg className={`${styles.dial} ${weak ? styles.weak : ""}`} viewBox="-110 -110 220 220" aria-hidden="true" focusable="false">
      <circle className={styles.rim} r="107" />
      <circle className={styles.inner} r="66" />
      <g ref={ring}>
        {TICKS.map((i) => (
          <path key={i} className={styles.tick} d={`M0-107V${i % 2 ? -100 : -95}`} transform={`rotate(${i * 15})`} />
        ))}
        {POINTS.map((key, i) => (
          <text key={key} className={i === 0 ? styles.north : styles.point} transform={`rotate(${i * 90})`} y="-80">
            {t(key)}
          </text>
        ))}
        {bearing !== null && place === null && <circle className={styles.mark} r="9" cy="-107" transform={`rotate(${bearing})`} />}
      </g>
      {place !== null && (
        <g ref={arrow}>
          <path className={styles.arrow} d="M0-60L36-6H12V44H-12V-6H-36Z" />
        </g>
      )}
    </svg>
  );
}
