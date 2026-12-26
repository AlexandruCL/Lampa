import { LAMP_TARGET } from "@lampa/shared";
import { useMemo } from "react";
import styles from "./LampField.module.css";

const COLUMNS = 43; // 17 rows of 43 are exactly 731
const STEP = 8;

/** The lamps light all over the city, not row by row: always the same order, so that a lit lamp stays lit. */
export const lightingOrder = (count: number): number[] => {
  const order = Array.from({ length: count }, (_, i) => i);
  let seed = 1884;
  for (let i = count - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const j = seed % (i + 1);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
};
const ORDER = lightingOrder(LAMP_TARGET);

const dots = (which: readonly number[]) =>
  which.map((i) => `M${(i % COLUMNS) * STEP + STEP / 2} ${Math.floor(i / COLUMNS) * STEP + STEP / 2}h0`).join("");

/** All 731 lamps, one dot each; the ones lit today in amber. A picture only: the number is written beside it. */
export function LampField({ lit }: { lit: number }) {
  const [on, off] = useMemo(() => [dots(ORDER.slice(0, lit)), dots(ORDER.slice(lit))], [lit]);
  return (
    <svg className={styles.field} viewBox={`0 0 ${COLUMNS * STEP} ${(LAMP_TARGET / COLUMNS) * STEP}`} aria-hidden="true">
      <path className={styles.off} d={off} />
      <path className={styles.halo} d={on} />
      <path className={styles.on} d={on} />
    </svg>
  );
}
