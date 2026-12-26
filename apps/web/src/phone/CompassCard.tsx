import { useEffect, useRef, useState } from "react";
import { siteName, t } from "../i18n/t";
import { compassWord, formatDistance, formatWeakDistance, relativeAngle, spokenDirection, spokenLine } from "../nav/format";
import { isBridge, type PhoneSite } from "../sites/sites";
import styles from "./CompassCard.module.css";
import { GlowMark } from "./GlowMark";

export const SPOKEN_INTERVAL_MS = 10000;

type Props = {
  site: PhoneSite;
  distanceM: number | null;
  bearing: number | null;
  heading: number | null;
  weak: boolean;
  locationOff: boolean;
  glow: number | null;
  connected: boolean;
  allVisited: boolean;
};

/** DESIGN.md 6.12. How far the place is and which way, in words; the dial (CompassDial) shows the same. */
export function CompassCard({ site, distanceM, bearing, heading, weak, locationOff, glow, connected, allVisited }: Props) {
  const name = siteName(site);
  const known = !locationOff && distanceM !== null && bearing !== null;
  const rel = known && heading !== null ? relativeAngle(bearing, heading) : null;

  let distance = t("compass.unknown");
  let extra: string | null = t("compass.finding");
  if (locationOff) extra = t("compass.location_off");
  else if (known) {
    distance = weak ? formatWeakDistance(distanceM) : formatDistance(distanceM);
    if (weak) extra = t("compass.finding");
    else if (site.is_memorial) extra = t("compass.memorial");
    else if (allVisited) extra = t("compass.all_visited");
    else extra = t(heading === null ? "compass.toward" : "compass.follow");
  }

  const line = !known
    ? t("compass.unknown_spoken", { name })
    : spokenLine(name, distanceM, rel === null ? compassWord(bearing).toLowerCase() : spokenDirection(rel));
  const [spoken, setSpoken] = useState(line);
  const lastAt = useRef(0);
  useEffect(() => {
    const t = setTimeout(() => {
      lastAt.current = Date.now();
      setSpoken(line);
    }, Math.max(0, lastAt.current + SPOKEN_INTERVAL_MS - Date.now()));
    return () => clearTimeout(t);
  }, [line]);

  return (
    <section className={styles.card} aria-label={t("compass.label", { name })}>
      <p className={known ? styles.distance : styles.unknown} aria-hidden="true">
        {distance}
      </p>
      <div className={styles.how}>
        {site.is_memorial ? (
          <span className={styles.memorial}>{t("memorial.word")}</span>
        ) : isBridge(site) ? null : (
          <GlowMark siteName={name} glow={glow} connected={connected} size="s" />
        )}
        {known && <span className={styles.way}>{compassWord(bearing)}</span>}
      </div>
      {extra && <p className={styles.extra}>{extra}</p>}
      <p className={styles.sr}>{spoken}</p>
    </section>
  );
}
