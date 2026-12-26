import { t } from "../i18n/t";
import { GlowMark } from "./GlowMark";
import { RoseWindow } from "./RoseWindow";
import styles from "./WindowSheet.module.css";

/** A window of colours, large, with its count of panes and how awake it is. */
export function WindowGlass({ name, filled, glow, connected }: { name: string; filled: (string | null)[]; glow: number | null; connected: boolean }) {
  return (
    <div className={styles.glass}>
      <RoseWindow name={name} size="l" filled={filled} glow={glow !== null && glow >= 0.15 ? glow : undefined} />
      <p className={styles.count}>{t("window.count", { count: filled.filter(Boolean).length })}</p>
      <GlowMark siteName={name} glow={glow} connected={connected} />
    </div>
  );
}
