import type { ReactNode } from "react";
import { Icon, type IconName } from "../components";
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
  /** The lantern is low: the visitor walks and listens. */
  dim?: boolean;
  children: ReactNode;
};

/** One phone view of the redesign: the stage, the bar over it, and the dock last, so that focus reads bar then dock. */
export function Screen({ stage, demo, onHome, end, dim, children }: Props) {
  return (
    <div className={`${styles.screen} ${dim ? styles.dim : ""}`}>
      <div className={styles.stage}>{stage}</div>
      <Bar demo={demo} onHome={onHome} end={end} />
      {children}
    </div>
  );
}

/** The wordmark over a stage or a camera, and what stands at its right. */
export function Bar({ demo, onHome, end }: Pick<Props, "demo" | "onHome" | "end">) {
  return (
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
  );
}

/** A named button at the right end of the bar. */
export function BarButton({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <button type="button" className={styles.button} onClick={onClick}>
      <Icon name={icon} size={22} />
      {label}
    </button>
  );
}
