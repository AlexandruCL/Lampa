import type { ReactNode } from "react";
import { t } from "../i18n/t";
import { DemoBadge } from "../phone/DemoBadge";
import styles from "./Screen.module.css";

type Props = {
  /** What stands above the dock: a photograph, a postcard, the map. */
  stage: ReactNode;
  demo: boolean;
  /** The wordmark leads back to the whole city; without it the wordmark is plain text. */
  onHome?: () => void;
  /** The right end of the bar. */
  end?: ReactNode;
  children: ReactNode;
};

/** One phone view of the redesign: the stage, the bar over it, and the dock last, so that focus reads bar then dock. */
export function Screen({ stage, demo, onHome, end, children }: Props) {
  return (
    <div className={styles.screen}>
      <div className={styles.stage}>{stage}</div>
      <header className={styles.bar}>
        {onHome ? (
          <button type="button" className={styles.mark} aria-label={t("bar.home")} onClick={onHome}>
            LAMPA
          </button>
        ) : (
          <span className={styles.mark}>LAMPA</span>
        )}
        <span className={styles.gap} />
        {demo && <DemoBadge />}
        {end}
      </header>
      {children}
    </div>
  );
}
